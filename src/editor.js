// The code panel under the pond. It shows the real source of living-pond.js
// and reads along with the music: each part of the loop jumps to the section
// that draws it, and the cursor steps down one line per beat.

const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'of', 'in',
  'new', 'export', 'import', 'from', 'break', 'continue', 'true', 'false', 'null', 'typeof',
]);
const BUILTINS = new Set(['Math', 'Float32Array', 'Uint8Array', 'Array', 'Number', 'Object']);

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function highlight(line) {
  const re = /(\/\/.*$)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?(?:e[-+]?\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+|.)/g;
  let out = '';
  let m;
  while ((m = re.exec(line))) {
    const [tok, comment, str, num, id] = m;
    if (comment) out += `<span class="tc">${escape(comment)}</span>`;
    else if (str) out += `<span class="ts">${escape(str)}</span>`;
    else if (num) out += `<span class="tn">${num}</span>`;
    else if (id) {
      const next = line.slice(re.lastIndex).match(/^\s*(\S)/);
      let cls = '';
      if (KEYWORDS.has(id)) cls = 'tk';
      else if (BUILTINS.has(id)) cls = 'tb';
      else if (/^[A-Z][A-Z0-9_]+$/.test(id)) cls = 'tu';
      else if (next && next[1] === '(') cls = 'tf';
      out += cls ? `<span class="${cls}">${id}</span>` : id;
    } else out += escape(tok);
  }
  return out;
}

export function createEditor(root, source, script, { fileName, label, loopBars, beatsPerBar }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');

  root.innerHTML = `
    <div class="tabs">
      <div class="tab"><span class="dot">●</span>${escape(fileName)}</div>
      <div class="label">${escape(label)}</div>
    </div>
    <div class="view"><div class="lines"></div></div>`;
  const view = root.querySelector('.view');
  const box = root.querySelector('.lines');
  box.innerHTML = lines
    .map((l, i) => `<div class="ln"><span class="no">${i + 1}</span><span class="tx">${highlight(l) || ' '}</span></div>`)
    .join('');
  const rows = box.children;

  // the line where each scripted section starts: "// ── <name> ──"
  const marks = script.map(([at, name]) => {
    const i = lines.findIndex((l) => l.trimStart().startsWith(`// ── ${name}`));
    if (i < 0) console.warn(`code panel: no section header for "${name}"`);
    return { at, name, line: Math.max(0, i) };
  });

  let lineH = 20;
  let top = 0;
  let cursor = -1;
  let section = -1;
  let fadeStart = -1;

  function measure() {
    lineH = rows[0] ? rows[0].getBoundingClientRect().height || 20 : 20;
  }
  new ResizeObserver(measure).observe(view);
  measure();

  // `snap` jumps straight to the right place, for stills
  function update(bars, now, snap = false) {
    let k = marks.length - 1;
    for (let i = 0; i < marks.length; i++) if (marks[i].at <= bars) k = i;
    const mark = marks[k];
    const into = (bars - mark.at + loopBars) % loopBars;
    const next = marks[(k + 1) % marks.length];
    const span = (next.at - mark.at + loopBars) % loopBars || loopBars;
    const steps = Math.max(1, Math.round(span * beatsPerBar));
    const line = mark.line + 1 + Math.min(steps - 1, Math.floor(into * beatsPerBar));
    const wanted = Math.max(0, Math.max(mark.line - 1, line - 6));

    if (snap) {
      section = k;
      fadeStart = -1;
      top = wanted;
      view.style.opacity = '1';
    } else if (k !== section) {
      // a new section: dip out, jump, come back in
      if (section !== -1) fadeStart = now;
      else top = wanted;
      section = k;
    }
    if (fadeStart >= 0) {
      const f = (now - fadeStart) / 0.36;
      if (f >= 1) {
        fadeStart = -1;
        top = wanted;
        view.style.opacity = '1';
      } else {
        if (f >= 0.5) top = wanted;
        view.style.opacity = String(Math.abs(Math.cos(f * Math.PI)));
      }
    } else {
      top += (wanted - top) * 0.12;
      if (Math.abs(wanted - top) < 0.002) top = wanted;
    }
    box.style.transform = `translate3d(0, ${(-top * lineH).toFixed(2)}px, 0)`;

    if (line !== cursor) {
      if (rows[cursor]) rows[cursor].classList.remove('cur');
      if (rows[line]) rows[line].classList.add('cur');
      cursor = line;
    }
  }

  return { update };
}
