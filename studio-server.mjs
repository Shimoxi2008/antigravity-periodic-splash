#!/usr/bin/env node
/**
 * Zero-dependency local studio server for Antigravity Periodic Splash.
 * Serves studio.html / index.html and persists edits to splash-config.js.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCachedModels, syncModels, acknowledgeNewModels } from './model-sync.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(ROOT, 'splash-config.js');
const PORT = Number(process.env.PORT) || 4193;

const DEFAULTS = {
  sound: false,
  speed: 1,
  allowSkip: true,
  logoFinish: 'official',
  holdDuration: 0.15,
  autoDetectModels: true,
  modelScope: 'all',
  modelSyncIntervalHours: 6,
  highlightNewModels: true,
  newModelHighlightDays: 7,
  customModelZ: []
};

function parseValidZList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 1 && n <= 118 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

function normalize(input) {
  const src = input && typeof input === 'object' ? input : {};
  const spd = Number(src.speed);
  const hold = Number(src.holdDuration);
  const syncHrs = Number(src.modelSyncIntervalHours);
  const hlDays = Number(src.newModelHighlightDays);
  const scope = (src.modelScope === 'account' || src.modelScope === 'manual') ? src.modelScope : 'all';
  return {
    sound: src.sound === true || src.sound === 'true' || src.sound === 1 || src.sound === '1',
    speed: Number.isFinite(spd) ? Math.round(Math.min(2.0, Math.max(0.5, spd)) * 20) / 20 : DEFAULTS.speed,
    allowSkip: src.allowSkip === undefined ? DEFAULTS.allowSkip : !!src.allowSkip,
    logoFinish: src.logoFinish === 'gemini' ? 'gemini' : 'official',
    holdDuration: Number.isFinite(hold) ? Math.round(Math.min(2.0, Math.max(0, hold)) * 20) / 20 : DEFAULTS.holdDuration,
    autoDetectModels: src.autoDetectModels === undefined ? DEFAULTS.autoDetectModels : !!src.autoDetectModels,
    modelScope: scope,
    modelSyncIntervalHours: Number.isFinite(syncHrs) ? Math.min(168, Math.max(0, syncHrs)) : DEFAULTS.modelSyncIntervalHours,
    highlightNewModels: src.highlightNewModels === undefined ? DEFAULTS.highlightNewModels : !!src.highlightNewModels,
    newModelHighlightDays: Number.isFinite(hlDays) ? Math.min(30, Math.max(1, Math.round(hlDays))) : DEFAULTS.newModelHighlightDays,
    customModelZ: parseValidZList(src.customModelZ)
  };
}

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const m = raw.match(/window\.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG\s*=\s*(\{[\s\S]*?\})\s*;?/);
    if (!m) return { ...DEFAULTS };
    const parsed = Function('"use strict"; return (' + m[1] + ')')();
    return normalize(parsed);
  } catch {
    return { ...DEFAULTS };
  }
}

function writeConfig(cfg) {
  const clean = normalize(cfg);
  const content = [
    '// Default configuration for Antigravity Periodic Splash.',
    '// Saved via Antigravity Periodic Splash Studio.',
    'window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = ' + JSON.stringify(clean, null, 2) + ';',
    ''
  ].join('\n');
  const tmp = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, CONFIG_PATH);
  return clean;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/api/config') {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, config: readConfig(), defaults: DEFAULTS, file: CONFIG_PATH }));
      return;
    }
    if (req.method === 'POST') {
      let raw = '';
      req.on('data', (c) => { raw += c; if (raw.length > 32768) req.destroy(); });
      req.on('end', () => {
        try {
          const payload = raw ? JSON.parse(raw) : {};
          const saved = payload.action === 'reset'
            ? writeConfig(DEFAULTS)
            : writeConfig({ ...readConfig(), ...(payload.patch || payload) });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, config: saved, defaults: DEFAULTS, file: CONFIG_PATH }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: String(err.message || err) }));
        }
      });
      return;
    }
  }

  if (urlPath === '/api/models' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, models: readCachedModels(ROOT) }));
    return;
  }

  if (urlPath === '/api/models/sync' && req.method === 'POST') {
    const cfg = readConfig();
    syncModels({
      rootDir: ROOT,
      scope: cfg.modelScope === 'account' ? 'account' : 'all',
      force: true
    }).then((models) => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, models }));
    }).catch((err) => {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
    });
    return;
  }

  if (urlPath === '/api/models/ack-new' && req.method === 'POST') {
    try {
      const models = acknowledgeNewModels(ROOT);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, models }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
    }
    return;
  }

  const rel = urlPath === '/' ? 'studio.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, rel);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Antigravity Periodic Splash Studio: http://127.0.0.1:${PORT}/studio.html`);
});
