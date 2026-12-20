<p align="center"><img src="assets/icon.png" width="96" alt=""></p>
<h1 align="center">Stay Awake</h1>
<p align="center"><strong>Turn off the screen. Let your Mac finish the job.</strong></p>
<p align="center"><a href="README.ko.md">한국어</a> · <a href="https://github.com/kevincorvallis/stayawake/releases/tag/v0.9.5">Release notes</a> · <a href="LICENSE">MIT license</a></p>

![A fox asleep beside a laptop, looking out over a moonlit lake](assets/fox-by-the-lake.png)

Start a download, export a movie, or let a backup finish without a bright screen in the room. Stay Awake lives in the Mac menu bar. It’s free and open source, with no ads, subscriptions, accounts, or tracking.

### [Download the Mac preview · 0.9.5](https://github.com/kevincorvallis/stayawake/releases/download/v0.9.5/Stay-Awake-0.9.5-macOS.zip)

**Apple notarized this preview.** Gatekeeper accepted the signed app. Start with the lid open. Test closed-lid mode on your Mac before you rely on it.

The app targets macOS 13 or later on Apple silicon and Intel. We tested on Apple silicon with macOS 26.

1. Open the ZIP in Finder.
2. Drag **Stay Awake** to Applications.
3. Open the app and look for the sunrise in the menu bar.

If you have 0.9.1 or earlier, finish your timer, quit and replace the app once. Version 0.9.2 adds updates inside the app.

The first launch shows a short tour. For a still timer, turn on **Reduce motion** in System Settings under Accessibility → Display. Click the gear and choose **Quick tour** to see it again when the timer is idle.

<details>
<summary>See the first-launch tour</summary>

<p align="center"><img src="assets/welcome.png" width="420" alt="Three steps for an overnight timer"></p>

</details>

### Your first timer

1. Leave the lid open and select **Standard**.
2. Click **Start timer** for two hours, or choose a different duration first.
3. Click **Turn off display now**. Wake the screen as usual to check progress.

Select 30 minutes, 1 hour, 2 hours, or 4 hours. Click the time to choose any duration from 1 minute to 24 hours. The menu bar shows the time left. Click **+15 min** for more time or **Stop timer** to end early.

Want to leave it on? Choose **∞ Always** in the window or **∞** in the menu bar. Click **Keep awake**. The mode icon and **∞** stay in the menu bar until you stop, quit, or reach the battery cutoff. Reopening the app after you quit does not start a session.

Open Stay Awake from Applications for the larger window. Closing the window leaves your session alone. Click the menu bar icon for quick controls, then the arrow in the corner to return to the window.

<p align="center"><img src="assets/window.png" width="420" alt="Stay Awake window with the fox illustration and duration choices"> <img src="assets/menu.png" width="277" alt="Menu bar controls showing an unlimited session and elapsed time"></p>

<details>
<summary>Watch a one-minute timer start, extend, and stop</summary>

<p align="center"><img src="assets/demo.gif" width="450" alt="A short timer counts down, gains fifteen minutes and stops"></p>

</details>

### Put the timer in Notification Center

<p align="center"><img src="assets/widget.png" width="155" alt="Screen on countdown"> &nbsp; <img src="assets/widget-dark.png" width="155" alt="An unlimited timer in dark mode"></p>

1. Open Stay Awake once.
2. Click the date in the menu bar.
3. Click **Edit Widgets** and search for **Stay Awake**.
4. Click the small widget, then **Done**.

Click the widget to open the controls. macOS may take a moment to show changes. Check the menu bar for the current status. [Apple’s widget guide](https://support.apple.com/guide/mac-help/mchl52be5da5/mac) also explains how to move the widget.

### Need the screen to stay on?

Choose **Screen on** and start the timer. Keep the lid open. A monitor appears in the menu bar. The display stays on when you step away. Stop the timer to let the display sleep again.

A screen saver, a manual lock or a device policy can still lock your Mac. Test any work that needs an unlocked screen before you leave it alone.

<p align="center"><img src="assets/screen-on.png" width="420" alt="Screen on with the time left and a reminder to leave the lid open"></p>

### Did my Mac go to sleep?

A dark screen or an unlock prompt is normal. Your Mac can keep working while the screen stays locked. Stay Awake leaves your password settings alone.

1. Start a timer with **Lid closed** selected.
2. Wait for **Closed-lid mode is on**.
3. Click **Test** and close the lid for 20 seconds.
4. Reopen the lid and unlock your Mac.

A checkmark means the timer kept running during the test. Check the progress of your download or other work separately.

### How sleep works

**Standard** is the default. macOS keeps the Mac from idle sleep for the timer. The display can sleep on its own. This mode needs no administrator approval and changes no power settings.

**Lid closed** is experimental, including on battery. A background task kept running with the lid closed on one Apple silicon MacBook on battery. It uses an undocumented system-wide sleep setting that may not work on your Mac. Keep the Mac on a hard surface with room for air. Never put it in a bag while it runs.

If you enable this option, macOS may ask for administrator approval. A temporary helper can reuse approval for 15 idle minutes. Quit the app to end it sooner. Stay Awake never reads or saves your password. It installs no permanent service.

The timer stops at 10% or below while the battery drains. You can still lose a network connection or have an app pause its work. Avoid other sleep tools during a closed-lid timer. macOS has one shared switch and cannot tell us who changed it.

Wait for the timer to start before you close the lid. If you see **Sleep setting changed**, keep the lid open. Check whether another app changes sleep settings when you unplug your Mac.

If another timer controls sleep, click **Use with lid open**. This leaves the other timer alone. Click the warning above the clock to read it again.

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

### Updates

Click the gear beside **Quit**. The sheet shows your version and the last successful check.

| Choice | What happens |
| --- | --- |
| **Manual** (default) | Click **Check now** when you want an update. |
| **Notify me** | The app checks daily while idle. A dot on the gear marks an update. |
| **Automatic on Quit** | The app checks daily while idle. Use its **Quit** button to download and install an available update. |

Click **Install and reopen** to update right away. Finish the timer first. If you used closed-lid mode, wait for the temporary approval to expire. Closing the window keeps the app running. It does not install an update.

### Privacy and source

Your preferences stay on your Mac. The app shares only your language, mode, timer deadline and unlimited choice with its local widget. The timer works offline. Stay Awake sends no analytics. Update checks and downloads contact GitHub, which receives normal request details such as your IP address. [Sparkle](https://sparkle-project.org/) verifies the signed update feed and download. The app does not send Sparkle a system profile.

[Build and test](DEVELOPMENT.md) · [Report a problem](https://github.com/kevincorvallis/stayawake/issues) · [MIT license](LICENSE)
