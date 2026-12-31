/**
 * The drawing board: the one place where pixels are drawn and painted. Small, it sits in a window or beside something
 * (an icon, an equip's part, a piece of the UI); `big`, it is a window of its own with layers, and with what the
 * picture is seen with under and over it (the Player tab: the head, the body, the rest of the hair).
 *
 * The picture is a canvas of the caller's, changed in place, so whoever draws it elsewhere shows it as it goes. What is
 * drawn is on layers, put together into that canvas after every change; only the canvas is kept.
 */
import { h, fill, toast, dialog, ask } from './ui.js';
import { FACES } from './lookrules.js';

const hex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`, rgb = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, hh) });
const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
// each tool: what it is called, its key, and its picture (16 by 16)
const TOOLS = {
  pencil: ['Pencil', 'B', 'M3 13l1-3 7-7 2 2-7 7z'], eraser: ['Eraser', 'E', 'M2 10l6-6 5 5-4 4H5zM6 6l5 5'], fill: ['Fill', 'G', 'M3 8l5-5 5 5-5 5zM8 3V1M14 10c1 2 1 3 0 3s-1-1 0-3'], picker: ['Pick a colour', 'I', 'M2 14l1-3 6-6 2 2-6 6zM9 3l4 4M11 5l2-2'],
  line: ['Line', 'L', 'M3 13L13 3'], box: ['Box', 'R', 'M3 4h10v8H3z'], circle: ['Circle', 'C', 'M8 3a5 5 0 1 0 .01 0z'],
  darker: ['Darker', 'D', 'M8 2a6 6 0 1 0 .01 0zM8 2v12M8 5h4M8 8h6M8 11h4'], lighter: ['Lighter', 'W', 'M8 5a3 3 0 1 0 .01 0zM8 1v2M8 13v2M1 8h2M13 8h2M3 3l1 1M12 12l1 1M13 3l-1 1M4 12l-1 1'],
  text: ['Text', 'T', 'M3 3h10v2M8 3v10M6 13h4M3 3v2'],
  select: ['Select and move', 'S', 'M3 3h2M7 3h2M11 3h2v2M13 7v2M13 11v2h-2M9 13H7M5 13H3v-2M3 9V7M3 5V3'],
};
const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of [['viewBox', '0 0 16 16'], ['width', 16], ['height', 16], ['aria-hidden', 'true']]) s.setAttribute(k, v); for (const [k, v] of [['d', d], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 1.5], ['stroke-linejoin', 'round'], ['stroke-linecap', 'round']]) p.setAttribute(k, v); s.append(p); return s; };
let clip = null, clipHere = false;   // (what was copied, from one picture to the next; clipHere: since the page was last left)
addEventListener('blur', () => { clipHere = false; });
let recent = [];
/** How text was last written, from one picture to the next. */
const writing = { font: 'Arial', px: 12, bold: false, smooth: false, edge: null };

/** Darker and lighter shades of a colour, itself in the middle: shadows a little bluer, light a little warmer, as they are drawn. */
export function shadesOf(c) {
  const [r, g, b] = rgb(c), at = (v) => Math.max(0, Math.min(255, Math.round(v))), dark = [0.22, 0.42, 0.62, 0.81].map((k) => hex(at(r * k), at(g * k), at(b * (k + (1 - k) * 0.12))));
  const pale = [0.12, 0.25, 0.4, 0.55, 0.7, 0.85].map((k) => hex(at(r + (255 - r) * k), at(g + (255 - g) * k), at(b + (255 - b) * k * 0.95)));
  return [...new Set([...(Math.max(r, g, b) < 60 ? [] : dark), c, ...(Math.max(r, g, b) < 60 ? pale : pale.filter((_, k) => k % 2))])];
}
/** Where there is anything on a canvas: { x, y, w, h }, or null. */
export function inkOf(c) {
  const d = ctxOf(c).getImageData(0, 0, c.width, c.height).data;
  let l = c.width, t = c.height, r = -1, b = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  return r < 0 ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}
/** Cut to what is on it: { canvas, x, y }, or null when it is empty. */
export function trimmed(c) { const i = inkOf(c); if (!i) return null; const o = canvasOf(i.w, i.h); ctxOf(o).drawImage(c, -i.x, -i.y); return { canvas: o, x: i.x, y: i.y }; }

/**
 * A board on a picture. `onChange()` after each change (each bit of a stroke); `onRoom(n)` when n pixels of room were
 * added on every side (fewer than none: taken off again by Undo), so the picture's point moves with its pixels.
 * `shades`: a promise of [{ name, colours }] to pick from. `big`: with layers and room for more.
 */
export function pixelEditor(pixels, { onChange, onRoom, note = 'Draw on it with the mouse, a pen or a finger. Right-click picks a colour.', shades = null, big = false } = {}) {
  let tool = 'pencil', colour = recent[0] || '#000000', size = 1, k = 1, filled = false, grid = true, mirror = false, axis = pixels.width / 2, room = 0;
  let stroke = null, sel = null, scene = null, dirty = false;   // sel: { x, y, w, h, c }: what is selected; c: its pixels, once lifted
  let layers = [{ name: 'Layer 1', c: canvasOf(pixels.width, pixels.height), show: true, much: 1 }], on = 0;
  ctxOf(layers[0].c).drawImage(pixels, 0, 0);
  const undo = [], redo = [], mix = { under: 1, over: 0.35, trace: 0.4 };
  const ctx = () => ctxOf(layers[on].c), W = () => pixels.width, H = () => pixels.height;
  const view = h('canvas', { class: 'px-view', tabindex: 0, 'aria-label': 'The picture, zoomed in: draw on it' }), vctx = view.getContext('2d');
  const btn = (label, title, fn, more = {}) => h('button', { type: 'button', title, onclick: fn, ...more }, label);
  const pick = h('input', { type: 'color', value: colour, title: 'The colour drawn with', 'aria-label': 'Colour', oninput: (e) => setColour(e.target.value), onchange: () => { used(); palette(); } });
  const tools = Object.entries(TOOLS).map(([id, [label, key, d]]) => btn([icon(d), h('span', null, label)], `${label} (${key})`, () => setTool(id), { class: id === tool ? 'on' : null, 'aria-pressed': id === tool, 'aria-label': label, 'data-tool': id }));
  const sizeSel = h('select', { 'aria-label': 'Brush size', title: 'Brush size ([ and ])', onchange: (e) => { size = Number(e.target.value); } }, [1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => h('option', { value: n }, `${n} px`)));
  const filledBox = h('label', { class: 'check px-filled', hidden: true }, h('input', { type: 'checkbox', onchange: (e) => { filled = e.target.checked; } }), 'Filled');
  const wordsIn = h('textarea', { rows: 1, maxLength: 300, value: 'Text', 'aria-label': 'The text', title: 'What it says. Shift+Enter begins a new line, Enter puts it down', oninput: () => rewrite(), onkeydown: (e) => { if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape' && sel?.text) { sel = null; changed(); } else { drop(); palette(); } view.focus({ preventScroll: true }); } } });
  const how = (k, v) => { writing[k] = v; rewrite(); }, edgeIn = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Colour of the outline', oninput: () => { edgeOn.checked = true; how('edge', edgeIn.value); } }), edgeOn = h('input', { type: 'checkbox', checked: !!writing.edge, onchange: (e) => how('edge', e.target.checked ? edgeIn.value : null) });
  if (writing.edge) edgeIn.value = writing.edge;
  const textBox = h('div', { class: 'px-tools px-text', hidden: true }, wordsIn, h('select', { 'aria-label': 'Font', onchange: (e) => how('font', e.target.value) }, FACES.map((f) => h('option', { value: f, selected: f === writing.font }, f))),
    h('label', { class: 'check' }, h('input', { type: 'number', min: 6, max: 200, value: writing.px, 'aria-label': 'Height of the letters', oninput: (e) => how('px', Math.max(6, Math.min(200, Math.round(Number(e.target.value)) || 12))) }), 'px'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: writing.bold, onchange: (e) => how('bold', e.target.checked) }), 'Bold'),
    h('label', { class: 'check', title: 'Soft edges, as on a web page. Without it every pixel is full, as the game’s own text is' }, h('input', { type: 'checkbox', checked: writing.smooth, onchange: (e) => how('smooth', e.target.checked) }), 'Smooth'), h('label', { class: 'check' }, edgeOn, 'Outline'), edgeIn);
  const undoBtn = btn('Undo', 'Undo (Ctrl+Z)', () => step(undo, redo)), redoBtn = btn('Redo', 'Redo (Ctrl+Y)', () => step(redo, undo));
  const toggle = (label, title, now, fn) => { const b = btn(label, title, () => { const v = fn(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); render(); }, { class: now ? 'on' : null, 'aria-pressed': now }); return b; };
  const shiftAxis = (by) => { axis = Math.max(0.5, Math.min(W() - 0.5, axis + by)); render(); };
  const mirrorBtn = toggle('Mirror', 'What is drawn on one side is drawn on the other too (M)', mirror, () => { mirror = !mirror; axisBtns.hidden = !mirror; return mirror; }), axisBtns = h('span', { class: 'px-axis', hidden: true }, btn('←', 'The middle further left', () => shiftAxis(-0.5), { 'aria-label': 'The middle further left' }), btn('→', 'The middle further right', () => shiftAxis(0.5), { 'aria-label': 'The middle further right' }));
  const gridBtn = toggle('Grid', 'Lines between the pixels', grid, () => { grid = !grid; return grid; });
  const cutBtns = h('span', { class: 'px-cut' }, btn('Copy', 'Copy what is selected, or all of the layer (Ctrl+C)', copy), btn('Paste', 'Paste (Ctrl+V): also a picture copied elsewhere, with the keys', () => paste(clip)), btn('Flip ↔', 'Turn what is selected, or the layer, left to right', () => flip(true)), btn('Flip ↕', 'Turn what is selected, or the layer, upside down', () => flip(false)), btn('Clear', 'Take away what is selected, or all of the layer (Delete)', clear));
  const swatches = h('div', { class: 'px-swatches', role: 'group', 'aria-label': 'The colours in the picture' }), own = h('div', { class: 'px-swatches', role: 'group', 'aria-label': 'Shades of the colour' }), games = h('div', { class: 'px-shades' }), layerBox = h('div', { class: 'px-layers' }), seen = h('div', { class: 'px-seen' });
  const scroll = h('div', { class: 'px-scroll' }, view), says = h('p', { class: 'muted' }, note);
  const bar = h('div', { class: 'px-tools px-main' }, h('div', { class: 'segmented px-kinds' }, tools)), second = h('div', { class: 'px-tools' }, pick, sizeSel, filledBox, mirrorBtn, axisBtns, h('span', { class: 'sep' }), undoBtn, redoBtn),
    third = h('div', { class: 'px-tools' }, cutBtns, h('span', { class: 'sep' }), btn('−', 'Smaller (-)', () => zoom(-1), { 'aria-label': 'Zoom out' }), btn('+', 'Larger (+)', () => zoom(1), { 'aria-label': 'Zoom in' }), gridBtn, btn('More room', 'Eight pixels of empty room on every side, to draw past its edges', () => addRoom(big ? 8 : 4)));
  const colours = h('div', { class: 'px-colours' }, h('small', null, 'In the picture'), swatches, h('small', null, 'Shades of the colour'), own, shades ? h('details', { open: big, ontoggle: (e) => { if (e.target.open) wantShades(); } }, h('summary', null, 'The game’s shades'), games) : null);
  const el = h('div', { class: `px-editor${big ? ' big' : ''}`, tabindex: -1 }, h('div', { class: 'px-bars' }, bar, textBox, second, third), scroll, colours, big ? h('div', { class: 'px-extra' }, seen, layerBox) : null, says);

  // ---------------------------------------------------------------- choosing
  function setTool(id) { if (id !== 'select') drop(); tool = id; tools.forEach((b) => { const is = b.dataset.tool === id; b.classList.toggle('on', is); b.setAttribute('aria-pressed', is); }); filledBox.hidden = id !== 'box' && id !== 'circle'; textBox.hidden = id !== 'text'; if (id === 'text') says.textContent = 'Click where the text goes, then type. Drag it to move it; click beside it to write another.'; view.style.cursor = id === 'select' ? 'default' : id === 'text' ? 'text' : ''; render(); }
  function setColour(c) { colour = c; pick.value = c; shadesNow(); if (sel?.text) rewrite(); }
  const used = () => { recent = [colour, ...recent.filter((c) => c !== colour)].slice(0, 12); };
  const swatch = (c) => btn('', c, () => { setColour(c); used(); if (!['pencil', 'fill', 'line', 'box', 'circle', 'text'].includes(tool)) setTool('pencil'); }, { class: 'px-swatch', style: { background: c }, 'aria-label': `Colour ${c}` });
  const shadesNow = () => fill(own, shadesOf(colour).map(swatch));
  /** The picture's own colours (the most used first), then the last ones used. */
  function palette() {
    const d = ctxOf(pixels).getImageData(0, 0, W(), H()).data, count = new Map();
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; count.set(c, (count.get(c) || 0) + 1); }
    const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([c]) => `#${c.toString(16).padStart(6, '0')}`);
    fill(swatches, [...top, ...recent.filter((c) => !top.includes(c)).slice(0, 6)].map(swatch)); shadesNow();
  }
  let asked = false;
  function wantShades() { if (asked) return; asked = true; fill(games, h('p', { class: 'muted' }, 'Looking...')); Promise.resolve(shades()).then((l) => fill(games, l.map((s) => h('div', { class: 'px-ramp' }, h('small', null, s.name), h('div', { class: 'px-swatches' }, s.colours.map(swatch))))), () => fill(games, h('p', { class: 'muted' }, 'They could not be read.'))); }

  // ---------------------------------------------------------------- what is shown
  const most = () => Math.max(1, Math.min(big ? 32 : 24, Math.floor(8000 / Math.max(W(), H()))));
  function fit() { const want = big ? Math.floor(Math.min((scroll.clientWidth || 620) / W(), (scroll.clientHeight || 480) / H())) : Math.floor(320 / Math.max(W(), H())); k = Math.max(big ? 3 : 2, Math.min(16, want, most())); }
  function zoom(by, to = null) {
    const was = k, cx = (scroll.scrollLeft + scroll.clientWidth / 2) / was, cy = (scroll.scrollTop + scroll.clientHeight / 2) / was;
    k = Math.max(1, Math.min(most(), to ?? k + by * (k >= 8 ? 2 : 1)));
    if (k === was) return;
    render(); scroll.scrollLeft = cx * k - scroll.clientWidth / 2; scroll.scrollTop = cy * k - scroll.clientHeight / 2;
  }
  /** Everything drawn, put together into the picture. */
  function flatten() {
    const g = ctxOf(pixels);
    g.globalAlpha = 1; g.clearRect(0, 0, W(), H());
    layers.forEach((l, i) => { if (!l.show) return; g.globalAlpha = l.much; g.drawImage(l.c, 0, 0); if (i === on && sel?.c) g.drawImage(sel.c, sel.x, sel.y); });
    g.globalAlpha = 1;
  }
  function render() {
    const w = W() * k, hh = H() * k;
    if (view.width !== w || view.height !== hh) { view.width = w; view.height = hh; }
    vctx.imageSmoothingEnabled = false; vctx.clearRect(0, 0, w, hh);
    const back = (c, much) => { if (!c || !much) return; vctx.globalAlpha = much; vctx.drawImage(c, room * k, room * k, c.width * k, c.height * k); vctx.globalAlpha = 1; };
    back(scene?.under, mix.under); vctx.drawImage(pixels, 0, 0, w, hh); back(scene?.over, mix.over); back(scene?.trace, mix.trace);
    const lines = (style, fn) => { vctx.strokeStyle = style; vctx.lineWidth = 1; vctx.beginPath(); fn(); vctx.stroke(); };
    if (grid && k >= 6) lines('rgba(128,128,128,0.25)', () => { for (let x = 0; x <= W(); x++) { vctx.moveTo(x * k + 0.5, 0); vctx.lineTo(x * k + 0.5, hh); } for (let y = 0; y <= H(); y++) { vctx.moveTo(0, y * k + 0.5); vctx.lineTo(w, y * k + 0.5); } });
    if (mirror) lines('rgba(219,39,119,0.8)', () => { vctx.moveTo(axis * k + 0.5, 0); vctx.lineTo(axis * k + 0.5, hh); });
    if (sel) { vctx.setLineDash([4, 4]); lines('#000', () => vctx.rect(sel.x * k + 0.5, sel.y * k + 0.5, sel.w * k, sel.h * k)); vctx.lineDashOffset = 4; lines('#fff', () => vctx.rect(sel.x * k + 0.5, sel.y * k + 0.5, sel.w * k, sel.h * k)); vctx.lineDashOffset = 0; vctx.setLineDash([]); }
    undoBtn.disabled = !undo.length; redoBtn.disabled = !redo.length;
  }
  let queued = false;
  function changed() { dirty = true; flatten(); render(); if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; onChange?.(); }); } }

  // ---------------------------------------------------------------- undo
  const copyOf = (c) => { const o = canvasOf(c.width, c.height); ctxOf(o).drawImage(c, 0, 0); return o; };
  const state = () => ({ w: W(), h: H(), room, on, axis, sel: sel && { ...sel, c: sel.c && copyOf(sel.c) }, layers: layers.map((l) => ({ ...l, c: copyOf(l.c) })) });
  function keep() { undo.push(state()); const cost = W() * H() * 4 * layers.length; while (undo.length > 1 && (undo.length > 80 || undo.length * cost > 12e7)) undo.shift(); redo.length = 0; }
  function step(from, to) {
    const s = from.pop();
    if (!s) return;
    to.push(state());
    const by = s.room - room;
    layers = s.layers; on = s.on; sel = s.sel; axis = s.axis; room = s.room; stroke = null;
    if (pixels.width !== s.w || pixels.height !== s.h) { pixels.width = s.w; pixels.height = s.h; }
    if (by) onRoom?.(by);
    changed(); palette(); layerList();
  }

  // ---------------------------------------------------------------- drawing
  const other = (x) => Math.round(2 * axis - 1 - x);
  /** The pixels of the brush about a place, a round one when it is large. */
  function dab(x, y, fn) {
    const from = -Math.floor((size - 1) / 2), mid = from + (size - 1) / 2, far = (size / 2) ** 2;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const dx = from + i, dy = from + j; if (size > 3 && (dx - mid) ** 2 + (dy - mid) ** 2 > far) continue; fn(x + dx, y + dy); if (mirror) fn(other(x + dx), y + dy); }
  }
  function put(x, y) {
    if (tool === 'eraser') { ctx().clearRect(x, y, 1, 1); return; }
    if (tool === 'darker' || tool === 'lighter') {
      const key = y * W() + x;
      if (x < 0 || y < 0 || x >= W() || y >= H() || stroke.done.has(key)) return;
      stroke.done.add(key);
      const c = ctx(), d = c.getImageData(x, y, 1, 1);
      if (!d.data[3]) return;
      for (let i = 0; i < 3; i++) d.data[i] = tool === 'darker' ? d.data[i] * (i === 2 ? 0.87 : 0.84) : d.data[i] + (255 - d.data[i]) * (i === 2 ? 0.16 : 0.2);
      c.putImageData(d, x, y); return;
    }
    const c = ctx(); c.fillStyle = colour; c.clearRect(x, y, 1, 1); c.fillRect(x, y, 1, 1);
  }
  /** The text as it is to be written: a picture of just it. */
  function written() {
    const lines = (wordsIn.value || ' ').split('\n'), font = `${writing.bold ? 'bold ' : ''}${writing.px}px "${writing.font}", Arial, sans-serif`, high = Math.ceil(writing.px * 1.2), pad = Math.ceil(writing.px / 3) + 1, o = canvasOf(1, 1);
    ctxOf(o).font = font;
    o.width = Math.ceil(Math.max(1, ...lines.map((l) => ctxOf(o).measureText(l).width))) + 2 * pad; o.height = lines.length * high + 2 * pad;
    const g = ctxOf(o), ink = (c, colourOf) => { const q = canvasOf(c.width, c.height), z = ctxOf(q); z.drawImage(c, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = colourOf; z.fillRect(0, 0, q.width, q.height); return q; };
    g.font = font; g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
    lines.forEach((l, i) => g.fillText(l, pad, pad + i * high + writing.px));
    if (!writing.smooth) { const d = g.getImageData(0, 0, o.width, o.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 105 ? 255 : 0; g.putImageData(d, 0, 0); }
    const all = canvasOf(o.width, o.height), a = ctxOf(all);
    if (writing.edge) { const e = ink(o, writing.edge); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (x || y) a.drawImage(e, x, y); }
    a.drawImage(ink(o, colour), 0, 0);
    const t = trimmed(all);   // (as it stands, but for the empty room about it: its place stays that of the first letter)
    return t ? { c: t.canvas, x: t.x - pad, y: t.y - pad } : { c: canvasOf(1, 1), x: 0, y: 0 };
  }
  /** Writes it again where it is, after a letter, a colour or its size has changed. */
  function rewrite() { if (!sel?.text) return; const w = written(); Object.assign(sel, { x: sel.at[0] + w.x, y: sel.at[1] + w.y, w: w.c.width, h: w.c.height, c: w.c, off: [w.x, w.y] }); changed(); }
  /** Begins a text with its first line's top left at (x, y), or puts down the one that is there. */
  function writeAt(x, y) {
    keep(); drop();
    sel = { x, y, w: 1, h: 1, c: canvasOf(1, 1), text: true, at: [x, y - Math.round(writing.px / 2)], off: [0, 0] };
    used(); rewrite(); setTimeout(() => { wordsIn.focus({ preventScroll: true }); wordsIn.select(); });
  }
  /** Every pixel from a to b (a stroke drawn fast still joins up). */
  function along([x0, y0], [x1, y1], fn) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; i < 20000; i++) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  /** A line, a box or a circle from a to b; `even`: straight, square, round. */
  function shape(a, b, even) {
    let [x, y] = b;
    const dx = x - a[0], dy = y - a[1];
    if (even) { if (tool === 'line') { const t = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), n = Math.max(Math.abs(dx), Math.abs(dy)); x = a[0] + Math.round(Math.cos(t)) * n; y = a[1] + Math.round(Math.sin(t)) * n; } else { const n = Math.max(Math.abs(dx), Math.abs(dy)); x = a[0] + (dx < 0 ? -n : n); y = a[1] + (dy < 0 ? -n : n); } }
    const brush = (p, q) => dab(p, q, put);
    if (tool === 'line') { along(a, [x, y], brush); return; }
    const l = Math.min(a[0], x), r = Math.max(a[0], x), t = Math.min(a[1], y), bt = Math.max(a[1], y), row = (y2, x1, x2) => { for (let p = x1; p <= x2; p++) { put(p, y2); if (mirror) put(other(p), y2); } };
    if (tool === 'box') { if (filled) for (let q = t; q <= bt; q++) row(q, l, r); else { along([l, t], [r, t], brush); along([r, t], [r, bt], brush); along([r, bt], [l, bt], brush); along([l, bt], [l, t], brush); } return; }
    const cx = (l + r) / 2, cy = (t + bt) / 2, rx = (r - l + 1) / 2, ry = (bt - t + 1) / 2, inside = (p, q) => ((p - cx) / rx) ** 2 + ((q - cy) / ry) ** 2 <= 1;
    for (let q = t; q <= bt; q++) for (let p = l; p <= r; p++) if (inside(p, q)) { if (filled) { put(p, q); if (mirror) put(other(p), q); } else if (!inside(p - 1, q) || !inside(p + 1, q) || !inside(p, q - 1) || !inside(p, q + 1)) brush(p, q); }
  }
  function flood(x, y) {
    const w = W(), hh = H();
    if (x < 0 || y < 0 || x >= w || y >= hh) return;
    // (what is seen says where it ends, so an outline on another layer holds it; the colour goes on this one)
    const seenNow = ctxOf(pixels).getImageData(0, 0, w, hh).data, img = ctx().getImageData(0, 0, w, hh), d = img.data, i0 = (y * w + x) * 4, want = [0, 1, 2, 3].map((n) => seenNow[i0 + n]), to = rgb(colour), been = new Uint8Array(w * hh), todo = [x, y];
    while (todo.length) {
      const py = todo.pop(), px = todo.pop(), p = py * w + px, i = p * 4;
      if (px < 0 || py < 0 || px >= w || py >= hh || been[p] || !(want[3] === 0 ? seenNow[i + 3] === 0 : [0, 1, 2, 3].every((n) => seenNow[i + n] === want[n]))) continue;
      been[p] = 1; d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; d[i + 3] = 255;
      todo.push(px + 1, py, px - 1, py, px, py + 1, px, py - 1);
    }
    ctx().putImageData(img, 0, 0);
  }
  function pickAt(x, y) {
    for (const [c, by] of [[pixels, 0], [scene?.trace, room], [scene?.over, room], [scene?.under, room]]) {
      if (!c || x - by < 0 || y - by < 0 || x - by >= c.width || y - by >= c.height) continue;
      const d = ctxOf(c).getImageData(x - by, y - by, 1, 1).data;
      if (d[3]) { setColour(hex(d[0], d[1], d[2])); used(); return; }
    }
  }
  function addRoom(n) {
    keep();
    for (const l of layers) { const o = canvasOf(l.c.width + 2 * n, l.c.height + 2 * n); ctxOf(o).drawImage(l.c, n, n); l.c = o; }
    pixels.width += 2 * n; pixels.height += 2 * n; room += n; axis += n;
    if (sel) { sel.x += n; sel.y += n; if (sel.at) sel.at = [sel.at[0] + n, sel.at[1] + n]; }
    onRoom?.(n); k = Math.min(k, most()); changed();
  }

  // ---------------------------------------------------------------- selecting, copying, turning
  /** What is selected comes off the layer, to be moved. */
  function lift() { if (!sel || sel.c) return; const c = canvasOf(sel.w, sel.h); ctxOf(c).drawImage(layers[on].c, -sel.x, -sel.y); ctx().clearRect(sel.x, sel.y, sel.w, sel.h); sel.c = c; }
  /** ...and is put down where it is. */
  function drop() { if (!sel) return; if (sel.c) ctx().drawImage(sel.c, sel.x, sel.y); sel = null; flatten(); render(); }
  function copy() {
    if (sel) { if (sel.c) clip = copyOf(sel.c); else { clip = canvasOf(sel.w, sel.h); ctxOf(clip).drawImage(layers[on].c, -sel.x, -sel.y); } } else { const t = trimmed(layers[on].c); if (!t) return; clip = t.canvas; clip._at = [t.x - room, t.y - room]; }
    if (sel) clip._at = [sel.x - room, sel.y - room];
    clipHere = true; says.textContent = 'Copied. Paste puts it here, or in another picture.';
  }
  function paste(c) {
    if (!c) { says.textContent = 'Nothing is copied yet.'; return; }
    keep(); drop(); if (tool !== 'select') setTool('select');
    const fits = (v, n, m) => (v >= 0 && v + n <= m ? v : Math.round((m - n) / 2));
    sel = { x: fits((c._at?.[0] ?? -1e4) + room, c.width, W()), y: fits((c._at?.[1] ?? -1e4) + room, c.height, H()), w: c.width, h: c.height, c: copyOf(c) };
    changed(); palette(); says.textContent = 'Drag it into place, then click beside it.';
  }
  function flip(across) {
    keep(); if (sel) lift();
    const from = sel ? sel.c : layers[on].c, o = canvasOf(from.width, from.height), g = ctxOf(o);
    if (across) { g.translate(sel ? from.width : 2 * axis, 0); g.scale(-1, 1); } else { const i = sel ? null : inkOf(from); g.translate(0, sel ? from.height : i ? 2 * i.y + i.h : from.height); g.scale(1, -1); }
    g.drawImage(from, 0, 0);
    if (sel) { sel.c = o; sel.text = false; } else layers[on].c = o;
    changed();
  }
  function clear() { keep(); if (sel?.c) sel = null; else if (sel) ctx().clearRect(sel.x, sel.y, sel.w, sel.h); else ctx().clearRect(0, 0, W(), H()); changed(); palette(); }

  // ---------------------------------------------------------------- layers, and what is seen with it
  function layerList() {
    if (!big) return;
    const act = (fn) => () => { drop(); keep(); fn(); changed(); layerList(); };
    fill(layerBox, h('strong', null, 'Layers'), layers.map((l, i) => h('div', { class: `px-layer${i === on ? ' on' : ''}` },
      h('input', { type: 'checkbox', checked: l.show, title: 'Shown', 'aria-label': `${l.name}: shown`, onchange: act(() => { l.show = !l.show; }) }), btn(l.name, 'Draw on this one', () => { drop(); on = i; layerList(); }, { class: 'quiet', 'aria-pressed': i === on }),
      h('input', { type: 'range', min: 5, max: 100, value: Math.round(l.much * 100), title: 'How strong', 'aria-label': `${l.name}: how strong`, onpointerdown: () => keep(), oninput: (e) => { l.much = Number(e.target.value) / 100; changed(); } }),
      btn('↑', 'Further to the front', act(() => { [layers[i], layers[i + 1]] = [layers[i + 1], layers[i]]; if (on === i) on = i + 1; else if (on === i + 1) on = i; }), { disabled: i === layers.length - 1, 'aria-label': `${l.name} further to the front` }))).reverse(),
    h('div', { class: 'tool-row' }, btn('Add', 'A new one in front of this one', act(() => { layers.splice(on + 1, 0, { name: `Layer ${1 + Math.max(...layers.map((l) => Number(l.name.slice(6)) || 0))}`, c: canvasOf(W(), H()), show: true, much: 1 }); on++; }), { disabled: layers.length > 7 }),
      layers.length > 1 ? btn('Take off', 'This layer goes, with what is on it', act(() => { layers.splice(on, 1); on = Math.min(on, layers.length - 1); }), { class: 'quiet' }) : null, on > 0 ? btn('Merge down', 'Into the one behind it', act(() => { const g = ctxOf(layers[on - 1].c); g.globalAlpha = layers[on].much; if (layers[on].show) g.drawImage(layers[on].c, 0, 0); g.globalAlpha = 1; layers.splice(on, 1); on--; }), { class: 'quiet' }) : null));
  }
  function seenList() {
    if (!big || !scene) { fill(seen); return; }
    const row = (id, name) => (scene[id] ? h('label', { class: 'px-mix' }, h('span', null, name), h('input', { type: 'range', min: 0, max: 100, value: Math.round(mix[id] * 100), 'aria-label': `${name}: how strong`, oninput: (e) => { mix[id] = Number(e.target.value) / 100; render(); } })) : null);
    fill(seen, h('strong', null, 'Seen with it'), row('under', 'Behind it'), row('over', 'In front of it'), row('trace', 'To trace over'));
  }

  // ---------------------------------------------------------------- mouse, pen and fingers
  const at = (e) => { const r = view.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * W()), Math.floor(((e.clientY - r.top) / r.height) * H())]; };
  const fingers = new Map();
  let pinch = null, pan = null;
  const spread = () => { const [a, b] = [...fingers.values()]; return { far: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    e.preventDefault(); view.focus({ preventScroll: true });
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) { if (stroke) { stroke = null; step(undo, redo); redo.length = 0; render(); } pinch = { ...spread(), k }; return; }   // (two fingers move and zoom: what the first began to draw goes)
      if (fingers.size > 2) return;
    }
    view.setPointerCapture(e.pointerId);
    if (e.button === 1) { pan = [e.clientX, e.clientY]; return; }
    const [x, y] = at(e);
    if (e.button === 2 || (e.ctrlKey && e.button === 0) || (tool === 'picker' && e.button === 0) || e.altKey) { pickAt(x, y); if (tool === 'picker' && e.button === 0) setTool('pencil'); return; }
    if (e.button !== 0) return;
    if (tool === 'select') {
      const inside = sel && x >= sel.x && y >= sel.y && x < sel.x + sel.w && y < sel.y + sel.h;
      keep();
      if (inside) { lift(); stroke = { move: [x - sel.x, y - sel.y] }; } else { drop(); stroke = { box: [x, y] }; }
      changed(); return;
    }
    if (tool === 'text') {
      if (!layers[on].show) { says.textContent = 'This layer is hidden: show it to write on it.'; return; }
      const near = 2, on2 = sel?.text && x >= sel.x - near && y >= sel.y - near && x < sel.x + sel.w + near && y < sel.y + sel.h + near;
      if (on2) { keep(); stroke = { move: [x - sel.x, y - sel.y] }; } else writeAt(x, y);
      return;
    }
    if (!layers[on].show) { says.textContent = 'This layer is hidden: show it to draw on it.'; return; }
    keep();
    if (tool === 'fill') { flood(x, y); if (mirror) flood(other(x), y); used(); changed(); palette(); return; }
    stroke = { last: [x, y], from: [x, y], done: new Set(), was: ['line', 'box', 'circle'].includes(tool) ? ctx().getImageData(0, 0, W(), H()) : null };
    if (stroke.was) shape([x, y], [x, y]); else dab(x, y, put);
    if (tool !== 'eraser' && tool !== 'darker' && tool !== 'lighter') used();
    changed();
  });
  view.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && fingers.size === 2) { const s = spread(), to = Math.round(pinch.k * (s.far / Math.max(1, pinch.far))); scroll.scrollLeft -= s.x - pinch.x; scroll.scrollTop -= s.y - pinch.y; pinch.x = s.x; pinch.y = s.y; zoom(0, to); return; }
    if (pan) { scroll.scrollLeft -= e.clientX - pan[0]; scroll.scrollTop -= e.clientY - pan[1]; pan = [e.clientX, e.clientY]; return; }
    if (!stroke) return;
    const p = at(e);
    if (stroke.move) { sel.x = p[0] - stroke.move[0]; sel.y = p[1] - stroke.move[1]; if (sel.text) sel.at = [sel.x - sel.off[0], sel.y - sel.off[1]]; changed(); return; }
    if (stroke.box) { const c = (v, m) => Math.max(0, Math.min(m - 1, v)), [a, b] = [[c(stroke.box[0], W()), c(stroke.box[1], H())], [c(p[0], W()), c(p[1], H())]]; sel = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1, c: null }; render(); return; }
    if (stroke.was) { ctx().putImageData(stroke.was, 0, 0); shape(stroke.from, p, e.shiftKey); } else {
      const all = e.getCoalescedEvents?.() || [e];
      for (const x of all.length ? all : [e]) { const q = at(x); along(stroke.last, q, (a, b) => dab(a, b, put)); stroke.last = q; }
    }
    changed();
  });
  const end = (e) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; pan = null; if (!stroke) return; const was = stroke; stroke = null; if (!was.box && !was.move) palette(); };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  scroll.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  // (some browsers give a pressed button no focus: the keys go on working all the same)
  const refocus = (e) => { if (e.detail && e.target.closest('button')) view.focus({ preventScroll: true }); };
  let waiting = 0;
  const onKey = (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
    const key = e.key.toLowerCase(), done = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') { done(); if (e.shiftKey) step(redo, undo); else step(undo, redo); } else if (key === 'y') { done(); step(redo, undo); } else if (key === 'c') { done(); copy(); } else if (key === 'x') { done(); copy(); clear(); } else if (key === 'a') { done(); drop(); setTool('select'); sel = { x: 0, y: 0, w: W(), h: H(), c: null }; render(); }
      else if (key === 'v') { e.stopPropagation(); clearTimeout(waiting); waiting = setTimeout(() => paste(clip), 80); }   // (a picture copied elsewhere comes with the browser's own paste, below)
      return;
    }
    if (key === 'escape' && sel) { done(); drop(); return; }
    if ((key === 'delete' || key === 'backspace') && sel) { done(); clear(); return; }
    const by = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (by && sel) { done(); keep(); lift(); sel.x += by[0] * (e.shiftKey ? 5 : 1); sel.y += by[1] * (e.shiftKey ? 5 : 1); if (sel.text) sel.at = [sel.x - sel.off[0], sel.y - sel.off[1]]; changed(); return; }
    if (e.altKey) return;
    if (key === 'm') { done(); mirrorBtn.click(); return; }
    if (key === '+' || key === '=') { done(); zoom(1); return; }
    if (key === '-') { done(); zoom(-1); return; }
    if (key === '[' || key === ']') { done(); const o = [...sizeSel.options].map((x) => Number(x.value)), i = Math.max(0, Math.min(o.length - 1, o.indexOf(size) + (key === ']' ? 1 : -1))); size = o[i]; sizeSel.value = size; return; }
    const t = Object.entries(TOOLS).find(([, x]) => x[1].toLowerCase() === key);
    if (t) { done(); setTool(t[0]); }
  };
  const onPaste = async (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (!file || (clip && clipHere)) return;
    e.preventDefault(); clearTimeout(waiting);
    try {
      const b = await createImageBitmap(file), n = Math.min(1, W() / b.width, H() / b.height), { shrink } = await import('./picedit.js'), c = canvasOf(b.width, b.height);
      ctxOf(c).drawImage(b, 0, 0); paste(n < 1 ? shrink(c, Math.max(1, Math.round(b.width * n)), Math.max(1, Math.round(b.height * n))) : c);
    } catch { says.textContent = 'That could not be pasted.'; }
  };
  /** Where its keys work: on the board, or on all of its window. */
  const listen = (to) => { to.addEventListener('click', refocus); to.addEventListener('keydown', onKey); to.addEventListener('paste', onPaste); return to; };
  if (!big) listen(el);
  fit(); render(); palette(); layerList(); seenList();
  if (big) { if (shades) wantShades(); requestAnimationFrame(() => { fit(); render(); const i = inkOf(pixels) || { x: W() / 2, y: H() / 2, w: 0, h: 0 }; scroll.scrollLeft = (i.x + i.w / 2) * k - scroll.clientWidth / 2; scroll.scrollTop = (i.y + i.h / 2) * k - scroll.clientHeight / 2; }); }
  return {
    el, render, listen, aside: big ? el.querySelector('.px-extra') : null,
    /** What it is seen with: { under, over, trace }, canvases as large as the picture was when it was opened. */
    see(next) { scene = next && { ...scene, ...next }; seenList(); render(); },
    /** Puts a picture (as large as the picture was at the start) on the layer in place of what is there. */
    replace(c) { drop(); keep(); ctx().clearRect(0, 0, W(), H()); if (c) ctx().drawImage(c, room, room); changed(); palette(); },
    mirrorAt(x) { axis = x + room; render(); },
    /** Puts down what is still being moved: before it is kept. */
    finish() { drop(); flatten(); },
    say(t) { says.textContent = t; }, get changed() { return dirty; }, get room() { return room; },
  };
}

