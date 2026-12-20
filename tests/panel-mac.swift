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
    .replacingOccurrences(of: "</body>", with: "<script>" + read("tests/panel-qa.js") + "</script></body>")
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
for (name, theme) in [("light", NSAppearance.Name.aqua), ("dark", .darkAqua)] {
    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 364, height: 484))
    view.appearance = NSAppearance(named: theme)
    view.loadHTMLString(html, baseURL: nil)
    let deadline = Date().addingTimeInterval(25)
    while Date() < deadline {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
        if let title = view.title, title.hasPrefix("QA-") || title.hasPrefix("FAIL") { break }
    }
    let result = view.title ?? "No title"
    print(result)
    guard result.hasPrefix("QA-" + name + " "), result.contains("\"errors\":[]") else { exit(1) }
}
