// living-pond.js
// a koi pond made of characters, set to "apocalypse" by cigarettes after sex.
// one loop is eight bars of the song: 95.78 beats a minute, about 20.05 s.
// everything that moves turns a whole number of times per loop, so the last
// frame flows back into the first.

import { GLYPH, TURNS } from './glyphs.js';

// ── the score ─────────────────────────────────────────────────────────────
// measured from the track itself: the first downbeat lands at 0.02 s.
export const SCORE = { bpm: 95.78, first: 0.02, beatsPerBar: 4 };
export const BEAT = 60 / SCORE.bpm;
export const BAR = BEAT * SCORE.beatsPerBar;
export const LOOP_BARS = 8;
export const LOOP = BAR * LOOP_BARS;

// where a moment of the song falls inside the loop, in bars (0 to 8)
export function loopBars(songSeconds) {
  const b = (songSeconds - SCORE.first) / BAR;
  return ((b % LOOP_BARS) + LOOP_BARS) % LOOP_BARS;
}

// what the code panel reads while the pond plays: [bar, section]
export const SCRIPT = [
  [0.0, 'water'],
  [1.5, 'koi'],
  [3.1, 'the loose petal'],
  [4.1, 'the dragonfly'],
  [5.0, 'the lotus'],
  [5.8, 'light'],
  [7.0, 'willow'],
];

// ── small math ────────────────────────────────────────────────────────────
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// a wobble that turns n whole times per loop
const wob = (n, u, phase = 0) => Math.sin(TAU * (n * u + phase));

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const fbm = (x, y) =>
  0.5 * noise(x, y) + 0.3 * noise(2.03 * x + 5.2, 2.03 * y + 1.3) + 0.2 * noise(4.1 * x + 9.7, 4.1 * y + 7.1);

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// which of the twelve turns points along an angle (screen y points down)
function turn(angle) {
  const k = Math.round((angle / Math.PI) * TURNS) % TURNS;
  return k < 0 ? k + TURNS : k;
}
// a long stroke, or a short dash, along an angle
const stroke = (angle) => GLYPH.LINE + turn(angle);
const flow = (angle) => GLYPH.FLOW + turn(angle);

// the brighter a cell, the more ink it gets. most of the water is dashes;
// only light on the water swells into dots
function ink(v) {
  return v < 0.12 ? GLYPH.DASH_S : v < 0.52 ? GLYPH.DASH : v < 0.7 ? GLYPH.SQ_S : v < 0.88 ? GLYPH.SQ_M : GLYPH.SQ_L;
}

// ── colour: the day in one loop ───────────────────────────────────────────
// teal morning, the sun finds the pond, a gold peak, evening, blue dusk, and
// daylight again on the last bar. `tint` colours the koi, flowers and wings.
const MORNING = {
  deep: '#124a4c', mid: '#1a807a', shallow: '#5cc0b0', floor: '#78987e', hi: '#efffff', ray: '#c9fbee',
  pad: '#3a7a52', padLit: '#7cb276', padRim: '#b0d8a0', willow: '#d2e45c', tint: '#f2fcf8',
  amb: 0.7, sun: 0.78, rays: 0.6, glint: 0.9,
};
const DAY = [
  { at: 0.0, ...MORNING },
  { at: 1.3, ...MORNING, sun: 0.82, rays: 0.66 },
  { at: 3.0, deep: '#1b3a2c', mid: '#3a6448', shallow: '#78a070', floor: '#8c8c62', hi: '#fff3c4', ray: '#f4e6a8',
    pad: '#4a7c4a', padLit: '#98b872', padRim: '#cfe0a0', willow: '#d8d46a', tint: '#fff1d2',
    amb: 0.72, sun: 0.84, rays: 0.9, glint: 1.0 },
  { at: 5.0, deep: '#1c3a2c', mid: '#3a6246', shallow: '#7a9c6c', floor: '#8c885e', hi: '#ffecb4', ray: '#f2dc98',
    pad: '#4a7a48', padLit: '#96b46e', padRim: '#cadc98', willow: '#d4ca66', tint: '#ffeacb',
    amb: 0.72, sun: 0.8, rays: 0.82, glint: 0.95 },
  { at: 6.0, deep: '#1a4450', mid: '#2e6c78', shallow: '#56989e', floor: '#5a767e', hi: '#ddefff', ray: '#b1cfee',
    pad: '#33705a', padLit: '#669e7c', padRim: '#94c4a6', willow: '#95b462', tint: '#c3d2ee',
    amb: 0.82, sun: 0.42, rays: 0.16, glint: 0.55 },
  { at: 6.7, deep: '#15404a', mid: '#286874', shallow: '#4a8e98', floor: '#527078', hi: '#d2e8ff', ray: '#9dbde2',
    pad: '#2d6656', padLit: '#5c9474', padRim: '#88b89c', willow: '#82a058', tint: '#b2c3e6',
    amb: 0.82, sun: 0.3, rays: 0.07, glint: 0.42 },
  { at: 7.8, ...MORNING },
];
const COLOR_KEYS = ['deep', 'mid', 'shallow', 'floor', 'hi', 'ray', 'pad', 'padLit', 'padRim', 'willow', 'tint'];
const LEVEL_KEYS = ['amb', 'sun', 'rays', 'glint'];
for (const k of DAY) for (const c of COLOR_KEYS) k[c] = hex(k[c]);

function sampleDay(b, out) {
  let i = DAY.length - 1;
  for (let j = 0; j < DAY.length; j++) if (DAY[j].at <= b) i = j;
  const a = DAY[i], c = DAY[(i + 1) % DAY.length];
  const span = (c.at - a.at + LOOP_BARS) % LOOP_BARS || LOOP_BARS;
  const t = smooth(0, 1, ((b - a.at + LOOP_BARS) % LOOP_BARS) / span);
  for (const k of COLOR_KEYS) for (let ch = 0; ch < 3; ch++) out[k][ch] = mix(a[k][ch], c[k][ch], t);
  for (const k of LEVEL_KEYS) out[k] = mix(a[k], c[k], t);
  return out;
}

// ── water: a sum of travelling waves ──────────────────────────────────────
// three long swells roll in from the willow side and eleven small waves ride
// on top. each turns a whole number of times per loop, and the long ones turn
// slower, the way real water does. only slopes matter for the light.
const WAVES = (() => {
  const r = rng(11), out = [];
  for (let i = 0; i < 14; i++) {
    const swell = i < 3;
    const len = swell ? [0.62, 0.44, 0.33][i] : 0.05 + 0.11 * r(); // wavelength, pond widths
    const dir = swell ? [2.05, 1.72, 2.42][i] : 2.0 + (r() - 0.5) * 3.0; // crests run down and right
    const k = TAU / len;
    out.push({
      k,
      cx: Math.cos(dir),
      cy: Math.sin(dir),
      turns: Math.max(1, Math.round(0.95 * Math.sqrt(k))),
      slope: swell ? [0.34, 0.24, 0.16][i] : 0.03 + 0.045 * r(),
      phase: TAU * r(),
    });
  }
  return out;
})();

function addWaves(S, u, gain) {
  const { COLS, ROWS, DX, X0, SX, SY, HH } = S;
  SX.fill(0);
  SY.fill(0);
  HH.fill(0);
  for (const w of WAVES) {
    const kx = w.k * w.cx, ky = w.k * w.cy;
    const a = w.slope * gain, ax = a * w.cx, ay = a * w.cy, ah = a / w.k;
    // step the phase along a row by rotation instead of calling sin per cell
    const cd = Math.cos(kx * DX), sd = Math.sin(kx * DX);
    const t = w.phase - TAU * w.turns * u;
    for (let r = 0, i = 0; r < ROWS; r++) {
      const ph = kx * (X0 + 0.5 * DX) + ky * (r + 0.5) * DX + t;
      let s = Math.sin(ph), c = Math.cos(ph);
      for (let col = 0; col < COLS; col++, i++) {
        SX[i] += ax * c;
        SY[i] += ay * c;
        HH[i] += ah * s;
        const ns = s * cd + c * sd;
        c = c * cd - s * sd;
        s = ns;
      }
    }
  }
}

// how deep the pond is: shallow under the willow and along the edges, deep in
// the middle and the lower half. 0 is a sandy shelf, 1 is dark water.
function pondDepth(x, y, h, xa, xb) {
  const n = fbm(x * 2.4 + 3.1, y * 2.4 + 1.7) - 0.5;
  const shelf = smooth(0.42, 0.0, Math.hypot((x - 0.18) * 1.1, (y - 0.32) * 0.8));
  const edge = smooth(0.1, 0.0, Math.min(x - xa, xb - x)) * 0.25;
  return clamp(0.26 + 0.4 * (y / h) + 0.48 * n - 0.5 * shelf - edge);
}

