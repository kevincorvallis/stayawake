// Run the existing panel suite inside macOS WebKit with simulated power calls.
import AppKit
import WebKit

func read(_ path: String) throws -> String {
    try String(contentsOfFile: path, encoding: .utf8)
}
let mock = """
window.__log = [];
Object.defineProperty(window, 'webkit', {value:{messageHandlers:{
  stayawake:{postMessage:body=>window.__log.push(JSON.parse(body))}
}}});
window.addEventListener('error',e=>document.title='FAIL '+e.message+' at '+e.lineno);
"""
let html = try read("panel.html").replacingOccurrences(of: "/*INLINE_CONTROLLER*/",
    with: mock + "\n" + read("engine.js") + "\n" + read("panel.js"))
    .replacingOccurrences(of: "FOX_JPEG", with: Data(contentsOf: URL(fileURLWithPath: "assets/lake.jpg")).base64EncodedString())
    .replacingOccurrences(of: "</body>", with: "<script>" + read("tests/panel-qa.js") + "</script></body>")
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
for (name, theme) in [("light", NSAppearance.Name.aqua), ("dark", .darkAqua)] {
  for size in [NSSize(width: 364, height: 484), NSSize(width: 540, height: 582)] {
    let view = WKWebView(frame: NSRect(origin: .zero, size: size))
    view.appearance = NSAppearance(named: theme)
    view.loadHTMLString(html, baseURL: nil)
    let deadline = Date().addingTimeInterval(25)
    while Date() < deadline {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
        if let title = view.title, title.hasPrefix("QA-") || title.hasPrefix("FAIL") { break }
    }
    let result = view.title ?? "No title"
    print(size, result)
    guard result.hasPrefix("QA-" + name + " "), result.contains("\"errors\":[]") else { exit(1) }
  }
}

// Offscreen WebKit normally suppresses motion. Exercise both preferences without
// changing the Mac's accessibility settings.
for reduce in [false, true] {
    let simulation = """
    const nativeMatch = window.matchMedia.bind(window);
    window.matchMedia = q => q.includes('prefers-reduced-motion') ? nativeMatch('\(reduce ? "all" : "not all")') : nativeMatch(q);
    Object.defineProperty(document, 'hidden', {configurable:true,value:false});
    """
    let probe = """
    try {
      const expect = (ok, name) => {if(!ok) throw Error(name);};
      setReadout('02:00:00');setReadout('02:00:01');
      const seconds = document.querySelector('#time .figure:last-child i');
      const moving = getComputedStyle(seconds).animationName==='rollDigit';
      expect(moving===\(!reduce),'seconds motion');
      expect(document.querySelectorAll('#time .roll').length===\(reduce ? 0 : 1),'changed digit');
      window.applyNative({code:'ACTIVE',end:Math.floor(Date.now()/1000)+120,total:120});
      const star=document.querySelector('#lakeLights .star');
      expect((getComputedStyle(star).animationName==='starshine')===\(!reduce),'star motion');
      expect(getComputedStyle(star).animationIterationCount==='1','finite scene');
      Object.defineProperty(document,'hidden',{value:true});
      document.dispatchEvent(new Event('visibilitychange'));
      expect(getComputedStyle(star).animationName==='none','hidden window');
      expect(!document.querySelector('#time .roll'),'stale digit');
      document.title='motion passed';
    } catch (e) {document.title='FAIL '+e.message;}
    """
    let page = html
        .replacingOccurrences(of: mock, with: mock + simulation)
        .replacingOccurrences(of: try read("tests/panel-qa.js"), with: probe)
        .replacingOccurrences(of: "(prefers-reduced-motion:no-preference)", with: reduce ? " not all" : " all")
        .replacingOccurrences(of: "(prefers-reduced-motion:reduce)", with: reduce ? " all" : " not all")
    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 540, height: 582))
    view.loadHTMLString(page, baseURL: nil)
    let deadline = Date().addingTimeInterval(12)
    while Date() < deadline && view.title != "motion passed" && view.title?.hasPrefix("FAIL") != true {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    print("Reduce motion", reduce, view.title ?? "No title")
    guard view.title == "motion passed" else { exit(1) }
}
