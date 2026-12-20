"""Drive the real panel with WebKitGTK. All messages target a local JavaScript spy."""
import ctypes as c
from pathlib import Path
import json
import sys
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, GLib

webkit = c.CDLL("libwebkit2gtk-4.1.so.0")
gtk = c.CDLL("libgtk-3.so.0")
P, S = c.c_void_p, c.c_char_p

def bind(lib, symbol, result, *args):
    fn = getattr(lib, symbol)
    fn.restype, fn.argtypes = result, args
    return fn

new = bind(webkit, "webkit_web_view_new", P)
load = bind(webkit, "webkit_web_view_load_html", None, P, S, S)
title = bind(webkit, "webkit_web_view_get_title", S, P)
window = Gtk.Window()
window.set_decorated(False)
window.set_default_size(364, 484)
window.set_resizable(False)
view = new()
bind(gtk, "gtk_container_add", None, P, P)(hash(window), view)
window.show_all()

mock = r"""
window.__log = [];
Object.defineProperty(window, 'webkit', { value:{messageHandlers: {
  stayawake: {postMessage: function(body){window.__log.push(JSON.parse(body));}}
}}});
window.addEventListener('error',function(e){
  document.title = 'FAIL '+e.message+' at line '+e.lineno;
});
"""
html = Path("panel.html").read_text()
script = Path("panel.js").read_text()
qa = Path("tests/panel-qa.js").read_text()
html = html.replace("/*INLINE_CONTROLLER*/", mock+"\n"+Path("engine.js").read_text()+"\n"+script)
html = html.replace("</body>", "<script>"+qa+"</script></body>")
tests = iter(["light", "dark"])
status = []

def run():
    mode = next(tests, None)
    if not mode:
        Gtk.main_quit()
        return False
    doc = html.replace("@media(prefers-color-scheme:dark)", "@media all" if mode == "dark" else "@media print")
    doc = doc.replace("<title>Stay Awake</title>", "<title>Testing</title>")
    load(view, doc.encode(), b"about:blank")
    GLib.timeout_add(150, poll, mode)
    return False

def poll(mode):
    report = (title(view) or b"").decode(errors="replace")
    if report.startswith("FAIL "):
        print(mode, report, file=sys.stderr)
        status.append(False)
    elif report.startswith("QA-"+mode+" "):
        results = json.loads(report.split(" ", 1)[1])
        print(mode, results)
        status.append(not results["errors"] and results["checks"]>0)
    else:
        return True
    GLib.idle_add(run)
    return False

GLib.idle_add(run)
Gtk.main()
sys.exit(0 if len(status) == 2 and all(status) else 1)
