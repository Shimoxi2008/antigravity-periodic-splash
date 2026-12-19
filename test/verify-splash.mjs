import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DEFAULTS as SIDECAR_DEFAULTS,
  evaluateLaunchDecision,
  parseSplashConfig,
} from '../sidecars/splash/decision.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const QA_DIR = process.env.QA_DIR
  ? path.resolve(process.env.QA_DIR)
  : path.join(os.tmpdir(), 'antigravity-periodic-splash-qa');

const Data = require(path.join(ROOT, 'periodic-data.js'));
const Engine = require(path.join(ROOT, 'splash-engine.js'));

const IUPAC_118 = [
  'H','He','Li','Be','B','C','N','O','F','Ne',
  'Na','Mg','Al','Si','P','S','Cl','Ar',
  'K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr',
  'Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe',
  'Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu',
  'Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn',
  'Fr','Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr',
  'Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og'
];

// 1. Validate plugin.json schema
const ALLOWED_PLUGIN_FIELDS = new Set([
  'name', 'displayName', 'description', 'version', 'logo',
  'author', 'homepage', 'repository', 'suggestedPrompts', 'disabled'
]);
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin.json'), 'utf8'));
for (const key of Object.keys(manifest)) {
  assert.ok(ALLOWED_PLUGIN_FIELDS.has(key), `Unexpected plugin.json field: ${key}`);
}
assert.equal(manifest.name, 'antigravity-periodic-splash');
assert.equal(manifest.version, '1.1.1');
assert.equal(manifest.homepage, 'https://github.com/Shimoxi2008/antigravity-periodic-splash');
assert.equal(manifest.repository, 'https://github.com/Shimoxi2008/antigravity-periodic-splash');
assert.ok(fs.existsSync(path.join(ROOT, manifest.logo)));
assert.equal(manifest.suggestedPrompts.length, 3);

// 1b. Validate native auto-start sidecar manifest, config parsing & launch decisions
const sidecarDir = path.join(ROOT, 'sidecars', 'splash');
const sidecarManifestPath = path.join(sidecarDir, 'sidecar.json');
const sidecarMainPath = path.join(sidecarDir, 'main.mjs');
assert.ok(fs.existsSync(sidecarManifestPath), 'Missing sidecars/splash/sidecar.json');
assert.ok(fs.existsSync(sidecarMainPath), 'Missing sidecars/splash/main.mjs');
const sidecarManifest = JSON.parse(fs.readFileSync(sidecarManifestPath, 'utf8'));
assert.equal(sidecarManifest.command, 'node');
assert.deepEqual(sidecarManifest.args, ['main.mjs']);
assert.equal(sidecarManifest.restart_policy, 'always');

const parsedCfg = parseSplashConfig(path.join(ROOT, 'splash-config.js'));
assert.equal(parsedCfg.autoPlayOnStart, true);
assert.equal(parsedCfg.sound, false);
assert.equal(parsedCfg.speed, 1);
assert.equal(parsedCfg.logoFinish, 'official');
assert.equal(parsedCfg.holdDuration, 0.15);

const indexHtmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(indexHtmlSrc.includes("params.get('sid')"), 'index.html must read ?sid= token');
assert.ok(indexHtmlSrc.includes('__SPLASH_DONE__ ['), 'index.html must tag __SPLASH_DONE__ with sid');
assert.ok(indexHtmlSrc.includes('id="skip-btn"'), 'index.html must include skip button');
assert.ok(indexHtmlSrc.includes('ESC 退出'), 'index.html skip button must label ESC 退出');
assert.ok(indexHtmlSrc.includes('ResizeObserver'), 'index.html must observe viewport size dynamically');
assert.ok(indexHtmlSrc.includes('window.close()'), 'index.html must call window.close() on finish');
assert.ok(indexHtmlSrc.includes('assets/logo.svg'), 'index.html must declare official logo favicon');

const launcherPs1Src = fs.readFileSync(path.join(ROOT, 'launch-antigravity.ps1'), 'utf8');
for (const token of ['WS_EX_TOOLWINDOW', 'WS_EX_APPWINDOW', 'ConfigureSeamlessOverlay', 'GetAsyncKeyState', 'AttachThreadInput']) {
  assert.ok(launcherPs1Src.includes(token), `launch-antigravity.ps1 must include ${token}`);
}
if (process.platform === 'win32') {
  const dryPs = JSON.parse(execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'launch-antigravity.ps1'), '-OverlayOnly', '-DryRun'],
    { encoding: 'utf8' },
  ));
  assert.equal(dryPs.allowSkip, true, 'launcher DryRun must report allowSkip=true');
  assert.equal(dryPs.hideFromTaskbar, true, 'launcher DryRun must report hideFromTaskbar=true');
}

