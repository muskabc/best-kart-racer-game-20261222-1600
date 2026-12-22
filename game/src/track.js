// The Prism Peak circuit: a closed Catmull-Rom spline through hand-placed
// control points, resampled evenly so progress, AI steering and lap timing
// all work in "sample index" space. Also owns the shortcut, boost pads,
// item-box rows and the scenery scatter.

import { makeRng, rngRange } from './rng.js';

export const TRACK_HALF_WIDTH = 118;
const SAMPLE_STEP = 14; // world units between centreline samples

// Control points run counter-clockwise from the start straight (bottom).
// The shape: a fast bottom straight, a climbing right sweeper, a tight
// summit hairpin, a downhill left kink, a chicane, then home.
const CONTROL_POINTS = [
  [-1292, 1173], [-442, 1241], [476, 1241], [1292, 1122],
  [1836, 714], [1921, 102], [1530, -289], [1581, -884],
  [1054, -1326], [289, -1173], [-272, -1496], [-1037, -1360],
  [-1292, -731], [-799, -289], [-1394, 153], [-1853, 646],
  [-1768, 1088],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense polyline first, then walk it at even arc-length steps.
function buildCentreline() {
  const dense = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < 60; s++) dense.push(catmullRom(p0, p1, p2, p3, s / 60));
  }
  const samples = [];
  let carry = 0;
  let prev = dense[dense.length - 1];
  for (const point of dense) {
    let segment = Math.hypot(point[0] - prev[0], point[1] - prev[1]);
    let from = prev;
    while (carry + segment >= SAMPLE_STEP) {
      const need = SAMPLE_STEP - carry;
      const f = segment === 0 ? 0 : need / segment;
      const at = [from[0] + (point[0] - from[0]) * f, from[1] + (point[1] - from[1]) * f];
      samples.push({ x: at[0], y: at[1] });
      segment -= need;
      from = at;
      carry = 0;
    }
    carry += segment;
    prev = point;
  }
  // Tangents, normals and curvature (for AI braking and racing-line offsets).
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 1 + m) % m];
    const b = samples[(i + 1) % m];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].nx = -samples[i].ty;
    samples[i].ny = samples[i].tx;
    samples[i].angle = Math.atan2(samples[i].ty, samples[i].tx);
  }
  for (let i = 0; i < m; i++) {
    const here = samples[i];
    const ahead = samples[(i + 10) % m];
    let turn = ahead.angle - here.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    here.curvature = turn; // signed: positive bends one way, negative the other
  }
  return samples;
}

export const SAMPLES = buildCentreline();
export const SAMPLE_COUNT = SAMPLES.length;
export const LAP_LENGTH = SAMPLE_COUNT * SAMPLE_STEP;

// The start/finish line sits on the bottom straight, sample index 0-ish.
// Find the sample nearest the middle of that straight for a clean grid.
export const START_INDEX = nearestSampleIndex(-68, 1238);

export function sampleAt(index) {
  const m = SAMPLE_COUNT;
  return SAMPLES[((Math.round(index) % m) + m) % m];
}

export function pointAt(index, lateral = 0) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: s.angle };
}

