# Run tests/render.sh on a Linux host with Xorg dummy driver and WebKitGTK 4.1.
import ctypes as C
from ctypes import c_void_p as ptr,c_int as integer,c_char_p as text
from pathlib import Path
import gi,sys
gi.require_version("Gtk","3.0")
from gi.repository import Gtk, Gdk, GLib
webkit=C.CDLL('libwebkit2gtk-4.1.so.0')
gtk=C.CDLL('libgtk-3.so.0')
def fn(lib,name,ret,*params):
    fun=getattr(lib,name);fun.restype=ret;fun.argtypes=params;return fun
new=fn(webkit,'webkit_web_view_new',ptr)
title=fn(webkit,'webkit_web_view_get_title',text,ptr)
load=fn(webkit,'webkit_web_view_load_html',None,ptr,text,text)
w=Gtk.Window(); w.set_decorated(False); w.set_default_size(364,484); w.set_resizable(False)
view=new()
fn(gtk,'gtk_container_add',None,ptr,ptr)(hash(w),view)
w.show_all()
panel=Path('panel.html').read_text().replace('/*INLINE_CONTROLLER*/',Path('panel.js').read_text())
samples={'light':'', 'dark':'applyNative({lang:"ko",closed:true,code:"ACTIVE",total:7200,end:Math.floor(Date.now()/1000)+4205})', 'sheet':"applyNative({lang:'ko',closed:true,code:'STOPPED'});document.getElementById('main').click();"}
tasks=iter(sys.argv[1:] or samples)
def go():
    state=next(tasks,None)
    if state is None:Gtk.main_quit();return False
    print('Loading',state)
    html=panel.replace('</body>','<script>'+samples[state]+'; document.fonts.ready.then(()=>{document.title="Done-'+state+'"});</script></body>').replace('@media(prefers-color-scheme:dark)', '@media all' if state!='light' else '@media print')
    load(view,html.encode(),'about:blank'.encode())
    def poll():
        if (title(view) or b'').decode()=='Done-'+state:
            GLib.timeout_add(1200,shot,state)
            return False
        return True
    GLib.timeout_add(120,poll);return False
def shot(state):
    frame=Gdk.pixbuf_get_from_window(w.get_window(),0,0,364,484)
    print('Screenshot',frame.get_width(),frame.get_height())
    frame.savev('tests/'+state+'.png','png',[],[])
    GLib.idle_add(go)
    return False
GLib.idle_add(go)
Gtk.main()
