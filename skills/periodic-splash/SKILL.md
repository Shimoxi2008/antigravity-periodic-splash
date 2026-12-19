---
name: periodic-splash
description: Preview, customize, diagnose auto-start sidecar playback, and enable or restore the Antigravity Periodic Splash startup animation (60fps 16:9 periodic table unfolding into the Gemini 4-pointed star, 3D Antigravity logo morph, and 7-ring concentric portal).
---

# Antigravity Periodic Splash Skill

This skill manages the `antigravity-periodic-splash` plugin. All files live two directories above this `SKILL.md` (`<PLUGIN_ROOT>`).

## Architecture & Guarantees

- **Native Sidecar Auto-Play (Default)**: `sidecars/splash/sidecar.json` registers a lightweight zero-dependency Node sidecar (`sidecars/splash/main.mjs`). Whenever this plugin is enabled, Antigravity automatically starts the sidecar on client launch. On each fresh launch (`autoPlayOnStart: true`), it overlays a borderless, taskbar-hidden (`WS_EX_TOOLWINDOW`, zero extra taskbar/Alt-Tab icon) DPI-aware splash window continuously tracking the live Antigravity window bounds, plays the `9.60s` sequence once per host PID/start timestamp, exits immediately on `Esc` / `Space` / `Enter` / click / top-right `ESC 退出` pill (including Win32 `GetAsyncKeyState(VK_ESCAPE)` fallback when focus stayed on the host), closes cleanly on `__SPLASH_DONE__`, and stays idle at 0% CPU until the client closes.
- **Optional Zero-Flash Shortcut Mode (Windows)**: `install-shortcut.ps1` backs up and updates Desktop / Start Menu shortcuts to invoke `launch-antigravity.vbs` before `Antigravity.exe` renders its first frame. Both modes share `splash-state.json` deduplication so the animation never plays twice.
- **Non-invasive only**: Never modifies `Antigravity.exe` or files in the Antigravity installation directory, never alters `config.json`, and never injects CDP code into the host DOM.
- **Window-adaptive (no forced fullscreen)**: Matches the live Antigravity window bounds via Per-Monitor DPI v2 + `DwmGetWindowAttribute` (or falls back to `%APPDATA%\Antigravity\window_state.json`). Inside the viewport, the `1440×810` logical stage scales isotropically so element cells stay square and the official Antigravity silhouette stays 1:1 proportional with zero clipping.
- **Deterministic & restrained**: Zero `Math.random()`, zero HUD/watermark in `index.html`, exact 118 IUPAC elements, muted by default (`sound: false`).

## Workflows

### 1. Check Sidecar Auto-Play Status

```powershell
node "<PLUGIN_ROOT>\sidecars\splash\main.mjs" --status
```

Logs written by Antigravity's sidecar host live at:
`%USERPROFILE%\.gemini\antigravity\sidecar_data\antigravity-periodic-splash\splash\logs\sidecar.log`
(on macOS/Linux: `~/.gemini/antigravity/sidecar_data/antigravity-periodic-splash/splash/logs/sidecar.log`).

### 2. Preview Immediately (Without Restarting Antigravity)

```powershell
# Overlay on the active Antigravity window (or Chromium app window on macOS/Linux)
node "<PLUGIN_ROOT>\sidecars\splash\main.mjs" --play-now

# Windows standalone preview without focusing Antigravity
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\launch-antigravity.ps1" -SplashOnly
```

Pass `-Sound` to `launch-antigravity.ps1` to preview with the subtle optional Web Audio cues enabled for that run.

### 3. Open Visual Studio (Multi-Size Window Preview, Phase Scrubber & Settings)

```powershell
node "<PLUGIN_ROOT>\studio-server.mjs"
```

Open `http://127.0.0.1:4193/studio.html` to toggle `autoPlayOnStart`, audio, skip behavior, speed, `holdDuration`, `logoFinish` (`official` / `gemini`), test window sizes, scrub all phases of the `9.60s` sequence, and save directly to `splash-config.js`.

### 4. Configure Directly via `splash-config.js`

```js
window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
  autoPlayOnStart: true,  // true | false (auto-play on fresh client launch)
  sound: false,           // true | false (muted by default)
  speed: 1,               // 0.5 .. 2.0
  allowSkip: true,        // Esc / Space / Enter / click / top-right ESC 退出 pill
  logoFinish: 'official', // 'official' | 'gemini'
  holdDuration: 0.15      // quiet hold (seconds) after 9.60s before close
};
```

### 5. Optional Windows Zero-Flash Shortcut Enable / Restore

```powershell
# Enable (auto-backs up real Antigravity.exe target to backup-shortcuts.json)
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\install-shortcut.ps1"

# Restore original Antigravity.exe shortcuts
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\restore-shortcut.ps1"
```

If Antigravity is pinned to the taskbar, unpin the old icon and re-pin the updated Desktop shortcut.
