---
name: periodic-splash
description: Install, preview, customize, and restore the Antigravity Periodic Splash startup animation (non-invasive Windows pre-launch wrapper, 60fps 16:9 periodic table unfolding into Gemini 4-pointed star, 3D Antigravity logo morph, and 7-ring concentric portal).
---

# Antigravity Periodic Splash Skill

This skill belongs to the `antigravity-periodic-splash` Antigravity plugin. All scripts, HTML assets, and config live two directories above this `SKILL.md` (`<PLUGIN_ROOT>`).

## Safety & Architecture Guarantees

- **100% Non-invasive pre-launch (matching `antigravity-welcome-splash`)**: Zero modification of `Antigravity.exe`, zero CDP injection, zero background sidecar daemon. Desktop integration works strictly by backing up and updating Windows Desktop / Start Menu shortcuts to invoke `launch-antigravity.vbs`.
- **Splash opens first, 100% frameless (zero titlebar / borders)**: At `t = 0.0s`, the splash launches via Chromium `--start-fullscreen` pinned `HWND_TOPMOST` (eliminating Chromium Views' custom `--app=` titlebar and borders, matching `antigravity-welcome-splash`), without calling `SW_HIDE` or resizing it out of fullscreen. `900ms` later, real `Antigravity.exe --remote-debugging-port=0` launches silently behind it and is revealed cleanly in the user's saved window state when the animation ends.
- **Host-adaptive rendering (no forced app F11)**: `index.html` scales the `1440×810` logical stage isotropically via `ResizeObserver` across any display ratio with zero clipping. The real Antigravity window keeps its saved maximized/restored state (F11 is only sent when `-TrueFullscreen` is explicitly passed).
- **Instant `Esc` exit**: Supports `Esc` / `Space` / `Enter` / click / top-right `ESC 退出` pill (with Win32 `GetAsyncKeyState(VK_ESCAPE)` fallback so `Esc` always exits immediately).
- **Deterministic & restrained**: Zero `Math.random()`, exact 118 IUPAC elements, muted by default (`sound: false`).
- **Auto-detects official Google Gemini element models (zero startup latency)**: Defaults to `modelScope: 'all'` (merging local `agy models` CLI with `https://antigravity.google/docs/models.md` and `https://antigravity.google/api/releases.json` into `detected-models.js`). Startup reads the local cache instantaneously and spawns `node model-sync.mjs --if-stale --quiet` detached only when stale. Newly discovered models receive a restrained hairline ignition ring and corner 4-pointed micro-sparkle (no extra text).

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

### 4. Refresh Model Detection Manually or Configure via `splash-config.js`

```powershell
node "<PLUGIN_ROOT>\model-sync.mjs" --force
```

```js
window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
  sound: false,              // true | false (muted by default)
  speed: 1,                  // 0.5 .. 2.0
  allowSkip: true,           // Esc / Space / Enter / click / top-right ESC 退出 pill
  logoFinish: 'official',    // 'official' | 'gemini'
  holdDuration: 0.15,        // quiet hold (seconds) after 9.60s before close
  autoDetectModels: true,    // read detected-models.js at launch & refresh detached when stale
  modelScope: 'all',         // 'all' (official docs + releases + CLI) | 'account' (CLI only) | 'manual'
  modelSyncIntervalHours: 6, // background sync cooldown
  highlightNewModels: true,  // subtle hairline pulse ring + micro-sparkle for newly discovered models
  newModelHighlightDays: 7,  // highlight duration in days
  customModelZ: []           // atomic numbers when modelScope is 'manual'
};
```

### 5. Restore Original `Antigravity.exe` Shortcuts

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<PLUGIN_ROOT>\restore-shortcut.ps1"
```
