import Foundation

// The extension reads a snapshot. Only the host controls power and handles approval.
struct TimerSnapshot: Codable, Equatable {
    enum Mode: String, Codable { case idle, standard, screen, closed, check }
    let korean: Bool
    let mode: Mode
    let end: Int
    let unlimited: Bool
    static let kind = "StayAwakeTimer"

    static func idle(_ korean: Bool) -> Self {
        Self(korean: korean, mode: .idle, end: 0, unlimited: false)
    }

    var active: Bool { mode == .standard || mode == .screen || mode == .closed }
    var deadline: Date { Date(timeIntervalSince1970: TimeInterval(end)) }

    func current(at now: Date) -> Self {
        guard active else { return self }
        guard deadline > now, deadline.timeIntervalSince(now) <= 86401 else { return .idle(korean) }
        return self
    }

    static var file: URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "TimerGroup") as? String else { return nil }
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent("timer.json")
    }

    func verified(at date: Date, modified: Date?) -> Self {
        let value = current(at: date)
        guard value.active else { return value }
        // After a crash, the last saved deadline alone cannot confirm the timer still runs.
        guard let modified, abs(date.timeIntervalSince(modified)) <= 600 else {
            return Self(korean: korean, mode: .check, end: 0, unlimited: false)
        }
        return value
    }

    static func read(at date: Date) -> Self {
        guard let url = file, let data = try? Data(contentsOf: url),
              let value = try? JSONDecoder().decode(Self.self, from: data)
        else { return .idle(Locale.preferredLanguages.first?.hasPrefix("ko") == true) }
        let modified = try? url.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
        return value.verified(at: date, modified: modified)
    }
}
