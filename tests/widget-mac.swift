import Foundation
import SwiftUI
import WidgetKit

@main
struct WidgetTests {
    @MainActor static func main() throws {
        let now = Date(timeIntervalSince1970: 10000)
        for ko in [true, false] {
            for mode in [TimerSnapshot.Mode.standard, .closed, .screen] {
                let state = TimerSnapshot(korean: ko, mode: mode, end: 10060, unlimited: false)
                let data = try JSONEncoder().encode(state)
                let roundTrip = try JSONDecoder().decode(TimerSnapshot.self, from: data)
                precondition(roundTrip == state)
                let timeline = TimerEntry.timeline(state, at: now).entries
                precondition(timeline.count == 2 && timeline.first?.snapshot == state)
                precondition(timeline.last?.date == state.deadline && timeline.last?.snapshot == .idle(ko))
                precondition(state.verified(at: now, modified: now) == state)
                precondition(state.verified(at: now, modified: nil).mode == .check)
                precondition(state.verified(at: now, modified: now.addingTimeInterval(-601)).mode == .check)
                precondition(state.current(at: state.deadline) == .idle(ko))
                precondition(state.current(at: .distantPast) == .idle(ko))
                let always = TimerSnapshot(korean: ko, mode: mode, end: 10180, unlimited: true)
                precondition(TimerEntry.timeline(always, at: now).entries.count == 1)
                precondition(always.current(at: always.deadline) == .idle(ko))
            }
        }
        print("Widget snapshots and timelines passed.")
        if let folder = CommandLine.arguments.dropFirst().first {
            try previews(in: folder)
        }
    }

    @MainActor static func previews(in folder: String) throws {
        let image = NSImage(contentsOfFile: "assets/lake.jpg")!
        let now = Date()
        let end = Int(now.timeIntervalSince1970) + 86200
        for ko in [false,true] {
            for dark in [false,true] {
                for (index,mode) in [TimerSnapshot.Mode.idle,.standard,.screen,.closed,.standard,.check].enumerated() {
                    let snapshot = TimerSnapshot(korean: ko, mode: mode, end: end, unlimited: index == 4)
                    let face = TimerFace(entry: TimerEntry(date: now, snapshot: snapshot), artwork: image)
                        .frame(width: 155, height: 155)
                        .background(WidgetSurface())
                        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                        .environment(\.colorScheme, dark ? .dark : .light)
                    let renderer = ImageRenderer(content: face)
                    renderer.scale = 2
                    let png = NSBitmapImageRep(cgImage: renderer.cgImage!).representation(using: .png, properties: [:])!
                    let name = "\(ko ? "ko" : "en")-\(dark ? "dark" : "light")-\(index).png"
                    try png.write(to: URL(fileURLWithPath: folder).appendingPathComponent(name))
                }
            }
        }
    }
}
