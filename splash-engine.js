/* ============================================================================
 * splash-engine.js — Deterministic 60fps 9.60s Brand Motion Engine & Optional
 * Web Audio for Google Antigravity Periodic Table Startup Splash (UMD)
 * ----------------------------------------------------------------------------
 * Continuous, zero-jump-cut choreography (0.00 -> 9.60s):
 *   0.00 - 2.20s : Slow cell-by-cell periodic table illumination + smooth camera glide
 *   2.20 - 2.90s : 4 authentic Gemini models illuminate in table, others dim softly
 *   2.90 - 3.65s : Full 118-element weightless float & rotation (zero corner docking)
 *   3.65 - 5.40s : All 118 elements converge into the Gemini 4-Pointed Star Logo
 *                  (outline first -> interior fill monochrome -> real 4-color reveal)
 *   5.40 - 7.80s : Video 1 replica — flat Gemini star tilts back in 3D, center lifts
 *                  upward by antigravity into 4-legged 3D peak, orbits & tucks cleanly
 *                  into the crisp official Antigravity "A" vector logo
 *   7.80 - 9.60s : Video 2 replica — glowing official Antigravity logo pulse ->
 *                  7 concentric colored Antigravity arch zoom-portal ripples to exit
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) {
    var data = require('./periodic-data.js');
    module.exports = factory(data);
  } else {
    root.PeriodicSplashEngine = factory(root.PeriodicSplashData);
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (Data) {
  'use strict';

  var STAGE_W = 1440;
  var STAGE_H = 810;
  var CX = STAGE_W * 0.5;
  var CY = STAGE_H * 0.5;

  // Compressed 9.60s continuous timeline anchors (seconds)
  var TIMING = {
    ORDER_END: 2.20,
    GEMINI_START: 2.20,
    GEMINI_STAGGER: 0.095,
    GEMINI_LIGHT_DUR: 0.30,
    GEMINI_END: 2.90,
    LIFT_START: 2.90,
    OUTLINE_START: 3.60,
    OUTLINE_END: 4.55,
    FILL_START: 3.90,
    FILL_END: 4.88,
    MONO_STAR_START: 4.50,
    MONO_STAR_END: 4.92,
    COLOR_START: 4.92,
    COLOR_END: 5.45,
    // Video 1 morph: Gemini Star -> 3D tilt -> Antigravity Peak Lift -> 4-leg orbit -> AG Logo
    MORPH_TILT_START: 5.45,
    MORPH_TILT_END: 6.02,
    MORPH_LIFT_END: 6.72,
    MORPH_LOCK_END: 7.80,
    // Video 2 outro: Glowing Antigravity Logo hold -> 7 concentric arch zoom portal
    PORTAL_HOLD_END: 8.20,
    PORTAL_START: 8.15,
    SETTLE_END: 9.60
  };

  // Periodic table geometry in logical 1440x810 stage
  var CELL_SIZE = 48;
  var CELL_GAP = 6;
  var PITCH = CELL_SIZE + CELL_GAP; // 54
  var F_BLOCK_GAP = 18;
  var COLS = 18;
  var ROWS = 9;
  var TABLE_W = COLS * CELL_SIZE + (COLS - 1) * CELL_GAP; // 966
  var TABLE_H = ROWS * CELL_SIZE + (ROWS - 1) * CELL_GAP + F_BLOCK_GAP; // 498
  var TABLE_LEFT = (STAGE_W - TABLE_W) * 0.5; // 237
  var TABLE_TOP = (STAGE_H - TABLE_H) * 0.5;  // 156

  var STAR_RADIUS = 178;
  var LOGO_RADIUS = 178;
  var LOGO_CENTER_X = CX;
  var LOGO_CENTER_Y = CY;

  var DEFAULT_CONFIG = {
    sound: false,
    speed: 1,
    allowSkip: true,
    logoFinish: 'official', // 'official' | 'gemini'
    holdDuration: 0.15,
    autoDetectModels: true,
    modelScope: 'all', // 'all' | 'account' | 'manual'
    modelSyncIntervalHours: 6,
    highlightNewModels: true,
    newModelHighlightDays: 7,
    customModelZ: []
  };

  var BASELINE_Z = [1, 2, 6, 10];
  var MAX_ACTIVE_MODELS = 24;

  function parseValidZList(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    for (var i = 0; i < raw.length; i++) {
      var n = Number(raw[i]);
      if (Number.isInteger(n) && n >= 1 && n <= 118 && !seen[n]) {
        seen[n] = true;
        out.push(n);
      }
    }
    return out;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function norm01(v, a, b) { return b <= a ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a), 0, 1); }
  function smoothstep(v, a, b) { var x = norm01(v, a, b); return x * x * (3 - 2 * x); }
  function easeInCubic(t) { var x = clamp(t, 0, 1); return x * x * x; }
  function easeOutCubic(t) { var u = 1 - clamp(t, 0, 1); return 1 - u * u * u; }
  function easeInOutCubic(t) { var x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeInOutSine(t) { return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) * 0.5; }

  function sanitizeConfig(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var spd = Number(src.speed);
    var hold = Number(src.holdDuration);
    var syncHrs = Number(src.modelSyncIntervalHours);
    var hlDays = Number(src.newModelHighlightDays);
    var scope = (src.modelScope === 'account' || src.modelScope === 'manual') ? src.modelScope : 'all';
    var out = {
      sound: src.sound === true || src.sound === 'true' || src.sound === 1 || src.sound === '1',
      speed: Number.isFinite(spd) ? clamp(Math.round(spd * 20) / 20, 0.5, 2.0) : DEFAULT_CONFIG.speed,
      allowSkip: src.allowSkip === undefined ? DEFAULT_CONFIG.allowSkip : !!src.allowSkip,
      logoFinish: src.logoFinish === 'gemini' ? 'gemini' : 'official',
      holdDuration: Number.isFinite(hold) ? clamp(hold, 0, 2.0) : DEFAULT_CONFIG.holdDuration,
      autoDetectModels: src.autoDetectModels === undefined ? DEFAULT_CONFIG.autoDetectModels : !!src.autoDetectModels,
      modelScope: scope,
      modelSyncIntervalHours: Number.isFinite(syncHrs) ? clamp(syncHrs, 0, 168) : DEFAULT_CONFIG.modelSyncIntervalHours,
      highlightNewModels: src.highlightNewModels === undefined ? DEFAULT_CONFIG.highlightNewModels : !!src.highlightNewModels,
      newModelHighlightDays: Number.isFinite(hlDays) ? clamp(Math.round(hlDays), 1, 30) : DEFAULT_CONFIG.newModelHighlightDays,
      customModelZ: parseValidZList(src.customModelZ).slice(0, MAX_ACTIVE_MODELS)
    };
    if (Array.isArray(src.overrideModels)) {
      out.overrideModels = parseValidZList(src.overrideModels).slice(0, MAX_ACTIVE_MODELS);
    }
    if (Array.isArray(src.overrideNewZ)) {
      out.overrideNewZ = parseValidZList(src.overrideNewZ);
    }
    return out;
  }

  function detHash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function cubicPoint(p0, p1, p2, p3, t) {
    var u = 1 - t, uu = u * u, uuu = uu * u, tt = t * t, ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  function cubicTangent(p0, p1, p2, p3, t) {
    var u = 1 - t;
    var dx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
    var dy = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
    var len = Math.hypot(dx, dy);
    return len < 1e-6 ? { x: 1, y: 0 } : { x: dx / len, y: dy / len };
  }

  function shortestAngleDiff(a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function cellCenter(row, col) {
    return {
      x: TABLE_LEFT + col * PITCH + CELL_SIZE * 0.5,
      y: TABLE_TOP + row * PITCH + (row >= 7 ? F_BLOCK_GAP : 0) + CELL_SIZE * 0.5
    };
  }

  function computeStageMetrics(viewportW, viewportH) {
    var W = Math.max(120, Number(viewportW) || STAGE_W);
    var H = Math.max(100, Number(viewportH) || STAGE_H);
    var scale = Math.min(W / STAGE_W, H / STAGE_H);
    var stageW = STAGE_W * scale;
    var stageH = STAGE_H * scale;
    var offsetX = (W - stageW) * 0.5;
    var offsetY = (H - stageH) * 0.5;
    return {
      viewportW: W,
      viewportH: H,
      stageLogicalW: STAGE_W,
      stageLogicalH: STAGE_H,
      scale: scale,
      offsetX: offsetX,
      offsetY: offsetY,
      cellSizeScreen: CELL_SIZE * scale,
      logoBounds: {
        left: offsetX + (LOGO_CENTER_X + Data.AG_BOUNDS.minX * LOGO_RADIUS) * scale,
        right: offsetX + (LOGO_CENTER_X + Data.AG_BOUNDS.maxX * LOGO_RADIUS) * scale,
        top: offsetY + (LOGO_CENTER_Y + Data.AG_BOUNDS.minY * LOGO_RADIUS) * scale,
        bottom: offsetY + (LOGO_CENTER_Y + Data.AG_BOUNDS.maxY * LOGO_RADIUS) * scale
      },
      tableBounds: {
        left: offsetX + TABLE_LEFT * scale,
        right: offsetX + (TABLE_LEFT + TABLE_W) * scale,
        top: offsetY + TABLE_TOP * scale,
        bottom: offsetY + (TABLE_TOP + TABLE_H) * scale
      }
    };
  }

  function buildLabelCandidate(text, posMode, cx, cy, customX, customY) {
    var w = Math.ceil(text.length * 7.3 + 32), h = 24, gap = 14;
    if (posMode === 'right') {
      var rx = customX !== undefined ? customX : (cx + CELL_SIZE * 0.5 + gap);
      var ry = customY !== undefined ? customY : (cy - h * 0.5);
      return {
        x: rx, y: ry, w: w, h: h, posMode: 'right',
        stemX1: cx + CELL_SIZE * 0.5 + 4, stemX2: rx - 3, stemY: cy
      };
    }
    if (posMode === 'left') {
      var lx = customX !== undefined ? customX : (cx - CELL_SIZE * 0.5 - gap - w);
      var ly = customY !== undefined ? customY : (cy - h * 0.5);
      return {
        x: lx, y: ly, w: w, h: h, posMode: 'left',
        stemX1: cx - CELL_SIZE * 0.5 - 4, stemX2: lx + w + 3, stemY: cy
      };
    }
    if (posMode === 'top') {
      var tx = customX !== undefined ? customX : clamp(cx - w * 0.5, 16, STAGE_W - w - 16);
      var ty = customY !== undefined ? customY : (TABLE_TOP + (CELL_SIZE - h) * 0.5);
      return {
        x: tx, y: ty, w: w, h: h, posMode: 'top',
        stemX: cx, stemYTop: ty + h + 2, stemYBot: cy - CELL_SIZE * 0.5 - 4
      };
    }
    var bx = customX !== undefined ? customX : clamp(cx - w * 0.5, 16, STAGE_W - w - 16);
    var by = customY !== undefined ? customY : (TABLE_TOP + TABLE_H + gap);
    return {
      x: bx, y: by, w: w, h: h, posMode: 'bottom',
      stemX: cx, stemYTop: cy + CELL_SIZE * 0.5 + 4, stemYBot: by - 2
    };
  }

  function boxesOverlap(a, b, pad) {
    var p = pad || 0;
    return !(a.x + a.w + p <= b.x || b.x + b.w + p <= a.x || a.y + a.h + p <= b.y || b.y + b.h + p <= a.y);
  }

  function isInsideStage(box) {
    return box.x >= 16 && box.y >= 16 && (box.x + box.w) <= (STAGE_W - 16) && (box.y + box.h) <= (STAGE_H - 16);
  }

  function resolveActiveTargets(config, detectedModels, nowMs) {
    var classicByZ = {};
    for (var cg = 0; cg < Data.GEMINI_TARGETS.length; cg++) {
      classicByZ[Data.GEMINI_TARGETS[cg].z] = Data.GEMINI_TARGETS[cg];
    }

    var zList = [];
    var newSet = {};
    var dm = detectedModels && typeof detectedModels === 'object' ? detectedModels : null;

    if (dm && Array.isArray(dm.newZ)) {
      var dmNew = parseValidZList(dm.newZ);
      var acknowledged = new Set(parseValidZList(dm.acknowledgedZ || []));
      var highlightMs = config.newModelHighlightDays * 86400 * 1000;
      var cacheUpdatedMs = Date.parse(dm.updatedAt || '');
      var clockMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
      for (var ni = 0; ni < dmNew.length; ni++) {
        var nz = dmNew[ni];
        if (acknowledged.has(nz)) continue;
        var firstSeen = dm.firstSeenByZ && typeof dm.firstSeenByZ === 'object' ? dm.firstSeenByZ[String(nz)] : null;
        var firstSeenMs = firstSeen ? Date.parse(firstSeen) : NaN;
        var referenceMs = Number.isFinite(firstSeenMs) ? firstSeenMs : cacheUpdatedMs;
        // Legacy/hand-written caches without timestamps remain supported.
        if (Number.isFinite(referenceMs) && (clockMs - referenceMs) > highlightMs) continue;
        newSet[nz] = true;
      }
    }

    if (Array.isArray(config.overrideModels) && config.overrideModels.length > 0) {
      zList = config.overrideModels.slice(0, MAX_ACTIVE_MODELS);
      newSet = {};
      if (Array.isArray(config.overrideNewZ)) {
        for (var oi = 0; oi < config.overrideNewZ.length; oi++) newSet[config.overrideNewZ[oi]] = true;
      }
    } else if (config.modelScope === 'manual' && config.customModelZ.length > 0) {
      zList = config.customModelZ.slice(0, MAX_ACTIVE_MODELS);
      var baseSet = {};
      for (var bi = 0; bi < BASELINE_Z.length; bi++) baseSet[BASELINE_Z[bi]] = true;
      for (var mi = 0; mi < zList.length; mi++) {
        if (!baseSet[zList[mi]]) newSet[zList[mi]] = true;
      }
    } else if (config.autoDetectModels && dm) {
      var rawList = config.modelScope === 'account'
        ? (Array.isArray(dm.accountZ) && dm.accountZ.length > 0 ? dm.accountZ : null)
        : (Array.isArray(dm.allZ) && dm.allZ.length > 0 ? dm.allZ : null);
      if (!rawList && Array.isArray(dm.models) && dm.models.length > 0) {
        rawList = dm.models.map(function (m) { return m && m.z; });
      }
      zList = parseValidZList(rawList).slice(0, MAX_ACTIVE_MODELS);
    }

    if (zList.length === 0) {
      zList = [1, 6, 2, 10];
      newSet = {};
    }

    var isClassic4 = zList.length === 4 &&
      zList.indexOf(1) >= 0 && zList.indexOf(2) >= 0 &&
      zList.indexOf(6) >= 0 && zList.indexOf(10) >= 0;

    if (isClassic4) {
      zList = [1, 6, 2, 10];
    } else {
      zList = zList.slice().sort(function (a, b) {
        var ea = Data.getElementByZ(a), eb = Data.getElementByZ(b);
        var da = ea ? (ea.col * 0.65 + ea.row * 1.15) : a;
        var db = eb ? (eb.col * 0.65 + eb.row * 1.15) : b;
        return da !== db ? da - db : a - b;
      });
    }

    var targets = [];
    for (var i = 0; i < zList.length; i++) {
      var z = zList[i];
      var el = Data.getElementByZ(z);
      if (!el) continue;
      var cm = classicByZ[z] || null;
      var colorT = isClassic4 && cm
        ? cm.colorT
        : (zList.length === 1 ? 0.5 : (0.08 + (i / (zList.length - 1)) * 0.88));
      var h1 = detHash(z * 1.37 + 0.5);
      var h2 = detHash(z * 2.13 + 0.9);
      var h3 = detHash(z * 3.11 + 1.7);
      targets.push({
        z: z,
        label: cm ? cm.label : ('Gemini ' + el.name),
        tableLabelPos: cm ? cm.tableLabelPos : null,
        starTip: cm ? cm.starTip : null,
        colorT: colorT,
        liftPx: cm ? cm.liftPx : (9.0 + h1 * 4.5),
        tiltDeg: cm ? cm.tiltDeg : ((h2 < 0.5 ? -1 : 1) * (4.5 + h3 * 1.1)),
        order: i,
        isNew: !!(config.highlightNewModels && newSet[z])
      });
    }
    if (targets.length === 0) return Data.GEMINI_TARGETS.slice();
    return targets;
  }

  function planTableLabels(geminiItems, allItems) {
    var cellRects = new Array(allItems.length);
    for (var i = 0; i < allItems.length; i++) {
      var c = allItems[i];
      cellRects[i] = {
        z: c.z,
        x: c.homeX - CELL_SIZE * 0.5,
        y: c.homeY - CELL_SIZE * 0.5,
        w: CELL_SIZE,
        h: CELL_SIZE
      };
    }

    var placedBoxes = [];
    var labels = [];

    function fits(box, skipZ) {
      if (!isInsideStage(box)) return false;
      for (var ci = 0; ci < cellRects.length; ci++) {
        if (cellRects[ci].z === skipZ) continue;
        if (boxesOverlap(box, cellRects[ci], 3)) return false;
      }
      for (var pi = 0; pi < placedBoxes.length; pi++) {
        if (boxesOverlap(box, placedBoxes[pi], 6)) return false;
      }
      return true;
    }

    for (var gi = 0; gi < geminiItems.length; gi++) {
      var gm = geminiItems[gi], tm = gm.gemini;
      var cx = gm.homeX, cy = gm.homeY;
      var candidates = [];

      if (tm.tableLabelPos) {
        candidates.push(buildLabelCandidate(tm.label, tm.tableLabelPos, cx, cy));
      }
      candidates.push(buildLabelCandidate(tm.label, 'right', cx, cy));
      candidates.push(buildLabelCandidate(tm.label, 'left', cx, cy));

      var topYs = [TABLE_TOP + (CELL_SIZE - 24) * 0.5, TABLE_TOP - 30, TABLE_TOP - 60, TABLE_TOP - 90, TABLE_TOP - 120, 18];
      for (var ti = 0; ti < topYs.length; ti++) {
        candidates.push(buildLabelCandidate(tm.label, 'top', cx, cy, undefined, topYs[ti]));
      }
      var botBase = TABLE_TOP + TABLE_H + 14;
      var botYs = [botBase, botBase + 30, botBase + 60, botBase + 90, STAGE_H - 42];
      for (var bi = 0; bi < botYs.length; bi++) {
        candidates.push(buildLabelCandidate(tm.label, 'bottom', cx, cy, undefined, botYs[bi]));
      }

      var chosen = null;
      for (var ki = 0; ki < candidates.length; ki++) {
        if (fits(candidates[ki], gm.z)) { chosen = candidates[ki]; break; }
      }

      if (!chosen) {
        // Fallback: shift horizontally across top/bottom margin lanes until strictly collision-free
        var preferTop = (cy <= CY);
        var wEst = Math.ceil(tm.label.length * 7.3 + 32);
        var lanes = preferTop
          ? [TABLE_TOP - 30, TABLE_TOP - 60, TABLE_TOP - 90, TABLE_TOP - 120, botBase, botBase + 30, botBase + 60]
          : [botBase, botBase + 30, botBase + 60, TABLE_TOP - 30, TABLE_TOP - 60, TABLE_TOP - 90, TABLE_TOP - 120];
        var shifts = [0, -80, 80, -160, 160, -240, 240, -340, 340, -440, 440, -540, 540];
        outer:
        for (var li = 0; li < lanes.length; li++) {
          var laneY = lanes[li];
          var mode = laneY < TABLE_TOP ? 'top' : 'bottom';
          for (var si = 0; si < shifts.length; si++) {
            var sx = clamp(cx - wEst * 0.5 + shifts[si], 16, STAGE_W - wEst - 16);
            var cand = buildLabelCandidate(tm.label, mode, cx, cy, sx, laneY);
            if (fits(cand, gm.z)) { chosen = cand; break outer; }
          }
        }
      }

      if (!chosen) {
        chosen = buildLabelCandidate(tm.label, cy <= CY ? 'top' : 'bottom', cx, cy, 16, cy <= CY ? 18 : STAGE_H - 42);
      }

      placedBoxes.push(chosen);
      labels.push({
        z: gm.z,
        text: tm.label,
        colorT: tm.colorT,
        lightStart: gm.lightStart,
        isNew: !!gm.isNew,
        box: chosen
      });
    }

    return labels;
  }

  // Generate 74 evenly arc-length-spaced perimeter slots around Gemini 4-pointed star (avoiding the 4 tip anchors)
  function generateStarOutlineSlots(reservedFractions, count) {
    var minClear = 0.012, candidates = [], samples = 720;
    for (var i = 0; i < samples; i++) {
      var u = i / samples, ok = true;
      for (var r = 0; r < reservedFractions.length; r++) {
        var d = Math.abs(u - reservedFractions[r]);
        if (Math.min(d, 1 - d) < minClear) { ok = false; break; }
      }
      if (ok) candidates.push(u);
    }
    var slots = [], step = candidates.length / count;
    for (var k = 0; k < count; k++) {
      var frac = candidates[Math.min(candidates.length - 1, Math.floor((k + 0.5) * step))];
      var s = Data.sampleStarAtFraction(frac);
      slots.push({
        layer: 'outline', u: frac,
        x: LOGO_CENTER_X + s.x * STAR_RADIUS, y: LOGO_CENTER_Y + s.y * STAR_RADIUS,
        tx: s.tx, ty: s.ty, angle: Math.atan2(s.y, s.x)
      });
    }
    return slots;
  }

  function generateStarInteriorSlots() {
    var raw = Data.STAR_INTERIOR_SLOTS, slots = new Array(raw.length);
    for (var k = 0; k < raw.length; k++) {
      var nx = raw[k][0], ny = raw[k][1], ang = Math.atan2(ny, nx);
      slots[k] = {
        layer: 'interior', u: k / raw.length,
        x: LOGO_CENTER_X + nx * STAR_RADIUS, y: LOGO_CENTER_Y + ny * STAR_RADIUS,
        tx: -Math.sin(ang), ty: Math.cos(ang), angle: ang
      };
    }
    return slots;
  }

  function assignByAngularMatch(srcItems, dstSlots) {
    srcItems.sort(function (a, b) { return a.homeAngle !== b.homeAngle ? a.homeAngle - b.homeAngle : a.z - b.z; });
    dstSlots.sort(function (a, b) { return a.angle !== b.angle ? a.angle - b.angle : a.u - b.u; });
    var M = srcItems.length, bestShift = 0, bestCost = Infinity;
    for (var shift = 0; shift < M; shift++) {
      var cost = 0;
      for (var k = 0; k < M; k++) {
        var o = srcItems[k], sl = dstSlots[(k + shift) % M];
        var dx = sl.x - o.homeX, dy = sl.y - o.homeY;
        cost += dx * dx + dy * dy;
      }
      if (cost < bestCost) { bestCost = cost; bestShift = shift; }
    }
    for (var i = 0; i < M; i++) srcItems[i].slot = dstSlots[(i + bestShift) % M];
  }

  // Build deterministic 9.60s scene plan (ALL 118 elements converge into the center Gemini Star!)
  function buildScenePlan(rawConfig, detectedModels) {
    var config = sanitizeConfig(rawConfig);
    var evaluationNowMs = rawConfig && Number.isFinite(Number(rawConfig.evaluationNowMs))
      ? Number(rawConfig.evaluationNowMs)
      : Date.now();
    var activeTargets = resolveActiveTargets(config, detectedModels, evaluationNowMs);
    var geminiByZ = {};
    for (var g = 0; g < activeTargets.length; g++) {
      geminiByZ[activeTargets[g].z] = activeTargets[g];
    }

    var items = [], ordinaryItems = [], geminiItems = [];
    for (var i = 0; i < Data.ELEMENTS.length; i++) {
      var el = Data.ELEMENTS[i], z = el[0], sym = el[1], row = el[2], col = el[3];
      var home = cellCenter(row, col), targetMeta = geminiByZ[z] || null;
      var h1 = detHash(z * 1.73 + 0.3), h2 = detHash(z * 2.91 + 1.1);
      var item = {
        z: z, sym: sym, row: row, col: col,
        homeX: home.x, homeY: home.y,
        homeAngle: Math.atan2(home.y - CY, home.x - CX),
        distFromCenter: Math.hypot(home.x - CX, home.y - CY),
        appearRank: 0, appearDelay: 0,
        isGemini: !!targetMeta, gemini: targetMeta,
        isNew: !!(targetMeta && targetMeta.isNew),
        role: targetMeta ? 'starTip' : 'outline',
        liftDelay: 0,
        liftPx: targetMeta ? targetMeta.liftPx : (12 + h1 * 12),
        tiltRad: ((targetMeta ? targetMeta.tiltDeg : ((h2 < 0.5 ? -1 : 1) * (3.0 + h1 * 4.2))) * Math.PI) / 180,
        slot: null, p0: null, p1: null, p2: null, p3: null,
        flightStartT: 0, flightEndT: 0,
        ordinaryTone: 0.72 + h1 * 0.26
      };
      if (targetMeta) geminiItems.push(item); else ordinaryItems.push(item);
      items.push(item);
    }

    // Unique cell-by-cell reveal rank across all 118 elements (0.00 -> 2.20s)
    var revealOrder = items.slice().sort(function (a, b) {
      var da = Math.abs(a.col - 8.5), db = Math.abs(b.col - 8.5);
      if (da !== db) return da - db;
      if (a.row !== b.row) return a.row - b.row;
      if (a.col !== b.col) return a.col - b.col;
      return a.z - b.z;
    });
    var cellStaggerSpan = TIMING.ORDER_END - 0.36;
    for (var r = 0; r < revealOrder.length; r++) {
      revealOrder[r].appearRank = r;
      revealOrder[r].appearDelay = (r / (revealOrder.length - 1)) * cellStaggerSpan;
    }

    // Assign dynamic Gemini elements to the 4 star tips first, then symmetric extra contour landmarks
    geminiItems.sort(function (a, b) { return a.gemini.order - b.gemini.order; });
    var geminiStagger = geminiItems.length <= 4
      ? TIMING.GEMINI_STAGGER
      : Math.min(TIMING.GEMINI_STAGGER, 0.38 / Math.max(1, geminiItems.length - 1));
    var usedU = {};
    var takenU = [];
    var reservedU = [];
    var assignedLandmarks = new Array(geminiItems.length);

    for (var g1 = 0; g1 < geminiItems.length; g1++) {
      var tm1 = geminiItems[g1].gemini;
      if (tm1.starTip && Data.STAR_LANDMARKS[tm1.starTip] !== undefined) {
        var prefU = Data.STAR_LANDMARKS[tm1.starTip];
        if (!usedU[prefU]) {
          usedU[prefU] = true;
          assignedLandmarks[g1] = prefU;
          takenU.push(prefU);
        }
      }
    }

    var primaryPool = [
      Data.STAR_LANDMARKS.topTip,
      Data.STAR_LANDMARKS.leftTip,
      Data.STAR_LANDMARKS.bottomTip,
      Data.STAR_LANDMARKS.rightTip
    ].filter(function (u) { return !usedU[u]; });
    var extraPool = (Data.EXTRA_STAR_LANDMARKS || []).filter(function (u) { return !usedU[u]; });

    function pickNearestLandmark(homeAngle, pool) {
      for (var fi = pool.length - 1; fi >= 0; fi--) {
        if (takenU.indexOf(pool[fi]) >= 0) pool.splice(fi, 1);
      }
      if (pool.length === 0) return undefined;
      var bestIdx = 0, bestDiff = Infinity;
      for (var pi = 0; pi < pool.length; pi++) {
        var sp = Data.sampleStarAtFraction(pool[pi]);
        var diff = Math.abs(shortestAngleDiff(homeAngle, Math.atan2(sp.y, sp.x)));
        if (diff < bestDiff) { bestDiff = diff; bestIdx = pi; }
      }
      var picked = pool.splice(bestIdx, 1)[0];
      if (picked !== undefined) takenU.push(picked);
      return picked;
    }

    function pickFarthestOutlineU(homeAngle) {
      var bestU = 0, bestClearance = -1, bestAngleDiff = Infinity;
      var samples = 720;
      for (var si = 0; si < samples; si++) {
        var u = si / samples;
        var clearance = Infinity;
        for (var ti = 0; ti < takenU.length; ti++) {
          var d = Math.abs(u - takenU[ti]);
          clearance = Math.min(clearance, Math.min(d, 1 - d));
        }
        if (clearance <= 0) continue;
        var sp = Data.sampleStarAtFraction(u);
        var angleDiff = Math.abs(shortestAngleDiff(homeAngle, Math.atan2(sp.y, sp.x)));
        if (clearance > bestClearance + 1e-7 || (Math.abs(clearance - bestClearance) <= 1e-7 && angleDiff < bestAngleDiff)) {
          bestClearance = clearance;
          bestAngleDiff = angleDiff;
          bestU = u;
        }
      }
      takenU.push(bestU);
      return bestU;
    }

    for (var g2 = 0; g2 < geminiItems.length; g2++) {
      if (assignedLandmarks[g2] !== undefined) continue;
      if (primaryPool.length > 0) {
        assignedLandmarks[g2] = pickNearestLandmark(geminiItems[g2].homeAngle, primaryPool);
      } else if (extraPool.length > 0) {
        assignedLandmarks[g2] = pickNearestLandmark(geminiItems[g2].homeAngle, extraPool);
      } else {
        // With every named anchor occupied, keep adding unique outline slots by
        // farthest-point sampling; never stack late models on an earlier slot.
        assignedLandmarks[g2] = pickFarthestOutlineU(geminiItems[g2].homeAngle);
      }
    }

    for (var gi = 0; gi < geminiItems.length; gi++) {
      var gm = geminiItems[gi], tm = gm.gemini;
      var tipU = assignedLandmarks[gi];
      reservedU.push(tipU);
      var s = Data.sampleStarAtFraction(tipU);
      gm.lightStart = TIMING.GEMINI_START + tm.order * geminiStagger;
      gm.liftDelay = Math.min(0.18, tm.order * 0.025);
      gm.slot = {
        layer: 'outline', u: tipU,
        x: LOGO_CENTER_X + s.x * STAR_RADIUS, y: LOGO_CENTER_Y + s.y * STAR_RADIUS,
        tx: s.tx, ty: s.ty, angle: Math.atan2(s.y, s.x)
      };
      gm.flightStartT = TIMING.OUTLINE_START - 0.14 + Math.min(0.16, tm.order * 0.03);
      gm.flightEndT = TIMING.OUTLINE_END - 0.04;
    }

    var tableLabels = planTableLabels(geminiItems, items);

    // Partition remaining ordinary elements dynamically into Wave A (star outline) & Wave B (interior fill)
    var byDist = ordinaryItems.slice().sort(function (a, b) {
      return a.distFromCenter !== b.distFromCenter ? a.distFromCenter - b.distFromCenter : a.z - b.z;
    });
    var interiorCount = Math.min(Data.STAR_INTERIOR_SLOTS.length, Math.max(0, ordinaryItems.length - 20));
    var interiorItems = byDist.slice(0, interiorCount);
    var outlineItems = byDist.slice(interiorCount);
    for (var ii = 0; ii < interiorItems.length; ii++) interiorItems[ii].role = 'interior';
    for (var oi = 0; oi < outlineItems.length; oi++) outlineItems[oi].role = 'outline';

    assignByAngularMatch(outlineItems, generateStarOutlineSlots(reservedU, outlineItems.length));
    assignByAngularMatch(interiorItems, generateStarInteriorSlots().slice(0, interiorItems.length));

    // Precompute smooth non-crossing Bezier trajectories for ALL 118 elements into the center Gemini Star
    for (var bi = 0; bi < items.length; bi++) {
      var it = items[bi];
      if (!it.isGemini) {
        it.liftDelay = 0.05 + clamp((it.row * 0.90 + Math.abs(it.col - 8.5) * 0.36) * 0.022, 0, 0.26);
        var normDist = clamp(it.distFromCenter / 560, 0, 1);
        if (it.role === 'outline') {
          it.flightStartT = TIMING.OUTLINE_START + normDist * 0.14;
          it.flightEndT = TIMING.OUTLINE_END - (1 - normDist) * 0.08;
        } else {
          it.flightStartT = TIMING.FILL_START + normDist * 0.14;
          it.flightEndT = TIMING.FILL_END - (1 - normDist) * 0.08;
        }
      }

      var p0 = { x: it.homeX, y: it.homeY - it.liftPx };
      var p3 = { x: it.slot.x, y: it.slot.y };
      var vx = p3.x - p0.x, vy = p3.y - p0.y;
      var chord = Math.max(40, Math.hypot(vx, vy));
      var sideSign = it.homeX < CX - 10 ? -1 : (it.homeX > CX + 10 ? 1 : 0);

      var upwardLift = it.isGemini ? 88 : (44 + clamp(chord * 0.11, 14, 52));
      var p1 = {
        x: p0.x + vx * 0.28 + sideSign * (it.isGemini ? 24 : 12),
        y: p0.y - upwardLift
      };

      var inLen = Math.max(1e-5, Math.hypot(vx, vy));
      var inDirX = vx / inLen, inDirY = vy / inLen;
      var tSign = (inDirX * it.slot.tx + inDirY * it.slot.ty) >= 0 ? 1 : -1;
      var blendX = inDirX * 0.62 + (it.slot.tx * tSign) * 0.38;
      var blendY = inDirY * 0.62 + (it.slot.ty * tSign) * 0.38;
      var bLen = Math.max(1e-5, Math.hypot(blendX, blendY));
      var lead = it.isGemini ? 62 : clamp(chord * 0.17, 20, 50);
      var p2 = { x: p3.x - (blendX / bLen) * lead, y: p3.y - (blendY / bLen) * lead };

      it.p0 = p0; it.p1 = p1; it.p2 = p2; it.p3 = p3;
    }

    return {
      config: config,
      items: items,
      ordinaryItems: ordinaryItems,
      outlineItems: outlineItems,
      interiorItems: interiorItems,
      geminiItems: geminiItems,
      tableLabels: tableLabels,
      timing: TIMING,
      totalActiveDuration: TIMING.SETTLE_END,
      totalDuration: TIMING.SETTLE_END + config.holdDuration,
      maxActiveModels: MAX_ACTIVE_MODELS
    };
  }

  // Continuous smooth virtual camera across 0.00 -> 9.60s (zero jump cuts)
  function evaluateCamera(t) {
    var introP = easeInOutSine(norm01(t, 0.00, 2.25));
    var scale = lerp(0.94, 1.00, introP);
    var panX = lerp(-14, 0, introP);
    var panY = lerp(5, 0, introP);

    scale += 0.018 * easeInOutSine(norm01(t, 2.20, 3.65));
    panY += -3.0 * easeInOutSine(norm01(t, 2.40, 3.65));

    scale -= 0.018 * easeInOutSine(norm01(t, 3.70, 5.45));
    panY += 3.0 * easeInOutSine(norm01(t, 3.70, 5.45));

    // Gentle sculptural breath during Video 1 3D peak lift -> recenter for Video 2 portal
    var liftBoost = easeInOutCubic(norm01(t, TIMING.MORPH_TILT_START, TIMING.MORPH_LIFT_END));
    var liftReturn = easeInOutCubic(norm01(t, TIMING.MORPH_LIFT_END, TIMING.MORPH_LOCK_END));
    scale += 0.055 * liftBoost - 0.055 * liftReturn;

    return { scale: scale, x: panX, y: panY };
  }

  // Video 1 morph state (5.45 -> 7.80s): Gemini 4-point star -> 3D tilt -> Antigravity Peak -> AG "A" Logo
  function evaluateMorph3D(t) {
    var tiltP = easeInOutCubic(norm01(t, TIMING.MORPH_TILT_START, TIMING.MORPH_TILT_END));
    var liftP = easeInOutCubic(norm01(t, TIMING.MORPH_TILT_END - 0.06, TIMING.MORPH_LIFT_END));
    var orbitBackP = easeInOutCubic(norm01(t, TIMING.MORPH_LIFT_END, TIMING.MORPH_LOCK_END));

    // Phase A: Flat Gemini Star tilting back into 3D perspective plane (5.45 -> 6.26s)
    var starSheetAlpha = 1 - easeInOutCubic(norm01(t, TIMING.MORPH_TILT_END - 0.04, TIMING.MORPH_TILT_END + 0.28));
    var starTiltXRad = (64 * Math.PI / 180) * tiltP;
    var starSpinZRad = (34 * Math.PI / 180) * tiltP;

    // Phase B: Rising 3D 4-legged Antigravity Canopy (5.96 -> 7.86s)
    var canopyIn = easeInOutCubic(norm01(t, TIMING.MORPH_TILT_END - 0.06, TIMING.MORPH_TILT_END + 0.24));
    var canopyToFlat = easeInOutCubic(norm01(t, TIMING.MORPH_LOCK_END - 0.14, TIMING.MORPH_LOCK_END + 0.04));

    var depthAmt = 1 - orbitBackP; // 1 at lift peak -> 0 at 7.80s lock
    var yawDeg = 29.0 * depthAmt;
    var pitchDeg = 15.5 * depthAmt;

    return {
      inMorph: t >= TIMING.MORPH_TILT_START && t <= TIMING.MORPH_LOCK_END + 0.06,
      tiltP: tiltP,
      liftP: liftP,
      orbitBackP: orbitBackP,
      starSheetAlpha: starSheetAlpha,
      starTiltXRad: starTiltXRad,
      starSpinZRad: starSpinZRad,
      canopyAlpha: canopyIn * (1 - canopyToFlat),
      canopyLiftP: liftP,
      depthSep: depthAmt,
      yawDeg: yawDeg,
      pitchDeg: pitchDeg,
      yawRad: (yawDeg * Math.PI) / 180,
      pitchRad: (pitchDeg * Math.PI) / 180,
      crownBreath: 0.055 * liftP * depthAmt,
      crownLightWave: Math.sin(norm01(t, TIMING.MORPH_TILT_END, TIMING.MORPH_LOCK_END) * Math.PI),
      agFlatAlpha: canopyToFlat
    };
  }

  // Video 2 outro state (7.80 -> 9.60s): Glowing Official Antigravity Logo -> 7 Concentric Arch Zoom Portal
  function evaluatePortal(t) {
    var agHoldIn = easeInOutCubic(norm01(t, TIMING.MORPH_LOCK_END - 0.14, TIMING.MORPH_LOCK_END + 0.04));
    var agPullOut = easeInCubic(norm01(t, TIMING.PORTAL_HOLD_END, TIMING.PORTAL_HOLD_END + 0.36));
    var solidLogoAlpha = agHoldIn * (1 - agPullOut);
    var solidLogoScale = lerp(1.00, 1.03, easeOutCubic(norm01(t, TIMING.MORPH_LOCK_END, TIMING.PORTAL_HOLD_END))) *
      lerp(1.00, 0.72, agPullOut);

    var rings = [];
    if (t >= TIMING.PORTAL_START && t <= TIMING.SETTLE_END + 0.05) {
      var rTime = t - TIMING.PORTAL_START;
      var totalDur = TIMING.SETTLE_END - TIMING.PORTAL_START; // 1.45s
      var colors = Data.RIPPLE_COLORS;
      var numRings = colors.length;
      for (var i = 0; i < numRings; i++) {
        var delay = i * 0.095;
        var ringDur = totalDur - (numRings - 1) * 0.075;
        var localT = (rTime - delay) / Math.max(0.22, ringDur);
        if (localT <= 0 || localT >= 1.03) continue;
        var u = clamp(localT, 0, 1);
        var fadeIn = clamp(u / 0.14, 0, 1);
        var fadeOut = 1 - clamp((u - 0.80) / 0.20, 0, 1);
        var alpha = fadeIn * fadeOut * (0.96 - i * 0.035);
        if (alpha <= 0.008) continue;
        rings.push({ index: i, color: colors[i], u: u, alpha: alpha });
      }
    }

    return {
      solidLogoAlpha: solidLogoAlpha,
      solidLogoScale: solidLogoScale,
      auraAlpha: solidLogoAlpha,
      rings: rings
    };
  }

  // Pure deterministic frame state at timestamp t (seconds)
  function evaluateFrame(tRaw, plan) {
    var realT = Math.max(0, Number(tRaw) || 0);
    // After the active timeline ends, hold the final settled portal frame for
    // the configured holdDuration instead of animating into a blank canvas.
    var t = Math.min(realT, TIMING.SETTLE_END);
    var cfg = plan.config;
    var cam = evaluateCamera(t);
    var morph = evaluateMorph3D(t);
    var portal = evaluatePortal(t);

    var bgLift = 0.18 + 0.10 * easeOutCubic(norm01(t, 0, TIMING.ORDER_END)) +
      0.06 * easeInOutSine(norm01(t, TIMING.COLOR_START, TIMING.MORPH_LIFT_END)) -
      0.16 * easeInOutCubic(norm01(t, TIMING.PORTAL_HOLD_END, TIMING.SETTLE_END));

    var dimIn = easeInOutCubic(norm01(t, TIMING.GEMINI_START, TIMING.GEMINI_START + 0.40));
    var liftBright = easeInOutCubic(norm01(t, TIMING.OUTLINE_START, TIMING.OUTLINE_END));
    var globalOrdinaryBrightness = lerp(1.0, 0.42, dimIn) + 0.42 * liftBright;

    // Gemini Star monochrome shell forms first (4.50 -> 4.92s), then 4-color reveal (4.92 -> 5.45s)
    var monoStarAlpha = easeInOutCubic(norm01(t, TIMING.MONO_STAR_START, TIMING.MONO_STAR_END));
    var starColorReveal = easeInOutCubic(norm01(t, TIMING.COLOR_START, TIMING.COLOR_END));
    var starContourAlpha = easeInOutCubic(norm01(t, TIMING.OUTLINE_END - 0.32, TIMING.OUTLINE_END + 0.04)) *
      (1 - easeInOutCubic(norm01(t, TIMING.COLOR_START, TIMING.COLOR_START + 0.35)));

    // Particles merge smoothly into the solid monochrome Gemini star before color emerges
    var particleFadeOut = 1 - easeInOutCubic(norm01(t, TIMING.MONO_STAR_START + 0.12, TIMING.MONO_STAR_END - 0.02));
    var breath = Math.sin(t * Math.PI * 2 / 1.8) * 0.04;

    var cells = new Array(plan.items.length);
    var trails = [];

    for (var i = 0; i < plan.items.length; i++) {
      var it = plan.items[i];
      var appearRaw = norm01(t, it.appearDelay, it.appearDelay + 0.36);
      var appearP = easeOutCubic(appearRaw);
      var appearOffsetY = (1 - appearP) * 6.0;
      var igniteGlow = Math.sin(clamp(appearRaw, 0, 1) * Math.PI) * (1 - dimIn * 0.7);

      var lightP = it.isGemini ? easeOutCubic(norm01(t, it.lightStart, it.lightStart + TIMING.GEMINI_LIGHT_DUR)) : 0;
      var liftStartT = TIMING.LIFT_START + it.liftDelay;
      var liftP = easeOutCubic(norm01(t, liftStartT, liftStartT + 0.56));
      var flightP = easeInOutCubic(norm01(t, it.flightStartT, it.flightEndT));

      var x = it.homeX, y = it.homeY + appearOffsetY, rot = 0;
      var holdScale = it.isGemini ? (1 + 0.058 * lightP) : 1.0;
      var scaleX = holdScale, scaleY = holdScale, cornerRadius = 5.0;
      var cellFillAlpha = 1.0, nodeAlpha = 0.0;

      if (liftP > 0 && flightP === 0) {
        var ft = Math.max(0, t - liftStartT);
        x = it.homeX + Math.sin(ft * 2.0 + it.z) * 3.0 * liftP;
        y = it.homeY - it.liftPx * liftP - Math.sin(ft * 1.5 + it.z * 0.7) * 2.2 * liftP;
        rot = it.tiltRad * liftP;
      } else if (flightP > 0) {
        var pt = cubicPoint(it.p0, it.p1, it.p2, it.p3, flightP);
        var tan = cubicTangent(it.p0, it.p1, it.p2, it.p3, flightP);
        x = pt.x; y = pt.y;
        rot = it.tiltRad + shortestAngleDiff(it.tiltRad, Math.atan2(tan.y, tan.x)) * easeInOutCubic(norm01(flightP, 0.08, 0.44));
        if (flightP < 0.56) {
          var m1 = easeInOutCubic(norm01(flightP, 0.06, 0.54));
          scaleX = lerp(holdScale, it.isGemini ? 0.34 : 0.25, m1);
          scaleY = lerp(holdScale, it.isGemini ? 0.072 : 0.050, m1);
          cornerRadius = lerp(5, 3, m1);
        } else {
          var m2 = easeInOutCubic(norm01(flightP, 0.56, 0.94));
          var endSize = it.isGemini ? 0.14 : (it.role === 'outline' ? 0.095 : 0.115);
          scaleX = lerp(it.isGemini ? 0.34 : 0.25, endSize, m2);
          scaleY = lerp(it.isGemini ? 0.072 : 0.050, endSize, m2);
          cornerRadius = lerp(3, 24, m2);
        }
        nodeAlpha = easeInOutCubic(norm01(flightP, 0.10, 0.44));
        cellFillAlpha = 1 - easeInOutCubic(norm01(flightP, 0.14, 0.44));
      }

      var dissolveP = it.isGemini
        ? easeInOutCubic(norm01(t, it.flightStartT + 0.04, it.flightStartT + 0.26))
        : easeInOutCubic(norm01(t, liftStartT + 0.04, liftStartT + 0.48));
      var borderWidth = Math.max(0, (it.isGemini ? 1.35 : 1.0) * (1 - dissolveP));
      var borderAlpha = Math.max(0, 1 - dissolveP);
      var symbolAlpha = 1 - easeOutCubic(norm01(t, it.flightStartT - 0.08, it.flightStartT + 0.22));

      // Fine 2.5px brand trails for the 4 Gemini elements while converging into the 4 Gemini Star tips
      if (it.isGemini && t > liftStartT && t < TIMING.MONO_STAR_END + 0.05) {
        var trAlpha = easeOutCubic(norm01(t, liftStartT, liftStartT + 0.16)) *
          (1 - easeInOutCubic(norm01(t, TIMING.OUTLINE_END - 0.04, TIMING.MONO_STAR_END)));
        if (trAlpha > 0.005) {
          var tPts;
          if (flightP <= 0) {
            tPts = [{ x: it.homeX, y: it.homeY }, { x: x, y: y }];
          } else {
            tPts = [];
            var tailStart = Math.max(0, flightP - 0.50);
            for (var ts = 0; ts <= 32; ts++) {
              var tp = cubicPoint(it.p0, it.p1, it.p2, it.p3, lerp(tailStart, flightP, ts / 32));
              tPts.push({ x: tp.x, y: tp.y });
            }
          }
          trails.push({ z: it.z, colorT: it.gemini.colorT, width: 2.5, alpha: trAlpha, points: tPts });
        }
      }

      cells[i] = {
        z: it.z, sym: it.sym, row: it.row, col: it.col, role: it.role,
        isGemini: it.isGemini, isNew: !!it.isNew, colorT: it.isGemini ? it.gemini.colorT : 0,
        ordinaryTone: it.ordinaryTone,
        x: x, y: y, rot: rot, scaleX: scaleX, scaleY: scaleY, cornerRadius: cornerRadius,
        alpha: appearP * particleFadeOut,
        brightness: it.isGemini ? 1.0 : globalOrdinaryBrightness,
        igniteGlow: it.isGemini ? igniteGlow * (1 - lightP) : igniteGlow,
        lightP: lightP, seepP: lightP, breath: breath,
        newIgnitionRingP: it.isNew ? norm01(t, it.lightStart + 0.08, it.lightStart + 0.62) : 0,
        newSparkleAlpha: it.isNew ? clamp(lightP * symbolAlpha * (0.76 + 0.24 * Math.sin(Math.max(0, t - it.lightStart) * 5.2)), 0, 1) : 0,
        borderWidth: borderWidth, borderAlpha: borderAlpha,
        symbolAlpha: symbolAlpha, cellFillAlpha: cellFillAlpha, nodeAlpha: nodeAlpha,
        flightP: flightP
      };
    }

    // Periodic table model labels (visible 2.20 -> 2.90s, fade cleanly when weightlessness begins)
    var labels = new Array(plan.tableLabels.length);
    for (var li = 0; li < plan.tableLabels.length; li++) {
      var lb = plan.tableLabels[li];
      var inA = easeOutCubic(norm01(t, lb.lightStart + 0.04, lb.lightStart + 0.26));
      var outA = 1 - easeInOutCubic(norm01(t, TIMING.LIFT_START, TIMING.LIFT_START + 0.20));
      labels[li] = {
        z: lb.z, text: lb.text, colorT: lb.colorT, isNew: !!lb.isNew, box: lb.box,
        alpha: inA * outA,
        offsetX: (1 - inA) * (lb.box.posMode === 'right' ? -6 : (lb.box.posMode === 'left' ? 6 : 0)),
        offsetY: (1 - inA) * (lb.box.posMode === 'top' ? 5 : (lb.box.posMode === 'bottom' ? -5 : 0)) - (1 - outA) * 4
      };
    }

    return {
      t: t,
      cam: cam,
      morph: morph,
      portal: portal,
      bgLift: bgLift,
      cells: cells,
      labels: labels,
      trails: trails,
      starContourAlpha: starContourAlpha,
      monoStarAlpha: monoStarAlpha,
      starColorReveal: starColorReveal,
      globalOpacity: 1,
      isComplete: realT >= TIMING.SETTLE_END + cfg.holdDuration
    };
  }

  // ---- Canvas Drawing Helpers ----

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
  }

  function traceUnitPoly(ctx, unitPts, cx, cy, r) {
    if (!unitPts.length) return;
    ctx.beginPath();
    ctx.moveTo(cx + unitPts[0][0] * r, cy + unitPts[0][1] * r);
    for (var i = 1; i < unitPts.length; i++) ctx.lineTo(cx + unitPts[i][0] * r, cy + unitPts[i][1] * r);
    ctx.closePath();
  }

  function traceProjectedPoly(ctx, pts) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  // Project a 2D point (u, v) on the Gemini Star tilted back in 3D perspective (Video 1 00:01 -> 00:02)
  function projectStarPt(u, v, cx, cy, r, tiltX, spinZ) {
    var cosZ = Math.cos(spinZ), sinZ = Math.sin(spinZ);
    var x1 = u * cosZ - v * sinZ;
    var y1 = u * sinZ + v * cosZ;
    var cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);
    var y2 = y1 * cosX;
    var z2 = y1 * sinX;
    var fov = 5.4;
    var persp = fov / (fov - z2);
    return [cx + x1 * persp * r, cy + (y2 + 0.18 * Math.sin(tiltX)) * persp * r];
  }

  function projectGeminiStar3D(cx, cy, r, tiltX, spinZ) {
    var unit = Data.GEMINI_STAR_UNIT;
    var pts = new Array(unit.length);
    for (var i = 0; i < unit.length; i++) {
      pts[i] = projectStarPt(unit[i][0], unit[i][1], cx, cy, r, tiltX, spinZ);
    }
    return pts;
  }

  // Project Rear (-1) or Front (+1) arch of the 3D Antigravity peak rising from tilted star (Video 1 00:03 -> 00:07)
  function projectCanopyArch3D(cx, cy, r, morph, zSign) {
    var unit = Data.AG_OUTER_UNIT;
    var cosY = Math.cos(morph.yawRad), sinY = Math.sin(morph.yawRad);
    var cosP = Math.cos(morph.pitchRad), sinP = Math.sin(morph.pitchRad);
    var fov = 6.2;
    var lift = morph.canopyLiftP; // 0 = low splayed mound rising from star -> 1 = full tall 4-leg peak
    var yStretch = (1 + morph.crownBreath) * lerp(0.54, 1.0, easeOutCubic(lift));
    var xSpread = lerp(1.22, 1.0, easeOutCubic(lift));
    var yDrop = lerp(0.24, 0.0, easeOutCubic(lift));

    var pts = new Array(unit.length);
    for (var i = 0; i < unit.length; i++) {
      var u = unit[i][0] * xSpread;
      var v = unit[i][1] * yStretch + yDrop;
      // Zero depth across upper crown dome so both arches share one seamless peak; smooth flare into 4 legs
      var vertW = smoothstep(unit[i][1], -0.68, 0.46);
      var z = zSign * lerp(0.76, 0.58, lift) * morph.depthSep * vertW;

      var xr = u * cosY + z * sinY;
      var zr = -u * sinY + z * cosY;
      var yr = v * cosP + zr * sinP;
      var zp = -v * sinP + zr * cosP;
      var persp = fov / (fov - zp);
      pts[i] = [cx + xr * persp * r, cy + yr * persp * r];
    }
    return pts;
  }

  function paintMonochromeShellMesh(ctx, cx, cy, r) {
    var g = ctx.createLinearGradient(cx - r * 0.4, cy - r, cx + r * 0.5, cy + r);
    g.addColorStop(0.00, '#EEF3FA'); g.addColorStop(0.45, '#CBD5E1'); g.addColorStop(1.00, '#94A3B8');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
  }

  // Exact official Google Gemini 4-color star mesh matching media_1797656274143_0bf27f87.jpg
  // (Red top, Golden-Yellow left, Emerald Green bottom, Royal Blue right)
  function paintGeminiStarMesh(ctx, cx, cy, r, tiltX, spinZ) {
    var tX = tiltX || 0, sZ = spinZ || 0;
    ctx.fillStyle = '#2E86FA';
    ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);

    function starBlob(u, v, radScale, rgb, midAlpha) {
      var p = (tX === 0 && sZ === 0) ? [cx + u * r, cy + v * r] : projectStarPt(u, v, cx, cy, r, tX, sZ);
      var gr = radScale * r;
      var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], gr);
      g.addColorStop(0.00, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',1)');
      g.addColorStop(0.46, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + midAlpha + ')');
      g.addColorStop(1.00, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
    }

    starBlob( 0.00, -0.82, 0.94, [240, 72, 66], 0.80);   // Coral red top tip
    starBlob(-0.82,  0.00, 0.94, [248, 184, 34], 0.82);  // Golden yellow left tip
    starBlob( 0.00,  0.82, 0.94, [52, 178, 96], 0.80);   // Emerald green bottom tip
    starBlob( 0.56,  0.04, 0.98, [46, 134, 250], 0.86);  // Royal blue right wing & core
  }

  // Exact official Antigravity arch multi-color mesh (matching Video 1 00:07 & Video 2 00:01)
  function paintOfficialAntigravityMesh(ctx, cx, cy, r) {
    var baseGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    baseGrad.addColorStop(0.00, '#3D96F2'); baseGrad.addColorStop(0.55, '#2E86FA'); baseGrad.addColorStop(1.00, '#3885F8');
    ctx.fillStyle = baseGrad; ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
    function blob(ox, oy, radScale, rgb, midAlpha) {
      var gx = cx + ox * r, gy = cy + oy * r, gr = radScale * r;
      var g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0.00, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',1)');
      g.addColorStop(0.46, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + midAlpha + ')');
      g.addColorStop(1.00, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
      ctx.fillStyle = g; ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
    }
    blob( 0.28, -0.56, 0.96, [240, 78, 66], 0.78);
    blob(-0.14, -0.78, 0.78, [246, 182, 42], 0.76);
    blob(-0.42, -0.26, 0.76, [72, 194, 112], 0.72);
    blob( 0.00,  0.14, 0.92, [44, 134, 248], 0.68);
  }

  function paintGeminiFinishMesh(ctx, cx, cy, r) {
    var baseGrad = ctx.createLinearGradient(cx - r * 0.9, cy + r * 0.9, cx + r * 0.85, cy - r * 0.9);
    baseGrad.addColorStop(0.00, '#4285F4'); baseGrad.addColorStop(0.50, '#9B72CB'); baseGrad.addColorStop(1.00, '#F28B82');
    ctx.fillStyle = baseGrad; ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
  }

  function paintAGFill(ctx, cx, cy, r, finish) {
    if (finish === 'gemini') paintGeminiFinishMesh(ctx, cx, cy, r);
    else paintOfficialAntigravityMesh(ctx, cx, cy, r);
  }

  // Monochrome -> 4-color Gemini Star (4.50 -> 5.45s)
  function drawGeminiStarWithReveal(ctx, cx, cy, r, monoAlpha, colorReveal) {
    if (monoAlpha <= 0.004) return;
    ctx.save();
    if (colorReveal < 0.995) {
      ctx.save();
      ctx.globalAlpha = monoAlpha * (1 - colorReveal * 0.85);
      traceUnitPoly(ctx, Data.GEMINI_STAR_UNIT, cx, cy, r);
      ctx.clip();
      paintMonochromeShellMesh(ctx, cx, cy, r);
      ctx.restore();
    }
    if (colorReveal > 0.004) {
      ctx.save();
      traceUnitPoly(ctx, Data.GEMINI_STAR_UNIT, cx, cy, r);
      ctx.clip();
      ctx.globalAlpha = monoAlpha * colorReveal;
      if (colorReveal < 0.99) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, lerp(r * 0.16, r * 1.5, easeOutCubic(colorReveal)), 0, Math.PI * 2);
        ctx.clip();
        paintGeminiStarMesh(ctx, cx, cy, r, 0, 0);
        ctx.restore();
        ctx.globalAlpha = monoAlpha * colorReveal * colorReveal * 0.85;
        paintGeminiStarMesh(ctx, cx, cy, r, 0, 0);
      } else {
        paintGeminiStarMesh(ctx, cx, cy, r, 0, 0);
      }
      ctx.restore();
    }
    ctx.globalAlpha = monoAlpha;
    traceUnitPoly(ctx, Data.GEMINI_STAR_UNIT, cx, cy, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  }

  // Video 1 morph renderer: tilted 3D Gemini star -> rising 4-legged Antigravity peak -> front-on lock
  function drawStarToCanopyMorph(ctx, cx, cy, r, morph, finish) {
    // 1. Tilting 3D Gemini Star Sheet (5.45 -> 6.26s)
    if (morph.starSheetAlpha > 0.004) {
      var srTilt = r * lerp(1.0, 1.16, morph.tiltP);
      var starPts = projectGeminiStar3D(cx, cy, srTilt, morph.starTiltXRad, morph.starSpinZRad);
      ctx.save();
      ctx.globalAlpha = morph.starSheetAlpha;
      traceProjectedPoly(ctx, starPts);
      ctx.clip();
      paintGeminiStarMesh(ctx, cx, cy, srTilt, morph.starTiltXRad, morph.starSpinZRad);
      // Soft perspective shading across tilted sheet
      var tiltShade = ctx.createLinearGradient(cx, cy - r * 0.6, cx, cy + r * 0.8);
      tiltShade.addColorStop(0.00, 'rgba(255, 255, 255,' + (0.10 * morph.tiltP).toFixed(3) + ')');
      tiltShade.addColorStop(1.00, 'rgba(10, 26, 74,' + (0.18 * morph.tiltP).toFixed(3) + ')');
      ctx.fillStyle = tiltShade;
      ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
      ctx.restore();
    }

    // 2. Rising & Orbiting 3D Four-Legged Antigravity Canopy (5.96 -> 7.84s)
    if (morph.canopyAlpha > 0.004) {
      var rearPts = projectCanopyArch3D(cx, cy, r, morph, -1);
      var frontPts = projectCanopyArch3D(cx, cy, r, morph, +1);
      var depth = morph.depthSep;

      ctx.save();
      ctx.globalAlpha = morph.canopyAlpha;

      // Soft cobalt grounded reflection underneath the rising 4 legs
      ctx.save();
      ctx.translate(cx, cy + r * 1.04);
      ctx.scale(1.15 + 0.25 * depth, 0.22);
      var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      rg.addColorStop(0.00, 'rgba(46, 134, 250,' + (0.16 * morph.canopyLiftP).toFixed(3) + ')');
      rg.addColorStop(0.55, 'rgba(38, 92, 196,' + (0.07 * morph.canopyLiftP).toFixed(3) + ')');
      rg.addColorStop(1.00, 'rgba(8, 11, 18, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Rear arch (Back-Left & Back-Right) with volumetric depth shading
      ctx.save();
      traceProjectedPoly(ctx, rearPts);
      ctx.clip();
      paintAGFill(ctx, cx, cy, r, finish);
      var shadeGrad = ctx.createLinearGradient(cx, cy - r * 0.85, cx, cy + r * 1.15);
      shadeGrad.addColorStop(0.00, 'rgba(10, 22, 60,' + (0.02 * depth).toFixed(3) + ')');
      shadeGrad.addColorStop(0.42, 'rgba(10, 28, 86,' + (0.24 * depth).toFixed(3) + ')');
      shadeGrad.addColorStop(1.00, 'rgba(8, 22, 72,' + (0.40 * depth).toFixed(3) + ')');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
      ctx.restore();

      // Front arch (Front-Left & Front-Right + seamless shared crown peak)
      ctx.save();
      traceProjectedPoly(ctx, frontPts);
      ctx.clip();
      paintAGFill(ctx, cx, cy, r, finish);
      var sheenX = cx + Math.sin(morph.yawRad) * r * 0.30, sheenY = cy - r * 0.62;
      var sheen = ctx.createRadialGradient(sheenX, sheenY, 0, sheenX, sheenY, r * 1.05);
      sheen.addColorStop(0.00, 'rgba(255, 248, 226,' + (0.18 * morph.crownLightWave).toFixed(3) + ')');
      sheen.addColorStop(0.45, 'rgba(255, 220, 170,' + (0.06 * morph.crownLightWave).toFixed(3) + ')');
      sheen.addColorStop(1.00, 'rgba(12, 34, 96,' + (0.12 * depth).toFixed(3) + ')');
      ctx.fillStyle = sheen;
      ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
      ctx.restore();

      if (depth < 0.35) {
        traceProjectedPoly(ctx, frontPts);
        ctx.strokeStyle = 'rgba(255, 255, 255,' + (0.14 * (1 - depth / 0.35)).toFixed(3) + ')';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Video 2 outro renderer: glowing solid Antigravity logo + 7 concentric colored arch zoom portal
  function drawAntigravityPortalOutro(ctx, cx, cy, r, portal, metrics, finish) {
    // 1. Solid Official Antigravity Logo with soft ambient brand aura (Video 2 00:01)
    if (portal.solidLogoAlpha > 0.004) {
      var sr = r * portal.solidLogoScale;
      ctx.save();
      ctx.globalAlpha = portal.solidLogoAlpha;

      // Restrained soft brand ambient aura behind logo (matching Video 2 frames 3-4)
      var aura = ctx.createRadialGradient(cx, cy - sr * 0.06, sr * 0.12, cx, cy, sr * 1.85);
      aura.addColorStop(0.00, 'rgba(84, 152, 255, 0.24)');
      aura.addColorStop(0.45, 'rgba(244, 148, 92, 0.08)');
      aura.addColorStop(1.00, 'rgba(8, 11, 18, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(cx - sr * 2.2, cy - sr * 2.2, sr * 4.4, sr * 4.4);

      ctx.save();
      traceUnitPoly(ctx, Data.AG_OUTER_UNIT, cx, cy, sr);
      ctx.clip();
      paintAGFill(ctx, cx, cy, sr, finish);
      ctx.restore();

      // Subtle luminous glass rim (matching Video 2 frame 4)
      traceUnitPoly(ctx, Data.AG_OUTER_UNIT, cx, cy, sr);
      ctx.strokeStyle = 'rgba(220, 238, 255, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }

    // 2. 7 Concentric Colored Antigravity Arch Ripples / Zoom Portal (Video 2 frames 6-8)
    if (portal.rings.length > 0) {
      // Cover full logical stage + any wide/tall viewport aspect cleanly
      var coverRadius = Math.hypot(metrics.viewportW, metrics.viewportH) / Math.max(0.2, metrics.scale);
      var maxScale = (coverRadius * 0.88) / Math.max(1, r);

      for (var i = 0; i < portal.rings.length; i++) {
        var ring = portal.rings[i];
        var sc = 0.42 * Math.pow(maxScale / 0.42, Math.pow(ring.u, 1.78));
        var lw = Math.max(2.2, 2.4 + sc * 1.45);

        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = ring.color;
        ctx.shadowBlur = Math.min(18, 6 + sc * 2.2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = lw;
        traceUnitPoly(ctx, Data.AG_OUTER_UNIT, cx, cy, r * sc);
        ctx.stroke();

        // Crisp white specular core line inside each concentric arch (matching Video 2)
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
        ctx.lineWidth = lw * 0.30;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function makeGeminiTileGradient(ctx, half, breath) {
    var shift = breath * 6;
    var g = ctx.createLinearGradient(-half - shift, -half + shift, half + shift, half - shift);
    g.addColorStop(0.00, '#4285F4'); g.addColorStop(0.52, '#9B72CB'); g.addColorStop(1.00, '#F28B82');
    return g;
  }

  function drawGeminiTrail(ctx, trail) {
    var pts = trail.points; if (!pts || pts.length < 2) return;
    var cHead = Data.sampleGeminiColor(trail.colorT);
    var cMid = Data.sampleGeminiColor(clamp(trail.colorT - 0.32, 0, 1));
    var grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
    grad.addColorStop(0.00, 'rgba(' + cMid[0] + ',' + cMid[1] + ',' + cMid[2] + ',0)');
    grad.addColorStop(0.40, 'rgba(' + cMid[0] + ',' + cMid[1] + ',' + cMid[2] + ',' + (trail.alpha * 0.56).toFixed(3) + ')');
    grad.addColorStop(1.00, 'rgba(' + cHead[0] + ',' + cHead[1] + ',' + cHead[2] + ',' + (trail.alpha * 0.92).toFixed(3) + ')');
    ctx.save();
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = grad; ctx.lineWidth = trail.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  function drawCell(ctx, cell) {
    if (cell.alpha <= 0.004) return;
    var half = CELL_SIZE * 0.5, a = cell.alpha;
    ctx.save(); ctx.translate(cell.x, cell.y);
    if (cell.rot !== 0) ctx.rotate(cell.rot);
    if (cell.scaleX !== 1 || cell.scaleY !== 1) ctx.scale(cell.scaleX, cell.scaleY);

    if (cell.cellFillAlpha > 0.005) {
      var fillA = a * cell.cellFillAlpha;
      roundRectPath(ctx, -half, -half, CELL_SIZE, CELL_SIZE, cell.cornerRadius);
      if (cell.isGemini) {
        ctx.fillStyle = 'rgba(15, 21, 33,' + (0.94 * fillA).toFixed(3) + ')'; ctx.fill();
        if (cell.seepP > 0.01) {
          ctx.save(); roundRectPath(ctx, -half, -half, CELL_SIZE, CELL_SIZE, cell.cornerRadius); ctx.clip();
          var grad = makeGeminiTileGradient(ctx, half, cell.breath);
          ctx.globalAlpha = clamp((0.28 + 0.14 * cell.seepP + cell.breath * 0.5) * fillA, 0, 1);
          ctx.fillStyle = grad; ctx.fillRect(-half, -half, CELL_SIZE, CELL_SIZE);
          var innerInset = lerp(2.0, half * 0.92, cell.seepP), innerW = Math.max(0, CELL_SIZE - innerInset * 2);
          if (innerW > 1) {
            ctx.globalAlpha = (1 - cell.seepP * 0.72) * 0.88 * fillA;
            roundRectPath(ctx, -innerW * 0.5, -innerW * 0.5, innerW, innerW, Math.max(1, cell.cornerRadius - 1));
            ctx.fillStyle = '#0E1320'; ctx.fill();
          }
          ctx.globalAlpha = clamp((0.68 + cell.breath * 0.8) * fillA, 0, 1);
          ctx.strokeStyle = grad; ctx.lineWidth = lerp(2.2, 1.8, cell.seepP);
          roundRectPath(ctx, -half + 1, -half + 1, CELL_SIZE - 2, CELL_SIZE - 2, Math.max(1, cell.cornerRadius - 0.5)); ctx.stroke();
          ctx.globalAlpha = clamp(0.85 * cell.seepP * fillA, 0, 1);
          ctx.fillStyle = grad; ctx.fillRect(-half + 7, half - 3.6, CELL_SIZE - 14, 1.8);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = 'rgba(20, 26, 39,' + (0.64 * clamp(cell.brightness, 0.35, 1.0) * fillA).toFixed(3) + ')'; ctx.fill();
      }
    }

    if (cell.nodeAlpha > 0.005) {
      var nA = a * cell.nodeAlpha;
      roundRectPath(ctx, -half, -half, CELL_SIZE, CELL_SIZE, cell.cornerRadius);
      if (cell.isGemini) {
        var gc = Data.sampleGeminiColor(cell.colorT);
        ctx.fillStyle = 'rgba(' + gc[0] + ',' + gc[1] + ',' + gc[2] + ',' + (0.95 * nA).toFixed(3) + ')';
      } else {
        var shade = Math.round(lerp(158, 232, cell.ordinaryTone)), blueBoost = Math.round(lerp(176, 246, cell.ordinaryTone));
        ctx.fillStyle = 'rgba(' + shade + ',' + Math.round(shade + 8) + ',' + blueBoost + ',' + (0.88 * nA).toFixed(3) + ')';
      }
      ctx.fill();
    }

    if (cell.borderAlpha > 0.01 && cell.borderWidth > 0.05) {
      var bA = a * cell.borderAlpha;
      roundRectPath(ctx, -half + 0.5, -half + 0.5, CELL_SIZE - 1, CELL_SIZE - 1, cell.cornerRadius);
      if (cell.isGemini && cell.lightP > 0.02) {
        ctx.globalAlpha = clamp(lerp(0.32, 0.96, cell.lightP) * bA, 0, 1);
        ctx.strokeStyle = makeGeminiTileGradient(ctx, half, cell.breath);
        ctx.lineWidth = lerp(1.0, 1.45, cell.lightP) * cell.borderWidth; ctx.stroke(); ctx.globalAlpha = 1;
      } else {
        var ig = cell.igniteGlow || 0;
        var strokeOp = (0.24 * clamp(cell.brightness, 0.35, 1.0) + 0.42 * ig) * bA;
        ctx.strokeStyle = 'rgba(' + Math.round(lerp(156, 224, ig)) + ',' + Math.round(lerp(174, 236, ig)) + ',' + Math.round(lerp(204, 255, ig)) + ',' + clamp(strokeOp, 0, 0.85).toFixed(3) + ')';
        ctx.lineWidth = cell.borderWidth * (1 + 0.25 * ig); ctx.stroke();
      }
    }

    if (cell.isNew && cell.newIgnitionRingP > 0.01 && cell.newIgnitionRingP < 0.99 && cell.cellFillAlpha > 0.2) {
      var ringPad = easeOutCubic(cell.newIgnitionRingP) * 7.5;
      var ringAlpha = (1 - cell.newIgnitionRingP) * 0.56 * a * cell.cellFillAlpha;
      if (ringAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = clamp(ringAlpha, 0, 1);
        ctx.strokeStyle = makeGeminiTileGradient(ctx, half + ringPad, cell.breath);
        ctx.lineWidth = 1.1;
        roundRectPath(ctx, -half - ringPad, -half - ringPad, CELL_SIZE + ringPad * 2, CELL_SIZE + ringPad * 2, cell.cornerRadius + ringPad * 0.45);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (cell.symbolAlpha > 0.01) {
      var txtA = a * cell.symbolAlpha, br = clamp(cell.brightness, 0.35, 1.0), ig2 = cell.igniteGlow || 0;
      var numOp = cell.isGemini ? lerp(0.56, 0.92, cell.lightP) * txtA : ((0.54 * br + 0.28 * ig2) * txtA);
      var symOp = cell.isGemini ? lerp(0.84, 1.00, cell.lightP) * txtA : ((0.88 * br + 0.12 * ig2) * txtA);
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.font = '500 9.5px "JetBrains Mono", "Cascadia Code", "Consolas", "Segoe UI", monospace';
      ctx.fillStyle = cell.isGemini ? 'rgba(220, 232, 255,' + clamp(numOp, 0, 1).toFixed(3) + ')' : 'rgba(156, 172, 196,' + clamp(numOp, 0, 1).toFixed(3) + ')';
      ctx.fillText(String(cell.z), -half + 5.5, -half + 4.5);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.font = (cell.isGemini ? '600 ' : '500 ') + '15.5px "SF Pro Display", "Segoe UI", "Inter", system-ui, sans-serif';
      ctx.fillStyle = cell.isGemini ? 'rgba(248, 250, 255,' + clamp(symOp, 0, 1).toFixed(3) + ')' : 'rgba(216, 224, 236,' + clamp(symOp, 0, 1).toFixed(3) + ')';
      ctx.fillText(cell.sym, 0, 5.5);

      if (cell.isNew && cell.newSparkleAlpha > 0.02) {
        drawMicroSparkle(ctx, half - 7.5, -half + 8.0, 3.4, a * cell.newSparkleAlpha);
      }
    }
    ctx.restore();
  }

  function drawMicroSparkle(ctx, cx, cy, r, alpha) {
    if (alpha <= 0.01) return;
    var waist = r * 0.24;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    var halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.1);
    halo.addColorStop(0.0, 'rgba(182, 152, 240, 0.55)');
    halo.addColorStop(1.0, 'rgba(182, 152, 240, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + waist, cy - waist, cx + r, cy);
    ctx.quadraticCurveTo(cx + waist, cy + waist, cx, cy + r);
    ctx.quadraticCurveTo(cx - waist, cy + waist, cx - r, cy);
    ctx.quadraticCurveTo(cx - waist, cy - waist, cx, cy - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLabel(ctx, label) {
    if (!label || label.alpha <= 0.005) return;
    var b = label.box, c = Data.sampleGeminiColor(label.colorT);
    ctx.save(); ctx.globalAlpha = label.alpha; ctx.translate(label.offsetX || 0, label.offsetY || 0);
    ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.55)'; ctx.lineWidth = 1; ctx.beginPath();
    if (b.posMode === 'top' || b.posMode === 'bottom') {
      var targetY = b.posMode === 'top' ? b.stemYTop : b.stemYBot;
      if (b.stemX >= b.x + 6 && b.stemX <= b.x + b.w - 6) {
        ctx.moveTo(b.stemX, b.posMode === 'top' ? b.stemYBot : b.stemYTop);
        ctx.lineTo(b.stemX, targetY);
      } else {
        var midYElbow = b.y + b.h * 0.5;
        var edgeX = b.stemX < b.x ? (b.x - 3) : (b.x + b.w + 3);
        ctx.moveTo(b.stemX, b.posMode === 'top' ? b.stemYBot : b.stemYTop);
        ctx.lineTo(b.stemX, midYElbow);
        ctx.lineTo(edgeX, midYElbow);
      }
    } else {
      ctx.moveTo(b.stemX1, b.stemY); ctx.lineTo(b.stemX2, b.stemY);
    }
    ctx.stroke();
    var dotX = b.x + 6, midY = b.y + b.h * 0.5;
    if (label.isNew) {
      ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.34)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(dotX, midY, 6.2, 0, Math.PI * 2); ctx.stroke();
      drawMicroSparkle(ctx, dotX, midY, 3.8, 1);
    } else {
      ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      ctx.beginPath(); ctx.arc(dotX, midY, 2.75, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = '500 12.5px "SF Pro Display", "Segoe UI", "Inter", system-ui, sans-serif';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(232, 239, 252, 0.94)';
    ctx.fillText(label.text, dotX + 9, midY + 0.5);
    ctx.restore();
  }

  function renderFrame(ctx, state, metrics, config) {
    var W = metrics.viewportW, H = metrics.viewportH;
    var finish = (config && config.logoFinish === 'gemini') ? 'gemini' : 'official';
    var cam = state.cam;

    // 1. Deep dark blue-slate #080B12 backdrop with soft center radial lift
    ctx.fillStyle = '#080B12';
    ctx.fillRect(0, 0, W, H);

    var rad = Math.max(W, H) * 0.58;
    var bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.49, rad * 0.04, W * 0.5, H * 0.5, rad);
    bgGrad.addColorStop(0.00, 'rgba(38, 56, 92,' + Math.max(0, state.bgLift).toFixed(3) + ')');
    bgGrad.addColorStop(0.42, 'rgba(18, 26, 44,' + Math.max(0, state.bgLift * 0.45).toFixed(3) + ')');
    bgGrad.addColorStop(1.00, 'rgba(8, 11, 18, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = state.globalOpacity;
    ctx.translate(metrics.offsetX, metrics.offsetY);
    ctx.scale(metrics.scale, metrics.scale);

    // Camera-transformed central stage
    ctx.save();
    ctx.translate(CX + cam.x, CY + cam.y);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-CX, -CY);

    // 2. Hairline Gemini Star outline guide as outline particles finish landing
    if (state.starContourAlpha > 0.005) {
      ctx.save();
      traceUnitPoly(ctx, Data.GEMINI_STAR_UNIT, LOGO_CENTER_X, LOGO_CENTER_Y, STAR_RADIUS);
      ctx.strokeStyle = 'rgba(203, 213, 225,' + (0.36 * state.starContourAlpha).toFixed(3) + ')';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Gemini brand trails & all 118 periodic cells / converging monochrome particles
    for (var ti = 0; ti < state.trails.length; ti++) drawGeminiTrail(ctx, state.trails[ti]);
    for (var i = 0; i < state.cells.length; i++) if (!state.cells[i].isGemini) drawCell(ctx, state.cells[i]);
    for (var gi = 0; gi < state.cells.length; gi++) if (state.cells[gi].isGemini) drawCell(ctx, state.cells[gi]);
    for (var li = 0; li < state.labels.length; li++) drawLabel(ctx, state.labels[li]);

    // 4. Flat Gemini Star (monochrome -> 4-color reveal, 4.50 -> 5.45s)
    if (state.t < TIMING.MORPH_TILT_START && state.monoStarAlpha > 0.004) {
      drawGeminiStarWithReveal(ctx, LOGO_CENTER_X, LOGO_CENTER_Y, STAR_RADIUS, state.monoStarAlpha, state.starColorReveal);
    }

    // 5. Video 1 Morph: Gemini 4-Pointed Star -> 3D Antigravity Peak -> Official Antigravity "A" (5.45 -> 7.80s)
    if (state.morph.inMorph) {
      drawStarToCanopyMorph(ctx, LOGO_CENTER_X, LOGO_CENTER_Y, LOGO_RADIUS, state.morph, finish);
    }

    // 6. Video 2 Outro: Glowing Antigravity Logo -> 7 Concentric Colored Arch Zoom Portal (7.80 -> 9.60s)
    if (state.portal.solidLogoAlpha > 0.004 || state.portal.rings.length > 0) {
      drawAntigravityPortalOutro(ctx, LOGO_CENTER_X, LOGO_CENTER_Y, LOGO_RADIUS, state.portal, metrics, finish);
    }

    ctx.restore();
    ctx.restore();
  }

  // Optional restrained Web Audio synthesizer (strictly muted unless sound: true)
  function createAudioController(enabled, initialSpeed) {
    var ctx = null, master = null, activeSources = [];
    var liftPlayed = false, morphPlayed = false, lockPlayed = false, portalPlayed = false;
    var active = !!enabled;
    var speed = Math.max(0.5, Math.min(2, Number(initialSpeed) || 1));
    var lastT = 0;

    function track(src) {
      activeSources.push(src);
      src.addEventListener('ended', function () {
        var idx = activeSources.indexOf(src);
        if (idx >= 0) activeSources.splice(idx, 1);
      });
    }
    function stopActive(fadeSec) {
      if (!ctx) { activeSources = []; return; }
      var now = ctx.currentTime;
      var fade = Math.max(0.02, Number(fadeSec) || 0);
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + fade);
      } catch (_) {}
      for (var i = 0; i < activeSources.length; i++) {
        try { activeSources[i].stop(now + fade); } catch (_) {}
      }
      activeSources = [];
    }
    function ensureContext() {
      if (!active || typeof window === 'undefined') return null;
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!ctx || ctx.state === 'closed') {
        try {
          ctx = new AudioCtor();
          master = ctx.createGain();
          master.connect(ctx.destination);
        } catch (_err) { ctx = null; master = null; return null; }
      }
      if (master) {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setValueAtTime(1, ctx.currentTime);
        } catch (_) {}
      }
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      return ctx;
    }
    function scaled(sec) { return sec / speed; }
    function playAirLift() {
      var ac = ensureContext(); if (!ac) return;
      var now = ac.currentTime, dur = scaled(0.72), bufLen = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, bufLen, ac.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < bufLen; i++) ch[i] = detHash(i * 0.73 + 1.9) * 2 - 1;
      var src = ac.createBufferSource(); src.buffer = buf;
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(120, now); lp.frequency.exponentialRampToValueAtTime(320, now + scaled(0.28)); lp.frequency.exponentialRampToValueAtTime(100, now + dur);
      var gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, now); gain.gain.linearRampToValueAtTime(0.042, now + scaled(0.20)); gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(lp); lp.connect(gain); gain.connect(master); track(src); src.start(now); src.stop(now + dur + 0.02);
    }
    function playPeakSwell() {
      var ac = ensureContext(); if (!ac) return;
      var now = ac.currentTime, freqs = [330, 495];
      for (var i = 0; i < freqs.length; i++) {
        var osc = ac.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], now); osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.25, now + scaled(0.75));
        var g = ac.createGain();
        g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.018 / (i + 1), now + scaled(0.25)); g.gain.exponentialRampToValueAtTime(0.0001, now + scaled(0.90));
        osc.connect(g); g.connect(master); track(osc); osc.start(now); osc.stop(now + scaled(0.95) + 0.02);
      }
    }
    function playGlassChime() {
      var ac = ensureContext(); if (!ac) return;
      var now = ac.currentTime, freqs = [880, 1318.5, 1760], gains = [0.036, 0.018, 0.009];
      for (var i = 0; i < freqs.length; i++) {
        var osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(freqs[i], now);
        var g = ac.createGain();
        g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(gains[i], now + scaled(0.015)); g.gain.exponentialRampToValueAtTime(0.0001, now + scaled(0.42 - i * 0.05));
        osc.connect(g); g.connect(master); track(osc); osc.start(now); osc.stop(now + scaled(0.46) + 0.02);
      }
    }
    function playPortalWhoosh() {
      var ac = ensureContext(); if (!ac) return;
      var now = ac.currentTime, dur = scaled(0.95), bufLen = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, bufLen, ac.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < bufLen; i++) ch[i] = detHash(i * 1.13 + 3.7) * 2 - 1;
      var src = ac.createBufferSource(); src.buffer = buf;
      var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(220, now); bp.frequency.exponentialRampToValueAtTime(920, now + scaled(0.55)); bp.frequency.exponentialRampToValueAtTime(280, now + dur);
      var gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, now); gain.gain.linearRampToValueAtTime(0.032, now + scaled(0.25)); gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp); bp.connect(gain); gain.connect(master); track(src); src.start(now); src.stop(now + dur + 0.02);
    }
    var cues = [
      { start: TIMING.LIFT_START, play: playAirLift, done: function () { return liftPlayed; }, mark: function () { liftPlayed = true; } },
      { start: TIMING.MORPH_TILT_END, play: playPeakSwell, done: function () { return morphPlayed; }, mark: function () { morphPlayed = true; } },
      { start: TIMING.MORPH_LOCK_END, play: playGlassChime, done: function () { return lockPlayed; }, mark: function () { lockPlayed = true; } },
      { start: TIMING.PORTAL_HOLD_END, play: playPortalWhoosh, done: function () { return portalPlayed; }, mark: function () { portalPlayed = true; } }
    ];
    function clearFlags() { liftPlayed = false; morphPlayed = false; lockPlayed = false; portalPlayed = false; }
    return {
      unlock: function () { if (active) ensureContext(); },
      reset: function (newEnabled, newSpeed) {
        if (newEnabled !== undefined) active = !!newEnabled;
        if (newSpeed !== undefined) speed = Math.max(0.5, Math.min(2, Number(newSpeed) || 1));
        stopActive(0.06);
        clearFlags();
        lastT = 0;
        if (!active && ctx) {
          try { ctx.close().catch(function () {}); } catch (_) {}
          ctx = null; master = null;
        }
      },
      tick: function (t) {
        if (!active) return;
        var prevT = lastT;
        lastT = t;
        if (t < prevT - 0.05) return;
        var jumped = (t - prevT) > 0.75;
        var lastDue = -1;
        if (jumped) {
          for (var j = 0; j < cues.length; j++) if (t >= cues[j].start) lastDue = j;
          for (var k = 0; k < cues.length; k++) {
            if (k < lastDue) cues[k].mark();
            else if (k === lastDue) { cues[k].mark(); cues[k].play(); }
          }
          return;
        }
        for (var i = 0; i < cues.length; i++) {
          if (!cues[i].done() && t >= cues[i].start) { cues[i].mark(); cues[i].play(); }
        }
      },
      dispose: function () {
        active = false;
        stopActive(0.03);
        clearFlags();
        if (ctx) { try { ctx.close().catch(function () {}); } catch (_) {} ctx = null; master = null; }
      }
    };
  }

  return {
    STAGE_W: STAGE_W,
    STAGE_H: STAGE_H,
    CELL_SIZE: CELL_SIZE,
    CELL_GAP: CELL_GAP,
    TABLE_LEFT: TABLE_LEFT,
    TABLE_TOP: TABLE_TOP,
    TABLE_W: TABLE_W,
    TABLE_H: TABLE_H,
    STAR_RADIUS: STAR_RADIUS,
    LOGO_CENTER_X: LOGO_CENTER_X,
    LOGO_CENTER_Y: LOGO_CENTER_Y,
    LOGO_RADIUS: LOGO_RADIUS,
    MAX_ACTIVE_MODELS: MAX_ACTIVE_MODELS,
    TIMING: TIMING,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    sanitizeConfig: sanitizeConfig,
    computeStageMetrics: computeStageMetrics,
    buildScenePlan: buildScenePlan,
    evaluateFrame: evaluateFrame,
    renderFrame: renderFrame,
    createAudioController: createAudioController
  };
}));
