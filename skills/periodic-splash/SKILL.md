---
name: periodic-splash
description: Install, preview, customize, and restore the Antigravity Periodic Splash startup animation (non-invasive Windows pre-launch wrapper, 60fps 16:9 periodic table unfolding into Gemini 4-pointed star, 3D Antigravity logo morph, and 7-ring concentric portal).
---

# Antigravity Periodic Splash Skill

This skill belongs to the `antigravity-periodic-splash` Antigravity plugin. All scripts, HTML assets, and config live two directories above this `SKILL.md` (`<PLUGIN_ROOT>`).

## Safety & Architecture Guarantees

- **100% Non-invasive pre-launch (matching `antigravity-welcome-splash`)**: Zero modification of `Antigravity.exe`, zero CDP injection, zero background sidecar daemon. Desktop integration works strictly by backing up and updating Windows Desktop / Start Menu shortcuts to invoke `launch-antigravity.vbs`.
- **Splash opens first, zero second popup**: At `t = 0.0s`, the borderless taskbar-hidden (`WS_EX_TOOLWINDOW`, zero extra taskbar / Alt-Tab icon) splash window opens immediately. `900ms` later, real `Antigravity.exe --remote-debugging-port=0` launches silently behind it and is revealed seamlessly when the animation ends.
- **Host-adaptive sizing (no forced fullscreen)**: Reads `%APPDATA%\Antigravity\window_state.json` with Per-Monitor DPI v2 and tracks the real Antigravity client bounds via `DwmGetWindowAttribute` + `ResizeObserver`. Do NOT force OS fullscreen unless the user explicitly passes `-TrueFullscreen`.
- **Instant `Esc` exit**: Supports `Esc` / `Space` / `Enter` / click / top-right `ESC 退出` pill (with Win32 `GetAsyncKeyState(VK_ESCAPE)` fallback so `Esc` always exits immediately).
- **Deterministic & restrained**: Zero `Math.random()`, exact 118 IUPAC elements, muted by default (`sound: false`).

## Workflows

### 1. Enable / Switch Desktop Startup Animation (Windows)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\install-shortcut.ps1"
```

- Automatically backs up the real `Antigravity.exe --remote-debugging-port=0` target to `backup-shortcuts.json` (even if another splash wrapper was previously active) before updating Desktop and Start Menu shortcuts.
- Remind the user that if Antigravity was previously pinned to the Windows taskbar, they should unpin the old taskbar icon and re-pin the updated Desktop shortcut.

### 2. Preview Only (Without Launching Antigravity)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\launch-antigravity.ps1" -SplashOnly
```

Pass `-Sound` to preview with the subtle optional Web Audio cues enabled for that run.

### 3. Open Visual Studio (Multi-Size Window Preview, Phase Scrubber & Settings)

```powershell
node "<PLUGIN_ROOT>\studio-server.mjs"
```

Open `http://127.0.0.1:4193/studio.html` to toggle audio, skip behavior, speed, `holdDuration`, `logoFinish` (`official` / `gemini`), test window sizes, scrub all phases of the `9.60s` sequence, and persist settings directly to `splash-config.js`.

### 4. Configure Directly via `splash-config.js`

```js
window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
  sound: false,           // true | false (muted by default)
  speed: 1,               // 0.5 .. 2.0
  allowSkip: true,        // Esc / Space / Enter / click / top-right ESC 退出 pill
  logoFinish: 'official', // 'official' | 'gemini'
  holdDuration: 0.15      // quiet hold (seconds) after 9.60s before close
};
```

### 5. Restore Original `Antigravity.exe` Shortcuts

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\restore-shortcut.ps1"
```
