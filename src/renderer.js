// WebGL2 glyph pass. The pond hands over one RGBA texel per cell (colour in
// rgb, glyph id in alpha); the shader draws that glyph from the atlas over a
// soft, blurred copy of the cell colours.
import { drawAtlas, GLYPH_COUNT } from './glyphs.js';

const VERT = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uCells;
uniform sampler2D uAtlas;
uniform vec2 uGrid;
uniform vec2 uRes;
uniform float uTiles;
out vec4 outColor;

vec3 cellRGB(ivec2 q) {
  q = clamp(q, ivec2(0), ivec2(uGrid) - 1);
  return texelFetch(uCells, q, 0).rgb;
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = frag / uRes * uGrid;
  vec2 cell = floor(p);
  vec2 f = p - cell;
  vec4 c = texelFetch(uCells, ivec2(cell), 0);
  float g = floor(c.a * 255.0 + 0.5);

  // soft underlay: bilinear mix of neighbouring cells
  vec2 q = p - 0.5;
  ivec2 i0 = ivec2(floor(q));
  vec2 w = q - floor(q);
  vec3 soft = mix(
    mix(cellRGB(i0), cellRGB(i0 + ivec2(1, 0)), w.x),
    mix(cellRGB(i0 + ivec2(0, 1)), cellRGB(i0 + ivec2(1, 1)), w.x),
    w.y);

  vec2 uv = vec2((g + f.x) / uTiles, f.y);
  vec2 gx = dFdx(p) / vec2(uTiles, 1.0);
  vec2 gy = dFdy(p) / vec2(uTiles, 1.0);
  float m = textureGrad(uAtlas, uv, gx, gy).r;

  // glyphs stand well clear of the underlay; the curve lifts dim ink most
  // and never pushes a colour past white
  vec3 ink = c.rgb * 1.5 / (1.0 + 0.5 * c.rgb);
  vec3 col = mix(soft * 0.36, ink, m) + soft * soft * 0.14;
  vec2 v = frag / uRes - 0.5;
  col *= 1.0 - 0.55 * dot(v, v);
  outColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export function createRenderer(canvas, cols, rows) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());

  const cells = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, cells);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const atlas = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas(64));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const loc = (n) => gl.getUniformLocation(prog, n);
  gl.uniform1i(loc('uCells'), 0);
  gl.uniform1i(loc('uAtlas'), 1);
  gl.uniform2f(loc('uGrid'), cols, rows);
  gl.uniform1f(loc('uTiles'), GLYPH_COUNT);
  const uRes = loc('uRes');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // a new grid size, for the ocean and back
  function setGrid(c, r) {
    cols = c;
    rows = r;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cells);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.uniform2f(loc('uGrid'), cols, rows);
  }

  function draw(data) {
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cells);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { draw, setGrid };
}
