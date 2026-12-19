/* ============================================================================
 * periodic-data.js — 118 IUPAC Elements, Official Gemini 4-Pointed Star Contour
 * & Interior Lattice, Official Antigravity Arch Contour & 7-Ring Ripple Palette
 * (UMD: compatible with file:// & Node.js, zero randomness)
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) {
    module.exports = factory();
  } else {
    root.PeriodicSplashData = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  // Restrained Gemini brand gradient for periodic-table highlight cells & trails
  var GEMINI_STOPS = [
    [0.00, [66, 133, 244]],   // #4285F4
    [0.52, [155, 114, 203]],  // #9B72CB
    [1.00, [242, 139, 130]]   // #F28B82
  ];

  // Official concentric Antigravity arch zoom-portal palette (outermost -> innermost, matching Video 2)
  var RIPPLE_COLORS = [
    '#F6C958', // 1: golden yellow
    '#F06B54', // 2: coral red
    '#57CE82', // 3: emerald green
    '#47B5F8', // 4: sky cyan
    '#2F86FA', // 5: signature Antigravity royal blue
    '#6E9CFF', // 6: soft periwinkle blue
    '#B6DAFF'  // 7: crisp ice blue
  ];

  // Exact 118 IUPAC elements: [atomicNumber, symbol, row (0..8), col (0..17)]
  var ELEMENTS = [
    // Period 1
    [1, 'H', 0, 0], [2, 'He', 0, 17],
    // Period 2
    [3, 'Li', 1, 0], [4, 'Be', 1, 1],
    [5, 'B', 1, 12], [6, 'C', 1, 13], [7, 'N', 1, 14], [8, 'O', 1, 15], [9, 'F', 1, 16], [10, 'Ne', 1, 17],
    // Period 3
    [11, 'Na', 2, 0], [12, 'Mg', 2, 1],
    [13, 'Al', 2, 12], [14, 'Si', 2, 13], [15, 'P', 2, 14], [16, 'S', 2, 15], [17, 'Cl', 2, 16], [18, 'Ar', 2, 17],
    // Period 4
    [19, 'K', 3, 0], [20, 'Ca', 3, 1], [21, 'Sc', 3, 2], [22, 'Ti', 3, 3], [23, 'V', 3, 4], [24, 'Cr', 3, 5],
    [25, 'Mn', 3, 6], [26, 'Fe', 3, 7], [27, 'Co', 3, 8], [28, 'Ni', 3, 9], [29, 'Cu', 3, 10], [30, 'Zn', 3, 11],
    [31, 'Ga', 3, 12], [32, 'Ge', 3, 13], [33, 'As', 3, 14], [34, 'Se', 3, 15], [35, 'Br', 3, 16], [36, 'Kr', 3, 17],
    // Period 5
    [37, 'Rb', 4, 0], [38, 'Sr', 4, 1], [39, 'Y', 4, 2], [40, 'Zr', 4, 3], [41, 'Nb', 4, 4], [42, 'Mo', 4, 5],
    [43, 'Tc', 4, 6], [44, 'Ru', 4, 7], [45, 'Rh', 4, 8], [46, 'Pd', 4, 9], [47, 'Ag', 4, 10], [48, 'Cd', 4, 11],
    [49, 'In', 4, 12], [50, 'Sn', 4, 13], [51, 'Sb', 4, 14], [52, 'Te', 4, 15], [53, 'I', 4, 16], [54, 'Xe', 4, 17],
    // Period 6 (57 La in group 3; 58-71 below in row 7)
    [55, 'Cs', 5, 0], [56, 'Ba', 5, 1], [57, 'La', 5, 2], [72, 'Hf', 5, 3], [73, 'Ta', 5, 4], [74, 'W', 5, 5],
    [75, 'Re', 5, 6], [76, 'Os', 5, 7], [77, 'Ir', 5, 8], [78, 'Pt', 5, 9], [79, 'Au', 5, 10], [80, 'Hg', 5, 11],
    [81, 'Tl', 5, 12], [82, 'Pb', 5, 13], [83, 'Bi', 5, 14], [84, 'Po', 5, 15], [85, 'At', 5, 16], [86, 'Rn', 5, 17],
    // Period 7 (89 Ac in group 3; 90-103 below in row 8)
    [87, 'Fr', 6, 0], [88, 'Ra', 6, 1], [89, 'Ac', 6, 2], [104, 'Rf', 6, 3], [105, 'Db', 6, 4], [106, 'Sg', 6, 5],
    [107, 'Bh', 6, 6], [108, 'Hs', 6, 7], [109, 'Mt', 6, 8], [110, 'Ds', 6, 9], [111, 'Rg', 6, 10], [112, 'Cn', 6, 11],
    [113, 'Nh', 6, 12], [114, 'Fl', 6, 13], [115, 'Mc', 6, 14], [116, 'Lv', 6, 15], [117, 'Ts', 6, 16], [118, 'Og', 6, 17],
    // Lanthanides (f-block row 7, cols 3..16)
    [58, 'Ce', 7, 3], [59, 'Pr', 7, 4], [60, 'Nd', 7, 5], [61, 'Pm', 7, 6], [62, 'Sm', 7, 7], [63, 'Eu', 7, 8],
    [64, 'Gd', 7, 9], [65, 'Tb', 7, 10], [66, 'Dy', 7, 11], [67, 'Ho', 7, 12], [68, 'Er', 7, 13], [69, 'Tm', 7, 14],
    [70, 'Yb', 7, 15], [71, 'Lu', 7, 16],
    // Actinides (f-block row 8, cols 3..16)
    [90, 'Th', 8, 3], [91, 'Pa', 8, 4], [92, 'U', 8, 5], [93, 'Np', 8, 6], [94, 'Pu', 8, 7], [95, 'Am', 8, 8],
    [96, 'Cm', 8, 9], [97, 'Bk', 8, 10], [98, 'Cf', 8, 11], [99, 'Es', 8, 12], [100, 'Fm', 8, 13], [101, 'Md', 8, 14],
    [102, 'No', 8, 15], [103, 'Lr', 8, 16]
  ];

  // Exact 118 IUPAC English element names in atomic-number order (1..118)
  var ELEMENT_NAMES = [
    'Hydrogen', 'Helium',
    'Lithium', 'Beryllium', 'Boron', 'Carbon', 'Nitrogen', 'Oxygen', 'Fluorine', 'Neon',
    'Sodium', 'Magnesium', 'Aluminum', 'Silicon', 'Phosphorus', 'Sulfur', 'Chlorine', 'Argon',
    'Potassium', 'Calcium', 'Scandium', 'Titanium', 'Vanadium', 'Chromium', 'Manganese', 'Iron', 'Cobalt', 'Nickel', 'Copper', 'Zinc', 'Gallium', 'Germanium', 'Arsenic', 'Selenium', 'Bromine', 'Krypton',
    'Rubidium', 'Strontium', 'Yttrium', 'Zirconium', 'Niobium', 'Molybdenum', 'Technetium', 'Ruthenium', 'Rhodium', 'Palladium', 'Silver', 'Cadmium', 'Indium', 'Tin', 'Antimony', 'Tellurium', 'Iodine', 'Xenon',
    'Cesium', 'Barium', 'Lanthanum', 'Cerium', 'Praseodymium', 'Neodymium', 'Promethium', 'Samarium', 'Europium', 'Gadolinium', 'Terbium', 'Dysprosium', 'Holmium', 'Erbium', 'Thulium', 'Ytterbium', 'Lutetium',
    'Hafnium', 'Tantalum', 'Tungsten', 'Rhenium', 'Osmium', 'Iridium', 'Platinum', 'Gold', 'Mercury', 'Thallium', 'Lead', 'Bismuth', 'Polonium', 'Astatine', 'Radon',
    'Francium', 'Radium', 'Actinium', 'Thorium', 'Protactinium', 'Uranium', 'Neptunium', 'Plutonium', 'Americium', 'Curium', 'Berkelium', 'Californium', 'Einsteinium', 'Fermium', 'Mendelevium', 'Nobelium', 'Lawrencium',
    'Rutherfordium', 'Dubnium', 'Seaborgium', 'Bohrium', 'Hassium', 'Meitnerium', 'Darmstadtium', 'Roentgenium', 'Copernicium', 'Nihonium', 'Flerovium', 'Moscovium', 'Livermorium', 'Tennessine', 'Oganesson'
  ];

  var ELEMENT_BY_Z = {};
  var ELEMENT_BY_NAME = {};
  for (var ei = 0; ei < ELEMENTS.length; ei++) {
    var eRow = ELEMENTS[ei];
    var eZ = eRow[0];
    var eObj = {
      z: eZ,
      sym: eRow[1],
      name: ELEMENT_NAMES[eZ - 1] || eRow[1],
      row: eRow[2],
      col: eRow[3]
    };
    ELEMENT_BY_Z[eZ] = eObj;
    ELEMENT_BY_NAME[eObj.name.toLowerCase()] = eObj;
  }
  // British / alternative IUPAC spelling aliases
  ELEMENT_BY_NAME.aluminium = ELEMENT_BY_Z[13];
  ELEMENT_BY_NAME.sulphur = ELEMENT_BY_Z[16];
  ELEMENT_BY_NAME.caesium = ELEMENT_BY_Z[55];

  function getElementByZ(z) {
    var n = Number(z);
    if (!Number.isInteger(n) || n < 1 || n > 118) return null;
    return ELEMENT_BY_Z[n] || null;
  }

  function findElementByName(name) {
    if (!name || typeof name !== 'string') return null;
    var key = name.trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(ELEMENT_BY_NAME, key) ? ELEMENT_BY_NAME[key] : null;
  }

  // Authentic Google Antigravity Gemini model markers (converge directly into the 4 Gemini star tips!)
  // Spatially matched to avoid crossing paths:
  //   1 H  (top-left)       -> leftTip   (-0.98, 0)
  //   6 C  (upper-center-R) -> bottomTip (0, +0.98)
  //   2 He (top-right)      -> topTip    (0, -0.98)
  //   10 Ne (row1-right)    -> rightTip  (+0.98, 0)
  var GEMINI_TARGETS = [
    { z: 1,  label: 'Gemini Hydrogen', tableLabelPos: 'right', starTip: 'leftTip',   colorT: 0.08, liftPx: 11.5, tiltDeg: -5.0, order: 0 },
    { z: 6,  label: 'Gemini Carbon',   tableLabelPos: 'top',   starTip: 'bottomTip', colorT: 0.40, liftPx: 12.0, tiltDeg:  4.5, order: 1 },
    { z: 2,  label: 'Gemini Helium',   tableLabelPos: 'right', starTip: 'topTip',    colorT: 0.72, liftPx: 13.5, tiltDeg: -4.6, order: 2 },
    { z: 10, label: 'Gemini Neon',     tableLabelPos: 'right', starTip: 'rightTip',  colorT: 0.96, liftPx:  8.5, tiltDeg:  5.4, order: 3 }
  ];

  // Official Google Gemini 4-pointed sparkle star (normalized to [-1, 1], smooth rounded tips matching reference JPG)
  // Counter-clockwise starting at top tip (0, -0.975)
  var GEMINI_STAR_RAW = [
    // Top rounded cap -> upper-left concave waist
    [ 0.000, -0.975], [-0.048, -0.955], [-0.105, -0.780], [-0.195, -0.560],
    [-0.310, -0.375], [-0.375, -0.310], [-0.560, -0.195], [-0.780, -0.105], [-0.955, -0.048],
    // Left rounded cap -> lower-left concave waist
    [-0.975,  0.000], [-0.955,  0.048], [-0.780,  0.105], [-0.560,  0.195],
    [-0.375,  0.310], [-0.310,  0.375], [-0.195,  0.560], [-0.105,  0.780], [-0.048,  0.955],
    // Bottom rounded cap -> lower-right concave waist
    [ 0.000,  0.975], [ 0.048,  0.955], [ 0.105,  0.780], [ 0.195,  0.560],
    [ 0.310,  0.375], [ 0.375,  0.310], [ 0.560,  0.195], [ 0.780,  0.105], [ 0.955,  0.048],
    // Right rounded cap -> upper-right concave waist
    [ 0.975,  0.000], [ 0.955, -0.048], [ 0.780, -0.105], [ 0.560, -0.195],
    [ 0.375, -0.310], [ 0.310, -0.375], [ 0.195, -0.560], [ 0.105, -0.780], [ 0.048, -0.955]
  ];

  // Exact official Antigravity arch silhouette (48 control points normalized to [-1, 1])
  var AG_OUTER_RAW = [
    [-0.004, -0.924], [-0.133, -0.901], [-0.262, -0.802], [-0.354, -0.673], [-0.414, -0.536],
    [-0.452, -0.407], [-0.498, -0.270], [-0.536, -0.141], [-0.574, -0.004], [-0.612,  0.125],
    [-0.658,  0.262], [-0.711,  0.392], [-0.772,  0.529], [-0.840,  0.650], [-0.939,  0.764],
    [-0.992,  0.894], [-0.871,  0.916], [-0.734,  0.833], [-0.620,  0.719], [-0.521,  0.582],
    [-0.437,  0.452], [-0.354,  0.316], [-0.278,  0.202], [-0.148,  0.103], [-0.019,  0.072],
    [ 0.110,  0.080], [ 0.247,  0.163], [ 0.354,  0.285], [ 0.430,  0.422], [ 0.506,  0.551],
    [ 0.605,  0.688], [ 0.726,  0.810], [ 0.863,  0.909], [ 0.992,  0.894], [ 0.947,  0.757],
    [ 0.840,  0.627], [ 0.764,  0.498], [ 0.703,  0.361], [ 0.658,  0.232], [ 0.612,  0.095],
    [ 0.574, -0.034], [ 0.536, -0.171], [ 0.498, -0.300], [ 0.460, -0.437], [ 0.407, -0.567],
    [ 0.338, -0.703], [ 0.247, -0.833], [ 0.125, -0.909]
  ];

  function evalCatmullRom(p0, p1, p2, p3, t, alpha) {
    var a = alpha === undefined ? 0.5 : alpha;
    function tj(ti, pi, pj) {
      return ti + Math.pow(Math.max(Math.hypot(pj[0] - pi[0], pj[1] - pi[1]), 1e-6), a);
    }
    var t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
    var u = t1 + (t2 - t1) * t;
    function lerpPt(pa, pb, w) {
      return [pa[0] + (pb[0] - pa[0]) * w, pa[1] + (pb[1] - pa[1]) * w];
    }
    var A1 = lerpPt(p0, p1, (u - t0) / (t1 - t0));
    var A2 = lerpPt(p1, p2, (u - t1) / (t2 - t1));
    var A3 = lerpPt(p2, p3, (u - t2) / (t3 - t2));
    var B1 = lerpPt(A1, A2, (u - t0) / (t2 - t0));
    var B2 = lerpPt(A2, A3, (u - t1) / (t3 - t1));
    return lerpPt(B1, B2, (u - t1) / (t2 - t1));
  }

  function sampleClosedSplineNormalized(pts, samplesPerSeg) {
    var n = pts.length, steps = samplesPerSeg || 6, out = [];
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (var s = 0; s < steps; s++) {
        out.push(evalCatmullRom(p0, p1, p2, p3, s / steps, 0.5));
      }
    }
    return out;
  }

  function wrapUnit(u) {
    var v = u % 1;
    return v < 0 ? v + 1 : v;
  }

  function buildContourSampler(unitPts) {
    var cum = new Array(unitPts.length + 1);
    cum[0] = 0;
    for (var i = 0; i < unitPts.length; i++) {
      var a = unitPts[i], b = unitPts[(i + 1) % unitPts.length];
      cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    var total = cum[unitPts.length];

    function sampleAt(u) {
      var target = wrapUnit(u) * total, lo = 0, hi = unitPts.length - 1;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (cum[mid + 1] < target) lo = mid + 1; else hi = mid;
      }
      var segLen = Math.max(1e-9, cum[lo + 1] - cum[lo]);
      var localT = (target - cum[lo]) / segLen;
      var p1 = unitPts[lo], p2 = unitPts[(lo + 1) % unitPts.length];
      var dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.max(1e-9, Math.hypot(dx, dy));
      return { x: p1[0] + dx * localT, y: p1[1] + dy * localT, tx: dx / len, ty: dy / len };
    }

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var j = 0; j < unitPts.length; j++) {
      var p = unitPts[j];
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }

    return {
      cum: cum,
      total: total,
      sampleAt: sampleAt,
      bounds: { minX: minX, maxX: maxX, minY: minY, maxY: maxY, width: maxX - minX, height: maxY - minY }
    };
  }

  var GEMINI_STAR_UNIT = sampleClosedSplineNormalized(GEMINI_STAR_RAW, 8); // 288 vertices
  var AG_OUTER_UNIT = sampleClosedSplineNormalized(AG_OUTER_RAW, 6);       // 288 vertices

  var starSampler = buildContourSampler(GEMINI_STAR_UNIT);
  var agSampler = buildContourSampler(AG_OUTER_UNIT);

  var STAR_LANDMARKS = {
    topTip:    0.00,
    leftTip:   0.25,
    bottomTip: 0.50,
    rightTip:  0.75
  };

  // Concave waist & symmetric contour anchor fractions for any 5th+ dynamically discovered model
  var EXTRA_STAR_LANDMARKS = [
    0.875, 0.125, 0.625, 0.375,
    0.9375, 0.0625, 0.5625, 0.4375,
    0.8125, 0.1875, 0.6875, 0.3125
  ];

  function pointInPolygon(x, y, poly) {
    var inside = false;
    for (var p = 0, q = poly.length - 1; p < poly.length; q = p++) {
      var xi = poly[p][0], yi = poly[p][1], xj = poly[q][0], yj = poly[q][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi)) inside = !inside;
    }
    return inside;
  }

  function minDistToPolygon(x, y, poly) {
    var best = Infinity;
    for (var k = 0; k < poly.length; k++) {
      var p1 = poly[k], p2 = poly[(k + 1) % poly.length];
      var dx = p2[0] - p1[0], dy = p2[1] - p1[1], lenSq = dx * dx + dy * dy;
      var t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - p1[0]) * dx + (y - p1[1]) * dy) / lenSq)) : 0;
      var d = Math.hypot(x - (p1[0] + dx * t), y - (p1[1] + dy * t));
      if (d < best) best = d;
    }
    return best;
  }

  // Deterministic farthest-point interior lattice inside the Gemini 4-pointed star (40 clean fill slots)
  function buildInteriorSlots(poly, bounds, count) {
    var candidates = [];
    var stepX = 0.062, stepY = 0.056, rowIdx = 0;
    for (var y = bounds.minY + 0.06; y <= bounds.maxY - 0.06; y += stepY) {
      var xOff = (rowIdx % 2) * (stepX * 0.5);
      for (var x = bounds.minX + 0.06 + xOff; x <= bounds.maxX - 0.06; x += stepX) {
        if (pointInPolygon(x, y, poly) && minDistToPolygon(x, y, poly) >= 0.055) {
          candidates.push([x, y]);
        }
      }
      rowIdx++;
    }
    if (candidates.length <= count) return candidates;

    // Seed with point nearest center (0, 0)
    var seedIdx = 0, seedBest = Infinity;
    for (var c = 0; c < candidates.length; c++) {
      var d0 = Math.hypot(candidates[c][0], candidates[c][1]);
      if (d0 < seedBest) { seedBest = d0; seedIdx = c; }
    }
    var picked = [candidates[seedIdx]], used = new Array(candidates.length), minDists = new Array(candidates.length);
    used[seedIdx] = true;
    for (var m = 0; m < candidates.length; m++) {
      minDists[m] = Math.hypot(candidates[m][0] - picked[0][0], candidates[m][1] - picked[0][1]);
    }
    while (picked.length < count) {
      var farIdx = -1, farVal = -1;
      for (var idx = 0; idx < candidates.length; idx++) {
        if (!used[idx] && minDists[idx] > farVal) { farVal = minDists[idx]; farIdx = idx; }
      }
      if (farIdx < 0) break;
      used[farIdx] = true;
      var chosen = candidates[farIdx];
      picked.push(chosen);
      for (var u = 0; u < candidates.length; u++) {
        if (!used[u]) {
          var du = Math.hypot(candidates[u][0] - chosen[0], candidates[u][1] - chosen[1]);
          if (du < minDists[u]) minDists[u] = du;
        }
      }
    }
    return picked;
  }

  var STAR_INTERIOR_SLOTS = buildInteriorSlots(GEMINI_STAR_UNIT, starSampler.bounds, 40);

  function sampleGeminiColor(t) {
    var u = Math.max(0, Math.min(1, t));
    for (var s = 0; s < GEMINI_STOPS.length - 1; s++) {
      var a = GEMINI_STOPS[s], b = GEMINI_STOPS[s + 1];
      if (u >= a[0] && u <= b[0]) {
        var f = (u - a[0]) / Math.max(1e-9, b[0] - a[0]);
        return [
          Math.round(a[1][0] + (b[1][0] - a[1][0]) * f),
          Math.round(a[1][1] + (b[1][1] - a[1][1]) * f),
          Math.round(a[1][2] + (b[1][2] - a[1][2]) * f)
        ];
      }
    }
    return GEMINI_STOPS[GEMINI_STOPS.length - 1][1].slice();
  }

  return {
    ELEMENTS: ELEMENTS,
    ELEMENT_NAMES: ELEMENT_NAMES,
    getElementByZ: getElementByZ,
    findElementByName: findElementByName,
    GEMINI_TARGETS: GEMINI_TARGETS,
    GEMINI_STOPS: GEMINI_STOPS,
    RIPPLE_COLORS: RIPPLE_COLORS,
    GEMINI_STAR_RAW: GEMINI_STAR_RAW,
    GEMINI_STAR_UNIT: GEMINI_STAR_UNIT,
    STAR_BOUNDS: starSampler.bounds,
    STAR_LANDMARKS: STAR_LANDMARKS,
    EXTRA_STAR_LANDMARKS: EXTRA_STAR_LANDMARKS,
    STAR_INTERIOR_SLOTS: STAR_INTERIOR_SLOTS,
    sampleStarAtFraction: starSampler.sampleAt,
    AG_OUTER_RAW: AG_OUTER_RAW,
    AG_OUTER_UNIT: AG_OUTER_UNIT,
    AG_BOUNDS: agSampler.bounds,
    sampleLogoAtFraction: agSampler.sampleAt,
    pointInPolygon: pointInPolygon,
    minDistToPolygon: minDistToPolygon,
    sampleGeminiColor: sampleGeminiColor,
    wrapUnit: wrapUnit
  };
}));