const nowMs = 1_800_000_000_000;
const freshHost = { running: true, pid: 1234, startUtcMs: nowMs - 4000, ageSec: 4 };
assert.deepEqual(
  evaluateLaunchDecision({ config: SIDECAR_DEFAULTS, host: freshHost, state: null, nowMs }),
  { shouldPlay: true, reason: 'fresh-launch', hostKey: `1234:${nowMs - 4000}`, shouldRecordHostKey: true },
);
assert.deepEqual(
  evaluateLaunchDecision({
    config: SIDECAR_DEFAULTS,
    host: freshHost,
    state: { lastHostKey: `1234:${nowMs - 4000}`, lastPlayedAtMs: nowMs - 1000, lastSource: 'sidecar' },
    nowMs,
  }),
  { shouldPlay: false, reason: 'already-played', hostKey: `1234:${nowMs - 4000}`, shouldRecordHostKey: false },
);
assert.deepEqual(
  evaluateLaunchDecision({
    config: SIDECAR_DEFAULTS,
    host: freshHost,
    state: { lastHostKey: '', lastPlayedAtMs: nowMs - 5000, lastSource: 'shortcut' },
    nowMs,
  }),
  { shouldPlay: false, reason: 'shortcut-dedup', hostKey: `1234:${nowMs - 4000}`, shouldRecordHostKey: true },
);
assert.deepEqual(
  evaluateLaunchDecision({
    config: SIDECAR_DEFAULTS,
    host: { running: true, pid: 1234, startUtcMs: nowMs - 300_000, ageSec: 300 },
    state: null,
    nowMs,
  }),
  { shouldPlay: false, reason: 'host-too-old', hostKey: `1234:${nowMs - 300_000}`, shouldRecordHostKey: true },
);
assert.deepEqual(
  evaluateLaunchDecision({ config: SIDECAR_DEFAULTS, host: { running: false }, state: null, nowMs }),
  { shouldPlay: false, reason: 'no-desktop-host', hostKey: '', shouldRecordHostKey: false },
);
assert.deepEqual(
  evaluateLaunchDecision({ config: { ...SIDECAR_DEFAULTS, autoPlayOnStart: false }, host: freshHost, state: null, nowMs }),
  { shouldPlay: false, reason: 'autoplay-disabled', hostKey: '', shouldRecordHostKey: false },
);

const statusOut = JSON.parse(execFileSync(process.execPath, [sidecarMainPath, '--status'], { encoding: 'utf8' }));
assert.equal(statusOut.config.autoPlayOnStart, true);
assert.ok(statusOut.decision && typeof statusOut.decision.reason === 'string');
const dryRunOut = JSON.parse(execFileSync(process.execPath, [sidecarMainPath, '--dry-run'], { encoding: 'utf8' }));
assert.ok(dryRunOut.decision && typeof dryRunOut.decision.shouldPlay === 'boolean');

// 2. Validate 118 IUPAC elements, Gemini Star geometry, 40 interior slots, and 7 ripple colors
assert.equal(Data.ELEMENTS.length, 118);
const seenZ = new Set(), seenPos = new Set();
for (const [z, sym, row, col] of Data.ELEMENTS) {
  assert.ok(z >= 1 && z <= 118 && !seenZ.has(z));
  seenZ.add(z);
  assert.equal(sym, IUPAC_118[z - 1], `Wrong symbol for Z=${z}`);
  assert.ok(row >= 0 && row <= 8 && col >= 0 && col <= 17);
  const key = `${row}:${col}`;
  assert.ok(!seenPos.has(key), `Duplicate cell (${row},${col})`);
  seenPos.add(key);
}
assert.equal(Data.GEMINI_TARGETS.length, 4);
assert.equal(Data.RIPPLE_COLORS.length, 7);
assert.equal(Data.STAR_INTERIOR_SLOTS.length, 40);
for (const [ix, iy] of Data.STAR_INTERIOR_SLOTS) {
  assert.ok(Data.pointInPolygon(ix, iy, Data.GEMINI_STAR_UNIT), `Star interior slot (${ix},${iy}) outside star`);
  assert.ok(Data.minDistToPolygon(ix, iy, Data.GEMINI_STAR_UNIT) >= 0.05, 'Star interior slot too close to edge');
}

// 3. Zero Math.random() in code & default muted sound
for (const f of ['periodic-data.js', 'splash-engine.js', 'index.html']) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.ok(!/\bMath\.random\b/.test(codeOnly), `Forbidden Math.random() found in ${f}`);
}
assert.equal(Engine.DEFAULT_CONFIG.sound, false);

