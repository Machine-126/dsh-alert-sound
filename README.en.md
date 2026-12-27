# dsh-alert-sound

<div align="center">
  <b>Know when DeepSeek Harness is waiting on you — without watching the screen</b><br /><br />
  <a href="https://www.npmjs.com/package/@machine-126/dsh-alert-sound"><img alt="npm version" src="https://img.shields.io/npm/v/@machine-126/dsh-alert-sound" /></a>
  <a href="https://www.npmjs.com/package/@machine-126/dsh-alert-sound"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@machine-126/dsh-alert-sound" /></a>
  <a href="https://github.com/Machine-126/dsh-alert-sound/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Machine-126/dsh-alert-sound" /></a>
  <a href="https://opensource.org/licenses/MIT"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
  <a href="https://www.npmjs.com/package/@deepseek-ai/dsh?activeTab=versions"><img alt="Supported DSH: 0.3.0-rc.1+" src="https://img.shields.io/badge/DSH-0.3.0--rc.1%2B-4d6bfe" /></a>
  <br /><br />
  <a href="./README.md">中文</a> · <a href="./README.en.md"><b>English</b></a>
</div>

## Why this exists

A DSH run often takes minutes, even tens of minutes. When you switch windows, join a meeting, or work on something else, the worst part isn't that it's slow — it's that **it already finished, got stuck, or didn't know what to do and is just sitting there waiting** — an approval hangs in the window, a question sits unanswered, and the whole task stalls in place.

This plugin turns "Boss, what now?" into **sound**: distinct chimes per situation, or spoken speech telling you what it's asking or where it went wrong. Go do something else; come back when you hear it.

## Highlights

- **Four alert kinds, each customizable**: Needs approval, Needs answer, Output complete, and Error — with individual toggles, sounds, and preview buttons.
- **Speaks the useful context**: With **Voice**, approvals speak the tool name and reason, and questions speak the question text. Turn on **Read-aloud** to hear the final reply on completion (code blocks and Markdown syntax are stripped automatically).
- **Stay focused, skip the noise**: Turn on **Only when unfocused** so it stays quiet while you're already looking at DSH, mute temporarily with one click, and leave subagent completions/errors muted by default (while still alerting on subagent approvals and questions).
- **Reliable fallback & repeats**: Blocking approvals and questions repeat on your schedule until handled. If browser speech synthesis silently drops a sentence, the plugin plays that kind's fallback tone instead.
- **Session-aware notifications**: System notifications include the session title and switch you to that session when clicked.
- **100% local**: Zero network requests; nothing leaves your browser.

## Install

Recommended via npm (no build scripts required):

```sh
dsh plugin --profile web add @machine-126/dsh-alert-sound
```

> Replace `web` with your active profile name (**desktop users usually need `desktop`**). Run `dsh plugin --profile <name> list` if you are not sure.

You can also install directly from GitHub (plain client JS, no build step):

```sh
dsh plugin --profile web add github:Machine-126/dsh-alert-sound
```

Or from a local folder (**must be an absolute path**):

```sh
dsh plugin --profile web add D:\path\to\dsh-alert-sound
```

**Restart DSH** after installing (the desktop app loads newly installed plugins on restart), then open **Settings → Alerts** (or **提醒音** in Chinese).

## Alert kinds & sounds

| Kind | When it fires | Default sound | Dot |
|---|---|---|---|
| Needs approval | The agent needs permission to run an action | Alert | Amber |
| Needs answer | The agent asked you a question | Tap | Purple |
| Output complete | A turn finished | Ding-dong | Green |
| Error | A turn ended in error | Low | Red |

Available sounds: **Ding-dong / Low / Tap / Alert / Voice / Custom / Silent (notify only)**.

- **Voice vs. Read-aloud**: Approvals and questions speak their details automatically whenever their sound is set to **Voice**. For **Output complete**, reading the assistant's reply is off by default for speed and privacy — turn on **Read-aloud** in the Voice section to speak the final reply (up to 400 characters).
- **Silent (notify only) vs. the toggle**: Choosing **Silent (notify only)** keeps system notifications and the debug toast active while muting audio. Turning off the toggle beside a kind disables that alert completely.
- **Custom sounds**: Upload any local audio file up to 2 MB per kind (saved in browser `localStorage`, with a one-click clear button).

## Settings overview

Settings under **Settings → Alerts** are organized into four groups:

