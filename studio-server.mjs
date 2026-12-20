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
  readSplashConfig
} from './model-sync.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ROOT_REAL = fs.realpathSync(ROOT);
const CONFIG_PATH = path.join(ROOT, 'splash-config.js');
const rawPort = Number(process.env.PORT);
const PORT = (Number.isInteger(rawPort) && rawPort >= 0 && rawPort <= 65535) ? rawPort : 4193;
const STUDIO_HEADER = 'x-splash-studio';
const MAX_BODY_BYTES = 32768;
const HTML_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
  "form-action 'none'"
].join('; ');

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
  return normalize(readSplashConfig(ROOT));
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

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'no-referrer',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function activeListenPort() {
  const addr = server.address();
  return (addr && typeof addr === 'object') ? addr.port : PORT;
}

function allowedHost(hostHeader, activePort) {
  const value = String(hostHeader || '').trim().toLowerCase();
  return value === `127.0.0.1:${activePort}`
    || value === `localhost:${activePort}`
    || value === `[::1]:${activePort}`;
}

function allowedOrigin(originHeader, activePort) {
  if (!originHeader) return true;
  try {
    const origin = new URL(String(originHeader));
    return origin.protocol === 'http:' && Number(origin.port || 80) === activePort
      && (origin.hostname === '127.0.0.1' || origin.hostname === 'localhost' || origin.hostname === '[::1]');
  } catch {
    return false;
  }
}

function authorizedApiRequest(req, activePort) {
  if (!allowedHost(req.headers.host, activePort)) return false;
  if (req.headers[STUDIO_HEADER] !== '1') return false;
  if (!allowedOrigin(req.headers.origin, activePort)) return false;
  if (!allowedOrigin(req.headers.referer, activePort)) return false;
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

function handleApi(req, res, urlPath, activePort) {
  if (!authorizedApiRequest(req, activePort)) {
    sendJson(res, 403, { ok: false, error: 'studio origin/header check failed' });
    return;
  }
  if (urlPath === '/api/config') {
    if (req.method === 'GET') {
      sendJson(res, 200, { ok: true, config: readConfig(), defaults: DEFAULTS });
      return;
    }
    if (req.method === 'POST') {
      const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (type !== 'application/json') {
        sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
        return;
      }
      const contentLen = Number(req.headers['content-length'] || 0);
      if (Number.isFinite(contentLen) && contentLen > MAX_BODY_BYTES) {
        sendJson(res, 413, { ok: false, error: 'request body too large' }, { Connection: 'close' });
        req.pause();
        res.once('finish', () => req.destroy());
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
        if (tooLarge) { sendJson(res, 413, { ok: false, error: 'request body too large' }, { Connection: 'close' }); return; }
        try {
          const payload = raw ? JSON.parse(raw) : {};
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            sendJson(res, 400, { ok: false, error: 'expected JSON object' });
            return;
          }
          const patch = (payload.patch && typeof payload.patch === 'object' && !Array.isArray(payload.patch))
            ? payload.patch
            : payload;
          const saved = payload.action === 'reset'
            ? writeConfig(DEFAULTS)
            : writeConfig({ ...readConfig(), ...patch });
          sendJson(res, 200, { ok: true, config: saved, defaults: DEFAULTS });
        } catch {
          sendJson(res, 400, { ok: false, error: 'invalid JSON payload' });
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
    req.resume();
    const cfg = readConfig();
    if (cfg.modelScope === 'manual') {
      sendJson(res, 200, { ok: true, models: readCachedModels(ROOT), skipped: 'manual' });
      return;
    }
    syncModelsSingleFlight(ROOT, cfg.modelScope === 'account' ? 'account' : 'all')
      .then((models) => sendJson(res, 200, { ok: true, models }))
      .catch(() => sendJson(res, 500, { ok: false, error: 'model sync failed' }));
    return;
  }

  if (urlPath === '/api/models/ack-new' && req.method === 'POST') {
    req.resume();
    try { sendJson(res, 200, { ok: true, models: acknowledgeNewModels(ROOT) }); }
    catch { sendJson(res, 500, { ok: false, error: 'failed to acknowledge new models' }); }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'unknown studio endpoint' });
}

function handleStatic(req, res, urlPath) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'X-Content-Type-Options': 'nosniff' });
    res.end('Method not allowed');
    return;
  }
  if (urlPath.includes('\0') || urlPath.includes('\\') || urlPath.includes('..')) {
    res.writeHead(400, { 'X-Content-Type-Options': 'nosniff' });
    res.end('Bad request');
    return;
  }
  const rel = urlPath === '/' ? 'studio.html' : urlPath.replace(/^\/+/, '');
  if (!STATIC_FILES.has(rel)) {
    res.writeHead(404, { 'X-Content-Type-Options': 'nosniff' });
    res.end('Not found');
    return;
  }
  const filePath = path.join(ROOT_REAL, ...rel.split('/'));
  let realPath;
  try {
    realPath = fs.realpathSync(filePath);
  } catch {
    res.writeHead(404, { 'X-Content-Type-Options': 'nosniff' });
    res.end('Not found');
    return;
  }
  const insideRoot = process.platform === 'win32'
    ? realPath.toLowerCase().startsWith(ROOT_REAL.toLowerCase() + path.sep)
    : realPath.startsWith(ROOT_REAL + path.sep);
  if (!insideRoot) {
    res.writeHead(403, { 'X-Content-Type-Options': 'nosniff' });
    res.end('Forbidden');
    return;
  }
  fs.readFile(realPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'X-Content-Type-Options': 'nosniff' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(realPath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'no-referrer'
    };
    if (ext === '.html') headers['Content-Security-Policy'] = HTML_CSP;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  try {
    const activePort = activeListenPort();
    if (!allowedHost(req.headers.host, activePort)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Loopback Host required');
      return;
    }
    let urlPath;
    try {
      const rawTarget = (req.url || '/').split('?')[0];
      if (rawTarget.includes('\0')) throw new Error('NUL in request target');
      urlPath = decodeURIComponent(rawTarget);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Malformed request path');
      return;
    }
    if (urlPath.startsWith('/api/')) {
      handleApi(req, res, urlPath, activePort);
      return;
    }
    handleStatic(req, res, urlPath);
  } catch {
    if (!res.headersSent) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Bad request');
    } else {
      try { res.end(); } catch {}
    }
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Antigravity Periodic Splash Studio: http://127.0.0.1:${activeListenPort()}/studio.html`);
});
