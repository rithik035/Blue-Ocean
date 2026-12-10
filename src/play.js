// play.js
// the pond, played with. the big kohaku (white, with red) is yours:
//   click or tap the water    it swims there and circles the spot
//   drag on the water         it follows you
//   W A S D, or ↑ ↓           steer it. while it is yours, ← → steer too
//   H, or Esc                 let it go back to its own path
// and for every koi:
//   double-click, or E        scatter food. they all come up for it, and
//                             each bite gets a "Yummy!"
//   stroke a koi, or tap it   pet it: hearts rise and its tail wags
// living-pond.js still draws everything. this file only decides where a koi
// swims while it is off its path, and what floats on the water.
import { SEG, SPAN, GIRTH, LOOP, koiWidth, current } from './living-pond.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// speeds are pond widths a second
const SWIM = {
  you: 0.24, // top speed when you steer
  food: 0.2, // going for food
  home: 0.17, // going back to its path
  circle: 0.035, // circling the spot where you left it
  ring: 0.35, // radius of that circle, in body lengths
  min: 0.03, // a koi never stops dead
  bend: 0.17, // the most one joint of the body bends, radians
  idle: 30, // seconds left alone before it swims home
};
const FOOD = { count: 6, spread: 0.032, fall: 0.35, life: 30, sink: 4, drift: 0.4, max: 36, bite: 0.022, reach: 0.06 };
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

