#!/usr/bin/env node
/**
 * Zero-dependency Google Antigravity element-model discovery & cache updater.
 * Reads official sources (local `agy models` CLI + antigravity.google docs/releases API),
 * maps Gemini element codenames onto the 118 IUPAC elements in periodic-data.js,
 * and atomically writes `detected-models.js` for zero-latency splash startup.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const Data = require(path.join(__dirname, 'periodic-data.js'));

const MODELS_DOC_URL = 'https://antigravity.google/docs/models.md';
const RELEASES_API_URL = 'https://antigravity.google/api/releases.json';
const ALLOWED_FETCH_ORIGIN = 'https://antigravity.google';
const MAX_FETCH_BYTES = 2 * 1024 * 1024;
const BASELINE_Z = [1, 2, 6, 10];
const BASELINE_STAMP = '2026-01-01T00:00:00.000Z';
const CACHE_FILE = 'detected-models.js';
const CONFIG_FILE = 'splash-config.js';
const LOCK_FILE = '.detected-models.lock';
const MS_PER_HOUR = 3600 * 1000;
const MS_PER_DAY = 86400 * 1000;
let tempSequence = 0;

function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
  catch { /* best effort on runtimes without SharedArrayBuffer */ }
}

// Extract one balanced object literal without assuming anything about nested braces.
// This works for both the compact JS cache wrapper and pretty-printed JSON.
export function extractAssignedObject(source, globalName) {
  if (typeof source !== 'string') return null;
  const escapedName = globalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp('(?:window|globalThis)\\.' + escapedName + '\\s*=\\s*').exec(source);
  if (!match) return null;
  let i = match.index + match[0].length;
  while (i < source.length && /\s/.test(source[i])) i++;
  if (source[i] !== '{') return null;
  const start = i;
  let depth = 0, quote = null, escaped = false;
  for (; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
      if (depth < 0) return null;
    }
  }
  return null;
}

export function atomicWriteText(file, content) {
  const tmp = `${file}.${process.pid}.${Date.now()}.${++tempSequence}.tmp`;
  let fd;
  try {
    fd = fs.openSync(tmp, 'w');
    fs.writeFileSync(fd, content, 'utf8');
    try { fs.fsyncSync(fd); } catch { /* best effort */ }
    fs.closeSync(fd);
    fd = undefined;
    for (let attempt = 0; ; attempt++) {
      try { fs.renameSync(tmp, file); break; }
      catch (err) {
        if (!err || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code) || attempt >= 4) throw err;
        sleepSync(25 * (attempt + 1));
      }
    }
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch {} }
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
  }
}

function withCacheLock(rootDir, operation) {
  const lockPath = path.join(rootDir, LOCK_FILE);
  const deadline = Date.now() + 4000;
  let fd;
  for (;;) {
    try {
      fd = fs.openSync(lockPath, 'wx');
      try { fs.writeFileSync(fd, String(process.pid), 'utf8'); } catch {}
      break;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      try {
        const stat = fs.statSync(lockPath);
        if (Date.now() - stat.mtimeMs > 30000) { fs.unlinkSync(lockPath); continue; }
      } catch (statErr) { if (statErr && statErr.code === 'ENOENT') continue; }
      if (Date.now() >= deadline) throw new Error('Timed out waiting for the model cache lock');
      sleepSync(20);
    }
  }
  try { return operation(); }
  finally {
    try { if (fd !== undefined) fs.closeSync(fd); } catch {}
    try { fs.unlinkSync(lockPath); } catch {}
  }
}