// ── ripples on the bar ────────────────────────────────────────────────────
// on every downbeat the koi nearest the surface touches it and a ring opens.
// ripples are part of the loop too: bar 8 is bar 0 again.
const RIPPLE = { speed: 0.075, width: 0.022, life: 2.0, lift: 0.2, bands: 2.2 };

function addRipples(S, b, level, origins, rings) {
  const now = Math.floor(b);
  for (let k = now - 2; k <= now; k++) {
    const o = origins[((k % LOOP_BARS) + LOOP_BARS) % LOOP_BARS];
    if (o) ring(S, o.x, o.y, (b - k) * BAR, 0.6 + 0.6 * level, 1); // seconds since the downbeat
  }
  // and the small rings of play: food landing, a koi taking a bite
  if (rings) for (const o of rings) ring(S, o.x, o.y, o.age, o.k, o.size);
}

// one ring, `age` seconds old. `size` scales how wide, fast and long it is
function ring(S, ox, oy, age, k, size) {
  const { COLS, ROWS, DX, X0, SX, SY, HH } = S;
  const R = RIPPLE.speed * size * age, W = RIPPLE.width * size;
  const A = RIPPLE.lift * k * Math.exp(-age / (RIPPLE.life * size)) * smooth(0, 0.2 * size, age);
  if (A < 0.004) return;
  const outer = R + 3 * W, inner = Math.max(0, R - 3 * W);
  const r0 = Math.max(0, Math.floor((oy - outer) / DX)), r1 = Math.min(ROWS - 1, Math.floor((oy + outer) / DX));
  for (let r = r0; r <= r1; r++) {
    const dy = (r + 0.5) * DX - oy;
    // a row crosses the ring in two short spans; visit only those
    const ho = Math.sqrt(Math.max(0, outer * outer - dy * dy));
    const hi = Math.sqrt(Math.max(0, inner * inner - dy * dy));
    const spans = hi > DX ? [[ox - ho, ox - hi], [ox + hi, ox + ho]] : [[ox - ho, ox + ho]];
    for (const [xa, xb] of spans) {
      const ca = Math.max(0, Math.floor((xa - X0) / DX)), cb = Math.min(COLS - 1, Math.floor((xb - X0) / DX));
      for (let c = ca; c <= cb; c++) {
        const dx = X0 + (c + 0.5) * DX - ox;
        const d = Math.hypot(dx, dy) || 1e-6;
        const g = (d - R) / W;
        if (g < -3 || g > 3) continue;
        const env = A * Math.exp(-g * g);
        const slope = env * Math.cos(g * RIPPLE.bands);
        const i = r * COLS + c;
        SX[i] += (slope * dx) / d;
        SY[i] += (slope * dy) / d;
        HH[i] += env * Math.sin(g * RIPPLE.bands) * 0.02;
      }
    }
  }
}

// ── koi ───────────────────────────────────────────────────────────────────
// each koi follows its own closed path through the loop. keys are
// [bar, x, y, depth]: depth 0 grazes the surface, 1 is lost in the deep.
// the head leads and the body follows the same path by arc length, with a
// travelling wave that grows toward the tail. A swims up the pond just under
// the surface, finds the sun, and passes over B near the top. B idles along the
// top under the willow through the gold, then sinks away at dusk. C keeps to
// the lower pond and circles under the pads. all three are home by bar 8.
// a koi can also leave its path for a while: to be steered, or for food (see
// play.js), and it swims back and slips into the path again.
const KOI = [
  { name: 'A', coat: 'kohaku', len: 0.34, beats: 14, seed: 3.1, keys: [
    [0.0, 0.40, 1.13, 0.16], [1.0, 0.32, 0.86, 0.14], [1.7, 0.29, 0.62, 0.1],
    [2.4, 0.34, 0.41, 0.06], [2.9, 0.46, 0.29, 0.04], [3.6, 0.60, 0.24, 0.06],
    [4.3, 0.66, 0.34, 0.12], [5.0, 0.58, 0.47, 0.2], [5.9, 0.47, 0.63, 0.28],
    [6.8, 0.45, 0.85, 0.26], [7.5, 0.46, 1.03, 0.2]] },
  { name: 'B', coat: 'yamabuki', len: 0.29, beats: 16, seed: 7.7, keys: [
    [0.0, 0.06, 0.2, 0.85], [1.2, 0.12, 0.13, 0.55], [2.2, 0.28, 0.17, 0.25],
    [2.9, 0.46, 0.29, 0.3], [3.5, 0.6, 0.42, 0.25], [4.1, 0.56, 0.22, 0.15],
    [4.8, 0.37, 0.1, 0.12], [5.5, 0.2, 0.12, 0.2], [6.3, 0.12, 0.3, 0.45],
    [7.1, 0.1, 0.37, 0.7], [7.6, 0.07, 0.27, 0.82]] },
  { name: 'C', coat: 'platinum', len: 0.24, beats: 18, seed: 5.3, keys: [
    [0.0, 0.74, 0.92, 0.22], [1.4, 0.8, 0.78, 0.26], [2.8, 0.66, 0.84, 0.3],
    [4.2, 0.56, 1.02, 0.26], [5.6, 0.66, 1.16, 0.2], [6.8, 0.8, 1.05, 0.2]] },
];

const COATS = {
  kohaku: { body: hex('#f6efe6'), mark: hex('#ec5a26'), back: hex('#ffffff'), marks: 0.43 },
  yamabuki: { body: hex('#efae30'), mark: hex('#f6c445'), back: hex('#ffd96a'), marks: 0.62 },
  platinum: { body: hex('#dfe5e8'), mark: hex('#c2ccd2'), back: hex('#f6f9fa'), marks: 0.58 },
};

export const SEG = 18; // spine points
export const SPAN = 1.2; // the spine runs past the body into the tail fin
export const GIRTH = 0.16; // half-width at the widest point, as a share of length

// half-width along the body, as a share of the widest point
export function koiWidth(s) {
  if (s < 0.26) return 0.14 + 0.86 * Math.pow(Math.sin(((s / 0.26) * Math.PI) / 2), 0.75);
  return 1 - 0.84 * smooth(0.26, 1.0, s);
}

// a smooth closed path through the keys, timed by bar
function hermite(keys, b) {
  const n = keys.length;
  let i = n - 1;
  for (let q = 0; q < n; q++) if (keys[q][0] <= b) i = q;
  const at = (j) => {
    const k = keys[((j % n) + n) % n];
    return [k[0] + Math.floor(j / n) * LOOP_BARS, k[1], k[2], k[3]];
  };
  const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
  const h = p2[0] - p1[0], s = (b - p1[0]) / h, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = 3 * s2 - 2 * s3, h11 = s3 - s2;
  const out = [0, 0, 0];
  for (let c = 1; c <= 3; c++) {
    const m1 = ((p2[c] - p0[c]) / (p2[0] - p0[0])) * h;
    const m2 = ((p3[c] - p1[c]) / (p3[0] - p1[0])) * h;
    out[c - 1] = h00 * p1[c] + h10 * m1 + h01 * p2[c] + h11 * m2;
  }
  out[2] = clamp(out[2]);
  return out;
}

// the path sampled finely, with arc length, so the body can follow the head
function buildPath(keys) {
  const M = 1024;
  const xs = new Float32Array(M + 1), ys = new Float32Array(M + 1);
  const ds = new Float32Array(M + 1), arc = new Float32Array(M + 1);
  for (let j = 0; j <= M; j++) {
    const p = hermite(keys, ((j / M) * LOOP_BARS) % LOOP_BARS);
    xs[j] = p[0];
    ys[j] = p[1];
    ds[j] = p[2];
    if (j > 0) arc[j] = arc[j - 1] + Math.hypot(xs[j] - xs[j - 1], ys[j] - ys[j - 1]);
  }
  return { M, xs, ys, ds, arc, total: arc[M] };
}

function arcAtBar(P, b) {
  const f = (b / LOOP_BARS) * P.M, j = Math.min(P.M - 1, Math.floor(f));
  return P.arc[j] + (P.arc[j + 1] - P.arc[j]) * (f - j);
}

function pointAtArc(P, a, out) {
  a = ((a % P.total) + P.total) % P.total;
  let lo = 0, hi = P.M;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (P.arc[mid] <= a) lo = mid;
    else hi = mid;
  }
  const f = (a - P.arc[lo]) / (P.arc[hi] - P.arc[lo] || 1);
  out.x = P.xs[lo] + (P.xs[hi] - P.xs[lo]) * f;
  out.y = P.ys[lo] + (P.ys[hi] - P.ys[lo]) * f;
  out.d = P.ds[lo] + (P.ds[hi] - P.ds[lo]) * f;
  return out;
}

const TMP = { x: 0, y: 0, d: 0 };

