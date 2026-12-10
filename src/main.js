import '@fontsource/jetbrains-mono/400.css';
import './style.css';
import source from './living-pond.js?raw';
import { createPond, loopBars, SCORE, SCRIPT, LOOP_BARS } from './living-pond.js';
import { createRenderer } from './renderer.js';
import { createEditor } from './editor.js';
import { createPlay } from './play.js';

const COLS = 100;
const ROWS = 129;

const frame = document.getElementById('frame');
const canvas = document.getElementById('pond');
const startButton = document.getElementById('start');
canvas.style.aspectRatio = `${COLS} / ${ROWS}`;

let pond = createPond(COLS, ROWS);
const renderer = createRenderer(canvas, COLS, ROWS);
const play = createPlay({ pond, canvas });
const editor = createEditor(document.getElementById('editor'), source, SCRIPT, {
  fileName: 'living-pond.js',
  label: 'apocalypse · cigarettes after sex',
  loopBars: LOOP_BARS,
  beatsPerBar: SCORE.beatsPerBar,
});

// ── audio ──────────────────────────────────────────────────────────────────
const audio = new Audio('/song');
audio.preload = 'auto';
audio.loop = true;
let songMissing = false;
audio.addEventListener('error', () => {
  songMissing = true;
  startButton.querySelector('.song').textContent = 'song not found · set SONG_PATH in .env';
});

let analyser = null;
let wave = null;
let level = 0.5;

function startAudio() {
  if (songMissing) return;
  try {
    const ctx = new AudioContext();
    const src = ctx.createMediaElementSource(audio);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    wave = new Uint8Array(analyser.fftSize);
    src.connect(analyser);
    analyser.connect(ctx.destination);
    audio.play().catch((e) => console.warn('could not play the song:', e));
  } catch (e) {
    console.warn('audio setup failed, running silent:', e);
    songMissing = true;
  }
}

function readLevel(dt) {
  if (!analyser) return 0.5;
  analyser.getByteTimeDomainData(wave);
  let s = 0;
  for (let i = 0; i < wave.length; i++) {
    const v = (wave[i] - 128) / 128;
    s += v * v;
  }
  const target = Math.min(1.2, Math.sqrt(s / wave.length) / 0.32);
  const rate = target > level ? 6 : 1.5; // quick to rise, slow to fall
  level += (target - level) * Math.min(1, dt * rate);
  return level;
}

// ── clock ──────────────────────────────────────────────────────────────────
// a steady visual clock that follows the song, so frames never stutter on
// the coarse steps of audio.currentTime
let started = false;
let silentPlaying = true;
let songTime = 0;
let last = performance.now();

function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!started) return dt;
  if (songMissing) {
    if (silentPlaying) songTime += dt;
    return dt;
  }
  if (!audio.paused) {
    songTime += dt * audio.playbackRate;
    const drift = audio.currentTime - songTime;
    if (Math.abs(drift) > 0.25) songTime = audio.currentTime;
    else songTime += drift * 0.1;
  } else {
    songTime = audio.currentTime;
  }
  return dt;
}

// your koi and the food move only while the song plays
const playing = () => started && (songMissing ? silentPlaying : !audio.paused);

// ── frames ─────────────────────────────────────────────────────────────────
let frozen = null;
let lastDraw = 0;

const stats = { frames: 0, ms: 0 };

function draw(time, dt, now, snap = false, since = 0) {
  const b = loopBars(time);
  const t0 = performance.now();
  play.step(playing() ? since : 0);
  play.fx.level = readLevel(dt);
  renderer.draw(pond.render(b, play.fx));
  play.after();
  editor.update(b, now / 1000, snap);
  stats.frames++;
  stats.ms += performance.now() - t0;
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = tick(now);
  if (frozen !== null) return;
  if (now - lastDraw < 15) return; // about 60 fps is plenty
  const since = Math.min(0.1, (now - lastDraw) / 1000); // time since the last frame drawn
  lastDraw = now;
  draw(songTime, dt, now, false, since);
}