function uniqueSortedZ(list) {
  const set = new Set();
  if (Array.isArray(list)) {
    for (const raw of list) {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 1 && n <= 118) set.add(n);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function matchElementTokensInSlug(slug, outSet) {
  if (!slug || typeof slug !== 'string') return;
  const parts = slug.toLowerCase().split(/[^a-z]+/);
  for (const token of parts) {
    if (!token) continue;
    const el = Data.findElementByName(token);
    if (el) outSet.add(el.z);
  }
}

export function extractGeminiElementsFromCli(stdout) {
  const found = new Set();
  if (!stdout || typeof stdout !== 'string') return [];
  const lines = stdout.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const cols = line.split('\t');
    const idCol = (cols[0] || '').trim();
    const displayCol = (cols[1] || '').trim();

    if (/^gemini-[a-z0-9-]+$/i.test(idCol)) {
      matchElementTokensInSlug(idCol.slice('gemini-'.length), found);
    }
    if (/\bgemini\b/i.test(displayCol)) {
      const dispRe = /\bGemini(?:\s+\d+(?:\.\d+)*)?\s+([A-Z][a-z]{2,})\b/g;
      let m;
      while ((m = dispRe.exec(displayCol)) !== null) {
        const el = Data.findElementByName(m[1]);
        if (el) found.add(el.z);
      }
    }
  }
  return Array.from(found).sort((a, b) => a - b);
}

export function extractGeminiElementsFromDocs(markdown) {
  const found = new Set();
  if (!markdown || typeof markdown !== 'string') return [];

  // Strict structured patterns only (avoids matching common words in lowercase prose)
  const patterns = [
    /\[\s*Gemini(?:\s+\d+(?:\.\d+)*)?\s+([A-Z][a-z]{2,})\s*\]\(/g,
    /\*\*\s*Gemini(?:\s+\d+(?:\.\d+)*)?\s+([A-Z][a-z]{2,})\s*\*\*/g,
    /\/blog\/gemini-([a-z0-9-]+)(?=[)"'\s/#?]|$)/gi,
    /--model\s+gemini-([a-z0-9-]+)/gi
  ];

  for (let pi = 0; pi < patterns.length; pi++) {
    const re = patterns[pi];
    let m;
    while ((m = re.exec(markdown)) !== null) {
      if (pi <= 1) {
        const el = Data.findElementByName(m[1]);
        if (el) found.add(el.z);
      } else {
        matchElementTokensInSlug(m[1], found);
      }
    }
  }
  return Array.from(found).sort((a, b) => a - b);
}

export function extractGeminiElementsFromReleases(jsonObj) {
  const found = new Set();
  if (!jsonObj || typeof jsonObj !== 'object') return [];

  const versions = [];
  if (jsonObj.latest && jsonObj.latest.models && typeof jsonObj.latest.models.version === 'string') {
    versions.push(jsonObj.latest.models.version);
  }
  if (Array.isArray(jsonObj.releases)) {
    for (const rel of jsonObj.releases) {
      if (rel && rel.product === 'models' && typeof rel.version === 'string') {
        versions.push(rel.version);
      }
    }
  }

  for (const ver of versions) {
    const trimmed = ver.trim();
    const m = trimmed.match(/^gemini-([a-z0-9-]+)$/i);
    if (m) {
      matchElementTokensInSlug(m[1], found);
    }
  }
  return Array.from(found).sort((a, b) => a - b);
}

export function buildBaselineCache(scope = 'all') {
  const safeScope = scope === 'account' ? 'account' : 'all';
  const firstSeenByZ = {};
  for (const z of BASELINE_Z) firstSeenByZ[String(z)] = BASELINE_STAMP;
  const models = BASELINE_Z.map((z) => {
    const el = Data.getElementByZ(z);
    return { z: el.z, sym: el.sym, name: el.name, label: `Gemini ${el.name}`, source: 'baseline', isNew: false };
  });
  return {
    schemaVersion: 1,
    updatedAt: '',
    scope: safeScope,
    knownZ: BASELINE_Z.slice(),
    acknowledgedZ: [],
    firstSeenByZ,
    newZ: [],
    accountZ: BASELINE_Z.slice(),
    allZ: BASELINE_Z.slice(),
    allModels: models.map((m) => ({ ...m })),
    accountModels: models.map((m) => ({ ...m })),
    models
  };
}

function buildModelEntries(zList, sourceByZ, newSet) {
  return zList
    .map((z) => {
      const el = Data.getElementByZ(z);
      if (!el) return null;
      return {
        z: el.z,
        sym: el.sym,
        name: el.name,
        label: `Gemini ${el.name}`,
        source: sourceByZ[z] || 'baseline',
        isNew: newSet.has(z)
      };
    })
    .filter(Boolean);
}

export function mergeModelCatalog({
  prevCache = null,
  cliZ = [],
  docsZ = [],
  releasesZ = [],
  sources = null,
  scope = 'all',
  newModelHighlightDays = 7,
  nowIso = new Date().toISOString(),
  ackNew = false
} = {}) {
  const safeScope = scope === 'account' ? 'account' : 'all';
  const highlightDays = Number.isFinite(Number(newModelHighlightDays))
    ? Math.max(1, Math.min(30, Number(newModelHighlightDays)))
    : 7;
  const nowMs = Number.isFinite(Date.parse(nowIso)) ? Date.parse(nowIso) : Date.now();
  const cleanNowIso = new Date(nowMs).toISOString();

  const cleanCli = uniqueSortedZ(cliZ);
  const cleanDocs = uniqueSortedZ(docsZ);
  const cleanReleases = uniqueSortedZ(releasesZ);
  const status = sources || {
    cli: { ok: cleanCli.length > 0, count: cleanCli.length },
    docs: { ok: cleanDocs.length > 0, count: cleanDocs.length },
    releases: { ok: cleanReleases.length > 0, count: cleanReleases.length }
  };
  const effectiveSources = {
    cli: { ok: status.cli?.ok === true, count: cleanCli.length },
    docs: { ok: status.docs?.ok === true, count: cleanDocs.length },
    releases: { ok: status.releases?.ok === true, count: cleanReleases.length }
  };
  const failedSources = new Set(Object.keys(effectiveSources).filter((key) => !effectiveSources[key].ok));

  const prevKnown = (prevCache && Array.isArray(prevCache.knownZ) && prevCache.knownZ.length > 0)
    ? uniqueSortedZ(prevCache.knownZ)
    : BASELINE_Z.slice();
  const knownSet = new Set(prevKnown);

  const firstSeenByZ = {};
  if (prevCache && prevCache.firstSeenByZ && typeof prevCache.firstSeenByZ === 'object') {
    for (const [k, v] of Object.entries(prevCache.firstSeenByZ)) {
      const zn = Number(k);
      if (Number.isInteger(zn) && zn >= 1 && zn <= 118 && typeof v === 'string' && v) {
        firstSeenByZ[String(zn)] = v;
      }
    }
  }
  for (const z of BASELINE_Z) {
    if (!firstSeenByZ[String(z)]) firstSeenByZ[String(z)] = BASELINE_STAMP;
  }

  // Previous entries whose contributing sources failed are retained until a
  // successful refresh can speak for those sources again. Baseline entries are permanent.
  const prevModels = Array.isArray(prevCache && prevCache.allModels)
    ? prevCache.allModels
    : (Array.isArray(prevCache && prevCache.models) ? prevCache.models : []);
  const prevSourceByZ = {};
  for (const item of prevModels) {
    if (item && Number.isInteger(Number(item.z)) && typeof item.source === 'string') {
      prevSourceByZ[Number(item.z)] = item.source;
    }
  }
  const unionSet = new Set([...BASELINE_Z, ...cleanCli, ...cleanDocs, ...cleanReleases]);
  const previousZ = uniqueSortedZ(
    prevCache && Array.isArray(prevCache.allZ) && prevCache.allZ.length > 0
      ? prevCache.allZ
      : prevModels.map((item) => item && item.z)
  );
  for (const z of previousZ) {
    const tags = String(prevSourceByZ[z] || '').split('+').filter(Boolean);
    const keepForFailedSource = tags.length === 0 || tags.includes('baseline') || tags.some((tag) => failedSources.has(tag));
    if (keepForFailedSource) unionSet.add(z);
  }
  const allZ = Array.from(unionSet).sort((a, b) => a - b);
  const accountZ = cleanCli.length > 0 ? cleanCli : BASELINE_Z.slice();

  const sourceByZ = {};
  const cliSet = new Set(cleanCli);
  const docsSet = new Set(cleanDocs);
  const relSet = new Set(cleanReleases);
  for (const z of allZ) {
    const tags = [];
    if (cliSet.has(z)) tags.push('cli');
    if (docsSet.has(z)) tags.push('docs');
    if (relSet.has(z)) tags.push('releases');
    sourceByZ[z] = tags.length > 0 ? tags.join('+') : (prevSourceByZ[z] || 'baseline');
  }

  for (const z of allZ) {
    if (!knownSet.has(z)) {
      knownSet.add(z);
      firstSeenByZ[String(z)] = cleanNowIso;
    } else if (!firstSeenByZ[String(z)]) {
      firstSeenByZ[String(z)] = BASELINE_STAMP;
    }
  }
  const knownZ = Array.from(knownSet).sort((a, b) => a - b);

  const ackSet = new Set(
    prevCache && Array.isArray(prevCache.acknowledgedZ) ? uniqueSortedZ(prevCache.acknowledgedZ) : []
  );

  const maxAgeMs = highlightDays * MS_PER_DAY;
  let newZ = allZ.filter((z) => {
    if (ackSet.has(z)) return false;
    const seen = firstSeenByZ[String(z)];
    if (!seen || seen === BASELINE_STAMP) return false;
    const seenMs = Date.parse(seen);
    if (!Number.isFinite(seenMs)) return false;
    return (nowMs - seenMs) <= maxAgeMs;
  });

  if (ackNew) {
    for (const z of newZ) ackSet.add(z);
    if (prevCache && Array.isArray(prevCache.newZ)) {
      for (const z of uniqueSortedZ(prevCache.newZ)) ackSet.add(z);
    }
    newZ = [];
  }

  const acknowledgedZ = Array.from(ackSet).sort((a, b) => a - b);
  const newSet = new Set(newZ);
  const allModels = buildModelEntries(allZ, sourceByZ, newSet);
  const accountModels = buildModelEntries(accountZ, sourceByZ, newSet);
  const models = safeScope === 'account' ? accountModels : allModels;

  return {
    schemaVersion: 1,
    updatedAt: cleanNowIso,
    scope: safeScope,
    sources: effectiveSources,
    knownZ,
    acknowledgedZ,
    firstSeenByZ,
    newZ,
    accountZ,
    allZ,
    allModels,
    accountModels,
    models
  };
}

/**
 * Safely parse a simple JS config object literal (comments, single quotes, unquoted keys,
 * trailing commas) into a plain object using JSON.parse only. Never executes code.
 */
export function parseConfigObjectSafe(raw) {
  const literal = extractAssignedObject(raw, 'ANTIGRAVITY_PERIODIC_SPLASH_CONFIG');
  if (!literal) return {};
  try {
    const direct = JSON.parse(literal);
    return (direct && typeof direct === 'object' && !Array.isArray(direct)) ? direct : {};
  } catch {}

  let jsonLike = '';
  let i = 0;
  while (i < literal.length) {
    const ch = literal[i];
    const next = i + 1 < literal.length ? literal[i + 1] : '';
    if (ch === '/' && next === '/') {
      while (i < literal.length && literal[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < literal.length && !(literal[i] === '*' && literal[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (ch === '"') {
      jsonLike += ch;
      i++;
      while (i < literal.length) {
        const sc = literal[i];
        jsonLike += sc;
        if (sc === '\\' && i + 1 < literal.length) {
          i++;
          jsonLike += literal[i];
        } else if (sc === '"') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "'") {
      jsonLike += '"';
      i++;
      while (i < literal.length) {
        const sc = literal[i];
        if (sc === '\\' && i + 1 < literal.length) {
          const esc = literal[++i];
          if (esc === "'") jsonLike += "'";
          else if (esc === '"') jsonLike += '\\"';
          else jsonLike += '\\' + esc;
        } else if (sc === '"') {
          jsonLike += '\\"';
        } else if (sc === "'") {
          i++;
          break;
        } else {
          jsonLike += sc;
        }
        i++;
      }
      jsonLike += '"';
      continue;
    }
    jsonLike += ch;
    i++;
  }

  let normalized = '';
  i = 0;
  while (i < jsonLike.length) {
    const ch = jsonLike[i];
    if (ch === '"') {
      normalized += ch;
      i++;
      while (i < jsonLike.length) {
        const sc = jsonLike[i];
        normalized += sc;
        if (sc === '\\' && i + 1 < jsonLike.length) {
          i++;
          normalized += jsonLike[i];
        } else if (sc === '"') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '{' || ch === ',') {
      normalized += ch;
      i++;
      while (i < jsonLike.length && /\s/.test(jsonLike[i])) normalized += jsonLike[i++];
      if (i < jsonLike.length && /[A-Za-z_$]/.test(jsonLike[i])) {
        let end = i + 1;
        while (end < jsonLike.length && /[A-Za-z0-9_$]/.test(jsonLike[end])) end++;
        let colon = end;
        while (colon < jsonLike.length && /\s/.test(jsonLike[colon])) colon++;
        if (jsonLike[colon] === ':') {
          normalized += '"' + jsonLike.slice(i, end) + '"';
          i = end;
          continue;
        }
      }
      continue;
    }
    normalized += ch;
    i++;
  }

  let finalText = '';
  i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === '"') {
      finalText += ch;
      i++;
      while (i < normalized.length) {
        const sc = normalized[i];
        finalText += sc;
        if (sc === '\\' && i + 1 < normalized.length) {
          i++;
          finalText += normalized[i];
        } else if (sc === '"') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === ',') {
      let look = i + 1;
      while (look < normalized.length && /\s/.test(normalized[look])) look++;
      if (normalized[look] === '}' || normalized[look] === ']') {
        i++;
        continue;
      }
    }
    finalText += ch;
    i++;
  }

  try {
    const parsed = JSON.parse(finalText);
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch {
    return {};
  }
}

export function readSplashConfig(rootDir = __dirname) {
  const cfgPath = path.join(rootDir, CONFIG_FILE);
  try {
    const raw = fs.readFileSync(cfgPath, 'utf8');
    return parseConfigObjectSafe(raw);
  } catch {
    return {};
  }
}

export function readCachedModelsResult(rootDir = __dirname) {
  const cachePath = path.join(rootDir, CACHE_FILE);
  try {
    const raw = fs.readFileSync(cachePath, 'utf8');
    const literal = extractAssignedObject(raw, 'ANTIGRAVITY_PERIODIC_SPLASH_MODELS');
    if (!literal) throw new Error('model cache assignment not found');
    const parsed = JSON.parse(literal);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('model cache is not an object');
    return { cache: parsed, valid: true, error: null };
  } catch (err) {
    return { cache: buildBaselineCache('all'), valid: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function readCachedModels(rootDir = __dirname) {
  return readCachedModelsResult(rootDir).cache;
}

export function writeCachedModels(rootDir, payload) {
  const cachePath = path.join(rootDir, CACHE_FILE);
  const content = [
    '// Cached Google Antigravity Gemini element models (auto-updated in background by model-sync.mjs).',
    'window.ANTIGRAVITY_PERIODIC_SPLASH_MODELS = ' + JSON.stringify(payload, null, 2) + ';',
    ''
  ].join('\n');
  atomicWriteText(cachePath, content);
  return payload;
}

export function acknowledgeNewModels(rootDir = __dirname) {
  return withCacheLock(rootDir, () => {
    const prev = readCachedModels(rootDir);
    const ackSet = new Set(Array.isArray(prev.acknowledgedZ) ? uniqueSortedZ(prev.acknowledgedZ) : []);
    for (const z of uniqueSortedZ(prev.newZ || [])) ackSet.add(z);
    const acknowledgedZ = Array.from(ackSet).sort((a, b) => a - b);
    const clearFlags = (list) => Array.isArray(list) ? list.map((m) => ({ ...m, isNew: false })) : [];
    const next = {
      ...prev,
      acknowledgedZ,
      newZ: [],
      allModels: clearFlags(prev.allModels),
      accountModels: clearFlags(prev.accountModels),
      models: clearFlags(prev.models)
    };
    return writeCachedModels(rootDir, next);
  });
}

async function fetchWithTimeout(url, timeoutMs = 5000, maxBytes = MAX_FETCH_BYTES) {
  const initialUrl = new URL(url);
  if (initialUrl.origin !== ALLOWED_FETCH_ORIGIN) {
    throw new Error('Disallowed origin');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(initialUrl.href, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'antigravity-periodic-splash/1.4.1' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (res.url) {
      const finalUrl = new URL(res.url);
      if (finalUrl.origin !== ALLOWED_FETCH_ORIGIN) {
        throw new Error('Redirected to disallowed origin');
      }
    }
    const lenHdr = res.headers && typeof res.headers.get === 'function'
      ? Number(res.headers.get('content-length') || 0)
      : 0;
    if (Number.isFinite(lenHdr) && lenHdr > maxBytes) {
      throw new Error('Response exceeded size limit');
    }
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error('Response exceeded size limit');
        }
        chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks).toString('utf8');
    }
    if (typeof res.arrayBuffer === 'function') {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > maxBytes) throw new Error('Response exceeded size limit');
      return buf.toString('utf8');
    }
    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('Response exceeded size limit');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function resolveAgyCandidates() {
  const candidates = [];
  const seen = new Set();
  const addIfExists = (p) => {
    if (!p || !path.isAbsolute(p)) return;
    const key = process.platform === 'win32' ? p.toLowerCase() : p;
    if (seen.has(key)) return;
    try {
      if (fs.statSync(p).isFile()) {
        seen.add(key);
        candidates.push(p);
      }
    } catch {}
  };

  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) {
      addIfExists(path.join(process.env.LOCALAPPDATA, 'agy', 'bin', 'agy.exe'));
    }
    const rawPath = process.env.PATH !== undefined ? process.env.PATH : (process.env.Path || '');
    for (const entry of String(rawPath).split(';')) {
      const trimmed = entry.trim().replace(/^"|"$/g, '');
      if (!trimmed || !path.isAbsolute(trimmed)) continue;
      addIfExists(path.join(trimmed, 'agy.exe'));
    }
  } else {
    for (const entry of String(process.env.PATH || '').split(':')) {
      const trimmed = entry.trim();
      if (!trimmed || !path.isAbsolute(trimmed)) continue;
      addIfExists(path.join(trimmed, 'agy'));
    }
  }
  return candidates;
}

function execFileAsync(bin, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { cwd: os.tmpdir(), timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err) reject(err);
        else resolve(String(stdout || ''));
      }
    );
  });
}

export async function queryAgyModelsCli(timeoutMs = 12000) {
  const candidates = resolveAgyCandidates();
  let lastErr = null;
  let anyExecuted = false;
  for (const bin of candidates) {
    try {
      const stdout = await execFileAsync(bin, ['models'], timeoutMs);
      anyExecuted = true;
      const zList = extractGeminiElementsFromCli(stdout);
      if (zList.length > 0) return zList;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!anyExecuted && lastErr) throw lastErr;
  return [];
}

export async function syncModels({
  rootDir = __dirname,
  scope,
  force = false,
  ifStale = false,
  ackNew = false,
  intervalHours,
  newModelHighlightDays
} = {}) {
  const cfg = readSplashConfig(rootDir);
  const requestedScope = scope || cfg.modelScope;
  const resolvedScope = requestedScope === 'account' ? 'account' : (requestedScope === 'manual' ? 'manual' : 'all');
  const resolvedInterval = Number.isFinite(Number(intervalHours))
    ? Math.max(0, Number(intervalHours))
    : (Number.isFinite(Number(cfg.modelSyncIntervalHours)) ? Math.max(0, Number(cfg.modelSyncIntervalHours)) : 6);
  const resolvedDays = Number.isFinite(Number(newModelHighlightDays))
    ? Math.max(1, Math.min(30, Number(newModelHighlightDays)))
    : (Number.isFinite(Number(cfg.newModelHighlightDays)) ? Math.max(1, Math.min(30, Number(cfg.newModelHighlightDays))) : 7);

  const prev = readCachedModels(rootDir);

  if (ackNew && !force) {
    return acknowledgeNewModels(rootDir);
  }

  if (resolvedScope === 'manual' || (!force && cfg.autoDetectModels === false)) return prev;

  if (ifStale && !force && prev.updatedAt) {
    const lastMs = Date.parse(prev.updatedAt);
    if (Number.isFinite(lastMs) && resolvedInterval > 0 && (Date.now() - lastMs) < resolvedInterval * MS_PER_HOUR) {
      return prev;
    }
  }

  const syncStartedAtMs = Date.now();
  const tasks = resolvedScope === 'account'
    ? [queryAgyModelsCli(12000), Promise.resolve([]), Promise.resolve([])]
    : [
        queryAgyModelsCli(12000),
        fetchWithTimeout(MODELS_DOC_URL, 5000).then(extractGeminiElementsFromDocs),
        fetchWithTimeout(RELEASES_API_URL, 5000).then((txt) => extractGeminiElementsFromReleases(JSON.parse(txt)))
      ];
  const [cliRes, docsRes, relRes] = await Promise.allSettled(tasks);

  const cliZ = cliRes.status === 'fulfilled' ? cliRes.value : [];
  const docsZ = docsRes.status === 'fulfilled' ? docsRes.value : [];
  const releasesZ = relRes.status === 'fulfilled' ? relRes.value : [];
  const anyOk = (cliZ.length + docsZ.length + releasesZ.length) > 0;

  if (!anyOk) return prev;

  return withCacheLock(rootDir, () => {
    // Re-read under the lock. An acknowledgement or a newer sync may have
    // completed while this process was waiting for the network/CLI.
    const latest = readCachedModels(rootDir);
    const latestMs = Date.parse(latest.updatedAt || '');
    if (Number.isFinite(latestMs) && latest.updatedAt !== prev.updatedAt && latestMs >= syncStartedAtMs - 1) return latest;
    const merged = mergeModelCatalog({
      prevCache: latest,
      cliZ,
      docsZ,
      releasesZ,
      sources: {
        cli: { ok: cliRes.status === 'fulfilled' && cliZ.length > 0, count: cliZ.length },
        docs: { ok: docsRes.status === 'fulfilled' && docsZ.length > 0, count: docsZ.length },
        releases: { ok: relRes.status === 'fulfilled' && releasesZ.length > 0, count: releasesZ.length }
      },
      scope: resolvedScope,
      newModelHighlightDays: resolvedDays,
      ackNew
    });
    return writeCachedModels(rootDir, merged);
  });
}

function parseCliArgs(argv) {
  const opts = {
    rootDir: __dirname,
    scope: undefined,
    force: false,
    ifStale: false,
    ackNew: false,
    json: false,
    quiet: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) opts.rootDir = path.resolve(argv[++i]);
    else if (arg === '--scope' && argv[i + 1]) opts.scope = argv[++i];
    else if (arg === '--force') opts.force = true;
    else if (arg === '--if-stale') opts.ifStale = true;
    else if (arg === '--ack-new') opts.ackNew = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--quiet') opts.quiet = true;
  }
  return opts;
}

function checkIsEntrypoint() {
  if (!process.argv[1]) return false;
  try {
    const argvReal = fs.realpathSync(process.argv[1]);
    const selfReal = fs.realpathSync(__filename);
    return process.platform === 'win32'
      ? argvReal.toLowerCase() === selfReal.toLowerCase()
      : argvReal === selfReal;
  } catch {
    return false;
  }
}
const isEntrypoint = checkIsEntrypoint();
if (isEntrypoint) {
  const opts = parseCliArgs(process.argv.slice(2));
  syncModels(opts)
    .then((result) => {
      if (opts.json) {
        process.stdout.write(JSON.stringify(result, null, 2) + '\n');
      } else if (!opts.quiet) {
        const names = (result.models || []).map((m) => `${m.z} ${m.sym}${m.isNew ? '*' : ''}`).join(', ');
        process.stdout.write(`[model-sync] scope=${result.scope} models=[${names}] newZ=[${(result.newZ || []).join(',')}]\n`);
      }
    })
    .catch((err) => {
      if (!opts.quiet) {
        process.stderr.write(`[model-sync] failed: ${String(err && err.message ? err.message : err)}\n`);
      }
      process.exitCode = 1;
    });
}
