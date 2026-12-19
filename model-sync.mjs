#!/usr/bin/env node
/**
 * Zero-dependency Google Antigravity element-model discovery & cache updater.
 * Reads official sources (local `agy models` CLI + antigravity.google docs/releases API),
 * maps Gemini element codenames onto the 118 IUPAC elements in periodic-data.js,
 * and atomically writes `detected-models.js` for zero-latency splash startup.
 */
import fs from 'node:fs';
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
const BASELINE_Z = [1, 2, 6, 10];
const BASELINE_STAMP = '2026-01-01T00:00:00.000Z';
const CACHE_FILE = 'detected-models.js';
const CONFIG_FILE = 'splash-config.js';
const MS_PER_HOUR = 3600 * 1000;
const MS_PER_DAY = 86400 * 1000;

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

  const unionSet = new Set([...cleanCli, ...cleanDocs, ...cleanReleases]);
  const allZ = unionSet.size > 0 ? Array.from(unionSet).sort((a, b) => a - b) : BASELINE_Z.slice();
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
    sourceByZ[z] = tags.length > 0 ? tags.join('+') : 'baseline';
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
    sources: sources || {
      cli: { ok: cleanCli.length > 0, count: cleanCli.length },
      docs: { ok: cleanDocs.length > 0, count: cleanDocs.length },
      releases: { ok: cleanReleases.length > 0, count: cleanReleases.length }
    },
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

function readSplashConfig(rootDir) {
  const cfgPath = path.join(rootDir, CONFIG_FILE);
  try {
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const m = raw.match(/window\.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG\s*=\s*(\{[\s\S]*?\})\s*;?/);
    if (!m) return {};
    return Function('"use strict"; return (' + m[1] + ')')() || {};
  } catch {
    return {};
  }
}

export function readCachedModels(rootDir = __dirname) {
  const cachePath = path.join(rootDir, CACHE_FILE);
  try {
    const raw = fs.readFileSync(cachePath, 'utf8');
    const m = raw.match(/window\.ANTIGRAVITY_PERIODIC_SPLASH_MODELS\s*=\s*(\{[\s\S]*?\})\s*;?/);
    if (!m) return buildBaselineCache('all');
    const parsed = JSON.parse(m[1]);
    return parsed && typeof parsed === 'object' ? parsed : buildBaselineCache('all');
  } catch {
    return buildBaselineCache('all');
  }
}

export function writeCachedModels(rootDir, payload) {
  const cachePath = path.join(rootDir, CACHE_FILE);
  const content = [
    '// Cached Google Antigravity Gemini element models (auto-updated in background by model-sync.mjs).',
    'window.ANTIGRAVITY_PERIODIC_SPLASH_MODELS = ' + JSON.stringify(payload, null, 2) + ';',
    ''
  ].join('\n');
  const tmpPath = `${cachePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, cachePath);
  return payload;
}

export function acknowledgeNewModels(rootDir = __dirname) {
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
}

async function fetchWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'antigravity-periodic-splash/1.3.0' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function execFileAsync(bin, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err) reject(err);
        else resolve(String(stdout || ''));
      }
    );
  });
}

export async function queryAgyModelsCli(timeoutMs = 12000) {
  const candidates = process.platform === 'win32' ? ['agy.exe', 'agy'] : ['agy'];
  let lastErr = null;
  for (const bin of candidates) {
    try {
      const stdout = await execFileAsync(bin, ['models'], timeoutMs);
      const zList = extractGeminiElementsFromCli(stdout);
      if (zList.length > 0) return zList;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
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
  const resolvedScope = (scope === 'account' || scope === 'all')
    ? scope
    : (cfg.modelScope === 'account' ? 'account' : 'all');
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

  if (ifStale && !force && prev.updatedAt) {
    const lastMs = Date.parse(prev.updatedAt);
    if (Number.isFinite(lastMs) && resolvedInterval > 0 && (Date.now() - lastMs) < resolvedInterval * MS_PER_HOUR) {
      return prev;
    }
  }

  const [cliRes, docsRes, relRes] = await Promise.allSettled([
    queryAgyModelsCli(12000),
    fetchWithTimeout(MODELS_DOC_URL, 5000).then(extractGeminiElementsFromDocs),
    fetchWithTimeout(RELEASES_API_URL, 5000).then((txt) => extractGeminiElementsFromReleases(JSON.parse(txt)))
  ]);

  const cliZ = cliRes.status === 'fulfilled' ? cliRes.value : [];
  const docsZ = docsRes.status === 'fulfilled' ? docsRes.value : [];
  const releasesZ = relRes.status === 'fulfilled' ? relRes.value : [];
  const anyOk = (cliZ.length + docsZ.length + releasesZ.length) > 0;

  if (!anyOk && prev.updatedAt) {
    return prev;
  }

  const merged = mergeModelCatalog({
    prevCache: prev,
    cliZ,
    docsZ,
    releasesZ,
    sources: {
      cli: { ok: cliRes.status === 'fulfilled', count: cliZ.length },
      docs: { ok: docsRes.status === 'fulfilled', count: docsZ.length },
      releases: { ok: relRes.status === 'fulfilled', count: releasesZ.length }
    },
    scope: resolvedScope,
    newModelHighlightDays: resolvedDays,
    ackNew
  });

  return writeCachedModels(rootDir, merged);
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

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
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
