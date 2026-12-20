import Foundation
import WidgetKit

@objc(StayAwakeWidgetBridge)
final class WidgetBridge: NSObject {
    private var last: TimerSnapshot?

    @objc func publish(_ json: String) -> Bool {
        guard let next = try? JSONDecoder().decode(TimerSnapshot.self, from: Data(json.utf8)),
              let url = TimerSnapshot.file, let data = try? JSONEncoder().encode(next) else { return false }
        do {
            try data.write(to: url, options: .atomic)
        } catch { return false }
        // Renewals only extend the lease on disk. The widget asks for a new timeline periodically.
        let renewal = next == last || (next.unlimited && last?.unlimited == true
            && last?.mode == next.mode && last?.korean == next.korean)
        last = next
        if !renewal { WidgetCenter.shared.reloadTimelines(ofKind: TimerSnapshot.kind) }
        return true
    }
}
