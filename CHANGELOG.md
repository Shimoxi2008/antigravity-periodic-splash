# Changelog

## 1.4.1 — 2026-12-20

### Security & Windows junction hardening

- Removed all `Function(...)` dynamic code evaluation from `model-sync.mjs` and `studio-server.mjs`; config loading now uses a strict balanced-object extractor + non-evaluating JSON conversion (`parseConfigObjectSafe`).
- Fixed `model-sync.mjs` CLI entrypoint detection to compare `fs.realpathSync(...)` (case-insensitive on Windows) so background and install-time sync execute reliably when `~/.gemini` is a Windows junction/symlink.
- Restricted `launch-antigravity.vbs` to an explicit boolean switch allowlist (`-SplashOnly`, `-Sound`, `-TrueFullscreen`, `-DryRun`), eliminating VB double-quote argument escaping risks.
- Hardened `fetchWithTimeout` (strict `https://antigravity.google` origin check including redirects + 2 MB response size cap) and `queryAgyModelsCli` (absolute executable resolution + safe `os.tmpdir()` `cwd`).
- Hardened `studio-server.mjs`: added `Content-Security-Policy` (HTML), `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `fs.realpathSync` symlink containment guard, IPv6 `[::1]` loopback support, `Referer` check, plain-object JSON check, upfront `Content-Length` `413` rejection, `req.resume()` drain on model POST endpoints, and removed absolute `file` path & raw internal error leaks.
- Hardened `restore-shortcut.ps1` to allowlist expected Desktop/Programs `Antigravity.lnk` paths and validate restored `Antigravity.exe` targets / icon locations.

## 1.4.0 — 2026-12-20

### Model discovery & cache integrity

- Replaced the non-greedy cache/config regex with a balanced object-literal extractor, fixing the truncated nested JSON bug that made every server-side cache read fall back to baseline.
- Cache writes are fsynced, uniquely named atomic renames. Sync/ack writes use a cross-process lock and re-read latest state under the lock so an acknowledgement made during network sync is preserved.
- `--if-stale`, acknowledgement, `firstSeenByZ`, `knownZ`, and new-model flags now survive real write→read round trips.
- A fully offline first sync no longer stamps the baseline cache as freshly updated; existing good cache is retained on total failure.
- Partial source failures retain entries previously discovered through those sources. `account` scope performs CLI-only discovery; `manual` scope performs no network sync.
- `queryAgyModelsCli` no longer reports failure when a fallback executable succeeds with an empty list.

### Animation & model rendering

- `holdDuration` now genuinely freezes the final rendered portal frame. `evaluateFrame` uses `realT` for completion and clamps render time to `SETTLE_END`; static/preview 9.8s is no longer blank.
- Added deterministic farthest-point outline allocation for model #17–24. All active models occupy unique slots; minimum spacing in tested 17–24 sets is ≥25px. Active highlight cap is documented as 24 in Studio, engine API, and README.
- `newModelHighlightDays` is enforced in the renderer from `firstSeenByZ`/`updatedAt`/`acknowledgedZ`, with injectable `evaluationNowMs` for deterministic tests.
- Canvas backing store has a 6 MP budget (DPR 0.5–2.5), reducing high-DPI memory. Browser failure now marks completion immediately and removes the blocking animation (tested `getContext() => null`: done in ~0.6s instead of hard timeout).
- Optional Web Audio tracks active sources, stops them on reset/skip/dispose, follows playback speed durations, and avoids firing several missed cues after a time jump.
- Preview `postMessage` accepts only direct-parent messages with matching origin and never listens in splash/static mode; Studio uses an explicit target origin where available.

### Studio security

- All `/api/*` requests require `X-Splash-Studio: 1`, an allowed loopback `Host`, and a matching `Origin` when present. Config POST additionally requires `application/json`.
- Static file serving is an explicit UI whitelist; backups, launcher scripts, model-sync/server sources are no longer exposed.
- Malformed percent encoding/NUL returns HTTP 400 and no longer exits the server.
- Config writes are atomic with the shared writer. Oversized config bodies return 413. Model sync is single-flight; manual mode skips sync.

### Windows launcher / installer reliability

- Launcher has a per-session named Mutex, preventing double-click races and unconditional deletion of another launch's PID record.
- PID cleanup validates JSON identity (PID, start time, executable, isolated profile command line); legacy plain PID files and reused PIDs never cause unrelated Chrome/Edge termination. Old records are ignored and replaced by owned JSON records.
- Target monitor is selected from saved Antigravity bounds even when maximized/fullscreen; splash is positioned on that monitor. F11 is sent only when Antigravity is still foreground after the wait.
- Installer refuses unfamiliar non-empty directories and drive roots, deletes junction/reparse-point links without traversing their targets, rejects reparse points during sync, and can upgrade an installed copy in place.
- Automatic model sync respects `autoDetectModels:false` / manual scope during installation.
- Shortcut installer/restorer uses Known Folder paths (with test overrides), reports zero targets as a non-zero error, merges newly found original shortcuts into the backup, and preserves saved original arguments/icons/descriptions.
- VBS launches Windows PowerShell by absolute system path rather than PATH lookup.

### Validation

- Original `test/verify-splash.mjs`: PASS, including all deterministic engine assertions and headless QA frames.
- New `test/verify-hardening.mjs`: PASS for cache round-trip/ack/offline/partial-source/in-flight ack, highlight expiry, final-frame hold, 16–24 unique slots, Studio CSRF/Host/Content-Type/malformed URL/static whitelist/413/dynamic cache ack.
- Isolated Windows tests: shortcut backup/restore preserved quoted arguments and description; zero shortcut targets returned exit1; junction victim canary survived installation; installed copy self-upgrade succeeded.
- Headless Chrome with optional sound enabled completed 1080p@2x playback with 0 page errors; internal DPR capped to1.7 (3264×1836), average ~18ms/frame in the test host.

### Documentation & previews

- Added eight 1920×1080 preview stills rendered by the real v1.4.0 Canvas engine and a labeled eight-stage `previews/overview.jpg`; README now opens with the gallery and timeline annotations.

## 1.3.0 — 2026-12-19

- Auto-detection of official Google Gemini element models, cached highlights and new-model cue.

## 1.2.x / 1.1.x / 1.0.0

- Established frameless pre-launch splash, periodic-table/Gemini/Antigravity choreography, visual Studio, shortcut backup/restore and Windows launcher.
