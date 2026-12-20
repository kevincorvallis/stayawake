# Build and test on a Mac

Install the Xcode command line tools, Node 20 or later, and Python 3. The finished app needs none of these.

1. Run `node --test tests/*.test.js` to check the timer and its messages.
2. Run `python3 -B tests/helper_tests.py` to test the helper with simulated power tools.
3. Run `swift tests/panel-mac.swift` to check both languages and themes in WebKit.
4. Run `node assemble.mjs --app` to build a local app with an ad hoc signature.
5. Run `node --check build/StayAwake.js` to check the combined script.
6. Quit any other copy before you open `build/Stay Awake.app`.

Move an earlier build aside before you build again. Set `STAYAWAKE_SIGN_IDENTITY` to a Developer ID Application identity for distribution. The build adds a secure timestamp in that case. Apple notarization is a separate step.

The Mac tests use a simulated device for the panel. They do not need administrator access or change power settings. The GTK scripts only support a dedicated Linux test host.

## Check a release

1. Record `pmset -g`, `pmset -g custom`, `pmset -g batt`, and `pmset -g assertions`.
2. Start a one-minute timer with the lid open.
3. Check the new idle sleep request and its process ID.
4. Turn off the display and record timestamps from a background task.
5. Compare those timestamps with the display events in `pmset -g log`.
6. Check that the request disappears at expiry.
7. Repeat for extension, Stop, Quit, and a forced app exit.
8. Test both languages and both appearances, including keyboard controls and VoiceOver.

## Closed-lid checks

Leave an existing sleep override alone. Check that the app reports the conflict without an approval request. Use a separate session with normal sleep for the remaining checks.

1. Cancel the approval request and check that sleep still works.
2. Start a short closed-lid timer and approve the macOS request.
3. Check for `SleepDisabled 1` and compare the other power settings.
4. Start an independent task that records timestamps and lid state each second.
5. On battery, choose **Test** and close the lid for 20 seconds on a ventilated desk.
6. Reopen the lid and compare the task log, test result, and sleep log.
7. Check restoration after Stop, expiry, Quit, and forced app exit.
8. Check approval reuse and expiry on either side of 15 idle minutes.
9. Connect and disconnect power during a timer.

Simulate low battery and helper failure. Never run the helper by hand as root. The helper accepts only bounded timer commands for a temporary session. It checks the app process, user ID, and process start time. It refuses a second lock or an existing override. The shared macOS setting has no owner field. Another tool can race with these checks. See [recovery](README.md#stop-recover-or-uninstall).

## Until stopped

The app renews a three-minute sleep request every 90 seconds. This limits the effect of a frozen app. Closed-lid mode uses the same bounded commands as a timed session. Each extension uses the current helper. The app never saves the unlimited choice to disk.

1. Choose **∞** and start a session.
2. Check the sun and **∞** in the menu bar.
3. Close the window and wait at least three minutes.
4. Reopen the app and check elapsed time in both views.
5. Check that Stop clears the request and removes **∞** from the menu bar.

## Signed updates

Local builds omit Sparkle unless you use Developer ID. Run `node updates.mjs --test-updater` on a Mac to download the pinned Sparkle release and compile the bridge. The builder checks the archive digest. Signed builds include the framework and its license. A fork needs its own feed URL, key pair and bundle identifier.

1. Increase both version fields in `assemble.mjs`.
2. Build with a Developer ID, notarize the app and staple the ticket.
3. Package the app with `ditto`. Keep the ZIP and checksum in the release directory.
4. Test an upgrade between two signed copies using a separate identifier and a local test feed.
5. Check Manual, Notify me and Automatic on Quit. Test the in-app Quit button without choosing Install.
6. Check that no update starts during a timer or while the helper runs. Test a failed download and cancellation.
7. Publish the ZIP on GitHub Releases and verify a fresh download.
8. Run Sparkle’s `generate_appcast` on a directory with the final ZIP. Use the release download URL as the prefix.
9. Verify the enclosure URL, version, file size and signature. Publish the signed file as `updates/appcast.xml` last.
10. Check for updates from the downloaded app.

Keep the private key in the maintainer’s Keychain. Never edit a signed feed by hand. See [Sparkle’s setup guide](https://sparkle-project.org/documentation/).

## Notification Center widget

Developer ID builds include a SwiftUI widget and a small bridge. Use the full signing identity with the team ID in parentheses. Both targets share one [macOS app group](https://developer.apple.com/documentation/xcode/accessing-app-group-containers). The widget runs in the App Sandbox. It reads the language, mode, deadline and unlimited flag from a local file. The app never reads this file to start a timer.

1. Run `mkdir -p build`.
2. Run `swiftc -D WIDGET_TEST widget/TimerSnapshot.swift widget/TimerWidget.swift tests/widget-mac.swift -o build/test-widget`.
3. Run `build/test-widget` to check deadlines, stale data, both languages and unlimited sessions.
4. Run `build/test-widget build` to render all 24 previews.
5. Launch the signed app, then add its small widget to Notification Center.
6. Check the idle view, countdown, extension, unlimited mode, language change and Stop.
7. Click the widget to confirm it opens the timer window.

WidgetKit controls refresh timing. The countdown uses a date range and a separate entry at expiry. The app refreshes a live snapshot at least every five minutes. On its next read, the widget flags a timed session if the snapshot is over ten minutes old. The app remains the source of truth.
