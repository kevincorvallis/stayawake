<p align="center"><img src="assets/icon.png" width="96" alt=""></p>
<h1 align="center">Stay Awake</h1>
<p align="center"><strong>Turn off the screen. Let your Mac finish the job.</strong></p>
<p align="center"><a href="README.ko.md">한국어</a> · <a href="https://github.com/kevincorvallis/stayawake/releases/tag/v0.9.0">Release notes</a> · <a href="LICENSE">MIT license</a></p>

![A fox asleep beside a laptop, looking out over a moonlit lake](assets/fox-by-the-lake.png)

Start a download, export a movie, or let a backup finish without a bright screen in the room. Stay Awake lives in the Mac menu bar. It’s free and open source, with no ads, subscriptions, accounts, or tracking.

### [Download the Mac preview · 0.9.0](https://github.com/kevincorvallis/stayawake/releases/download/v0.9.0/Stay-Awake-0.9.0-macOS.zip)

**Preview for testers.** This build has a Developer ID signature but lacks Apple notarization. Gatekeeper rejected it in our check. If macOS blocks the app, leave your security settings in place and wait for a notarized release.

The app targets macOS 13 or later on Apple silicon and Intel. We tested on Apple silicon with macOS 26.

1. Open the ZIP in Finder.
2. Drag **Stay Awake** to Applications.
3. Open the app and look for the sunrise in the menu bar.

### Your first timer

1. Leave the lid open.
2. Click **Start timer** for two hours, or choose a different duration first.
3. Click **Turn off display now**. Wake the screen as usual to check progress.

Select 30 minutes, 1 hour, 2 hours, or 4 hours. Click the time to choose any duration from 1 minute to 24 hours. The menu bar shows the time left. Click **+15 min** for more time or **Stop timer** to end early.

<p align="center"><img src="assets/english-light.png" width="330" alt="Two-hour timer with the lid option off"> <img src="assets/korean-dark.png" width="330" alt="Korean countdown with display and stop controls in dark mode"></p>

<details>
<summary>Watch a one-minute timer start, extend, and stop</summary>

<p align="center"><img src="assets/demo.gif" width="364" alt="A short timer counts down, gains fifteen minutes and stops"></p>

</details>

### How sleep works

**Lid open** is the default. macOS keeps the Mac from idle sleep for the timer. The display can sleep on its own. This mode needs no administrator approval and changes no power settings.

**Lid closed** is experimental, including on battery. We have yet to verify it with a physical lid test. It uses an undocumented system-wide sleep setting that may not work on your Mac. Keep the Mac on a hard surface with room for air. Never put it in a bag while it runs.

If you enable this option, macOS may ask for administrator approval. A temporary helper can reuse approval for 15 idle minutes. Quit the app to end it sooner. Stay Awake never reads or saves your password. It installs no permanent service.

The timer stops at 10% or below while the battery drains. You can still lose a network connection or have an app pause its work. Avoid other sleep tools during a closed-lid timer. macOS has one shared switch and cannot tell us who changed it.

### Stop, recover, or uninstall

Stop or quit to release the timer. Other apps can still keep your Mac awake. The helper checks for app exit and tries to restore the setting it changed. A forced helper exit or power loss can leave sleep disabled.

1. Stop other timers and check for a warning in Stay Awake.
2. Choose **Retry restoration** if available.
3. If a warning persists, ask an administrator to check the steps below.

<details>
<summary>Administrator recovery</summary>

Run `pmset -g` in Terminal. A value of `SleepDisabled 1` shows a global override. It does not identify the owner.

Only if you confirm that Stay Awake left the override and no other tool needs it, run `sudo pmset -a disablesleep 0`. Check `pmset -g` again. If a lock remains after all sessions end, restart the Mac.

</details>

To uninstall, stop the timer, quit Stay Awake, and move the app to the Trash.

### Privacy and source

Your language, duration, and lid preference stay on your Mac. The app uses local system tools. It sends no analytics and makes no network requests.

[Build and test](DEVELOPMENT.md) · [Report a problem](https://github.com/kevincorvallis/stayawake/issues) · [MIT license](LICENSE)
