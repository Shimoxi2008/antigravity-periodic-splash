#!/usr/bin/env node
/**
 * Zero-dependency local studio server for Antigravity Periodic Splash.
 * Serves only the preview UI assets and persists normalized config edits.
 *
 * Local HTTP is not an authentication boundary by itself: every API request
 * requires the custom studio header (cross-origin pages need a CORS preflight),
 * Host must be a loopback name for this port, and write requests validate Origin.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readCachedModels,
  syncModels,
  acknowledgeNewModels,
  atomicWriteText,
  extractAssignedObject
} from './model-sync.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(ROOT, 'splash-config.js');
const PORT = Number(process.env.PORT) || 4193;
const STUDIO_HEADER = 'x-splash-studio';
const MAX_BODY_BYTES = 32768;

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

const STATIC_FILES = new Set([
  'studio.html',
  'index.html',
  'splash-config.js',
  'detected-models.js',
  'periodic-data.js',
  'splash-engine.js',
  'assets/logo.svg'
]);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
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
  const boolOr = (value, fallback) => value === undefined ? fallback : (value === true || value === 'true' || value === 1 || value === '1');
  return {
    sound: boolOr(src.sound, DEFAULTS.sound),
    speed: Number.isFinite(spd) ? Math.round(Math.min(2.0, Math.max(0.5, spd)) * 20) / 20 : DEFAULTS.speed,
    allowSkip: boolOr(src.allowSkip, DEFAULTS.allowSkip),
    logoFinish: src.logoFinish === 'gemini' ? 'gemini' : 'official',
    holdDuration: Number.isFinite(hold) ? Math.round(Math.min(2.0, Math.max(0, hold)) * 20) / 20 : DEFAULTS.holdDuration,
    autoDetectModels: boolOr(src.autoDetectModels, DEFAULTS.autoDetectModels),
    modelScope: scope,
    modelSyncIntervalHours: Number.isFinite(syncHrs) ? Math.min(168, Math.max(0, syncHrs)) : DEFAULTS.modelSyncIntervalHours,
    highlightNewModels: boolOr(src.highlightNewModels, DEFAULTS.highlightNewModels),
    newModelHighlightDays: Number.isFinite(hlDays) ? Math.min(30, Math.max(1, Math.round(hlDays))) : DEFAULTS.newModelHighlightDays,
    customModelZ: parseValidZList(src.customModelZ).slice(0, 24)
  };
}

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const literal = extractAssignedObject(raw, 'ANTIGRAVITY_PERIODIC_SPLASH_CONFIG');
    if (!literal) return { ...DEFAULTS };
    const parsed = Function('"use strict"; return (' + literal + ')')();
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
  atomicWriteText(CONFIG_PATH, content);
  return clean;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function allowedHost(hostHeader) {
  const value = String(hostHeader || '').toLowerCase();
  return value === `127.0.0.1:${PORT}` || value === `localhost:${PORT}`;
}

function allowedOrigin(originHeader) {
  if (!originHeader) return true;
  try {
    const origin = new URL(String(originHeader));
    return origin.protocol === 'http:' && Number(origin.port || 80) === PORT
      && (origin.hostname === '127.0.0.1' || origin.hostname === 'localhost');
  } catch {
    return false;
  }
}

function authorizedApiRequest(req) {
  if (!allowedHost(req.headers.host)) return false;
  if (req.headers[STUDIO_HEADER] !== '1') return false;
  if (!allowedOrigin(req.headers.origin)) return false;
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

let modelSyncFlight = null;
function syncModelsSingleFlight(rootDir, scope) {
  if (!modelSyncFlight) {
    modelSyncFlight = syncModels({ rootDir, scope, force: true }).finally(() => { modelSyncFlight = null; });
  }
  return modelSyncFlight;
}

function handleApi(req, res, urlPath) {
  if (!authorizedApiRequest(req)) {
    sendJson(res, 403, { ok: false, error: 'studio origin/header check failed' });
    return;
  }
  if (urlPath === '/api/config') {
    if (req.method === 'GET') {
      sendJson(res, 200, { ok: true, config: readConfig(), defaults: DEFAULTS, file: CONFIG_PATH });
      return;
    }
    if (req.method === 'POST') {
      const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (type !== 'application/json') {
        sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
        return;
      }
      let raw = '';
      let bytes = 0;
      let tooLarge = false;
      req.on('data', (chunk) => {
        if (tooLarge) return;
        bytes += chunk.length;
        if (bytes > MAX_BODY_BYTES) { tooLarge = true; raw = ''; return; }
        raw += chunk.toString('utf8');
      });
      req.on('end', () => {
        if (tooLarge) { sendJson(res, 413, { ok: false, error: 'request body too large' }); return; }
        try {
          const payload = raw ? JSON.parse(raw) : {};
          const saved = payload.action === 'reset'
            ? writeConfig(DEFAULTS)
            : writeConfig({ ...readConfig(), ...(payload.patch || payload) });
          sendJson(res, 200, { ok: true, config: saved, defaults: DEFAULTS, file: CONFIG_PATH });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: String(err && err.message ? err.message : err) });
        }
      });
      req.on('error', () => { if (!res.headersSent) sendJson(res, 400, { ok: false, error: 'request body interrupted' }); });
      return;
    }
    sendJson(res, 405, { ok: false, error: 'method not allowed' });
    return;
  }

  if (urlPath === '/api/models' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, models: readCachedModels(ROOT) });
    return;
  }

  if (urlPath === '/api/models/sync' && req.method === 'POST') {
    const cfg = readConfig();
    if (cfg.modelScope === 'manual') {
      sendJson(res, 200, { ok: true, models: readCachedModels(ROOT), skipped: 'manual' });
      return;
    }
    syncModelsSingleFlight(ROOT, cfg.modelScope === 'account' ? 'account' : 'all')
      .then((models) => sendJson(res, 200, { ok: true, models }))
      .catch((err) => sendJson(res, 500, { ok: false, error: String(err && err.message ? err.message : err) }));
    return;
  }

  if (urlPath === '/api/models/ack-new' && req.method === 'POST') {
    try { sendJson(res, 200, { ok: true, models: acknowledgeNewModels(ROOT) }); }
    catch (err) { sendJson(res, 500, { ok: false, error: String(err && err.message ? err.message : err) }); }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'unknown studio endpoint' });
}

function handleStatic(req, res, urlPath) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method not allowed');
    return;
  }
  if (urlPath.includes('\0') || urlPath.includes('\\') || urlPath.includes('..')) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const rel = urlPath === '/' ? 'studio.html' : urlPath.replace(/^\/+/, '');
  if (!STATIC_FILES.has(rel)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const filePath = path.join(ROOT, ...rel.split('/'));
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  try {
    if (!allowedHost(req.headers.host)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Loopback Host required');
      return;
    }
    let urlPath;
    try {
      const rawTarget = (req.url || '/').split('?')[0];
      if (rawTarget.includes('\0')) throw new Error('NUL in request target');
      urlPath = decodeURIComponent(rawTarget);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Malformed request path');
      return;
    }
    if (urlPath.startsWith('/api/')) {
      handleApi(req, res, urlPath);
      return;
    }
    handleStatic(req, res, urlPath);
  } catch (err) {
    if (!res.headersSent) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
    } else {
      try { res.end(); } catch {}
    }
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Antigravity Periodic Splash Studio: http://127.0.0.1:${PORT}/studio.html`);
});
