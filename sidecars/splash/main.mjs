#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  evaluateLaunchDecision,
  parseSplashConfig,
  resolveStatePaths,
} from './decision.mjs';

const SIDECAR_DIR = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(SIDECAR_DIR, '..', '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'splash-config.js');
const HTML_PATH = path.join(PLUGIN_ROOT, 'index.html');
const LAUNCHER_PS1 = path.join(PLUGIN_ROOT, 'launch-antigravity.ps1');
const DETECT_HOST_PS1 = path.join(SIDECAR_DIR, 'detect-host.ps1');

const { stateDir, stateFile, pidFile } = resolveStatePaths();
let activeChild = null;
let keepAliveTimer = null;
let shuttingDown = false;

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function computeHardTimeoutMs(config) {
  const totalSec = (9.60 + (config.holdDuration || 0.15)) / (config.speed || 1);
  return Math.max(16000, Math.ceil(totalSec + 8.0) * 1000);
}

function detectAntigravityHostWin32() {
  try {
    const out = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        DETECT_HOST_PS1,
      ],
      {
        encoding: 'utf8',
        timeout: 5000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    ).trim();
    const lines = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return { running: false };
    const parsed = JSON.parse(lines[lines.length - 1]);
    if (!parsed || !parsed.running || !parsed.pid) return { running: false };
    return {
      running: true,
      pid: Number(parsed.pid),
      startUtcMs: Number(parsed.startUtcMs) || 0,
      ageSec: Number.isFinite(Number(parsed.ageSec)) ? Number(parsed.ageSec) : 0,
      hasWindow: Boolean(parsed.hasWindow),
    };
  } catch {
    return { running: false };
  }
}

