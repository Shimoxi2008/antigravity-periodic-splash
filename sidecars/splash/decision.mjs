import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULTS = Object.freeze({
  autoPlayOnStart: true,
  sound: false,
  speed: 1,
  allowSkip: true,
  logoFinish: 'official',
  holdDuration: 0.15,
  maxHostAgeSec: 120,
});

function toBool(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

export function normalizeConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const spd = Number(src.speed);
  const hold = Number(src.holdDuration);
  const maxAge = Number(src.maxHostAgeSec);
  return {
    autoPlayOnStart: src.autoPlayOnStart === undefined
      ? DEFAULTS.autoPlayOnStart
      : toBool(src.autoPlayOnStart, DEFAULTS.autoPlayOnStart),
    sound: src.sound === undefined
      ? DEFAULTS.sound
      : toBool(src.sound, DEFAULTS.sound),
    speed: Number.isFinite(spd)
      ? Math.round(Math.min(2.0, Math.max(0.5, spd)) * 20) / 20
      : DEFAULTS.speed,
    allowSkip: src.allowSkip === undefined
      ? DEFAULTS.allowSkip
      : toBool(src.allowSkip, DEFAULTS.allowSkip),
    logoFinish: src.logoFinish === 'gemini' ? 'gemini' : 'official',
    holdDuration: Number.isFinite(hold)
      ? Math.round(Math.min(2.0, Math.max(0, hold)) * 20) / 20
      : DEFAULTS.holdDuration,
    maxHostAgeSec: Number.isFinite(maxAge)
      ? Math.round(Math.min(600, Math.max(15, maxAge)))
      : DEFAULTS.maxHostAgeSec,
  };
}

function parseObjectLiteral(literal) {
  // Fast path: already valid JSON (studio-server.mjs writes JSON)
  try {
    return JSON.parse(literal);
  } catch {
    // Strip JS line/block comments outside quoted strings, normalize quotes/keys/trailing commas
    let cleaned = '';
    let i = 0;
    while (i < literal.length) {
      const ch = literal[i];
      const next = literal[i + 1];
      if (ch === '/' && next === '/') {
        while (i < literal.length && literal[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < literal.length && !(literal[i] === '*' && literal[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      if (ch === "'" || ch === '"') {
        const quote = ch;
        let str = '';
        i++;
        while (i < literal.length && literal[i] !== quote) {
          if (literal[i] === '\\' && i + 1 < literal.length) {
            str += literal[i] + literal[i + 1];
            i += 2;
          } else {
            str += literal[i];
            i++;
          }
        }
        i++; // skip closing quote
        cleaned += JSON.stringify(str.replace(/\\'/g, "'"));
        continue;
      }
      cleaned += ch;
      i++;
    }
    cleaned = cleaned
      .replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":')
      .replace(/,(\s*[}\]])/g, '$1');
    return JSON.parse(cleaned);
  }
}

export function parseSplashConfig(configPath) {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const match = raw.match(/window\.ANTIGRAVITY_PERIODIC_SPLASH_CONFIG\s*=\s*(\{[\s\S]*?\})\s*;?/);
    if (!match) return { ...DEFAULTS };
    const parsed = parseObjectLiteral(match[1]);
    return normalizeConfig(parsed);
  } catch {
    return { ...DEFAULTS };
  }
}

export function resolveStatePaths(
  platform = process.platform,
  env = process.env,
  homeDir = os.homedir(),
) {
  const stateDir = platform === 'win32'
    ? path.join(env.LOCALAPPDATA || os.tmpdir(), 'AntigravityPeriodicSplashProfile')
    : path.join(env.XDG_CACHE_HOME || path.join(homeDir, '.cache'), 'antigravity-periodic-splash');
  return {
    stateDir,
    stateFile: path.join(stateDir, 'splash-state.json'),
    pidFile: path.join(stateDir, 'splash-proc.pid'),
  };
}

export function evaluateLaunchDecision({ config, host, state, nowMs = Date.now() }) {
  const cfg = normalizeConfig(config);
  if (cfg.autoPlayOnStart === false) {
    return {
      shouldPlay: false,
      reason: 'autoplay-disabled',
      hostKey: '',
      shouldRecordHostKey: false,
    };
  }
  if (!host || !host.running || !host.pid) {
    return {
      shouldPlay: false,
      reason: 'no-desktop-host',
      hostKey: '',
      shouldRecordHostKey: false,
    };
  }
  const hostKey = `${host.pid}:${host.startUtcMs || 0}`;
  if (state && state.lastHostKey === hostKey) {
    return {
      shouldPlay: false,
      reason: 'already-played',
      hostKey,
      shouldRecordHostKey: false,
    };
  }
  if (
    state &&
    state.lastSource === 'shortcut' &&
    Number.isFinite(state.lastPlayedAtMs) &&
    (nowMs - state.lastPlayedAtMs) >= 0 &&
    (nowMs - state.lastPlayedAtMs) < 25000
  ) {
    return {
      shouldPlay: false,
      reason: 'shortcut-dedup',
      hostKey,
      shouldRecordHostKey: true,
    };
  }
  if (Number.isFinite(host.ageSec) && host.ageSec > cfg.maxHostAgeSec) {
    return {
      shouldPlay: false,
      reason: 'host-too-old',
      hostKey,
      shouldRecordHostKey: true,
    };
  }
  return {
    shouldPlay: true,
    reason: 'fresh-launch',
    hostKey,
    shouldRecordHostKey: true,
  };
}