function koiPose(k, b, u, own) {
  const P = k.path, L = k.len, q = k.pose;
  const head = arcAtBar(P, b);
  for (let j = 0; j <= SEG; j++) {
    pointAtArc(P, head - (j / SEG) * SPAN * L, TMP);
    q.bx[j] = TMP.x;
    q.by[j] = TMP.y;
    q.d[j] = TMP.d;
  }
  pointAtArc(P, arcAtBar(P, (b - 0.02 + LOOP_BARS) % LOOP_BARS), TMP);
  q.vx = (q.bx[0] - TMP.x) / (0.02 * BAR);
  q.vy = (q.by[0] - TMP.y) / (0.02 * BAR);
  // `own` is handed the spine the path gives and may move it, for a koi that
  // is off its path. `phase` and `wag` belong to it: its tail beat and joy
  if (own) own(k, q);
  for (let j = 0; j <= SEG; j++) {
    const a = Math.max(0, j - 1), c = Math.min(SEG, j + 1);
    let tx = q.bx[a] - q.bx[c], ty = q.by[a] - q.by[c]; // toward the head
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    q.tx[j] = tx;
    q.ty[j] = ty;
    const s = (j / SEG) * SPAN;
    const off = L * (0.012 + 0.075 * s * s) * (1 + q.wag) * Math.sin(TAU * k.beats * u - 5.2 * s + q.phase);
    q.x[j] = q.bx[j] - ty * off;
    q.y[j] = q.by[j] + tx * off;
  }
  q.flap = Math.sin(TAU * (k.beats / 2) * u + k.seed + q.phase / 2);
}