function detectAntigravityHostPosix() {
  try {
    const out = execFileSync(
      'ps',
      ['-eo', 'pid=,lstart=,args='],
      { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const candidates = [];
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      // Format: <pid> <Dow> <Mon> <DD> <HH:MM:SS> <YYYY> <args...>
      const m = line.match(/^(\d+)\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.+)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const startMs = Date.parse(m[2]);
      const args = m[3];
      if (!pid || pid === process.pid) continue;
      if (!/antigravity/i.test(args)) continue;
      if (/language_server|Helper|periodic-splash|splash/i.test(args)) continue;
      if (/--type=/i.test(args)) continue;
      candidates.push({
        pid,
        startUtcMs: Number.isFinite(startMs) ? startMs : 0,
      });
    }
    if (!candidates.length) return { running: false };
    candidates.sort((a, b) => (a.startUtcMs - b.startUtcMs) || (a.pid - b.pid));
    const main = candidates[0];
    const ageSec = main.startUtcMs > 0
      ? Math.round(Math.max(0, (Date.now() - main.startUtcMs) / 1000) * 100) / 100
      : 0;
    return {
      running: true,
      pid: main.pid,
      startUtcMs: main.startUtcMs,
      ageSec,
      hasWindow: true,
    };
  } catch {
    return { running: false };
  }
}

function detectAntigravityHost() {
  return process.platform === 'win32'
    ? detectAntigravityHostWin32()
    : detectAntigravityHostPosix();
}

function findPosixBrowser() {
  const candidates = process.platform === 'darwin'
    ? [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
      ]
    : [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/microsoft-edge',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
      ];
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

function launchSplashOverlay(config) {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const args = [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-WindowStyle',
        'Hidden',
        '-File',
        LAUNCHER_PS1,
        '-OverlayOnly',
      ];
      if (config.sound) args.push('-Sound');
      const child = spawn('powershell.exe', args, {
        stdio: 'ignore',
        windowsHide: true,
      });
      activeChild = child;
      const done = (code) => {
        if (activeChild === child) activeChild = null;
        resolve({ ok: code === 0, code });
      };
      child.once('error', (err) => {
        console.error(`[periodic-splash] failed to launch overlay: ${err.message}`);
        done(1);
      });
      child.once('exit', (code) => done(code ?? 0));
      return;
    }

    if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
      console.log('[periodic-splash] skipped: no DISPLAY or WAYLAND_DISPLAY');
      resolve({ ok: false, reason: 'no-display' });
      return;
    }
    const browser = findPosixBrowser();
    if (!browser || !fs.existsSync(HTML_PATH)) {
      console.log('[periodic-splash] skipped: Chromium browser or index.html missing');
      resolve({ ok: false, reason: 'missing-browser' });
      return;
    }

    fs.mkdirSync(stateDir, { recursive: true });
    let uri = `${pathToFileURL(HTML_PATH).href}?mode=splash`;
    if (config.sound) uri += '&sound=1';
    const child = spawn(
      browser,
      [
        `--app=${uri}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-sync',
        '--disable-background-networking',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--autoplay-policy=no-user-gesture-required',
        '--force-dark-mode',
        `--user-data-dir=${stateDir}`,
      ],
      { stdio: 'ignore' },
    );
    activeChild = child;
    try {
      fs.writeFileSync(pidFile, String(child.pid), 'utf8');
    } catch {}

    const timer = setTimeout(() => {
      if (activeChild === child) {
        try { child.kill('SIGTERM'); } catch {}
      }
    }, computeHardTimeoutMs(config));

    const finish = (code) => {
      clearTimeout(timer);
      if (activeChild === child) activeChild = null;
      try {
        if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
      } catch {}
      resolve({ ok: code === 0, code });
    };
    child.once('error', (err) => {
      console.error(`[periodic-splash] failed to launch browser: ${err.message}`);
      finish(1);
    });
    child.once('exit', (code) => finish(code ?? 0));
  });
}

function cleanupChild() {
  if (!activeChild) return;
  const child = activeChild;
  activeChild = null;
  try {
    child.kill('SIGTERM');
  } catch {}
}

function setupShutdownHandlers() {
  const onSignal = (sig) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[periodic-splash] shutting down (${sig})`);
    cleanupChild();
    if (keepAliveTimer) clearInterval(keepAliveTimer);
    process.exit(0);
  };
  process.on('SIGTERM', () => onSignal('SIGTERM'));
  process.on('SIGINT', () => onSignal('SIGINT'));
  process.on('SIGHUP', () => onSignal('SIGHUP'));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  const args = new Set(process.argv.slice(2));
  const config = parseSplashConfig(CONFIG_PATH);

  if (args.has('--status')) {
    const host = detectAntigravityHost();
    const state = readJsonSafe(stateFile);
    const decision = evaluateLaunchDecision({ config, host, state, nowMs: Date.now() });
    console.log(JSON.stringify({
      pluginRoot: PLUGIN_ROOT,
      platform: process.platform,
      stateFile,
      config,
      host,
      state,
      decision,
    }, null, 2));
    return;
  }

  if (args.has('--dry-run')) {
    const host = detectAntigravityHost();
    const state = readJsonSafe(stateFile);
    const decision = evaluateLaunchDecision({ config, host, state, nowMs: Date.now() });
    console.log(JSON.stringify({ decision, host, config }, null, 2));
    return;
  }

  setupShutdownHandlers();

  if (args.has('--play-now')) {
    console.log('[periodic-splash] playing splash overlay now');
    await launchSplashOverlay(config);
    return;
  }

  // Default daemon mode (invoked automatically by Antigravity sidecar host)
  let host = detectAntigravityHost();
  if (!host.running) {
    await sleep(800);
    host = detectAntigravityHost();
  }
  const state = readJsonSafe(stateFile);
  const nowMs = Date.now();
  const decision = evaluateLaunchDecision({ config, host, state, nowMs });

  console.log(
    `[periodic-splash] decision=${decision.reason} shouldPlay=${decision.shouldPlay} hostPid=${host.pid || 0} ageSec=${host.ageSec ?? -1}`,
  );

  if (decision.shouldPlay) {
    try {
      writeJsonAtomic(stateFile, {
        lastHostKey: decision.hostKey,
        lastPlayedAtMs: nowMs,
        lastSource: 'sidecar',
      });
    } catch (err) {
      console.error(`[periodic-splash] failed to persist state: ${err.message}`);
    }
    const res = await launchSplashOverlay(config);
    console.log(`[periodic-splash] overlay finished ok=${Boolean(res.ok)} code=${res.code ?? -1}`);
  } else if (decision.shouldRecordHostKey) {
    try {
      writeJsonAtomic(stateFile, {
        lastHostKey: decision.hostKey,
        lastPlayedAtMs: state && Number.isFinite(state.lastPlayedAtMs) ? state.lastPlayedAtMs : 0,
        lastSource: state && typeof state.lastSource === 'string' ? state.lastSource : 'sidecar',
      });
    } catch (err) {
      console.error(`[periodic-splash] failed to update host key: ${err.message}`);
    }
  }

  // Stay alive quietly (0% CPU) so restart_policy: "always" does not restart-loop
  keepAliveTimer = setInterval(() => {}, 60000);
}

run().catch((err) => {
  console.error(`[periodic-splash] fatal: ${err && err.stack ? err.stack : err}`);
  keepAliveTimer = setInterval(() => {}, 60000);
});