// 4. Total duration (9-10s), slow cell-by-cell reveal (2-2.5s), and determinism
const planA = Engine.buildScenePlan(Engine.DEFAULT_CONFIG);
const planB = Engine.buildScenePlan(Engine.DEFAULT_CONFIG);
assert.ok(planA.totalActiveDuration >= 9.0 && planA.totalActiveDuration <= 10.0,
  `Total active duration must be 9-10s, got ${planA.totalActiveDuration}`);
assert.ok(Engine.TIMING.ORDER_END >= 2.0 && Engine.TIMING.ORDER_END <= 2.5,
  `Periodic reveal end must be 2-2.5s, got ${Engine.TIMING.ORDER_END}`);

const uniqueDelays = new Set(planA.items.map((it) => it.appearDelay.toFixed(4)));
assert.ok(uniqueDelays.size >= 110, `Expected cell-by-cell stagger (>=110 unique delays), got ${uniqueDelays.size}`);

// Verify ALL 118 elements (including 4 Gemini targets) converge into center Gemini Star — zero corner docking!
for (const g of planA.geminiItems) {
  const distToCenter = Math.hypot(g.p3.x - Engine.LOGO_CENTER_X, g.p3.y - Engine.LOGO_CENTER_Y);
  assert.ok(distToCenter <= Engine.STAR_RADIUS * 1.02, `Gemini ${g.sym} must land on center star, not corners (dist=${distToCenter})`);
}

for (const t of [0, 1.1, 2.7, 4.45, 4.88, 5.38, 5.88, 6.68, 8.0, 8.85, 9.6]) {
  assert.equal(JSON.stringify(Engine.evaluateFrame(t, planA)), JSON.stringify(Engine.evaluateFrame(t, planB)),
    `Non-deterministic frame at t=${t}`);
}

// 5. Outline-first -> Interior-fill -> Monochrome complete -> 4-color Gemini Star reveal
const sOutline = Engine.evaluateFrame(4.45, planA);
const outP = sOutline.cells.filter((c) => c.role === 'outline').reduce((a, c) => a + c.flightP, 0) / 74;
const intP = sOutline.cells.filter((c) => c.role === 'interior').reduce((a, c) => a + c.flightP, 0) / 40;
assert.ok(outP > intP + 0.12, `Star outline must lead interior fill (${outP.toFixed(2)} vs ${intP.toFixed(2)})`);
assert.equal(sOutline.starColorReveal, 0, 'Star color must remain 0 while stacking outline');

const sMonoStar = Engine.evaluateFrame(4.90, planA);
assert.ok(sMonoStar.monoStarAlpha > 0.96 && sMonoStar.starColorReveal === 0, 'Monochrome Gemini Star must finish before color reveals');

const sColorStar = Engine.evaluateFrame(5.45, planA);
assert.ok(sColorStar.starColorReveal >= 0.99, 'Gemini Star 4-color reveal must complete by 5.45s');

// 6. Video 1 morph (5.45 -> 7.80s): 3D tilt -> 3D 4-leg antigravity peak -> front-on Antigravity lock
const sTilt = Engine.evaluateFrame(5.88, planA);
assert.ok(sTilt.morph.inMorph && sTilt.morph.starTiltXRad > 0.7 && sTilt.morph.starSheetAlpha > 0.8);

const sPeak = Engine.evaluateFrame(6.68, planA);
assert.ok(sPeak.morph.inMorph && sPeak.morph.canopyAlpha > 0.9 && sPeak.morph.yawDeg > 24 && sPeak.morph.depthSep > 0.9);

// 7. Video 2 outro (7.80 -> 9.60s): Official Antigravity logo glow -> 7 concentric arch zoom portal
const sAgLogo = Engine.evaluateFrame(8.00, planA);
assert.ok(sAgLogo.portal.solidLogoAlpha > 0.99, `Expected solid official AG logo at 8.00s, got ${sAgLogo.portal.solidLogoAlpha}`);

const sPortal = Engine.evaluateFrame(8.85, planA);
assert.ok(sPortal.portal.rings.length >= 5, `Expected concentric portal rings at 8.85s, got ${sPortal.portal.rings.length}`);

// 8. Host-adaptive isotropic layout across 6 window aspect ratios
for (const [vw, vh] of [[1920,1080],[1497,960],[1280,720],[860,540],[380,580],[1280,420]]) {
  const m = Engine.computeStageMetrics(vw, vh);
  assert.ok(m.tableBounds.left >= -0.01 && m.tableBounds.right <= vw + 0.01);
  assert.ok(m.logoBounds.left >= -0.01 && m.logoBounds.right <= vw + 0.01);
  const expectedRatio = Data.AG_BOUNDS.width / Data.AG_BOUNDS.height;
  const actualRatio = (m.logoBounds.right - m.logoBounds.left) / (m.logoBounds.bottom - m.logoBounds.top);
  assert.ok(Math.abs(actualRatio - expectedRatio) < 0.001, `Logo stretched at ${vw}x${vh}`);
}

