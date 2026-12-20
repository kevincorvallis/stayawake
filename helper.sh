#!/bin/bash
# One foreground helper per GUI session. The caller supplies only its PID, UID
# and a random session token. No client-supplied paths or commands are executed.
export PATH=/usr/bin:/bin:/usr/sbin:/sbin LC_ALL=C TZ=UTC0
IFS=$' \t\n'
umask 077
set -f
(( EUID == 0 && $# == 3 )) || exit 64
[[ $1 =~ ^[1-9][0-9]{0,8}$ && $2 =~ ^[1-9][0-9]{0,9}$ && $3 =~ ^[0-9a-f]{32}$ ]] || exit 64
app_pid=$1
app_uid=$2
(( app_pid > 1 && app_uid < 4294967295 )) || exit 64
run_dir=/var/run
session="$run_dir/stayawake-$3"
lock="$run_dir/stayawake-active.lock"
request="$session/request"
seq=0
held=0
owned=0
deadline=0
idle_until=0
last_time=0
birth=
code=READY

app_alive() {
    local line uid flags started
    line=$(/bin/ps -p "$app_pid" -o uid= -o stat= -o lstart= 2>/dev/null) || return 1
    read -r uid flags started <<< "$line" || return 1
    [[ $uid == "$app_uid" && -n $started && -n $flags && $flags != Z* && $flags != X* ]] || return 1
    if [[ -z $birth ]]; then birth=$started; fi
    [[ $birth == "$started" ]]
}

clock_now() {
    now=$(/bin/date +%s) || exit 1
    [[ $now =~ ^[1-9][0-9]{0,10}$ ]] || exit 1
}

publish() {
    code=$1
    printf '%s %s %s\n' "$seq" "$code" "$deadline" > "$session/.next" &&
        /bin/chmod 0644 "$session/.next" &&
        /bin/mv -f "$session/.next" "$session/state" || exit 1
}

# SleepDisabled can be absent until this machine has had its first override.
read_override() {
    local text key value rest
    text=$(/usr/bin/pmset -g 2>/dev/null) || return 1
    override=
    while read -r key value rest; do
        if [[ $key == SleepDisabled ]]; then
            [[ $value == 0 || $value == 1 ]] || return 1
            override=$value
            return 0
        fi
        if [[ $key == sleep && $value =~ ^[0-9]+$ ]]; then override=0; fi
    done <<< "$text"
    [[ -n $override ]]
}

battery_check() {
    local text pattern
    issue=ERROR
    text=$(/usr/bin/pmset -g batt 2>/dev/null) || return 1
    pattern='InternalBattery[^%]*[[:space:]]([0-9]{1,3})%;[[:space:]]*discharging'
    if [[ $text =~ $pattern ]]; then
        local pct=$((10#${BASH_REMATCH[1]}))
        (( pct <= 100 )) || return 1
        if (( pct <= 10 )); then issue=LOW; return 1; fi
    elif [[ $text != *"AC Power"* || $text == *discharging* ]]; then
        return 1
    fi
    return 0
}

unlock() {
    if (( held )); then
        /bin/rmdir "$lock" || return 1
        held=0
    fi
}

# Never clear an override we found at startup. Recheck on cleanup to avoid
# rewriting anything if the user already restored their sleep preference.
restore() {
    local attempt
    if (( owned )); then
        if read_override && [[ $override == 0 ]]; then owned=0; fi
        for attempt in 1 2 3; do
            (( owned )) || break
            /usr/bin/pmset -a disablesleep 0 >/dev/null 2>&1 || :
            if read_override && [[ $override == 0 ]]; then
                owned=0
                break
            fi
            if (( attempt < 3 )); then /bin/sleep 1; fi
        done
    fi
    (( ! owned )) && unlock
}

cleanup() {
    local result=$?
    trap - EXIT
    trap '' INT HUP TERM
    if ! restore; then
        result=1
        echo 'Could not verify sleep restoration. Check pmset -g.' >&2
        unlock || :
    fi
    /bin/rm -f "$session/.next" "$session/state" "$request"
    /bin/rmdir "$session" || result=1
    exit "$result"
}

finish() {
    local outcome=$1
    deadline=0
    if ! restore; then outcome=RESTORE; fi
    # A repeated STOP or a failed START must not keep an idle helper alive.
    if [[ $code == ACTIVE ]]; then
        clock_now
        idle_until=$((now + 900))
    fi
    publish "$outcome"
}

check_active() {
    if ! read_override; then
        finish ERROR
    elif [[ $override == 0 ]]; then
        owned=0
        finish LOST
    elif ! battery_check; then
        finish "$issue"
    else
        next_check=$((now + 10))
    fi
}

start_timer() {
    if [[ $code == ACTIVE ]]; then publish ACTIVE; return; fi
    if (( owned || held )); then publish RESTORE; return; fi
    if ! /bin/mkdir -m 0700 "$lock" 2>/dev/null; then
        if [[ -d $lock ]]; then publish BUSY; else publish ERROR; fi
        return
    fi
    held=1
    if ! battery_check; then finish "$issue"; return; fi
    if ! read_override; then finish ERROR; return; fi
    if [[ $override == 1 ]]; then finish BUSY; return; fi
    # The older command-line timer takes a separate lock before it writes.
    if [[ -e "$run_dir/stayawake-v2.timer" ]]; then finish BUSY; return; fi
    app_alive || exit 0
    owned=1
    if ! /usr/bin/pmset -a disablesleep 1 >/dev/null 2>&1 ||
        ! read_override || [[ $override != 1 ]]; then
        finish ERROR
        return
    fi
    # A competing power service can undo the change on its next poll.
    # Keep the UI in Starting until the setting has survived that interval.
    local sample
    for sample in 1 2 3; do
        /bin/sleep 1 || exit 1
        app_alive || exit 0
        if ! read_override; then finish ERROR; return; fi
        if [[ $override == 0 ]]; then
            owned=0
            finish LOST
            return
        fi
    done
    if ! battery_check; then finish "$issue"; return; fi
    clock_now
    deadline=$((now + duration))
    next_check=$((now + 10))
    publish ACTIVE
}

read_request() {
    local line pattern number action duration
    # Read at most 40 bytes. Require one exact ASCII record ending in LF.
    # cmp also rejects embedded NULs and partial writes before the final LF.
    line=$(/usr/bin/head -c 40 "$request" 2>/dev/null) || return
    pattern='^([1-9][0-9]{0,17}) (START|EXTEND|STOP|QUIT) (0|[1-9][0-9]{0,4})$'
    [[ $line =~ $pattern ]] || return
    number=${BASH_REMATCH[1]}
    action=${BASH_REMATCH[2]}
    duration=${BASH_REMATCH[3]}
    (( number > seq )) || return
    /usr/bin/cmp -s "$request" - <<< "$line" || return
    case "$action" in
        START|EXTEND) (( duration >= 60 && duration <= 86400 )) || return ;;
        STOP|QUIT) (( duration == 0 )) || return ;;
    esac
    seq=$number
    case "$action" in
        START) start_timer ;;
        EXTEND)
            if [[ $code == ACTIVE ]]; then
                check_active
                if [[ $code == ACTIVE ]]; then
                    deadline=$((deadline + duration))
                    if (( deadline > now + 86400 )); then deadline=$((now + 86400)); fi
                    publish ACTIVE
                fi
            elif [[ $code == RESTORE ]]; then publish RESTORE
            else publish ERROR
            fi ;;
        STOP) finish STOPPED ;;
        QUIT) exit 0 ;;
    esac
}

# Only root can add or replace entries. The app updates the one existing
# request file in place. Creation must fail if this token was already used.
app_alive || exit 1
/bin/mkdir -m 0711 "$session" || exit 1
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
: > "$request" && /bin/chmod 0600 "$request" &&
    /usr/sbin/chown "$app_uid" "$request" || exit 1
clock_now
idle_until=$((now + 900))
publish READY
while app_alive; do
    clock_now
    # A backward clock jump must not prolong a timer or idle approval.
    if (( now < last_time )); then exit 1; fi
    last_time=$now
    if [[ $code == ACTIVE ]]; then
        if (( now >= deadline )); then finish FINISHED
        elif (( now >= next_check )); then check_active
        fi
    elif (( now >= idle_until )); then
        break
    fi
    read_request || :
    /bin/sleep 1 || exit 1
done
exit 0
