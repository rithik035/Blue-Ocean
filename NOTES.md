# Build notes

## What the reel shows (@lucentride.studio, 20 s, 1080x1920)
- Top ~73%: koi pond drawn as a grid of ~90 glyph cells across. Bright cells are rounded
  squares, dark cells are dashes, edges (pad rims, veins) are `/ \ | -` strokes.
- Soft colour underlay between glyphs, gentle vignette.
- Willow strands hang from the top-left, canopy fringe along the top, diagonal light rays.
- Lily pads (notched discs with radial veins) on the right and bottom-left.
- One open pink lotus top-right, a few red buds. A petal comes loose and drifts.
- Three koi: kohaku (white/red), yamabuki (gold), platinum (silver).
- A small blue dragonfly arrives ~10.3 s, lands on the lotus, rests through dusk, leaves ~17.4 s.
- Day cycle in one loop: teal morning -> gold peak -> blue dusk -> teal again. Seamless loop.
- Bottom ~27%: dark code editor, tab "living-pond.js", line numbers, current-line highlight,
  scrolls to the section of code that matches what happens on screen.

## Song (measured in headless Chrome)
- ADTS AAC, 290.18 s, 95.78 BPM, first downbeat 0.02 s, bar 2.5057 s.
- 8 bars = 20.05 s, so one loop = 8 bars.

## Plan
- Vite dev server (`npm run dev`), vanilla JS.
- `.env` SONG_PATH -> vite plugin streams it at `/song` with Range support.
- `src/living-pond.js`: the scene (CPU, per-cell colour + glyph id).
- `src/renderer.js`: WebGL2 glyph pass (cell texture + glyph atlas).
- `src/editor.js`: code panel showing living-pond.js source, synced to bars.
- `src/main.js`: audio, clock, keys, loop.