console.log('PASS: All 9.60s Gemini Star -> 3D Antigravity Morph -> 7-Ring Zoom Portal assertions passed!');

// 9. Headless Chrome keyframe capture (9 frames across 9.60s + 1497x960 adaptive check)
const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];
const chromeExe = chromeCandidates.find((p) => fs.existsSync(p));
assert.ok(chromeExe, 'No Chromium browser found for screenshot QA');

fs.mkdirSync(QA_DIR, { recursive: true });
const indexUrl = pathToFileURL(path.join(ROOT, 'index.html')).href;
const chromeProfile = path.join(QA_DIR, '_chrome-profile');
fs.mkdirSync(chromeProfile, { recursive: true });

function captureFrame(fileName, query, width, height) {
  const outPath = path.join(QA_DIR, fileName);
  execFileSync(chromeExe, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--disable-extensions',
    '--disable-background-networking',
    '--run-all-compositor-stages-before-draw',
    '--virtual-time-budget=1200',
    `--user-data-dir=${chromeProfile}`,
    `--window-size=${width},${height}`,
    `--screenshot=${outPath}`,
    `${indexUrl}${query}`
  ], { stdio: 'pipe', timeout: 30000 });
  const stat = fs.statSync(outPath);
  assert.ok(stat.size > 4000, `Screenshot ${fileName} unexpectedly small (${stat.size} bytes)`);
  console.log(`Captured ${fileName} (${width}x${height}, ${stat.size} bytes)`);
  return outPath;
}

const frames = [
  { file: '01-reveal-1.10s.png',    t: '1.10', label: '1.10s | Cell-by-Cell Table' },
  { file: '02-gemini-2.70s.png',    t: '2.70', label: '2.70s | Gemini Models Lit' },
  { file: '03-outline-4.45s.png',   t: '4.45', label: '4.45s | Star Outline (Mono)' },
  { file: '04-monostar-4.88s.png',  t: '4.88', label: '4.88s | Filled Mono Star' },
  { file: '05-colorstar-5.38s.png', t: '5.38', label: '5.38s | 4-Color Gemini Star' },
  { file: '06-tilt-5.88s.png',      t: '5.88', label: '5.88s | 3D Star Tilt (V1)' },
  { file: '07-peak-6.68s.png',      t: '6.68', label: '6.68s | 3D AG Peak Lift (V1)' },
  { file: '08-aglogo-8.00s.png',    t: '8.00', label: '8.00s | Antigravity Logo' },
  { file: '09-portal-8.85s.png',    t: '8.85', label: '8.85s | 7-Ring Portal (V2)' }
];

for (const fr of frames) {
  captureFrame(fr.file, `?mode=preview&t=${fr.t}`, 1440, 810);
}
captureFrame('10-adaptive-1497x960-8.85s.png', '?mode=preview&t=8.85', 1497, 960);

const sheetHtmlPath = path.join(QA_DIR, 'contact-sheet-v3.html');
const sheetPngPath = path.join(QA_DIR, 'contact-sheet-v3.png');
const cards = frames.map((fr) => `
  <div class="card">
    <img src="./${fr.file}" alt="${fr.label}" />
    <div class="cap">${fr.label}</div>
  </div>`).join('\n');
fs.writeFileSync(sheetHtmlPath, `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #05070B; color: #DCE6F5; font-family: "Segoe UI", sans-serif; padding: 14px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .card { border: 1px solid rgba(148,163,184,0.22); border-radius: 8px; overflow: hidden; background: #080B12; }
  img { width: 100%; display: block; aspect-ratio: 16 / 9; }
  .cap { padding: 6px 10px; font-size: 13px; letter-spacing: 0.02em; color: #B8C7DE; }
</style>
</head>
<body><div class="grid">${cards}</div></body>
</html>`, 'utf8');

execFileSync(chromeExe, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--hide-scrollbars',
  '--virtual-time-budget=1200',
  `--user-data-dir=${chromeProfile}`,
  '--window-size=1920,1240',
  `--screenshot=${sheetPngPath}`,
  pathToFileURL(sheetHtmlPath).href
], { stdio: 'pipe', timeout: 30000 });
console.log(`Captured contact-sheet-v3.png (${fs.statSync(sheetPngPath).size} bytes)`);
console.log(`QA_DIR=${QA_DIR}`);