// koi live under the surface, so they go into their own layer; the water
// pass lays the water over them by depth
function drawKoi(S, k, day) {
  const { COLS, ROWS, DX, X0, UR, UG, UB, UV, UZ, UF, UA, SHK } = S;
  const q = k.pose, L = k.len, W = GIRTH * L, coat = COATS[k.coat];
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (let j = 0; j <= SEG; j++) {
    x0 = Math.min(x0, q.x[j]);
    x1 = Math.max(x1, q.x[j]);
    y0 = Math.min(y0, q.y[j]);
    y1 = Math.max(y1, q.y[j]);
  }
  const m = W * 2.8;
  const c0 = Math.max(0, Math.floor((x0 - m - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((x1 + m - X0) / DX));
  const r0 = Math.max(0, Math.floor((y0 - m) / DX)), r1 = Math.min(ROWS - 1, Math.floor((y1 + m) / DX));
  if (c0 > c1 || r0 > r1) return;

  // pectoral fins, sweeping back and out from the shoulders
  const jf = 3, fins = [];
  for (const side of [-1, 1]) {
    const tx = q.tx[jf], ty = q.ty[jf];
    const ox = -ty * side, oy = tx * side;
    const al = 0.85 + 0.3 * q.flap * side;
    const fx = -tx * Math.cos(al) + ox * Math.sin(al), fy = -ty * Math.cos(al) + oy * Math.sin(al);
    fins.push({ x: q.x[jf] + ox * W * 0.8, y: q.y[jf] + oy * W * 0.8, fx, fy, len: 0.17 * L, wid: 0.06 * L });
  }

  const tint = day.tint, deep = day.deep;
  for (let r = r0; r <= r1; r++) {
    const py = (r + 0.5) * DX;
    // only the stretch of this row the body can reach
    let xa = 9, xb = -9;
    for (let j = 0; j <= SEG; j++)
      if (Math.abs(q.y[j] - py) <= m) {
        xa = Math.min(xa, q.x[j]);
        xb = Math.max(xb, q.x[j]);
      }
    if (xa > xb) continue;
    const ca = Math.max(c0, Math.floor((xa - m - X0) / DX)), cb = Math.min(c1, Math.floor((xb + m - X0) / DX));
    for (let c = ca; c <= cb; c++) {
      const px = X0 + (c + 0.5) * DX;
      let best = 1e9, bs = 0, side = 1, bj = 0, past = false;
      for (let j = 0; j < SEG; j++) {
        const ax = q.x[j], ay = q.y[j];
        const vx = q.x[j + 1] - ax, vy = q.y[j + 1] - ay;
        const wx = px - ax, wy = py - ay;
        const raw = (wx * vx + wy * vy) / (vx * vx + vy * vy || 1e-9);
        const t = clamp(raw);
        const ex = wx - vx * t, ey = wy - vy * t;
        const d2 = ex * ex + ey * ey;
        if (d2 < best) {
          best = d2;
          bs = ((j + t) / SEG) * SPAN;
          side = vx * wy - vy * wx > 0 ? 1 : -1;
          bj = j;
          past = j === SEG - 1 && raw > 1; // beyond the tip of the tail
        }
      }
      const d = Math.sqrt(best);
      let hit = 0, un = 0, fa = 0; // fa: the way the fin's rays run
      if (bs <= 1) {
        const hw = W * koiWidth(bs);
        if (d <= hw) {
          hit = 1;
          un = (d / hw) * side;
        }
      }
      if (!hit && bs > 0.9 && !past) {
        const fs = (bs - 0.9) / (SPAN - 0.9);
        const fw = W * (0.25 + 1.1 * Math.pow(fs, 0.8));
        const gap = fs > 0.6 ? W * 0.66 * ((fs - 0.6) / 0.4) : -1;
        if (d <= fw && d > gap) {
          hit = 2;
          fa = Math.atan2(q.ty[bj], q.tx[bj]) + side * 0.5 * (d / fw);
        }
      }
      if (!hit) {
        for (const f of fins) {
          const wx = px - f.x, wy = py - f.y;
          const al = wx * f.fx + wy * f.fy, ac = Math.abs(wx * f.fy - wy * f.fx);
          if (al > 0 && al < f.len && ac < f.wid * Math.pow(Math.sin((Math.PI * al) / f.len), 0.6)) {
            hit = 2;
            fa = Math.atan2(f.fy, f.fx);
            break;
          }
        }
      }
      if (!hit) continue;

      const depth = q.d[bj];
      const i = r * COLS + c;
      const z = 1 - depth;
      if (z <= UZ[i]) continue;

      let cr, cg, cb;
      if (hit === 1) {
        const marked = bs > 0.05 && bs < 0.9 && noise(bs * 5.5 + k.seed, un * 1.4 + k.seed * 0.7) > coat.marks;
        const base = marked ? coat.mark : coat.body;
        const ridge = Math.pow(1 - Math.abs(un), 2) * 0.35;
        const shade = 0.72 + 0.3 * (1 - un * un);
        cr = mix(base[0], coat.back[0], ridge) * shade;
        cg = mix(base[1], coat.back[1], ridge) * shade;
        cb = mix(base[2], coat.back[2], ridge) * shade;
      } else {
        cr = mix(coat.body[0], 1, 0.35) * 0.9;
        cg = mix(coat.body[1], 1, 0.35) * 0.9;
        cb = mix(coat.body[2], 1, 0.35) * 0.9;
      }
      const sink = 0.5 * depth;
      UR[i] = mix(cr * tint[0], deep[0] * 1.4, sink);
      UG[i] = mix(cg * tint[1], deep[1] * 1.4, sink);
      UB[i] = mix(cb * tint[2], deep[2] * 1.4, sink);
      UV[i] = 0.97 * Math.exp(-1.15 * depth) * (hit === 2 ? 0.6 : 1);
      UZ[i] = z;
      UF[i] = hit;
      UA[i] = fa;

      // a soft shadow on the floor, further off when the koi swims high
      const off = (0.018 + 0.03 * (1 - depth)) / DX;
      const sc = c + Math.round(off * 0.6), sr = r + Math.round(off * 0.8);
      if (sc < COLS && sr < ROWS) {
        const j = sr * COLS + sc;
        SHK[j] = Math.max(SHK[j], (hit === 1 ? 0.38 : 0.2) * (1 - 0.6 * depth));
      }
    }
  }
}

// ── food ──────────────────────────────────────────────────────────────────
// pellets float on the surface, one cell each, under the pads. `a` fades a
// pellet in as it lands and out as it soaks and sinks (see play.js).
const PELLET = hex('#e3a45c');

function drawFood(S, food, day) {
  if (!food) return;
  const { COLS, ROWS, DX, X0, LS, CR, CG, CB } = S;
  const t = day.tint;
  for (const p of food) {
    if (!(p.a > 0)) continue;
    const c = Math.floor((p.x - X0) / DX), r = Math.floor(p.y / DX);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
    const i = r * COLS + c, L = LS[i] * 1.05;
    put(S, i, 0.95, mix(CR[i], PELLET[0] * t[0] * L, p.a), mix(CG[i], PELLET[1] * t[1] * L, p.a),
      mix(CB[i], PELLET[2] * t[2] * L, p.a), GLYPH.DOT_L);
  }
}

// ── lily pads ─────────────────────────────────────────────────────────────
// [x, y, radius, notch angle, seed]. each pad bobs and turns a little, once
// per loop. the veins run out from the stem like spokes and the rim is drawn
// as strokes along the edge, so a pad reads as a leaf, not a blob.
const PADS = [
  [0.835, 0.19, 0.086, 2.0, 1], [0.96, 0.06, 0.069, 2.6, 2], [0.68, 0.31, 0.063, 0.9, 3],
  [0.94, 0.34, 0.071, 3.6, 4], [0.8, 0.45, 0.052, 1.6, 5], [0.97, 0.57, 0.086, 3.0, 6],
  [0.78, 0.65, 0.058, 0.4, 7], [1.0, 0.79, 0.069, 2.2, 8], [0.9, 0.99, 0.092, 4.0, 9],
  [0.74, 1.18, 0.075, 1.2, 10], [0.99, 1.21, 0.058, 2.8, 11], [0.07, 1.04, 0.098, 5.2, 12],
  [0.235, 1.21, 0.069, 0.6, 13], [0.03, 1.26, 0.058, 1.8, 14],
];
const VEINS = 11;
const NOTCH = 0.27; // half-angle of the slit, radians

// closed buds standing between the pads: [x, y, radius]
const BUDS = [[0.885, 0.455, 0.012], [0.755, 0.555, 0.012]];
const BUD = { base: hex('#84283f'), lit: hex('#d47a94') };

function padsAt(u, out, defs) {
  defs.forEach(([x, y, r, notch, seed], i) => {
    const p = out[i] || (out[i] = {});
    p.x = x + 0.004 * wob(1, u, seed * 0.13);
    p.y = y + 0.003 * wob(1, u, seed * 0.29 + 0.25);
    p.r = r * (1 + 0.012 * wob(2, u, seed * 0.37));
    p.rot = notch + 0.12 * wob(1, u, seed * 0.17);
  });
  return out;
}

function padShadows(S, pads) {
  const { COLS, ROWS, DX, X0, SHW } = S;
  for (const p of pads) {
    const sx = p.x + 0.012, sy = p.y + 0.016, R = p.r * 1.05;
    const c0 = Math.max(0, Math.floor((sx - R - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((sx + R - X0) / DX));
    const r0 = Math.max(0, Math.floor((sy - R) / DX)), r1 = Math.min(ROWS - 1, Math.floor((sy + R) / DX));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const d = Math.hypot(X0 + (c + 0.5) * DX - sx, (r + 0.5) * DX - sy);
        const i = r * COLS + c;
        SHW[i] = Math.max(SHW[i], 0.45 * smooth(R, R - 2 * DX, d));
      }
  }
}

function drawPads(S, pads, day) {
  const { COLS, ROWS, DX, X0, OC, LS } = S;
  const { pad, padLit, padRim } = day;
  pads.forEach((p, n) => {
    const c0 = Math.max(0, Math.floor((p.x - p.r - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((p.x + p.r - X0) / DX));
    const r0 = Math.max(0, Math.floor((p.y - p.r) / DX)), r1 = Math.min(ROWS - 1, Math.floor((p.y + p.r) / DX));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const dx = X0 + (c + 0.5) * DX - p.x, dy = (r + 0.5) * DX - p.y;
        const d = Math.hypot(dx, dy);
        if (d > p.r) continue;
        const th = Math.atan2(dy, dx);
        const a = angleDiff(th, p.rot);
        if (Math.abs(a) < NOTCH && d > p.r * 0.1) continue; // the slit is open water
        const i = r * COLS + c;
        // lit from the top left, a touch brighter toward the middle
        const lit = clamp(0.5 - (0.45 * (dx * 0.6 + dy * 0.8)) / p.r + 0.12 * (1 - d / p.r));
        let cr = mix(pad[0], padLit[0], lit), cg = mix(pad[1], padLit[1], lit), cb = mix(pad[2], padLit[2], lit);
        let g;
        const slit = Math.abs(Math.abs(a) - NOTCH) * d < DX * 0.6;
        const rim = d > p.r - DX * 0.95;
        const spoke = Math.abs(fract(((th - p.rot) * VEINS) / TAU + 0.5) - 0.5) * (TAU / VEINS) * d;
        if (slit) {
          g = stroke(th);
          cr = mix(cr, padRim[0], 0.5); cg = mix(cg, padRim[1], 0.5); cb = mix(cb, padRim[2], 0.5);
        } else if (rim) {
          g = stroke(th + Math.PI / 2);
          cr = mix(cr, padRim[0], 0.45); cg = mix(cg, padRim[1], 0.45); cb = mix(cb, padRim[2], 0.45);
        } else if (d > p.r * 0.2 && spoke < DX * 0.42) {
          // veins catch the light, paler than the leaf
          g = flow(th);
          cr = mix(cr, padRim[0], 0.6); cg = mix(cg, padRim[1], 0.6); cb = mix(cb, padRim[2], 0.6);
        } else {
          const v = 0.3 + 0.55 * lit + 0.14 * (hash2((c - OC) * 7 + n, r * 3) - 0.5);
          g = v > 0.4 ? GLYPH.SQ_L : GLYPH.SQ_M;
        }
        const L = LS[i];
        put(S, i, 1 + n * 0.001, cr * L, cg * L, cb * L, g);
      }
  });
}

function drawBuds(S, u, day) {
  const { COLS, ROWS, DX, X0, LS } = S;
  const t = day.tint;
  for (const [bx, by, br] of BUDS) {
    const x = bx + 0.002 * wob(1, u, bx), y = by + 0.002 * wob(1, u, by);
    const c0 = Math.max(0, Math.floor((x - br - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((x + br - X0) / DX));
    const r0 = Math.max(0, Math.floor((y - br) / DX)), r1 = Math.min(ROWS - 1, Math.floor((y + br) / DX));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const dx = X0 + (c + 0.5) * DX - x, dy = (r + 0.5) * DX - y;
        const d = Math.hypot(dx, dy);
        if (d > br + DX * 0.35) continue;
        const i = r * COLS + c;
        const lit = clamp(0.5 - (0.6 * (dx * 0.6 + dy * 0.8)) / br);
        const L = LS[i] * 1.05;
        put(S, i, 1.6, mix(BUD.base[0], BUD.lit[0], lit) * t[0] * L, mix(BUD.base[1], BUD.lit[1], lit) * t[1] * L,
          mix(BUD.base[2], BUD.lit[2], lit) * t[2] * L, lit > 0.6 ? GLYPH.SQ_L : GLYPH.SQ_M);
      }
  }
}

// write a cell if nothing nearer the eye is there yet
function put(S, i, z, r, g, b, glyph) {
  if (z < S.Z[i]) return false;
  S.Z[i] = z;
  S.CR[i] = r;
  S.CG[i] = g;
  S.CB[i] = b;
  S.GL[i] = glyph;
  return true;
}

// ── the lotus ─────────────────────────────────────────────────────────────
// two lotus flowers by the top-right pads. petals sit in three whorls, each a
// pointed oval laid out from the heart, and they are splatted into the grid
// with depth so the inner whorls lie on top. the first is open all loop and
// closes a little through dusk. the second is a bud that opens as the sun
// comes up and folds shut again before morning: `bloom` is [bar, openness].
const FLOWERS = [
  { x: 0.835, y: 0.17, size: 0.094, turn: 0.35, bloom: null },
  { x: 0.62, y: 0.27, size: 0.072, turn: 1.1, bloom: [[0, 0.26], [2.1, 0.26], [3.3, 1], [6.1, 1], [7.4, 0.26]] },
];

function bloomAt(f, b) {
  if (!f.bloom) return 1;
  const K = f.bloom;
  let i = K.length - 1;
  for (let j = 0; j < K.length; j++) if (K[j][0] <= b) i = j;
  const a = K[i], c = K[(i + 1) % K.length];
  const span = (c[0] - a[0] + LOOP_BARS) % LOOP_BARS || LOOP_BARS;
  return mix(a[1], c[1], smooth(0, 1, ((b - a[0] + LOOP_BARS) % LOOP_BARS) / span));
}
const WHORLS = [
  { n: 9, len: 1.0, wid: 0.34, base: hex('#5e1628'), tip: hex('#a8425e') },
  { n: 7, len: 0.74, wid: 0.32, base: hex('#74203a'), tip: hex('#bc5c78') },
  { n: 5, len: 0.48, wid: 0.3, base: hex('#8a2c46'), tip: hex('#d896aa') },
];
const HEART = { r: 0.19, gold: hex('#f3c845'), seed: hex('#d9822a') };

const petalAngle = (f, w, p) =>
  f.turn + (TAU * p) / WHORLS[w].n + w * 0.42 + 0.16 * (hash2(w * 31 + p, 7) - 0.5);

// the outer petal whose angle is closest to `want`, skipping `not`
function petalFacing(f, want, not = -1) {
  let best = 9, pick = 0;
  for (let p = 0; p < WHORLS[0].n; p++) {
    if (p === not) continue;
    const d = Math.abs(angleDiff(petalAngle(f, 0, p), want));
    if (d < best) {
      best = d;
      pick = p;
    }
  }
  return pick;
}

const openness = (day) => 0.86 + 0.14 * smooth(0.3, 0.8, day.sun);

// test one petal at local offset (dx, dy): returns 0..1 along it, or -1
function onPetal(dx, dy, ang, L, wid, out) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const along = dx * ca + dy * sa;
  if (along <= 0 || along >= L) return -1;
  const across = -dx * sa + dy * ca;
  const t = along / L;
  const hw = wid * L * Math.pow(Math.sin(Math.PI * t), 0.7) * (1 - 0.3 * t);
  if (Math.abs(across) > hw) return -1;
  out.edge = Math.abs(across) / hw;
  return t;
}

const HIT = { edge: 0 };

function petalColor(w, t, edge, dark, out) {
  const W = WHORLS[w];
  const k = Math.pow(t, 0.8);
  const rib = Math.pow(1 - edge, 2) * 0.16;
  const rim = edge > 0.8 ? 0.8 : 1;
  for (let ch = 0; ch < 3; ch++) out[ch] = (mix(W.base[ch], W.tip[ch], k) + rib) * rim * (1 - dark);
  return out;
}

const PC = [0, 0, 0];

function drawFlower(S, f, b, day, skip, perch, dip) {
  const { COLS, ROWS, DX, X0, OC, LS } = S;
  const bloom = bloomAt(f, b), open = openness(day) * bloom, t = day.tint;
  const heart = HEART.r * f.size * open * smooth(0.5, 0.9, bloom); // a bud hides its heart
  const shut = 0.3 * (1 - bloom); // closed petals show their darker backs
  const R = f.size * 1.02;
  const c0 = Math.max(0, Math.floor((f.x - R - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((f.x + R - X0) / DX));
  const r0 = Math.max(0, Math.floor((f.y - R) / DX)), r1 = Math.min(ROWS - 1, Math.floor((f.y + R) / DX));
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const dx = X0 + (c + 0.5) * DX - f.x, dy = (r + 0.5) * DX - f.y;
      const d = Math.hypot(dx, dy);
      const i = r * COLS + c;
      const L0 = LS[i] * 1.08;
      if (d < heart) {
        const speck = hash2((c - OC) * 13, r * 17) > 0.55;
        const col = speck ? HEART.seed : HEART.gold;
        put(S, i, 2.5, col[0] * t[0] * L0, col[1] * t[1] * L0, col[2] * t[2] * L0, speck ? GLYPH.DOT_M : GLYPH.SQ_M);
        continue;
      }
      for (let w = WHORLS.length - 1; w >= 0; w--) {
        const W = WHORLS[w];
        let hitT = -1, edge = 0;
        for (let p = 0; p < W.n; p++) {
          if (w === 0 && p === skip) continue;
          const sag = w === 0 && p === perch ? dip : 0;
          const tt = onPetal(dx, dy, petalAngle(f, w, p), f.size * W.len * open * (1 - 0.06 * sag), W.wid, HIT);
          if (tt >= 0) {
            hitT = tt;
            edge = HIT.edge;
            if (sag) edge = Math.min(1, edge + 0.1 * sag);
            break;
          }
        }
        if (hitT < 0) continue;
        petalColor(w, hitT, edge, 0.12 * w * (1 - hitT) + shut, PC);
        const g = edge > 0.82 ? GLYPH.SQ_S : hitT > 0.75 ? GLYPH.SQ_M : GLYPH.SQ_L;
        put(S, i, 2 + w * 0.1 + hitT * 0.01, PC[0] * t[0] * L0, PC[1] * t[1] * L0, PC[2] * t[2] * L0, g);
        break;
      }
    }
}

// ── the loose petal ───────────────────────────────────────────────────────
// a little after bar 3 the outer petal that faces the open water lets go. it
// slides off the flower and settles on the surface, and a slow current takes
// it toward the pads. any koi wake that passes gives it a push, and it bumps
// off pads instead of sliding over them. it soaks through and sinks before
// the loop comes round, so the lotus is whole again on bar 0.
const PETAL = { flower: 0, faces: 2.45, loose: 3.15, land: 3.6, sink: 6.9, gone: 7.8, step: 1 / 60 };

export function current(x, y) {
  return [-0.011 + 0.005 * Math.sin(y * 7.1 + 1.3), 0.006 + 0.004 * Math.cos(x * 6.3 + 0.4)];
}

// the petal's drift is simulated from the moment it lands, step by step, so
// any bar can be shown; `sim` keeps the last answer and only steps forward
function petalAt(S, b) {
  const f = FLOWERS[PETAL.flower];
  const ang = petalAngle(f, 0, S.loose);
  const L = f.size * WHORLS[0].len;
  const sx = f.x + Math.cos(ang) * L * 0.5, sy = f.y + Math.sin(ang) * L * 0.5;
  if (b < PETAL.land) {
    const e = smooth(PETAL.loose, PETAL.land, b);
    return { x: sx + Math.cos(ang) * 0.05 * e - 0.008 * e, y: sy + Math.sin(ang) * 0.05 * e + 0.014 * e, rot: ang + 0.5 * e, air: 1 - e };
  }
  const sim = S.sim;
  if (!sim.ok || b < sim.b) {
    const a2 = ang + 0.5;
    Object.assign(sim, { ok: true, b: PETAL.land, x: sx + Math.cos(ang) * 0.05 - 0.008, y: sy + Math.sin(ang) * 0.05 + 0.014, rot: a2, vx: 0, vy: 0 });
  }
  const dtBars = PETAL.step / BAR;
  while (sim.b + dtBars <= b) {
    const [cx, cy] = current(sim.x, sim.y);
    let px = 0, py = 0;
    for (const k of KOI) {
      pointAtArc(k.path, arcAtBar(k.path, sim.b), TMP);
      const hx = TMP.x, hy = TMP.y, hd = TMP.d;
      pointAtArc(k.path, arcAtBar(k.path, (sim.b - 0.02 + LOOP_BARS) % LOOP_BARS), TMP);
      const d = Math.hypot(sim.x - hx, sim.y - hy);
      if (d < 0.1 && hd < 0.6) {
        const s = 0.7 * Math.pow(1 - d / 0.1, 2) * (1 - hd);
        px += ((hx - TMP.x) / (0.02 * BAR)) * s;
        py += ((hy - TMP.y) / (0.02 * BAR)) * s;
      }
    }
    // the push fades out slowly, like water does
    sim.vx = mix(sim.vx, px, 0.08);
    sim.vy = mix(sim.vy, py, 0.08);
    sim.x += (cx + sim.vx) * PETAL.step;
    sim.y += (cy + sim.vy) * PETAL.step;
    sim.rot += (0.1 + 4 * Math.hypot(sim.vx, sim.vy)) * PETAL.step;
    for (const p of S.pads) {
      const dx = sim.x - p.x, dy = sim.y - p.y, d = Math.hypot(dx, dy), m = p.r + 0.012;
      if (d < m && d > 1e-6) {
        sim.x = p.x + (dx / d) * m;
        sim.y = p.y + (dy / d) * m;
      }
    }
    sim.b += dtBars;
  }
  return { x: sim.x, y: sim.y, rot: sim.rot, air: 0 };
}

function drawLoosePetal(S, b, day) {
  if (b < PETAL.loose || b >= PETAL.gone) return;
  const { COLS, ROWS, DX, X0, LS, CR, CG, CB } = S;
  const f = FLOWERS[PETAL.flower];
  const p = petalAt(S, b);
  const L = f.size * WHORLS[0].len * openness(day) * (1 - 0.1 * (1 - p.air));
  const soak = smooth(PETAL.sink, PETAL.gone, b);
  // the petal is drawn around its middle, so place its base half a length back
  const bx = p.x - Math.cos(p.rot) * L * 0.5, by = p.y - Math.sin(p.rot) * L * 0.5;
  const R = L * 0.6;
  const c0 = Math.max(0, Math.floor((p.x - R - X0) / DX)), c1 = Math.min(COLS - 1, Math.floor((p.x + R - X0) / DX));
  const r0 = Math.max(0, Math.floor((p.y - R) / DX)), r1 = Math.min(ROWS - 1, Math.floor((p.y + R) / DX));
  const t = day.tint;
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const tt = onPetal(X0 + (c + 0.5) * DX - bx, (r + 0.5) * DX - by, p.rot, L, WHORLS[0].wid, HIT);
      if (tt < 0) continue;
      const i = r * COLS + c;
      petalColor(0, tt, HIT.edge, 0.05, PC);
      const Lt = LS[i] * 1.05;
      const z = p.air > 0 ? 2.6 : 0.9;
      put(S, i, z, mix(PC[0] * t[0] * Lt, CR[i], soak), mix(PC[1] * t[1] * Lt, CG[i], soak),
        mix(PC[2] * t[2] * Lt, CB[i], soak), soak > 0.6 ? GLYPH.DASH : HIT.edge > 0.8 ? GLYPH.SQ_S : GLYPH.SQ_M);
    }
}

// ── the dragonfly ─────────────────────────────────────────────────────────
// a small blue dragonfly drifts in from the top right in the gold light,
// hovers on the way, and settles on an outer petal of the lotus on the
// downbeat of bar 5. the petal dips under its weight. it rests through dusk,
// shifts its wings twice, and lifts off on bar 7 as daylight comes back.
const DRAGONFLY = {
  flower: 0, faces: -2.3, arrive: 4.1, land: 5.0, adjust: [6.0, 6.5], leave: 7.0, gone: 7.7,
  body: 0.054, wing: 0.036,
  colors: { head: hex('#1c3c86'), thorax: hex('#2f78de'), tail: hex('#4fb6ff'), tip: hex('#2a5cae'), wing: hex('#dff6ff') },
};

const bezier = (a, b, c, d, t) => {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
};

function dragonflyAt(S, b, u) {
  const D = DRAGONFLY, f = FLOWERS[D.flower];
  if (b < D.arrive || b >= D.gone) return null;
  const ang = petalAngle(f, 0, S.perch);
  const reach = f.size * WHORLS[0].len * 0.72;
  const px = f.x + Math.cos(ang) * reach, py = f.y + Math.sin(ang) * reach;
  let x, y, heading, flying;
  if (b < D.land) {
    const q = (b - D.arrive) / (D.land - D.arrive);
    const e = smooth(0, 1, q + 0.05 * Math.sin(TAU * 2 * q)); // two little hovers on the way
    x = bezier(1.12, 0.64, 1.02, px, e) + 0.006 * (1 - q) * wob(23, u);
    y = bezier(-0.06, -0.02, 0.18, py, e) + 0.005 * (1 - q) * wob(19, u, 0.3);
    const e2 = Math.min(1, e + 0.02);
    const hx = bezier(1.12, 0.64, 1.02, px, e2) - bezier(1.12, 0.64, 1.02, px, e);
    const hy = bezier(-0.06, -0.02, 0.18, py, e2) - bezier(-0.06, -0.02, 0.18, py, e);
    const fly = Math.atan2(hy, hx);
    const k = smooth(0.75, 1, q);
    heading = fly + angleDiff(ang, fly) * k;
    flying = true;
  } else if (b < D.leave) {
    x = px;
    y = py;
    heading = ang;
    flying = D.adjust.some((a) => b >= a && b < a + 0.1);
  } else {
    const q = smooth(0, 1, (b - D.leave) / (D.gone - D.leave));
    const e = q * q;
    x = bezier(px, 0.86, 1.02, 1.16, e);
    y = bezier(py, 0.05, -0.03, -0.13, e);
    const e2 = Math.min(1, e + 0.02);
    heading = Math.atan2(bezier(py, 0.05, -0.03, -0.13, e2) - y + 1e-6, bezier(px, 0.86, 1.02, 1.16, e2) - x);
    heading = ang + angleDiff(heading, ang) * smooth(0, 0.25, q);
    flying = true;
  }
  const dip = smooth(D.land - 0.05, D.land + 0.12, b) * (1 - smooth(D.leave, D.leave + 0.1, b));
  const span = flying ? 0.3 + 0.7 * Math.abs(Math.sin(TAU * 520 * u)) : 1;
  return { x, y, heading, span, dip };
}

function drawDragonfly(S, fly, day) {
  if (!fly) return;
  const { COLS, ROWS, DX, X0, LS, CR, CG, CB } = S;
  const D = DRAGONFLY, C = D.colors, t = day.tint;
  const hx = Math.cos(fly.heading), hy = Math.sin(fly.heading);
  const plot = (x, y, z, col, glyph, alpha = 1) => {
    const c = Math.floor((x - X0) / DX), r = Math.floor(y / DX);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
    const i = r * COLS + c, L = Math.max(0.75, LS[i]) * 1.1;
    put(S, i, z, mix(CR[i], col[0] * t[0] * L, alpha), mix(CG[i], col[1] * t[1] * L, alpha),
      mix(CB[i], col[2] * t[2] * L, alpha), glyph);
  };
  // wings first, under the body: fore and hind pairs, swept a little back
  for (const [at, sweep] of [[0.24, -0.12], [0.33, 0.22]]) {
    const ox = fly.x + hx * D.body * (0.42 - at), oy = fly.y + hy * D.body * (0.42 - at);
    for (const side of [-1, 1]) {
      const wa = fly.heading + side * (Math.PI / 2 + sweep * side);
      const wx = Math.cos(wa), wy = Math.sin(wa);
      const len = D.wing * fly.span;
      for (let s = DX * 0.4; s <= len; s += DX * 0.5) plot(ox + wx * s, oy + wy * s, 2.95, C.wing, stroke(wa), 0.6);
    }
  }
  // the body, head to tail
  for (let s = 0; s <= 1; s += DX / D.body / 2) {
    const x = fly.x + hx * D.body * (0.42 - s), y = fly.y + hy * D.body * (0.42 - s);
    let col, g;
    if (s < 0.16) { col = C.head; g = GLYPH.SQ_M; }
    else if (s < 0.34) { col = C.thorax; g = GLYPH.SQ_L; }
    else {
      const k = (s - 0.34) / 0.66;
      col = [mix(C.tail[0], C.tip[0], k), mix(C.tail[1], C.tip[1], k), mix(C.tail[2], C.tip[2], k)];
      g = k > 0.85 ? GLYPH.SQ_S : stroke(fly.heading);
    }
    plot(x, y, 3, col, g);
  }
}

// ── willow ────────────────────────────────────────────────────────────────
// a weeping willow leans in from the top left. its strands hang over the
// water and sway once and three times per loop, and each one throws a moving
// shadow down on the water. the crown fringes the top edge of the pond.
const WILLOW = (() => {
  const r = rng(5), out = [];
  for (let i = 0; i < 15; i++) {
    const k = i / 14;
    out.push({ x: 0.015 + 0.5 * k + (r() - 0.5) * 0.035, len: 0.1 + 0.36 * r() * (1 - 0.45 * k), phase: r(), leaf: r() });
  }
  return out;
})();
const CROWN = { base: 0.012, lean: 0.04, ragged: 0.016 };

// out in the ocean the crown runs on along the top, no deeper than at the tree
const crownAt = (x, u) =>
  CROWN.base + CROWN.lean * Math.min(1, Math.pow(1 - x, 2)) + CROWN.ragged * noise(x * 14, 2) + 0.004 * wob(1, u, x);

// strand points for this frame: [x, y, slope] runs from the crown down
function strandsAt(u, out) {
  out.length = 0;
  for (const s of WILLOW) {
    const top = crownAt(s.x, u) * 0.8;
    const sway = 0.017 * wob(1, u, s.phase) + 0.007 * wob(3, u, s.phase * 2);
    const pts = [];
    for (let k = 0; k <= 1.0001; k += 0.02) {
      const x = s.x + sway * Math.pow(k, 1.6) + 0.004 * Math.sin(k * 11 + s.phase * TAU);
      pts.push([x, top + k * s.len, sway * 1.6 * Math.pow(k, 0.6) + 0.044 * Math.cos(k * 11 + s.phase * TAU)]);
    }
    out.push({ s, pts });
  }
  return out;
}

function willowShadows(S, strands, u) {
  const { COLS, ROWS, DX, X0, SHA } = S;
  const mark = (x, y, v) => {
    const c = Math.floor((x - X0) / DX), r = Math.floor(y / DX);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
    const i = r * COLS + c;
    SHA[i] = Math.max(SHA[i], v);
  };
  for (const { pts } of strands)
    for (const [x, y] of pts) {
      mark(x + 0.028, y + 0.034, 0.32);
      mark(x + 0.028 + DX, y + 0.034, 0.18);
    }
  // the crown shades a band of water below it
  for (let c = 0; c < COLS; c++) {
    const x = X0 + (c + 0.5) * DX, edge = crownAt(x, u) + 0.03;
    for (let r = 0; r < ROWS && r * DX < edge + 0.03; r++) {
      const i = r * COLS + c;
      SHA[i] = Math.max(SHA[i], 0.35 * smooth(edge + 0.03, edge - 0.01, (r + 0.5) * DX));
    }
  }
}

function drawWillow(S, strands, u, day) {
  const { COLS, ROWS, DX, X0, OC, LS, CR, CG, CB } = S;
  const w = day.willow, sun = day.sun;
  // strands are thin and let a little of the water through
  const plotRGB = (x, y, z, kr, kg, kb, g, a = 0.82) => {
    const c = Math.floor((x - X0) / DX), r = Math.floor(y / DX);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
    const i = r * COLS + c, L = 0.8 + 0.6 * LS[i];
    put(S, i, z, mix(CR[i], w[0] * L * kr, a), mix(CG[i], w[1] * L * kg, a), mix(CB[i], w[2] * L * kb, a), g);
  };
  const plot = (x, y, z, k, g, a) => plotRGB(x, y, z, k, k, k, g, a);
  // stems are greener than the leaves on them
  const plotStem = (x, y, z, k, g, a) => plotRGB(x, y, z, k * 0.62, k * 0.92, k * 0.66, g, a);
  const leafAngle = (side, h) => Math.PI / 2 - side * (0.55 + 0.4 * h);
  for (const { s, pts } of strands) {
    pts.forEach(([x, y, slope], n) => {
      const k = 0.78 + 0.3 * hash2(n, s.leaf * 1e3) - 0.25 * (n / pts.length);
      plotStem(x, y, 4, k, stroke(Math.atan2(1, slope)));
      // a leaf every few cells, alternating sides, hanging down and out
      if (n % 3 === 1) {
        const side = n % 6 === 1 ? 1 : -1;
        plot(x + side * DX, y + DX * 0.5, 3.9, k * 1.18, flow(leafAngle(side, hash2(n, s.leaf * 7e2))));
      }
    });
  }
  // the crown: a curtain of stems hung with leaves that catch the sun at the
  // edge, deeper inside
  for (let c = 0; c < COLS; c++) {
    const x = X0 + (c + 0.5) * DX, edge = crownAt(x, u), cw = c - OC;
    for (let r = 0; r < ROWS && r * DX < edge; r++) {
      const y = (r + 0.5) * DX;
      const n = noise(cw * 0.45, r * 0.6 + 7), h = hash2(cw * 3, r * 11);
      const speck = hash2(cw * 5 + Math.floor(u * 40), r * 9) > 0.94 && sun > 0.5;
      const k = (0.5 + 0.6 * n) * (0.8 + 0.35 * smooth(edge - 0.04, edge, y)) * (speck ? 1.5 : 1);
      if (speck) plot(x, y, 5, k, GLYPH.DOT_M, 1);
      else if (n > 0.55 || h > 0.8) plot(x, y, 5, k, flow(leafAngle(h > 0.5 ? 1 : -1, h)), 1);
      else plotStem(x, y, 5, k * 0.9, stroke(Math.PI / 2), 1);
    }
  }
}

// ── light ─────────────────────────────────────────────────────────────────
// the sun sits up and to the top left. it slants through the willow in a few
// soft rays, brightens the wave slopes that face it, and where a slope tilts
// just right it glints. the floor shows through the shallows, with caustics.
const SUN = (() => {
  const l = Math.hypot(0.45, 0.6, 0.66);
  return { x: -0.45 / l, y: -0.6 / l, z: 0.66 / l };
})();
const HALF = (() => {
  const x = SUN.x, y = SUN.y, z = SUN.z + 1, l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
})();
// [offset across the rays, width, strength]; rays run down and to the right
const RAYS = [[-0.12, 0.07, 1.0], [0.1, 0.045, 0.7], [0.3, 0.09, 0.85], [0.5, 0.04, 0.6], [0.7, 0.06, 0.5]];

// rays only change across their width, so each frame they are worked out
// once along that axis and looked up per cell; they fade with depth below
const RAY_W0 = -0.75, RAY_W1 = 1.0, RAY_N = 512;
const RAY_TABLE = new Float32Array(RAY_N + 1);

function prepareRays(u) {
  const shift = RAYS.map((_, j) => 0.025 * wob(1, u, j * 0.21));
  for (let n = 0; n <= RAY_N; n++) {
    const w = RAY_W0 + ((RAY_W1 - RAY_W0) * n) / RAY_N;
    let s = 0;
    for (let j = 0; j < RAYS.length; j++) {
      const [o, wd, k] = RAYS[j];
      s += k * smooth(wd, 0, Math.abs(w - o - shift[j]));
    }
    RAY_TABLE[n] = s * (0.75 + 0.25 * wob(2, u, w));
  }
}

// `fade` is the fall-off for this y, so a row can work it out once
function raysAt(x, y, fade = Math.exp(-1.05 * y)) {
  const f = ((x * 0.87 - y * 0.49 - RAY_W0) / (RAY_W1 - RAY_W0)) * RAY_N;
  const n = f < 0 ? 0 : f > RAY_N ? RAY_N : f | 0;
  return RAY_TABLE[n] * fade;
}

function shade(S, u, day, level) {
  const { COLS, ROWS, DX, X0, OC, CC, SX, SY, HH, DEPTH, FLOOR, SHW, SHA, SHK, LS, UR, UG, UB, UV, UF, UA, CR, CG, CB, Z, GL } = S;
  const { deep, mid, shallow, floor, hi, ray } = day;
  const glintGate = 0.68 - 0.12 * level;
  const tw = Math.floor(u * 240); // glints twinkle twelve times a second
  prepareRays(u);
  for (let r = 0, i = 0; r < ROWS; r++) {
    const y = (r + 0.5) * DX, fade = Math.exp(-1.05 * y);
    for (let c = 0; c < COLS; c++, i++) {
      const x = X0 + (c + 0.5) * DX;
      const sx = SX[i], sy = SY[i];
      const inv = 1 / Math.sqrt(sx * sx + sy * sy + 1);
      const nl = (-sx * SUN.x - sy * SUN.y + SUN.z) * inv - SUN.z;
      const nh = (-sx * HALF.x - sy * HALF.y + HALF.z) * inv;

      // the water body, by depth
      const d = DEPTH[i];
      let cr, cg, cb;
      if (d < 0.5) {
        const k = d * 2;
        cr = mix(shallow[0], mid[0], k); cg = mix(shallow[1], mid[1], k); cb = mix(shallow[2], mid[2], k);
      } else {
        const k = (d - 0.5) * 2;
        cr = mix(mid[0], deep[0], k); cg = mix(mid[1], deep[1], k); cb = mix(mid[2], deep[2], k);
      }

      // the floor through the shallows, with caustics bent by the surface
      const fv = smooth(0.62, 0.08, d);
      let caustic = 0;
      if (fv > 0) {
        const px = x + 0.06 * sx, py = y + 0.06 * sy;
        const cs = Math.cos(px * 34 + py * 11 - TAU * 3 * u) + Math.cos(-px * 14 + py * 29 + TAU * 4 * u + 1.3) +
          Math.cos(px * 23 - py * 21 - TAU * 2 * u + 2.1);
        caustic = cs > 1.2 ? (cs - 1.2) * (cs - 1.2) * 0.7 : 0;
        const fl = FLOOR[i] * (1 + 0.5 * caustic * day.sun), k = fv * 0.58;
        cr = mix(cr, floor[0] * fl, k); cg = mix(cg, floor[1] * fl, k); cb = mix(cb, floor[2] * fl, k);
      }

      // the koi beneath, seen through the water
      const kv = UV[i];
      if (kv > 0) {
        cr = mix(cr, UR[i], kv); cg = mix(cg, UG[i], kv); cb = mix(cb, UB[i], kv);
      }

      // light: sun on the slopes, shadows, rays
      const rays = raysAt(x, y, fade) * day.rays;
      const shW = Math.min(1, SHW[i] + SHK[i] * (0.35 + 0.65 * fv)), shA = SHA[i];
      const open = (1 - 0.5 * shW) * (1 - 0.45 * shA);
      const lit = day.amb + day.sun * (0.55 + 1.8 * nl) * open + rays * 0.45 * (1 - 0.6 * shA);
      LS[i] = day.amb + day.sun * 0.5 * (1 - 0.45 * shA) + rays * 0.25;
      cr = cr * lit + ray[0] * rays * 0.2;
      cg = cg * lit + ray[1] * rays * 0.2;
      cb = cb * lit + ray[2] * rays * 0.2;
      // slopes that face the sun go pale, so the swells show as bands of light
      const crest = smooth(0.04, 0.18, nl) * day.sun * open * 0.55;
      cr = mix(cr, hi[0] * 0.85, crest); cg = mix(cg, hi[1] * 0.85, crest); cb = mix(cb, hi[2] * 0.85, crest);

      // how much ink: wave texture, caustics and rays. mid-tones on a steep
      // slope become strokes along the crest, so the water reads as flowing
      let v = 0.32 + 2.3 * nl + 10 * HH[i] + 0.7 * caustic * fv + 0.35 * rays - 0.25 * shW + 0.12 * (hash2(c - OC, r) - 0.5);
      let g;
      if (kv > 0) {
        // a koi reads as round dots, its fins as dashes along the fin
        const kb = Math.max(v, 0.45 + 0.4 * kv);
        g = UF[i] === 1 ? (kb > 0.72 ? GLYPH.DOT_L : GLYPH.DOT_M) : kv > 0.3 ? flow(UA[i]) : GLYPH.DASH;
      } else if (v > 0.3 && v < 0.85 && sx * sx + sy * sy > 0.07) {
        g = flow(Math.atan2(sy, sx) + Math.PI / 2);
      } else g = ink(v);

      // glints, where a slope throws the sun straight up at us; most of them
      // ride the rays and the shallows
      let n2 = nh * nh; n2 *= n2; n2 *= n2; n2 *= n2; n2 *= n2; // nh^32
      const spec = n2 * n2 * day.glint * (1 - shW) * (1 - 0.7 * shA) * clamp(0.3 + 1.1 * rays + 0.3 * fv);
      if (spec > glintGate && hash2(r * CC + c - OC, tw) > 0.35) {
        const k = clamp((spec - glintGate) * 4 + 0.5);
        cr = mix(cr, hi[0] * 1.25, k); cg = mix(cg, hi[1] * 1.25, k); cb = mix(cb, hi[2] * 1.25, k);
        g = k > 0.85 ? GLYPH.STAR : k > 0.6 ? GLYPH.PLUS : GLYPH.SQ_L;
      }

      CR[i] = cr; CG[i] = cg; CB[i] = cb;
      GL[i] = g;
      Z[i] = 0;
    }
  }
}

// ── the ocean ─────────────────────────────────────────────────────────────
// fullscreen opens the pond out into an ocean. the pond stays as it is, in
// the middle, and the water runs on to the edges of the screen: wider than
// the pond to both sides, or on down below it on a tall screen.

// the open water out there gets lily pads of its own, in loose clumps that
// keep clear of the pond's pads
function oceanPads(x0, x1, h0, h) {
  const zones = [];
  if (x0 < -0.08) zones.push([x0, -0.03, 0, h], [1.03, x1, 0, h]);
  if (h > h0 + 0.08) zones.push([Math.max(x0, -0.03), Math.min(x1, 1.03), h0 + 0.03, h]);
  const r = rng(29), all = PADS.slice(), out = [];
  for (const [xa, xb, ya, yb] of zones) {
    const clumps = Math.max(1, Math.round(((xb - xa) * (yb - ya)) / 0.35));
    for (let n = 0; n < clumps; n++) {
      const cx = mix(xa + 0.06, xb - 0.06, r()), cy = mix(ya + 0.12, yb - 0.08, r());
      const want = 2 + Math.floor(r() * 3);
      for (let m = 0, tries = 0; m < want && tries < 30; tries++) {
        const rad = 0.05 + 0.04 * r(), a = r() * TAU, dist = m || tries ? 0.08 + 0.1 * r() : 0;
        const x = cx + Math.cos(a) * dist, y = cy + Math.sin(a) * dist;
        if (x < xa || x > xb || y < ya || y > yb) continue;
        if (all.some(([px, py, pr]) => Math.hypot(x - px, y - py) < pr + rad + 0.012)) continue;
        const pad = [x, y, rad, r() * TAU, 15 + all.length];
        all.push(pad);
        out.push(pad);
        m++;
      }
    }
  }
  return out;
}

// and the koi swim all of it: each path is stretched from the pond's middle
// out to the ocean's edges. the keys keep their bars, so the loop and its
// timing stay the same
function oceanPaths(x0, x1, h0, h) {
  if (x0 > -1e-9 && h <= h0 + 1e-9) return null;
  const sx = x1 - x0, sy = h / h0, mx = (x0 + x1) / 2;
  return ([b, x, y, d]) => [b, mx + (x - 0.5) * sx, y * sy, d];
}

// ── the frame ─────────────────────────────────────────────────────────────
// one call per frame: work out where everything is at this bar, lay down
// shadows and koi, light the water, then put the surface things on top in
// order: food, petal, pads, buds, lotus, dragonfly, willow.
//
// `core` is the pond's own grid. a bigger grid is the ocean: the pond sits in
// its middle on the same cells, top edge on top edge (see the ocean section).
export function createPond(COLS, ROWS, { core = [COLS, ROWS] } = {}) {
  const N = COLS * ROWS, CC = core[0], DX = 1 / CC, HGT = ROWS * DX;
  const OC = Math.round((COLS - CC) / 2), X0 = -OC * DX, X1 = X0 + COLS * DX; // the water runs from X0 to X1
  const F = () => new Float32Array(N);
  const S = {
    COLS, ROWS, N, DX, HGT, CC, OC, X0,
    SX: F(), SY: F(), HH: F(), DEPTH: F(), FLOOR: F(), SHW: F(), SHA: F(), SHK: F(), LS: F(),
    UR: F(), UG: F(), UB: F(), UV: F(), UZ: F(), UA: F(), UF: new Uint8Array(N),
    CR: F(), CG: F(), CB: F(), Z: F(), GL: new Uint8Array(N),
    OUT: new Uint8Array(N * 4),
    pads: [], strands: [], sim: { ok: false },
    padDefs: PADS.concat(oceanPads(X0, X1, core[1] * DX, HGT)),
  };
  for (let r = 0, i = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++, i++) {
      const x = X0 + (c + 0.5) * DX, y = (r + 0.5) * DX;
      S.DEPTH[i] = pondDepth(x, y, HGT, X0, X1);
      S.FLOOR[i] = 0.78 + 0.4 * (noise(x * 38, y * 38) - 0.5) + 0.2 * (hash2(c - OC, r) - 0.5);
    }

  const stretch = oceanPaths(X0, X1, core[1] * DX, HGT);
  for (const k of KOI) {
    k.path = buildPath(stretch ? k.keys.map(stretch) : k.keys);
    const A = () => new Float32Array(SEG + 1);
    k.pose = { bx: A(), by: A(), x: A(), y: A(), tx: A(), ty: A(), d: A(), vx: 0, vy: 0, flap: 0, phase: 0, wag: 0 };
  }
  const f = FLOWERS[PETAL.flower];
  S.loose = petalFacing(f, PETAL.faces);
  S.perch = petalFacing(f, DRAGONFLY.faces, S.loose);

  // where each bar's ripple opens: over the koi nearest the surface, if one
  // is close enough to touch it
  const origins = [];
  for (let k = 0; k < LOOP_BARS; k++) {
    let best = null;
    for (const fish of KOI) {
      pointAtArc(fish.path, arcAtBar(fish.path, k), TMP);
      if (TMP.d < 0.25 && (!best || TMP.d < best.d)) best = { x: TMP.x, y: TMP.y, d: TMP.d };
    }
    origins.push(best);
  }

  const day = {};
  for (const k of COLOR_KEYS) day[k] = [0, 0, 0];

  function render(b, fx = {}) {
    const level = clamp(fx.level ?? 0.5);
    const u = b / LOOP_BARS;
    sampleDay(b, day);

    for (const k of KOI) koiPose(k, b, u, fx.own);
    padsAt(u, S.pads, S.padDefs);
    strandsAt(u, S.strands);

    S.SHW.fill(0); S.SHA.fill(0); S.SHK.fill(0);
    S.UV.fill(0); S.UZ.fill(0); S.UF.fill(0);
    padShadows(S, S.pads);
    willowShadows(S, S.strands, u);
    for (const k of KOI) drawKoi(S, k, day);

    addWaves(S, u, 0.92 + 0.16 * level);
    addRipples(S, b, level, origins, fx.rings);
    shade(S, u, day, level);

    drawFood(S, fx.food, day);
    drawLoosePetal(S, b, day);
    drawPads(S, S.pads, day);
    drawBuds(S, u, day);
    const fly = dragonflyAt(S, b, u);
    drawFlower(S, f, b, day, b >= PETAL.loose ? S.loose : -1, S.perch, fly ? fly.dip : 0);
    for (let n = 1; n < FLOWERS.length; n++) drawFlower(S, FLOWERS[n], b, day, -1, -1, 0);
    drawDragonfly(S, fly, day);
    drawWillow(S, S.strands, u, day);

    // pack: colour in rgb, glyph id in alpha; the music lifts the light a touch
    const lift = 0.94 + 0.12 * level, { CR, CG, CB, GL, OUT } = S;
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      OUT[o] = clamp(CR[i] * lift) * 255;
      OUT[o + 1] = clamp(CG[i] * lift) * 255;
      OUT[o + 2] = clamp(CB[i] * lift) * 255;
      OUT[o + 3] = GL[i];
    }
    return OUT;
  }

  // x0 and width place the grid in pond units; the pond itself is 0 to 1 across
  return { cols: COLS, rows: ROWS, koi: KOI, render, x0: X0, width: X1 - X0, height: HGT };
}
