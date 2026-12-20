#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
build="$(mktemp -d)"
export DISPLAY=127.0.0.1:96 XAUTHORITY="$build/Xauthority" XDG_RUNTIME_DIR="$build"
touch "$XAUTHORITY"; chmod 600 "$XAUTHORITY"
xauth add "$DISPLAY" MIT-MAGIC-COOKIE-1 "$(mcookie)"
Xorg :96 -auth "$XAUTHORITY" -noreset -nolisten local -nolisten unix -listen tcp -novtswitch -sharevts -logfile "$build/X.log" >"$build/Xstdout" 2>&1 & x=$!
trap 'kill "$x" 2>/dev/null || true; wait "$x" || true; rm -rf "$build"' EXIT
for i in {1..100}; do xdpyinfo >/dev/null 2>&1 && break; sleep 0.1; done
export GDK_BACKEND=x11 GDK_SCALE=2 GTK_MODULES="" NO_AT_BRIDGE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 WEBKIT_DISABLE_COMPOSITING_MODE=1 LIBGL_ALWAYS_SOFTWARE=1
timeout 90 /usr/bin/python3 -u tests/panel-qa.py "$@"
