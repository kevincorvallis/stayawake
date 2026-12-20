"""Run with python3 tests/helper_tests.py. No sudo or live power commands."""
import signal
import stat
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "helper.sh"
TOKEN = "a" * 32
EPOCH = 1797750000
MOCK = r"""
mock_ps() {
    [[ $* == "-p 1234 -o uid= -o stat= -o lstart=" ]] || return 1
    [[ ! -f gone ]] || return 1
    echo "    501 S    Sun Dec 20 12:45:$(<birth) 2026"
}
mock_chown() {
    [[ $1 == 501 && $2 == "$PWD"/stayawake-*/request ]] || return 1
    echo "$1" > owner
}
mock_date() { [[ $1 == +%s ]] && echo "$(<clock)"; }
mock_sleep() {
    if [[ -f setting && $(<setting) == 1 && $(<"$session/state") == "0 READY 0" ]]; then
        if [[ -f exit_during_check ]]; then touch gone; fi
        if [[ -f low_during_check ]]; then echo 10 > battery; fi
    fi
    [[ $1 == 1 ]] && /bin/sleep .02
}
mock_pmset() {
    case "$*" in
        '-g')
            [[ ! -f read_fail ]] || return 1
            if [[ -f change_after_read && -f setting ]]; then
                if [[ -f sampled ]]; then echo 0 > setting; else echo yes > sampled; fi
            fi
            [[ ! -f empty ]] || return 0
            echo "System-wide power settings:"
            if [[ -f setting ]]; then printf '  SleepDisabled\t\t%s\n' "$(<setting)"; fi
            printf 'Currently in use:\n   sleep     1 (sleep prevented by powerd)\n'
            ;;
        '-g batt')
            [[ ! -f battery_fail ]] || return 1
            if [[ -f plugged ]]; then
                echo "Now drawing from 'AC Power'"
                echo " -InternalBattery-0 (id=124)   8%; charging; 1:20 remaining present: true"
            else
                echo "Now drawing from 'Battery Power'"
                printf ' -InternalBattery-0 (id=124)\t%s%%; discharging; (no estimate) present: true\n' "$(<battery)"
            fi
            ;;
        '-a disablesleep 1'|'-a disablesleep 0')
            echo "$3" >> actions
            [[ ! -f "fail$3" ]] || return 1
            [[ ! -f "ignore$3" ]] || return 0
            echo "$3" > setting
            ;;
        *) return 1 ;;
    esac
}
"""


def mocked_script():
    script = SCRIPT.read_text()
    replacements = {
        "EUID == 0": "1",
        "run_dir=/var/run": 'run_dir="$PWD"',
        "/usr/sbin/chown": "mock_chown",
        "/usr/bin/pmset": "mock_pmset",
        "/bin/date": "mock_date",
        "/bin/sleep": "mock_sleep",
        "/bin/ps": "mock_ps"
    }
    for old, new in replacements.items():
        assert old in script, old
        script = script.replace(old, new)
    assert not any(x in script for x in ("/var/run", "/usr/bin/pmset", "/usr/sbin/chown"))
    return MOCK + script


