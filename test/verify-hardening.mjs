import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Engine = require(path.join(ROOT, 'splash-engine.js'));
const ModelSync = await import(pathToFileURL(path.join(ROOT, 'model-sync.mjs')).href);
const tempRoots = [];
function tempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

try {
  // ---- Model cache round-trip and acknowledgement persistence ----
  const cacheDir = tempDir('ags-cache-roundtrip-');
  const merged = ModelSync.mergeModelCatalog({
    prevCache: ModelSync.buildBaselineCache('all'),
    cliZ: [1, 2, 6, 10], docsZ: [1, 2, 6, 10, 18], releasesZ: [2],
    nowIso: '2026-12-19T06:00:00.000Z'
  });
  ModelSync.writeCachedModels(cacheDir, merged);
  const readBack = ModelSync.readCachedModelsResult(cacheDir);
  assert.equal(readBack.valid, true);
  assert.equal(readBack.cache.updatedAt, merged.updatedAt);
  assert.deepEqual(readBack.cache.allZ, [1, 2, 6, 10, 18]);
  assert.deepEqual(readBack.cache.newZ, [18]);
  const acked = ModelSync.acknowledgeNewModels(cacheDir);
  assert.deepEqual(acked.acknowledgedZ, [18]);
  assert.deepEqual(acked.newZ, []);
  const ackRead = ModelSync.readCachedModels(cacheDir);
  assert.deepEqual(ackRead.allZ, [1, 2, 6, 10, 18]);
  assert.equal(ackRead.models.find((m) => m.z === 18)?.isNew, false);
  assert.equal(fs.existsSync(path.join(cacheDir, '.detected-models.lock')), false);

  // Partial sources retain entries contributed by failed sources.
  const partial = ModelSync.mergeModelCatalog({
    prevCache: readBack.cache, cliZ: [1, 6, 10], docsZ: [], releasesZ: [],
    sources: { cli: { ok: true, count: 3 }, docs: { ok: false, count: 0 }, releases: { ok: false, count: 0 } },
    nowIso: '2026-12-19T07:00:00.000Z'
  });
  assert.deepEqual(partial.allZ, [1, 2, 6, 10, 18]);
  assert.equal(partial.allModels.find((m) => m.z === 18)?.source, 'docs');

  // ---- Offline first sync must not stamp freshness; failed refresh preserves good cache ----
  const originalFetch = globalThis.fetch;
  const originalPath = process.env.PATH;
  const originalPathUpper = process.env.Path;
  const originalLocalAppData = process.env.LOCALAPPDATA;
  try {
    process.env.PATH = '';
    process.env.LOCALAPPDATA = '';
    if (originalPathUpper !== undefined) process.env.Path = '';
    globalThis.fetch = async () => { throw new Error('offline test'); };
    const firstDir = tempDir('ags-cache-offline-first-');
    ModelSync.writeCachedModels(firstDir, ModelSync.buildBaselineCache('all'));
    const first = await ModelSync.syncModels({ rootDir: firstDir, force: true, scope: 'all' });
    assert.equal(first.updatedAt, '');
    assert.equal(ModelSync.readCachedModels(firstDir).updatedAt, '');
    const before = fs.readFileSync(path.join(cacheDir, 'detected-models.js'), 'utf8');
    const retained = await ModelSync.syncModels({ rootDir: cacheDir, force: true, scope: 'all' });
    assert.deepEqual(retained.allZ, [1, 2, 6, 10, 18]);
    assert.equal(fs.readFileSync(path.join(cacheDir, 'detected-models.js'), 'utf8'), before);

    // Account scope contacts only local CLI, never Google endpoints.
    let fetchCalls = 0;
    globalThis.fetch = async () => { fetchCalls++; throw new Error('account scope must be local'); };
    await ModelSync.syncModels({ rootDir: cacheDir, force: true, scope: 'account' });
    assert.equal(fetchCalls, 0);
    await ModelSync.syncModels({ rootDir: cacheDir, force: true, scope: 'manual' });
    assert.equal(fetchCalls, 0);

    // An acknowledgement arriving while a network sync is in flight survives completion.
    const raceDir = tempDir('ags-cache-race-');
    const withNew = ModelSync.mergeModelCatalog({
      prevCache: ModelSync.buildBaselineCache('all'),
      cliZ: [1, 2, 6, 10], docsZ: [1, 2, 6, 10, 18], releasesZ: [2], nowIso: '2026-12-19T06:00:00.000Z'
    });
    ModelSync.writeCachedModels(raceDir, withNew);
    let releaseNetwork;
    const gate = new Promise((resolve) => { releaseNetwork = resolve; });
    let fetchStarted = 0;
    globalThis.fetch = async (url) => {
      fetchStarted++;
      await gate;
      if (String(url).endsWith('models.md')) return { ok: true, text: async () => '[Gemini Argon](/blog/gemini-4-argon)' };
      return { ok: true, text: async () => JSON.stringify({ latest: { models: { version: 'gemini-4-argon' } }, releases: [] }) };
    };
    const pendingSync = ModelSync.syncModels({ rootDir: raceDir, force: true, scope: 'all' });
    for (let i = 0; i < 100 && fetchStarted < 2; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(fetchStarted, 2);
    const during = ModelSync.acknowledgeNewModels(raceDir);
    assert.deepEqual(during.acknowledgedZ, [18]);
    releaseNetwork();
    const finished = await pendingSync;
    assert.deepEqual(finished.newZ, []);
    assert.equal(finished.acknowledgedZ.includes(18), true);
    assert.equal(ModelSync.readCachedModels(raceDir).models.find((m) => m.z === 18)?.isNew, false);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.PATH = originalPath;
    if (originalLocalAppData !== undefined) process.env.LOCALAPPDATA = originalLocalAppData;
    if (originalPathUpper !== undefined) process.env.Path = originalPathUpper;
  }

  // ---- Engine: freeze final frame, expiry, and unique slots up to the documented cap ----
  const holdPlan = Engine.buildScenePlan({ ...Engine.DEFAULT_CONFIG, holdDuration: 2 });
  const finishing = Engine.evaluateFrame(9.60, holdPlan);
  const held = Engine.evaluateFrame(11.6, holdPlan);
  assert.equal(finishing.isComplete, false);
  assert.equal(held.isComplete, true);
  assert.equal(held.t, Engine.TIMING.SETTLE_END);
  assert.deepEqual(held.rings, finishing.rings);
  assert.deepEqual(held.portal, finishing.portal);
  assert.ok(held.portal.rings.length > 0, 'held frame must not be an empty background');

  const now = Date.parse('2026-12-19T12:00:00.000Z');
  const oldModels = { updatedAt: '2020-01-01T00:00:00.000Z', newZ: [18], acknowledgedZ: [], firstSeenByZ: { '18': '2020-01-01T00:00:00.000Z' }, allZ: [1, 2, 6, 10, 18] };
  const freshModels = { updatedAt: '2026-12-18T00:00:00.000Z', newZ: [18], acknowledgedZ: [], firstSeenByZ: { '18': '2026-12-18T00:00:00.000Z' }, allZ: [1, 2, 6, 10, 18] };
  const oldPlan = Engine.buildScenePlan({ ...Engine.DEFAULT_CONFIG, evaluationNowMs: now }, oldModels);
  const freshPlan = Engine.buildScenePlan({ ...Engine.DEFAULT_CONFIG, evaluationNowMs: now }, freshModels);
  assert.equal(oldPlan.geminiItems.find((m) => m.z === 18)?.isNew, false);
  assert.equal(freshPlan.geminiItems.find((m) => m.z === 18)?.isNew, true);

  assert.equal(Engine.MAX_ACTIVE_MODELS, 24);
  for (let n = 16; n <= 24; n++) {
    const p = Engine.buildScenePlan({ ...Engine.DEFAULT_CONFIG, overrideModels: Array.from({ length: n }, (_, i) => i + 1) });
    assert.equal(p.geminiItems.length, n);
    const us = new Set(p.geminiItems.map((m) => m.slot.u));
    assert.equal(us.size, n, `${n} models need unique outline fractions`);
    let minDist = Infinity;
    for (let i = 0; i < p.geminiItems.length; i++) for (let j = i + 1; j < p.geminiItems.length; j++) {
      const a = p.geminiItems[i].slot, b = p.geminiItems[j].slot;
      minDist = Math.min(minDist, Math.hypot(a.x - b.x, a.y - b.y));
    }
    assert.ok(minDist >= 25, `${n}-model minimum node separation too small: ${minDist}`);
  }
  assert.equal(Engine.buildScenePlan({ ...Engine.DEFAULT_CONFIG, overrideModels: Array.from({ length: 118 }, (_, i) => i + 1) }).geminiItems.length, 24);
  console.log('[hardening] model cache + engine regression PASS');

  // ---- Isolated Studio security and API checks ----
  const studioDir = tempDir('ags-studio-hardening-');
  for (const rel of ['studio-server.mjs', 'model-sync.mjs', 'periodic-data.js', 'splash-config.js', 'detected-models.js', 'studio.html', 'index.html', 'splash-engine.js', 'assets/logo.svg']) {
    fs.mkdirSync(path.dirname(path.join(studioDir, rel)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), path.join(studioDir, rel));
  }
  ModelSync.writeCachedModels(studioDir, merged);
  const port = await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => { const value = probe.address().port; probe.close(() => resolve(value)); });
  });
  const child = spawn(process.execPath, [path.join(studioDir, 'studio-server.mjs')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', (c) => { stdout += c.toString(); });
  child.stderr.on('data', (c) => { stderr += c.toString(); });
  const request = (method, reqPath, headers = {}, body) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
  const baseHeaders = { 'X-Splash-Studio': '1', Origin: `http://127.0.0.1:${port}` };
  try {
    for (let i = 0; i < 100 && !stdout.includes('Studio:'); i++) await new Promise((resolve) => setTimeout(resolve, 30));
    assert.ok(stdout.includes('Studio:'), `studio failed to start: ${stderr}`);
    assert.equal((await request('GET', '/studio.html')).status, 200);
    assert.equal((await request('GET', '/assets/logo.svg')).status, 200);
    assert.equal((await request('GET', '/backup-shortcuts.json')).status, 404);
    assert.equal((await request('GET', '/model-sync.mjs')).status, 404);
    assert.equal((await request('GET', '/api/config')).status, 403, 'API requires studio header');
    const configBefore = fs.readFileSync(path.join(studioDir, 'splash-config.js'), 'utf8');
    const evilBody = JSON.stringify({ speed: 0.5, sound: true, allowSkip: false });
    assert.equal((await request('POST', '/api/config', { 'Content-Type': 'text/plain', Origin: 'https://evil.example' }, evilBody)).status, 403);
    assert.equal((await request('POST', '/api/config', { ...baseHeaders, Origin: 'https://evil.example', 'Content-Type': 'application/json' }, evilBody)).status, 403);
    assert.equal((await request('POST', '/api/config', { ...baseHeaders, 'Content-Type': 'text/plain' }, evilBody)).status, 415);
    assert.equal(fs.readFileSync(path.join(studioDir, 'splash-config.js'), 'utf8'), configBefore);
    const saved = await request('POST', '/api/config', { ...baseHeaders, 'Content-Type': 'application/json' }, JSON.stringify({ speed: 1.75, sound: true }));
    assert.equal(saved.status, 200);
    assert.equal(JSON.parse(saved.body).config.speed, 1.75);
    assert.equal((await request('GET', '/api/config', { Host: 'evil.invalid', 'X-Splash-Studio': '1' })).status, 403);
    const malformed = await request('GET', '/%');
    assert.equal(malformed.status, 400);
    const tooLarge = await request('POST', '/api/config', { ...baseHeaders, 'Content-Type': 'application/json' }, JSON.stringify({ speed: 'x'.repeat(40000) }));
    assert.equal(tooLarge.status, 413);
    const models = await request('GET', '/api/models', baseHeaders);
    assert.equal(models.status, 200);
    assert.deepEqual(JSON.parse(models.body).models.allZ, [1, 2, 6, 10, 18]);
    assert.equal('file' in JSON.parse(saved.body), false, 'must not leak absolute config file path');
    const htmlRes = await request('GET', '/studio.html');
    assert.equal(htmlRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(htmlRes.headers['x-frame-options'], 'SAMEORIGIN');
    assert.equal(htmlRes.headers['referrer-policy'], 'no-referrer');
    assert.ok(htmlRes.headers['content-security-policy'], 'HTML must include CSP header');
    const ack = await request('POST', '/api/models/ack-new', baseHeaders, '');
    assert.equal(ack.status, 200);
    const ackModels = JSON.parse(ack.body).models;
    assert.equal(ackModels.newZ.length, 0);
    assert.ok(ackModels.allZ.includes(18));
    assert.equal(child.exitCode, null, 'studio must remain alive after malformed input');
  } finally {
    child.kill();
    await new Promise((resolve) => { if (child.exitCode !== null) resolve(); else { child.once('exit', resolve); setTimeout(resolve, 1500); } });
  }
  // ---- v1.4.1 security regression checks ----
  const modelSyncSrc = fs.readFileSync(path.join(ROOT, 'model-sync.mjs'), 'utf8');
  const studioSrvSrc = fs.readFileSync(path.join(ROOT, 'studio-server.mjs'), 'utf8');
  for (const [name, src] of [['model-sync.mjs', modelSyncSrc], ['studio-server.mjs', studioSrvSrc]]) {
    assert.ok(!/\bFunction\s*\(/.test(src), `${name} must not use Function()`);
    assert.ok(!/\beval\s*\(/.test(src), `${name} must not use eval()`);
  }
  assert.ok(modelSyncSrc.includes('fs.realpathSync(process.argv[1])'), 'model-sync.mjs must resolve junctions for entrypoint');
  const vbsSrc = fs.readFileSync(path.join(ROOT, 'launch-antigravity.vbs'), 'utf8');
  assert.ok(vbsSrc.includes('lowerArg = "-splashonly"'), 'VBS must allowlist safe switches');
  assert.ok(!vbsSrc.includes('WScript.Arguments(i), """"'), 'VBS must not forward arbitrary quoted args');
  const restoreSrc = fs.readFileSync(path.join(ROOT, 'restore-shortcut.ps1'), 'utf8');
  assert.ok(restoreSrc.includes('AllowedSet.ContainsKey') && restoreSrc.includes('Antigravity\\.exe$'), 'restore-shortcut.ps1 must validate paths and target');

  const safeCfg = ModelSync.parseConfigObjectSafe(`
    // user config
    window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = {
      sound: true,
      logoFinish: 'gemini', /* block */
      modelScope: 'account',
      customModelZ: [1, 2, 6, 10, 18],
    };
  `);
  assert.equal(safeCfg.sound, true);
  assert.equal(safeCfg.logoFinish, 'gemini');
  assert.equal(safeCfg.modelScope, 'account');
  assert.deepEqual(safeCfg.customModelZ, [1, 2, 6, 10, 18]);

  globalThis.__SPLASH_SECURITY_FLAG = false;
  const evilCfg = ModelSync.parseConfigObjectSafe(
    'window.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG = (() => { globalThis.__SPLASH_SECURITY_FLAG = true; return { sound: true }; })();'
  );
  assert.equal(globalThis.__SPLASH_SECURITY_FLAG, false, 'parseConfigObjectSafe must never execute JS');
  assert.deepEqual(evilCfg, {});
  delete globalThis.__SPLASH_SECURITY_FLAG;

  // fetchWithTimeout must block oversized bodies & cross-origin redirects
  const prevFetch2 = globalThis.fetch;
  const prevLad = process.env.LOCALAPPDATA;
  const prevP1 = process.env.PATH;
  const prevP2 = process.env.Path;
  try {
    process.env.LOCALAPPDATA = '';
    process.env.PATH = '';
    if (prevP2 !== undefined) process.env.Path = '';
    globalThis.fetch = async () => ({ ok: true, url: 'https://evil.example/payload', headers: { get: () => null }, text: async () => '' });
    const redirDir = tempDir('ags-redir-');
    ModelSync.writeCachedModels(redirDir, ModelSync.buildBaselineCache('all'));
    const redirRes = await ModelSync.syncModels({ rootDir: redirDir, force: true, scope: 'all' });
    assert.equal(redirRes.updatedAt, '', 'off-origin redirect must be rejected');

    globalThis.fetch = async () => ({ ok: true, url: 'https://antigravity.google/docs/models.md', headers: { get: () => String(3 * 1024 * 1024) }, text: async () => 'x' });
    const bigRes = await ModelSync.syncModels({ rootDir: redirDir, force: true, scope: 'all' });
    assert.equal(bigRes.updatedAt, '', 'oversized response must be rejected');
  } finally {
    globalThis.fetch = prevFetch2;
    if (prevLad !== undefined) process.env.LOCALAPPDATA = prevLad;
    process.env.PATH = prevP1;
    if (prevP2 !== undefined) process.env.Path = prevP2;
  }

  console.log('[hardening] studio origin/static/error-boundary regression PASS');
  console.log('[hardening] ALL PASS');
} finally {
  for (const dir of tempRoots) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}