| Group | Setting | What it does | Default |
|---|---|---|---|
| **General** | Volume | Master volume (0%–200%) | 70% |
| | Temporary mute | Off / 30 min / 1 hour / Until turned off | Off |
| | Scope | All sessions / Current session only | All sessions |
| | Only when unfocused | Alert only when the window is unfocused or the tab is in the background | Off |
| | Subagent alerts | When off, mutes subagent / workflow completions and errors while keeping their approvals and questions | Off |
| | Repeat | Replay pending approvals/questions at an interval until answered (Off / 10s / 20s / 30s) | Every 20s |
| | System notification | Show OS/browser notifications with the session title; click to switch to that session | Off |
| **Alert types** | 4 alert rows | Individual toggle, sound picker, preview, and custom audio upload/clear | All enabled |
| **Voice** | *(Conditional)* | **Shown only when at least one alert kind uses Voice** | — |
| | Read-aloud | Speak the final reply on completion (code blocks & Markdown stripped) | Off |
| | Voice rate | Slow / Normal / Fast | Normal |
| | Voice | Auto / choose from system speech voices available to the browser | Auto |
| **Advanced & debug** | Do-not-disturb | Quiet hours by whole clock hour | Off |
| | Language | Auto (follow DSH host locale) / 中文 / English | Auto |
| | Debug toast | Show a 3.6s top banner and log debug details to the browser console | Off |

**Restore defaults** sits at the bottom with a confirmation prompt (uploaded custom audio clips are preserved).

## Compatibility

> Support policy: compatibility is guaranteed for the latest minor release and the previous minor release only (currently `0.3.0` – `0.4.0`); earlier versions are not guaranteed.

| DSH version | Status |
|---|---|
| `0.4.0-rc.1` | Full support (verified on live host; adapted for `uiSession:sessionStatus`) |
| `0.3.0-rc.1` – `0.3.0-rc.5` | Full support |
| `< 0.3.0` | Unsupported (pin plugin `0.4.0` on older hosts) |

## FAQ

**1. No sound at all after installing?**
Browsers block audio until your first interaction on the page — **click anywhere inside DSH** and try preview again. Also check that Volume is above 0, Temporary mute and Do-not-disturb are off, the kind isn't set to **Silent (notify only)**, and **Only when unfocused** isn't suppressing alerts while you're looking at the window.

**2. I only hear the tail end of the chime.**
Idle audio devices often take ~150 ms to wake up. The plugin inserts a 200 ms silent warm-up before every tone to prevent clipped beginnings; if it still happens on your hardware, please open an issue with your OS and browser details.

**3. Voice says "Output complete" without reading the reply.**
Both must be set: **Output complete** uses **Voice**, and **Read-aloud** (which appears in the Voice section) is switched on. Also note that background sessions whose chat view is not open do not expose reply text to the browser, so they fall back to the short label.

**4. Clicking a system notification switches to the session, but doesn't bring the desktop app window to the front.**
Due to OS and Electron focus-stealing restrictions, `window.focus()` works when switching between browser tabs in the same window, but cannot force the DSH desktop window above other native apps. In that case, you'll still need to click the app icon in your taskbar/dock.

**5. How do I uninstall if a host update breaks loading?**
```sh
dsh plugin --profile <your-profile> remove @machine-126/dsh-alert-sound
```

## Privacy

- **Zero network calls**: The plugin makes no outbound requests and uses no analytics or telemetry.
- **In-memory only**: It reads session running state, pending interaction details, session titles, and errors purely in memory; the last assistant reply is read only when **Read-aloud** is enabled.
- **Local persistence**: Only your settings (`dsh-alert-sound.v1`) and uploaded custom clips (`dsh-alert-sound.custom.v1`) are stored locally in `localStorage`.

## Roadmap & Changelog

- Roadmap: [ROADMAP.md](./ROADMAP.md)
- Changelog: [CHANGELOG_EN.md](./CHANGELOG_EN.md)

## Acknowledgements

Inspired in approach and plugin layout by the projects below; **all code is written independently with zero shared source**:

- State/interaction detection approach: [dsh-session-notification](https://github.com/dingyi222666/dsh-session-notification) (BSD-3-Clause)
- Completion chime concept: [dsh-chime](https://github.com/HtO404/dsh-chime) (Apache-2.0)
- Web client plugin structure: official `docs/user/develop/basic/publish.md`, plus [dsh-plugin-tts](https://github.com/1624318455/dsh-plugin-tts), [dsh-status-rotator](https://github.com/01Virex/dsh-status-rotator), and [dsh-web-ui-notify](https://github.com/omdsh-dev/dsh-web-ui-notify)

All built-in tones are original waveform synthesis. Please retain this acknowledgement when redistributing.

## About

Defined and tested by [@Machine-126](https://github.com/Machine-126), developed with AI coding agents. Maintained in spare time — bug reports and ideas are welcome in [Issues](https://github.com/Machine-126/dsh-alert-sound/issues).

## License

[MIT](./LICENSE)