// Brute force is fine at load time; during the race each kart searches a
// window around its last known index (see progress.js helpers in race.js).
export function nearestSampleIndex(x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const dx = SAMPLES[i].x - x;
    const dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

export function distanceToCentreline(x, y, nearIndex) {
  const i = nearIndex === undefined ? nearestSampleIndex(x, y) : nearIndex;
  const s = SAMPLES[i];
  return Math.hypot(x - s.x, y - s.y);
}

// --- The shortcut ---------------------------------------------------------
// A dirt chord cutting the summit hairpin bulge. It is slower surface than
// asphalt but much shorter: worth it with a boost, a trap without one.
const SHORTCUT_A = pointAt(START_INDEX + SAMPLE_COUNT * 0.335, 0);
const SHORTCUT_B = pointAt(START_INDEX + SAMPLE_COUNT * 0.435, 0);
export const SHORTCUT = {
  ax: SHORTCUT_A.x, ay: SHORTCUT_A.y,
  bx: SHORTCUT_B.x, by: SHORTCUT_B.y,
  halfWidth: 62,
};

export function distanceToShortcut(x, y) {
  const vx = SHORTCUT.bx - SHORTCUT.ax;
  const vy = SHORTCUT.by - SHORTCUT.ay;
  const len2 = vx * vx + vy * vy;
  let t = ((x - SHORTCUT.ax) * vx + (y - SHORTCUT.ay) * vy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = SHORTCUT.ax + vx * t;
  const py = SHORTCUT.ay + vy * t;
  return Math.hypot(x - px, y - py);
}

// Surface lookup: 'asphalt' on the ribbon, 'dirt' on the shortcut,
// 'grass' everywhere else (slow). nearIndex keeps this cheap per kart.
export function surfaceAt(x, y, nearIndex) {
  if (distanceToCentreline(x, y, nearIndex) <= TRACK_HALF_WIDTH) return 'asphalt';
  if (distanceToShortcut(x, y) <= SHORTCUT.halfWidth) return 'dirt';
  return 'grass';
}

// --- Boost pads -----------------------------------------------------------
// Chevron pads on corner exits: hitting one is a free mini-boost, and the
// racing line deliberately threads them.
function makeBoostPads() {
  const pads = [];
  const fractions = [0.085, 0.205, 0.315, 0.47, 0.585, 0.705, 0.83, 0.945];
  for (const f of fractions) {
    const index = START_INDEX + SAMPLE_COUNT * f;
    const s = sampleAt(index);
    // Sit on the outside of the exit so the fast line collects them.
    const lateral = -Math.sign(s.curvature || 1) * 52;
    const p = pointAt(index, lateral);
    pads.push({ x: p.x, y: p.y, angle: s.angle, radius: 46, index });
  }
  return pads;
}
export const BOOST_PADS = makeBoostPads();

// --- Item box rows --------------------------------------------------------
// Four rows of floating prism boxes across the track. A taken box respawns
// after a few seconds so the whole field can feed.
export function makeItemBoxes() {
  const boxes = [];
  const rows = [0.14, 0.39, 0.62, 0.87];
  for (const f of rows) {
    const index = START_INDEX + SAMPLE_COUNT * f;
    for (const lateral of [-72, -24, 24, 72]) {
      const p = pointAt(index, lateral);
      boxes.push({ x: p.x, y: p.y, taken: false, respawnAt: 0, phase: boxes.length * 0.7 });
    }
  }
  return boxes;
}

// --- Scenery --------------------------------------------------------------
// Deterministic scatter kept clear of the ribbon: pines, round trees,
// rocks, flower patches, two ponds and the start-line grandstand.
export function makeScenery(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const items = [];
  const clearOfTrack = (x, y, margin) =>
    distanceToCentreline(x, y) > TRACK_HALF_WIDTH + margin &&
    distanceToShortcut(x, y) > SHORTCUT.halfWidth + margin;

  let guard = 0;
  while (items.length < 420 && guard++ < 9000) {
    const x = rngRange(rng, -2500, 2500);
    const y = rngRange(rng, -2050, 1900);
    if (!clearOfTrack(x, y, 55)) continue;
    const roll = rng();
    if (roll < 0.52) items.push({ kind: 'pine', x, y, size: rngRange(rng, 30, 58), tone: rng() });
    else if (roll < 0.78) items.push({ kind: 'tree', x, y, size: rngRange(rng, 26, 48), tone: rng() });
    else if (roll < 0.88) items.push({ kind: 'rock', x, y, size: rngRange(rng, 14, 30), tone: rng() });
    else items.push({ kind: 'flowers', x, y, size: rngRange(rng, 16, 34), tone: rng() });
  }
  // Two ponds placed by hand in the infield and outside the hairpin.
  items.push({ kind: 'pond', x: -100, y: -100, size: 300, tone: 0.4 });
  items.push({ kind: 'pond', x: 714, y: 510, size: 210, tone: 0.7 });
  items.push({ kind: 'pond', x: -714, y: 561, size: 170, tone: 0.2 });
  items.sort((a, b) => a.y - b.y);
  return items;
}

// World bounds, for the minimap and menu track preview.
export const WORLD_BOUNDS = (() => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of SAMPLES) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX: minX - 170, minY: minY - 170, maxX: maxX + 170, maxY: maxY + 170 };
})();