draw(0, 0, performance.now(), true);
requestAnimationFrame(loop);

// ── controls ───────────────────────────────────────────────────────────────
startButton.addEventListener('click', () => {
  if (started) return;
  started = true;
  songTime = 0;
  startButton.classList.add('gone');
  startAudio();
});

window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (play.key(e, true)) return; // your koi and its food (see play.js)
  if (e.code === 'Space') {
    e.preventDefault();
    if (songMissing) silentPlaying = !silentPlaying;
    else if (audio.paused) audio.play();
    else audio.pause();
  } else if (e.code === 'KeyF') {
    toggleOcean();
  } else if (e.code === 'Escape' && ocean) {
    toggleOcean(); // only reached without real fullscreen; with it, the browser leaves on Esc
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    const step = e.code === 'ArrowRight' ? 5 : -5;
    if (songMissing) songTime = Math.max(0, songTime + step);
    else audio.currentTime = Math.max(0, audio.currentTime + step);
  }
});
window.addEventListener('keyup', (e) => play.key(e, false));
window.addEventListener('blur', () => play.release());

// ── ocean ──────────────────────────────────────────────────────────────────
// F opens the pond out into an ocean that fills the screen, and F or Esc
// brings it back. the ocean's cells are the pond's size, there are just more
// of them; the pond keeps its place in the middle, and the code steps aside
let ocean = false;
let grid = [COLS, ROWS];

function oceanGrid() {
  const w = frame.clientWidth, h = frame.clientHeight;
  if (!w || !h) return [COLS, ROWS];
  if (w / h >= COLS / ROWS) {
    // wider than the pond: the same rows, and as many more columns each side
    const side = Math.max(0, Math.round((ROWS * (w / h) - COLS) / 2));
    return [COLS + 2 * Math.min(side, 190), ROWS];
  }
  // taller: the same columns, and more rows below
  return [COLS, Math.min(480, Math.max(ROWS, Math.round(COLS * (h / w))))];
}

function layout() {
  const next = ocean ? oceanGrid() : [COLS, ROWS];
  if (next[0] === grid[0] && next[1] === grid[1]) return;
  grid = next;
  pond = createPond(grid[0], grid[1], { core: [COLS, ROWS] });
  renderer.setGrid(grid[0], grid[1]);
  play.setPond(pond);
}

function setOcean(on) {
  if (on === ocean) return;
  ocean = on;
  frame.classList.toggle('ocean', on);
  canvas.style.aspectRatio = on ? 'auto' : `${COLS} / ${ROWS}`;
  layout();
}

function toggleOcean() {
  if (!ocean) {
    setOcean(true);
    // real fullscreen where the browser allows it; the ocean fills the window either way
    const asked = frame.requestFullscreen?.();
    asked?.catch?.(() => {});
  } else {
    setOcean(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) setOcean(false);
  else layout();
});

let settle = 0;
window.addEventListener('resize', () => {
  clearTimeout(settle);
  settle = setTimeout(layout, 120);
});

// hide the cursor when it rests on the pond
let idle = 0;
window.addEventListener('pointermove', () => {
  frame.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => frame.classList.add('idle'), 2500);
});

// dev only: show any moment of the song, for stills and checks
if (import.meta.env.DEV) {
  window.__pond = {
    play: play.debug,
    ocean: (on = true) => setOcean(on),
    grid: () => grid.slice(),
    show(seconds) {
      frozen = seconds;
      draw(seconds, 0, performance.now(), true);
    },
    resume() {
      frozen = null;
    },
    bench(n = 60) {
      const t0 = performance.now();
      for (let i = 0; i < n; i++) pond.render(loopBars(i * 0.33), { level: 0.6 });
      return (performance.now() - t0) / n;
    },
    // frames drawn and average ms per frame since the last call
    stats() {
      const out = { frames: stats.frames, ms: stats.frames ? stats.ms / stats.frames : 0, song: songTime };
      stats.frames = 0;
      stats.ms = 0;
      return out;
    },
  };
}
