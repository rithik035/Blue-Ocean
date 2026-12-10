// The glyph set every cell draws from. Ids are stored in the alpha channel
// of the cell texture, and the atlas below has one tile per id.
export const GLYPH = {
  BLANK: 0,
  DOT: 1, // tiny dot
  DASH_S: 2, // short dash
  DASH: 3, // dash
  SQ_S: 4, // small square
  SQ_M: 5, // medium square
  SQ_L: 6, // large square
  SLASH: 7, // '/'
  BACK: 8, // '\'
  PIPE: 9, // '|'
  BAR: 10, // '-' long stroke
  PLUS: 11, // '+' glint
  DOT_M: 12, // round dot
  STAR: 13, // bright glint
  DOT_L: 14, // large round dot
  FLOW: 15, // 12 short dashes, turned in steps of 15 degrees
  LINE: 27, // 12 long strokes, turned the same way
};
export const TURNS = 12;
export const GLYPH_COUNT = 39;

// Draws the glyph tiles white on black, side by side, `tile` pixels each.
export function drawAtlas(tile = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = tile * GLYPH_COUNT;
  canvas.height = tile;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineCap = 'round';

  const T = tile;
  const rect = (i, w, h, r) => {
    const x = i * T + (T - w * T) / 2;
    const y = (T - h * T) / 2;
    g.beginPath();
    g.roundRect(x, y, w * T, h * T, r * T);
    g.fill();
  };
  const line = (i, x0, y0, x1, y1, width) => {
    g.lineWidth = width * T;
    g.beginPath();
    g.moveTo(i * T + x0 * T, y0 * T);
    g.lineTo(i * T + x1 * T, y1 * T);
    g.stroke();
  };
  const dot = (i, r) => {
    g.beginPath();
    g.arc(i * T + T / 2, T / 2, r * T, 0, Math.PI * 2);
    g.fill();
  };

  dot(GLYPH.DOT, 0.08);
  rect(GLYPH.DASH_S, 0.36, 0.12, 0.06);
  rect(GLYPH.DASH, 0.5, 0.14, 0.07);
  rect(GLYPH.SQ_S, 0.38, 0.38, 0.11);
  rect(GLYPH.SQ_M, 0.5, 0.5, 0.14);
  rect(GLYPH.SQ_L, 0.64, 0.64, 0.16);
  line(GLYPH.SLASH, 0.24, 0.76, 0.76, 0.24, 0.12);
  line(GLYPH.BACK, 0.24, 0.24, 0.76, 0.76, 0.12);
  line(GLYPH.PIPE, 0.5, 0.18, 0.5, 0.82, 0.12);
  line(GLYPH.BAR, 0.16, 0.5, 0.84, 0.5, 0.12);
  line(GLYPH.PLUS, 0.5, 0.2, 0.5, 0.8, 0.12);
  line(GLYPH.PLUS, 0.2, 0.5, 0.8, 0.5, 0.12);
  dot(GLYPH.DOT_M, 0.24);
  rect(GLYPH.STAR, 0.5, 0.5, 0.25);
  line(GLYPH.STAR, 0.5, 0.1, 0.5, 0.9, 0.1);
  line(GLYPH.STAR, 0.1, 0.5, 0.9, 0.5, 0.1);
  dot(GLYPH.DOT_L, 0.3);
  // turn k points along k * 15 degrees, with y pointing down the screen
  for (let k = 0; k < TURNS; k++) {
    const a = (k * Math.PI) / TURNS, cx = Math.cos(a), cy = Math.sin(a);
    line(GLYPH.FLOW + k, 0.5 - 0.25 * cx, 0.5 - 0.25 * cy, 0.5 + 0.25 * cx, 0.5 + 0.25 * cy, 0.14);
    line(GLYPH.LINE + k, 0.5 - 0.4 * cx, 0.5 - 0.4 * cy, 0.5 + 0.4 * cx, 0.5 + 0.4 * cy, 0.11);
  }
  return canvas;
}