export function createPlay({ pond, canvas }) {
  // the water runs from XA to XB across and 0 to HGT down, in pond units; in
  // the ocean that is wider (or taller) than the pond's own 0 to 1
  let XA = 0, XB = 1, HGT = 1;
  const koi = pond.koi;
  const mine = koi.find((k) => k.coat === 'kohaku') ?? koi[0];

  // words and hearts float in a layer over the water; it never takes a click.
  // `--u` is one hundredth of the pond's width on screen, so they keep their
  // size in the ocean too
  const layer = document.createElement('div');
  layer.id = 'play';
  layer.setAttribute('aria-hidden', 'true');
  canvas.after(layer);
  canvas.style.touchAction = 'none';
  const box = { w: 0, h: 0, t: 0, l: 0, unit: 0 };

  const food = [];
  const rings = [];
  const fx = { level: 0.5, own, food, rings };
  const stats = { eaten: 0, hearts: 0, by: {} };
  let dt = 0;

  const A = () => new Float32Array(SEG + 1);
  const fish = new Map(koi.map((k) => [k, {
    free: false, w: 0, back: 0, x: 0, y: 0, h: 0, v: 0, d: 0, px: A(), py: A(), pd: A(),
    notice: 0, delay: 0.5, say: null, sayUntil: 0, petAt: -1e9,
  }]));
  const you = { hold: false, tx: 0.5, ty: 0.6, still: 0, quiet: 0, circling: false, orbit: 0, spin: 1, keys: new Set() };

  // ── a koi off its path ──────────────────────────────────────────────────
  // the scene calls this for every koi, every frame, with the spine its path
  // gives. a koi stays on its path unless it is yours or there is food. off
  // the path it swims on its own, and when nothing calls any more it chases
  // its path, catches it, and slips back in.
  function own(k, q) {
    const s = fish.get(k);
    q.wag *= Math.exp(-dt * 1.6);
    const held = k === mine && you.hold;
    const hungry = !held && food.length > 0;
    if (!hungry) s.notice = 0;
    else {
      if (s.notice === 0) s.delay = 0.25 + 0.9 * Math.random(); // each koi notices in its own time
      s.notice += dt;
    }
    const wants = held || (hungry && s.notice > s.delay);
    if (!s.free) {
      if (!wants) return;
      leave(s, q);
    }

    // where its path is now
    const hx = q.bx[0], hy = q.by[0], hv = Math.hypot(q.vx, q.vy);
    const hh = Math.atan2(q.by[0] - q.by[1], q.bx[0] - q.bx[1]);
    let depth = q.d[0];
    if (held) depth = steerYours(s, k);
    else if (wants) depth = seekFood(s, k);
    else {
      const far = Math.hypot(s.x - hx, s.y - hy);
      swim(s, k, hx + q.vx * 0.15, hy + q.vy * 0.15, Math.min(0.32, Math.max(SWIM.home, hv * 1.4) + far * 0.3), true, hv);
    }
    s.d += (depth - s.d) * Math.min(1, dt * 0.9);
    follow(s, k);

    if (wants) {
      s.w = Math.min(1, s.w + dt / 0.4);
      s.back = 0;
    } else {
      s.back += dt;
      const caught = Math.hypot(s.x - hx, s.y - hy) < 0.035 && Math.abs(angleDiff(s.h, hh)) < 0.6;
      if (caught || s.back > 15) s.w -= dt / (caught ? 1 : 1.6);
      if (s.w <= 0) {
        s.free = false;
        s.w = 0;
        return;
      }
    }
    // the tail beats faster the faster it swims
    q.phase += TAU * (k.beats / LOOP) * (clamp(0.5 + s.v / 0.14, 0.6, 2.2) - 1) * s.w * dt;
    if (s.d < 0.45) eat(k, s, q);
    for (let j = 0; j <= SEG; j++) {
      q.bx[j] = mix(q.bx[j], s.px[j], s.w);
      q.by[j] = mix(q.by[j], s.py[j], s.w);
      q.d[j] = mix(q.d[j], s.pd[j], s.w);
    }
  }

  // it leaves from exactly where its path had it, so nothing jumps
  function leave(s, q) {
    s.free = true;
    s.w = 1;
    s.back = 0;
    s.x = q.bx[0];
    s.y = q.by[0];
    s.d = q.d[0];
    s.h = Math.atan2(q.by[0] - q.by[1], q.bx[0] - q.bx[1]);
    s.v = clamp(Math.hypot(q.vx, q.vy), SWIM.min, 0.3);
    s.px.set(q.bx);
    s.py.set(q.by);
    s.pd.set(q.d);
  }

  // turn toward a point and swim. it turns tighter when slow, and slows down
  // to turn when the point is behind it. `ease` slows it as it arrives, but
  // never below `floor`, so it can keep pace with something moving
  function swim(s, k, tx, ty, top, ease, floor = SWIM.min) {
    const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx), off = Math.abs(angleDiff(want, s.h));
    let vt = ease ? Math.min(top, floor + dist * 1.6) : top;
    if (off > 1.2 && dist > 0.01) vt = Math.min(vt, SWIM.min + 0.03);
    s.v += (Math.max(SWIM.min, vt) - s.v) * Math.min(1, dt * 2);
    const turn = Math.min(2.6, s.v / (0.22 * k.len) + 0.8) * dt;
    if (dist > 0.01) s.h += clamp(angleDiff(want, s.h), -turn, turn);
    s.x += Math.cos(s.h) * s.v * dt;
    s.y += Math.sin(s.h) * s.v * dt;
  }

  // the body follows the head like a chain, and no joint bends too far
  function follow(s, k) {
    const l = (SPAN * k.len) / SEG;
    s.px[0] = s.x;
    s.py[0] = s.y;
    s.pd[0] = s.d;
    let back = s.h + Math.PI;
    for (let j = 1; j <= SEG; j++) {
      let a = Math.atan2(s.py[j] - s.py[j - 1], s.px[j] - s.px[j - 1]);
      a = back + clamp(angleDiff(a, back), -SWIM.bend, SWIM.bend);
      s.px[j] = s.px[j - 1] + Math.cos(a) * l;
      s.py[j] = s.py[j - 1] + Math.sin(a) * l;
      s.pd[j] += (s.pd[j - 1] - s.pd[j]) * Math.min(1, dt * 5);
      back = a;
    }
  }

  // your koi: keys steer it, a click or a drag says where to go, and once it
  // is there it circles the spot, slowly. it stays near the surface for you
  function steerYours(s, k) {
    you.quiet += dt;
    if (you.quiet > SWIM.idle) you.hold = false; // left alone, it swims home
    const [kx, ky] = keyDir();
    if (kx || ky) {
      swim(s, k, clamp(s.x + kx * 0.3, XA + 0.03, XB - 0.03), clamp(s.y + ky * 0.3, 0.04, HGT - 0.03), SWIM.you, false);
      you.tx = clamp(s.x + kx * 0.05, XA + 0.03, XB - 0.03);
      you.ty = clamp(s.y + ky * 0.05, 0.04, HGT - 0.03);
      you.still = 0;
      you.circling = false;
      return 0.07;
    }
    you.still += dt;
    const R = SWIM.ring * k.len;
    if (!you.circling && you.still > 0.4 && Math.hypot(you.tx - s.x, you.ty - s.y) < 0.05) {
      you.circling = true;
      you.orbit = Math.atan2(s.y - you.ty, s.x - you.tx);
      you.spin = Math.abs(angleDiff(s.h, you.orbit + Math.PI / 2)) < Math.PI / 2 ? 1 : -1; // the way it already turns
    }
    if (you.circling) {
      you.orbit += (you.spin * SWIM.circle * dt) / R;
      const a = you.orbit + you.spin * 0.5;
      const cx = clamp(you.tx + Math.cos(a) * R, XA + 0.02, XB - 0.02), cy = clamp(you.ty + Math.sin(a) * R, 0.03, HGT - 0.02);
      swim(s, k, cx, cy, SWIM.circle, false);
    } else swim(s, k, you.tx, you.ty, SWIM.you * far(Math.hypot(you.tx - s.x, you.ty - s.y)), true);
    return 0.07;
  }

  // a long way to go: up to 60% faster, so crossing the ocean takes no age
  const far = (d) => 1 + 0.6 * clamp((d - 0.5) / 0.8);

  // the nearest pellet; it rises to the surface as it gets close
  function seekFood(s, k) {
    let best = null, bd = 9;
    for (const p of food) {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) swim(s, k, best.x, best.y, SWIM.food * far(bd), true);
    return bd < 0.3 ? 0.05 : 0.2;
  }

  // a koi sucks its food in: pellets just in front of the mouth are drawn to
  // it, and one that reaches the mouth is gone
  function eat(k, s, q) {
    const ch = Math.cos(s.h), sh = Math.sin(s.h);
    for (let n = food.length - 1; n >= 0; n--) {
      const p = food[n];
      if (p.a < 0.5) continue;
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
      if (d > FOOD.reach) continue;
      if (d > FOOD.bite) {
        if (dx * ch + dy * sh > 0.4 * d) {
          const pull = Math.min(1, dt * 4);
          p.x -= dx * pull;
          p.y -= dy * pull;
        }
        continue;
      }
      food.splice(n, 1);
      rings.push({ x: p.x, y: p.y, age: 0, k: 0.55, size: 0.6 });
      q.wag = Math.min(1.2, q.wag + 0.6);
      stats.eaten++;
      stats.by[k.name] = (stats.by[k.name] ?? 0) + 1;
      say(k, 'Yummy!');
    }
  }

  // ── each frame ──────────────────────────────────────────────────────────
  // pellets fall, land with a small ring, drift on the current, and soak
  // through and sink if nobody eats them. rings age and go
  function step(frameDt) {
    dt = frameDt;
    for (let n = food.length - 1; n >= 0; n--) {
      const p = food[n];
      p.t += dt;
      if (p.t < p.fall) continue;
      if (!p.landed) {
        p.landed = true;
        rings.push({ x: p.x, y: p.y, age: 0, k: 0.3, size: 0.5 });
      }
      const [cx, cy] = current(p.x, p.y);
      p.x += cx * FOOD.drift * dt;
      p.y += cy * FOOD.drift * dt;
      const life = p.t - p.fall;
      p.a = Math.min(1, life / 0.15) * clamp((FOOD.life + FOOD.sink - life) / FOOD.sink);
      const out = p.x < XA - 0.05 || p.x > XB + 0.05 || p.y < -0.05 || p.y > HGT + 0.05;
      if (out || life > FOOD.life + FOOD.sink) food.splice(n, 1);
    }
    for (let n = rings.length - 1; n >= 0; n--) if ((rings[n].age += dt) > 6) rings.splice(n, 1);
  }

  // the layer sits right over the canvas, whatever size the water is
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight, t = canvas.offsetTop, l = canvas.offsetLeft;
    if (w === box.w && h === box.h && t === box.t && l === box.l) return;
    Object.assign(box, { w, h, t, l, unit: w / (XB - XA) });
    Object.assign(layer.style, { width: `${w}px`, height: `${h}px`, top: `${t}px`, left: `${l}px` });
    layer.style.setProperty('--u', `${(box.unit / 100).toFixed(3)}px`);
  }

  // pond units to pixels in the layer
  const sx = (x) => (x - XA) * box.unit;
  const sy = (y) => y * box.unit;

  // words follow the koi that said them, then fade and go
  function after() {
    fit();
    const now = performance.now();
    for (const [k, s] of fish) {
      const el = s.say;
      if (!el) continue;
      place(el, k);
      if (now > s.sayUntil + 350) {
        el.remove();
        s.say = null;
      } else if (now > s.sayUntil) el.classList.remove('on');
    }
  }

  // above the koi's head, kept on screen
  function place(el, k) {
    const u = box.unit / 100;
    el.style.left = `${clamp(sx(k.pose.x[0]), 12 * u, box.w - 12 * u).toFixed(1)}px`;
    el.style.top = `${clamp(sy(k.pose.y[0] - 0.03), 9 * u, box.h).toFixed(1)}px`;
  }

  // a word stays up while the bites keep coming, with a little bump for each
  function say(k, text) {
    const s = fish.get(k);
    let el = s.say;
    if (!el) {
      el = s.say = document.createElement('div');
      el.className = 'say';
      layer.append(el);
      place(el, k);
      void el.offsetWidth; // start small and clear, then grow in
    }
    el.textContent = text;
    el.classList.add('on');
    el.classList.remove('bump');
    void el.offsetWidth; // start the bump again
    el.classList.add('bump');
    s.sayUntil = performance.now() + 1300;
  }

  function hearts(x, y, n) {
    const u = box.unit / 100;
    for (let i = 0; i < n && layer.childElementCount < 80; i++) {
      const el = document.createElement('span');
      el.className = 'love';
      el.textContent = '♥';
      el.style.left = `${sx(x + (Math.random() - 0.5) * 0.03).toFixed(1)}px`;
      el.style.top = `${sy(y - 0.012).toFixed(1)}px`;
      el.style.setProperty('--dx', `${((Math.random() - 0.5) * 7 * u).toFixed(2)}px`);
      el.style.setProperty('--s', (0.75 + Math.random() * 0.6).toFixed(2));
      el.style.animationDelay = `${i * 90}ms`;
      el.addEventListener('animationend', () => el.remove());
      layer.append(el);
      stats.hearts++;
    }
  }

  // ── your hands ──────────────────────────────────────────────────────────
  // the koi under a point, the one nearest the surface; deep ones are out of reach
  function fishAt(x, y) {
    let hit = null, best = 0.6;
    for (const k of koi) {
      const q = k.pose;
      for (let j = 0; j < SEG; j++) {
        if (q.d[j] >= best) continue;
        const ax = q.x[j], ay = q.y[j], vx = q.x[j + 1] - ax, vy = q.y[j + 1] - ay;
        const t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1e-9));
        const s = ((j + t) / SEG) * SPAN;
        const hw = GIRTH * k.len * (s <= 1 ? koiWidth(s) : 0.7) + 0.012;
        if (Math.hypot(x - ax - vx * t, y - ay - vy * t) <= hw) {
          hit = k;
          best = q.d[j];
        }
      }
    }
    return hit;
  }

  function pet(k, x, y, n) {
    const s = fish.get(k), now = performance.now();
    if (now - s.petAt < 110) return;
    s.petAt = now;
    k.pose.wag = Math.min(1.2, k.pose.wag + 0.25 * n);
    if (k === mine) you.quiet = 0;
    hearts(x, y, n);
  }

  function take(x, y) {
    you.hold = true;
    you.tx = clamp(x, XA + 0.03, XB - 0.03);
    you.ty = clamp(y, 0.04, HGT - 0.03);
    you.still = 0;
    you.quiet = 0;
    you.circling = false;
  }

  function feed(x, y) {
    x = clamp(x, XA + 0.03, XB - 0.03);
    y = clamp(y, 0.04, HGT - 0.03);
    for (let n = 0; n < FOOD.count && food.length < FOOD.max; n++) {
      const a = Math.random() * TAU, r = FOOD.spread * Math.sqrt(Math.random());
      food.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, a: 0, t: 0, fall: Math.random() * FOOD.fall, landed: false });
    }
    if (you.hold) take(x, y);
  }

  // E feeds where the pointer last was, or just ahead of your koi
  function feedNear() {
    const s = fish.get(mine);
    if (performance.now() - seen.at < 4000) feed(seen.x, seen.y);
    else if (you.hold && s.free) feed(s.x + Math.cos(s.h) * 0.12, s.y + Math.sin(s.h) * 0.12);
    else feed(0.3 + 0.3 * Math.random(), 0.5 + 0.3 * Math.random());
  }

  // a new stretch of water: the pond, or the ocean around it. your koi's
  // spot and the food are kept on it; the koi swim back into view by themselves
  function setPond(p) {
    XA = p.x0;
    XB = p.x0 + p.width;
    HGT = p.height;
    you.tx = clamp(you.tx, XA + 0.03, XB - 0.03);
    you.ty = clamp(you.ty, 0.04, HGT - 0.03);
    you.circling = false;
    for (let n = food.length - 1; n >= 0; n--) if (food[n].x < XA || food[n].x > XB || food[n].y > HGT) food.splice(n, 1);
    box.w = 0; // fit the layer again
    fit();
  }

  const seen = { x: 0, y: 0, at: -1e9 };
  const hover = { x: 0, y: 0, k: null, travel: 0 };
  let tap = { at: -1e9, x: 0, y: 0 };
  let drag = null;

  function toPond(e) {
    const r = canvas.getBoundingClientRect();
    const p = { x: XA + ((e.clientX - r.left) / r.width) * (XB - XA), y: ((e.clientY - r.top) / r.height) * HGT };
    Object.assign(seen, p, { at: performance.now() });
    return p;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = toPond(e), now = performance.now();
    canvas.setPointerCapture?.(e.pointerId);
    const twice = now - tap.at < 350 && Math.hypot(p.x - tap.x, p.y - tap.y) < 0.05;
    tap = { at: twice ? -1e9 : now, x: p.x, y: p.y };
    rings.push({ x: p.x, y: p.y, age: 0, k: 0.22, size: 0.45 }); // a finger touches the water
    const k = fishAt(p.x, p.y);
    if (k) pet(k, p.x, p.y, 3);
    else take(p.x, p.y);
    drag = { id: e.pointerId, k };
    Object.assign(hover, { x: p.x, y: p.y, k, travel: 0 });
    if (twice) feed(p.x, p.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toPond(e);
    if (drag && e.pointerId === drag.id) {
      if (drag.k) stroke(p); // petting along the drag
      else take(p.x, p.y); // it follows you
    } else if (e.pointerType === 'mouse' && !e.buttons) stroke(p); // a mouse stroking a koi pets it
  });

  const end = (e) => {
    if (drag && e.pointerId === drag.id) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // a heart for every little stroke along the same koi
  function stroke(p) {
    const k = fishAt(p.x, p.y);
    if (k && k === hover.k) {
      hover.travel += Math.hypot(p.x - hover.x, p.y - hover.y);
      if (hover.travel > 0.03) {
        hover.travel = 0;
        pet(k, p.x, p.y, 1);
      }
    } else {
      hover.k = k;
      hover.travel = 0;
    }
    hover.x = p.x;
    hover.y = p.y;
  }

  function keyDir() {
    let x = 0, y = 0;
    for (const d of you.keys) {
      if (d === 'left') x--;
      else if (d === 'right') x++;
      else if (d === 'up') y--;
      else y++;
    }
    const l = Math.hypot(x, y);
    return l ? [x / l, y / l] : [0, 0];
  }

  // true when the key was for play
  function key(e, down) {
    const dir = KEYS[e.code];
    if (dir) {
      if (!down) return you.keys.delete(dir);
      // until the koi is yours, ← → still skip through the song
      if (!you.hold && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return false;
      e.preventDefault();
      you.keys.add(dir);
      you.hold = true;
      you.quiet = 0;
      you.circling = false;
      return true;
    }
    if (!down) return false;
    if (e.code === 'KeyE') {
      if (!e.repeat) feedNear();
      return true;
    }
    // H (or Esc) lets it go home; in fullscreen the browser keeps Esc for itself
    if ((e.code === 'KeyH' || e.code === 'Escape') && you.hold) {
      you.hold = false;
      you.keys.clear();
      return true;
    }
    return false;
  }

  const release = () => you.keys.clear();

  setPond(pond);
  return { fx, step, after, key, release, setPond, stats, debug: { fish, you, food, rings, mine, take, feed, pet, fishAt, stats } };
}