/** A big board with what is on its right: `beside`, then what it is seen with and its layers. */
export const boardWith = (pe, ...beside) => pe.listen(h('div', { class: 'draw-cols', tabindex: -1 }, pe.el, h('div', { class: 'draw-side' }, beside, pe.aside)));
/**
 * A board in a window of its own. `beside(pe)`: what else is on its right (the moving character); `next`: the name of
 * what can be drawn straight after. Gives 'done', 'next', or null when it was left.
 */
export function drawWindow({ title, pixels, beside = null, next = null, use = 'Use it', focus = true, ...o }) {
  let pe;
  return dialog(title, (close) => {
    pe = pixelEditor(pixels, { ...o, big: true });
    if (focus) requestAnimationFrame(() => pe.el.querySelector('.px-view').focus({ preventScroll: true }));
    return [boardWith(pe, beside?.(pe)),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: async () => { if (await leaving()) close(null); } }, 'Leave it as it was'), next ? h('button', { type: 'button', onclick: () => { pe.finish(); close('next'); } }, `${use}, then draw: ${next}`) : null, h('button', { type: 'button', class: 'primary', onclick: () => { pe.finish(); close('done'); } }, use))];
  }, { wide: true, look: 'draw', leave: leaving }).then((r) => r || null);
  function leaving() { return !pe.changed || ask('Leave without keeping what you drew?', 'Leave it', true); }
}
const SIZES = { item: [32, 32], skill: [32, 32], pet: [50, 40], equip: [40, 40], npc: [60, 80], mob: [80, 70], reactor: [70, 70], map: [90, 60] };
/** A picture of yours drawn from nothing, or on a copy of another (`start`): its size and name asked first. Gives it as the server has it ({ name, w, h }), or null. */
export async function drawPicture(kind, { folder = '', start = null, name = '' } = {}) {
  const [w0, h0] = start ? [start.width, start.height] : SIZES[kind] || [64, 64];
  const asked = await dialog(start ? 'Draw on a copy of it' : 'Draw a picture', (close) => {
    const w = h('input', { type: 'number', min: 1, max: 1024, required: true, value: w0, disabled: !!start }), hh = h('input', { type: 'number', min: 1, max: 1024, required: true, value: h0, disabled: !!start }), n = h('input', { type: 'text', maxLength: 40, placeholder: 'my-picture', value: name });
    return h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close({ w: Number(w.value), h: Number(hh.value), name: n.value }); } }, h('label', null, 'Its name', n), h('div', { class: 'look-pair' }, h('label', null, 'Width (pixels)', w), h('label', null, 'Height (pixels)', hh)),
      h('p', { class: 'muted' }, 'There can be more room later, with More room.'), h('div', { class: 'dialog-foot' }, h('button', { type: 'submit', class: 'primary' }, 'Draw')));
  });
  if (!asked) return null;
  const c = canvasOf(asked.w, asked.h);
  if (start) ctxOf(c).drawImage(start, 0, 0);
  if (!(await drawWindow({ title: asked.name || 'A new picture', pixels: c, use: 'Keep it' }))) return null;
  if (!inkOf(c)) { toast('Nothing is drawn on it, so it was not kept.'); return null; }
  const { pngOf } = await import('./picedit.js'), { sendPicture } = await import('./api.js');
  return sendPicture(`/pictures/${kind}/${`${asked.name.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 30) || 'drawn'}-${Date.now().toString(36)}`}?folder=${encodeURIComponent(folder)}`, await pngOf(c));
}
