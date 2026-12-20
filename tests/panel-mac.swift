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
