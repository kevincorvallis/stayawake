import SwiftUI
import WidgetKit

struct TimerEntry: TimelineEntry {
    let date: Date
    let snapshot: TimerSnapshot

    static func timeline(_ snapshot: TimerSnapshot, at date: Date) -> Timeline<Self> {
        let value = snapshot.current(at: date)
        let first = Self(date: date, snapshot: value)
        guard value.active else { return Timeline(entries: [first], policy: .never) }
        // Stop a finished countdown at zero. Never turn it into elapsed time.
        let refresh = date.addingTimeInterval(15 * 60)
        if value.unlimited {
            return Timeline(entries: [first], policy: .after(refresh))
        }
        let last = Self(date: value.deadline, snapshot: .idle(value.korean))
        return Timeline(entries: [first, last], policy: .after(min(refresh, value.deadline)))
    }
}

struct TimerProvider: TimelineProvider {
    func placeholder(in context: Context) -> TimerEntry {
        let now = Date()
        return TimerEntry(date: now, snapshot: TimerSnapshot(
            korean: Locale.preferredLanguages.first?.hasPrefix("ko") == true,
            mode: .standard, end: Int(now.timeIntervalSince1970) + 7200, unlimited: false))
    }

    func getSnapshot(in context: Context, completion: @escaping (TimerEntry) -> Void) {
        let now = Date()
        completion(TimerEntry(date: now, snapshot: .read(at: now)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TimerEntry>) -> Void) {
        let now = Date()
        completion(TimerEntry.timeline(.read(at: now), at: now))
    }
}

struct TimerFace: View {
    let entry: TimerEntry
    let artwork: NSImage?
    private var timer: TimerSnapshot { entry.snapshot }
    private var ko: Bool { timer.korean }
    @Environment(\.colorScheme) private var scheme

    private var label: (String, String) {
        switch timer.mode {
        case .idle: return ("sun.horizon.fill", ko ? "잠자기 방지" : "Stay Awake")
        case .check: return ("exclamationmark.triangle", ko ? "설정 확인" : "Check settings")
        case .standard: return ("moon", ko ? "기본" : "Standard")
        case .screen: return ("display", ko ? "화면 켜기" : "Screen on")
        case .closed: return ("laptopcomputer", ko ? "덮개 닫기" : "Lid closed")
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            if let art = artwork {
                GeometryReader { frame in
                    Image(nsImage: art).resizable().scaledToFill()
                        .frame(width: frame.size.width, height: frame.size.height, alignment: .leading)
                        .clipped().accessibilityHidden(true)
                }
            }
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 5) {
                    Image(systemName: label.0).accessibilityHidden(true)
                    Text(verbatim: label.1)
                }
                .font(.system(.caption, design: .rounded, weight: .semibold))
                .foregroundStyle(scheme == .dark ? Color.mint : Color(red: 0.03, green: 0.38, blue: 0.33))
                if timer.active && !timer.unlimited {
                    Text(timerInterval: entry.date...timer.deadline, countsDown: true)
                        .font(.system(size: 30, weight: .medium, design: .rounded)).monospacedDigit()
                        .accessibilityHint(ko ? "남은 시간" : "Time left")
                } else if timer.active {
                    HStack(spacing: 6) {
                        Image(systemName: "infinity").font(.title2)
                        Text(verbatim: ko ? "계속" : "Always").font(.system(.headline, design: .rounded))
                    }
                } else {
                    Text(verbatim: ko ? "타이머 열기" : "Open timer")
                        .font(.system(size: 18, weight: .semibold, design: .rounded))
                }
            }
            .lineLimit(1).minimumScaleFactor(0.65)
            .frame(maxWidth: .infinity, minHeight: 53, alignment: .leading)
            .padding(.horizontal, 14).padding(.vertical, 10)
        }
        .accessibilityElement(children: .combine)
    }
}

#if !WIDGET_TEST
@main
struct StayAwakeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: TimerSnapshot.kind, provider: TimerProvider()) { entry in
            let artwork = Bundle.main.url(forResource: "lake", withExtension: "jpg").flatMap(NSImage.init(contentsOf:))
            let face = TimerFace(entry: entry, artwork: artwork)
            if #available(macOS 14, *) {
                face.containerBackground(for: .widget) { WidgetSurface() }
            } else {
                face.background(WidgetSurface())
            }
        }
        .configurationDisplayName("Stay Awake")
        .description("See your timer and open Stay Awake.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

#endif

struct WidgetSurface: View {
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        scheme == .dark ? Color(red: 0.075, green: 0.17, blue: 0.16)
                        : Color(red: 0.97, green: 0.98, blue: 0.95)
    }
}