class Tests(unittest.TestCase):
    def setUp(self):
        self.work = tempfile.TemporaryDirectory()
        self.addCleanup(self.work.cleanup)
        self.base = Path(self.work.name)
        self.put("birth", "00")
        self.put("clock", EPOCH)
        self.put("battery", 85)
        self.put("actions", "")

    def put(self, key, value):
        tmp = self.base / "mocking"
        tmp.write_text(str(value))
        tmp.replace(self.base / key)

    def timer(self, token=TOKEN):
        return self.base / ("stayawake-" + token)

    def actions(self):
        return (self.base / "actions").read_text().splitlines()

    def wait_state(self, expected, token=TOKEN):
        path = self.timer(token) / "state"
        until = time.monotonic() + 3
        while time.monotonic() < until:
            try:
                line = path.read_text()
            except FileNotFoundError:
                line = ""
            if line == expected + "\n":
                return
            if line:
                self.assertRegex(line, r"^\d+ [A-Z]+ \d+\n$")
            time.sleep(.01)
        self.fail(f"Expected {expected!r}, got {line!r}. Actions {self.actions()}")

    @staticmethod
    def shutdown(p):
        if p.poll() is None:
            p.terminate()
        try:
            p.wait(timeout=2)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()
        p.stderr.close()

    def launch(self, token=TOKEN, pid="1234", uid="501", ready=True, extra=()):
        p = subprocess.Popen(
            ["/bin/bash", "--noprofile", "--norc", "-c", mocked_script(), "helper",
             pid, uid, token, *extra],
            cwd=self.base, env={"PATH": "/usr/bin:/bin", "BASH_COMPAT": "3.2"},
            stderr=subprocess.PIPE, text=True
        )
        self.addCleanup(self.shutdown, p)
        if ready:
            self.wait_state("0 READY 0", token)
        return p

    def send(self, message, token=TOKEN):
        (self.timer(token) / "request").write_text(message + "\n")

    def active(self, seconds=60):
        p = self.launch()
        self.send(f"1 START {seconds}")
        self.wait_state(f"1 ACTIVE {EPOCH + seconds}")
        return p

    def gone(self, p, expected=0):
        self.assertEqual(p.wait(timeout=3), expected, p.stderr.read())
        self.assertFalse(self.timer().exists())
        self.assertFalse((self.base / "stayawake-active.lock").exists())

    def test_inputs_and_collision(self):
        cases = [dict(pid="001"), dict(pid="$(id)"), dict(pid="1"), dict(uid="0"),
                 dict(uid="4294967295"), dict(uid="574"), dict(token=TOKEN+"0"),
                 dict(token="a"*31+"/"), dict(extra=("123",))]
        for args in cases:
            self.assertNotEqual(self.launch(**args, ready=False).wait(timeout=2), 0)
        self.timer().mkdir()
        request = self.timer() / "request"
        request.write_text("existing")
        self.assertNotEqual(self.launch(ready=False).wait(timeout=2), 0)
        self.assertEqual(request.read_text(), "existing")
        self.assertEqual(self.actions(), [])

    def test_permissions_and_idle_exit(self):
        p = self.launch()
        for subpath, mode in [("", 0o711), ("request", 0o600), ("state", 0o644)]:
            self.assertEqual(stat.S_IMODE((self.timer()/subpath).stat().st_mode), mode)
        self.assertEqual((self.base / "owner").read_text(), "501\n")
        self.put("clock", EPOCH + 850)
        self.send("1 STOP 0")
        self.wait_state("1 STOPPED 0")
        self.put("clock", EPOCH + 900)
        self.gone(p)
        self.assertEqual(self.actions(), [])

    def test_strict_records(self):
        self.launch()
        for raw in [b"1 START 59\n", b"1 START 86401\n", b"1 START 60", b"01 START 60\n",
                    b"0 START 60\n", b"1 START 060\n", b"1 START 60\n\n", b"1 STOP 1\n",
                    b"1 START 60 \n", b"1 START 60\x00\n", b"1 START 60\n" + b"\n"*8000,
                    b"1 START 60\n2 STOP 0\n", b"1 START 60; echo bad\n", b"1 QUIT 1\n"]:
            (self.timer()/"request").write_bytes(raw)
            time.sleep(.06)
            self.assertEqual((self.timer()/"state").read_text(), "0 READY 0\n")
        self.assertEqual(self.actions(), [])
        self.send("1 EXTEND 60")
        self.wait_state("1 ERROR 0")

    def test_start_extend_deadline_reuse_stop(self):
        p = self.active(7200)
        self.put("clock", EPOCH + 120)
        self.send("2 EXTEND 1800")
        self.wait_state(f"2 ACTIVE {EPOCH + 9000}")
        self.send("3 EXTEND 86400")
        self.wait_state(f"3 ACTIVE {EPOCH + 86520}")
        self.send("2 STOP 0")
        time.sleep(.1)
        self.assertEqual(self.actions(), ["1"])
        self.put("clock", EPOCH + 86520)
        self.wait_state("3 FINISHED 0")
        self.send("4 START 86400")
        self.wait_state(f"4 ACTIVE {EPOCH + 172920}")
        self.send("5 STOP 0")
        self.wait_state("5 STOPPED 0")
        self.assertEqual(self.actions(), ["1","0","1","0"])
        self.put("clock", EPOCH + 87420)
        self.gone(p)

    def test_clock_rollback(self):
        p = self.active()
        self.put("clock", EPOCH - 3600)
        self.gone(p, expected=1)
        self.assertEqual(self.actions(), ["1","0"])

    def test_other_timer_starting(self):
        self.put("stayawake-v2.timer", "1234 1797750120")
        p = self.launch()
        self.send("1 START 60")
        self.wait_state("1 BUSY 0")
        self.send("2 QUIT 0")
        self.gone(p)
        self.assertEqual(self.actions(), [])
        self.assertTrue((self.base / "stayawake-v2.timer").exists())

    def test_manual_override(self):
        self.put("setting", 1)
        p = self.launch()
        self.send("1 START 60")
        self.wait_state("1 BUSY 0")
        self.send("2 QUIT 0")
        self.gone(p)
        self.assertEqual(self.actions(), [])
        self.assertEqual((self.base/"setting").read_text(), "1")

    def test_lock(self):
        p = self.active()
        other = "b"*32
        self.launch(other)
        self.send("1 START 90", other)
        self.wait_state("1 BUSY 0", other)
        self.assertEqual(self.actions(), ["1"])
        self.send("2 QUIT 0")
        self.gone(p)
        self.send("2 START 90", other)
        self.wait_state(f"2 ACTIVE {EPOCH + 90}", other)
        self.assertEqual(self.actions(), ["1","0","1"])

    def test_low_and_charging(self):
        self.put("battery", 10)
        self.launch()
        self.send("1 START 60")
        self.wait_state("1 LOW 0")
        self.assertEqual(self.actions(), [])
        self.put("plugged", 1)
        self.send("2 START 60")
        self.wait_state(f"2 ACTIVE {EPOCH+60}")
        (self.base/"plugged").unlink()
        self.put("clock", EPOCH+10)
        self.wait_state("2 LOW 0")
        self.assertEqual(self.actions(), ["1","0"])

    def test_exit_during_start_restores_sleep(self):
        self.put("exit_during_check", 1)
        p = self.launch()
        self.send("1 START 120")
        self.gone(p)
        self.assertEqual(self.actions(), ["1", "0"])

    def test_low_battery_during_start_restores_sleep(self):
        self.put("low_during_check", 1)
        p = self.launch()
        self.send("1 START 120")
        self.wait_state("1 LOW 0")
        self.assertFalse((self.base / "stayawake-active.lock").exists())
        self.send("2 QUIT 0")
        self.gone(p)
        self.assertEqual(self.actions(), ["1", "0"])

    def test_override_removed_during_start(self):
        self.put("change_after_read", 1)
        p = self.launch()
        self.send("1 START 120")
        self.wait_state("1 LOST 0")
        self.assertFalse((self.base / "stayawake-active.lock").exists())
        self.put("setting", 1)
        self.send("2 QUIT 0")
        self.gone(p)
        self.assertEqual(self.actions(), ["1"])

    def test_lost_override_respects_user(self):
        p = self.active()
        self.put("setting", 0)
        self.put("clock", EPOCH + 10)
        self.wait_state("1 LOST 0")
        self.put("setting", 1)
        self.send("2 QUIT 0")
        self.gone(p)
        self.assertEqual(self.actions(), ["1"])

    def test_failed_reads_before_activation(self):
        self.launch()
        for seq, err in enumerate(["read_fail", "empty", "battery_fail", "fail1", "ignore1"], 1):
            self.put(err, 1)
            self.send(f"{seq} START 60")
            self.wait_state(f"{seq} ERROR 0")
            (self.base / err).unlink()
        self.assertEqual(self.actions(), ["1", "1"])

    def test_monitor_battery_error(self):
        self.active()
        self.put("battery_fail", 1)
        self.put("clock", EPOCH+12)
        self.wait_state("1 ERROR 0")
        self.assertEqual(self.actions(), ["1","0"])

    def test_read_failure_during_hold(self):
        p = self.active()
        self.put("read_fail", 1)
        self.put("clock", EPOCH+10)
        self.wait_state("1 RESTORE 0")
        self.assertEqual((self.base/"setting").read_text(), "0\n")
        (self.base/"read_fail").unlink()
        self.send("2 STOP 0")
        self.wait_state("2 STOPPED 0")
        self.send("3 QUIT 0")
        self.gone(p)

    def test_restore_unconfirmed_retry_stop(self):
        self.active()
        self.put("fail0", 1)
        self.send("2 STOP 0")
        self.wait_state("2 RESTORE 0")
        self.assertEqual(self.actions(), ["1", "0", "0", "0"])
        (self.base/"fail0").unlink()
        self.send("3 STOP 0")
        self.wait_state("3 STOPPED 0")
        self.assertEqual((self.base/"setting").read_text(), "0\n")

    def test_app_exits(self):
        p = self.active()
        self.put("gone", 1)
        self.gone(p)
        self.assertEqual(self.actions(), ["1","0"])

    def test_pid_reuse(self):
        p = self.active()
        self.put("birth", "01")
        self.gone(p)
        self.assertEqual(self.actions(), ["1","0"])

    def test_sigterm(self):
        p = self.active()
        p.send_signal(signal.SIGTERM)
        self.gone(p, expected=1)
        self.assertEqual(self.actions(), ["1","0"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
