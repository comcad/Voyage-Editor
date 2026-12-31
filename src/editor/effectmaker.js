/**
 * Ready-made effects, drawn here as pixel art: hearts that rise, sparkles, snow, a halo, an aura... each with its
 * colours, how many, how large, how fast and how wide. A picture of yours can be what flies about too. It is seen on
 * somebody while it is set; what comes out is its frames, each to draw on, move and time like any other.
 */
import { h, fill, toast, dialog, pictureUrl } from './ui.js';
import { keepFrames, trimmed } from './effects.js';
import { loadCanvas } from './picedit.js';
import { picturesWindow } from './pictures.js';

const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh }), TURN = Math.PI * 2;
/** The shapes: # the first colour, + the second, o white, x the first colour made darker. */
const SHAPES = {
  heart: ['Hearts', ['.xx.xx.', 'x##x##x', 'x#o###x', 'x#####x', '.x###x.', '..x#x..', '...x...']],
  star: ['Stars', ['....x....', '...x#x...', '...x#x...', 'xxxx#xxxx', 'x##o+###x', '.x##+##x.', '..x###x..', '.x##x##x.', '.xxx.xxx.']],
  sparkle: ['Sparkles', ['...#...', '...#...', '..#+#..', '##+o+##', '..#+#..', '...#...', '...#...']],
  flake: ['Snowflakes', ['#..#..#', '.#.#.#.', '..#+#..', '###o###', '..#+#..', '.#.#.#.', '#..#..#']],
  note: ['Notes', ['..xxxxx', '..x###x', '..xxxxx', '..x...x', '..x...x', '.xx..xx', 'x#x.x#x', 'xxx.xxx']],
  petal: ['Petals', ['..xx.', '.x##x', 'x#+#x', 'x+#x.', '.xx..']],
  bubble: ['Bubbles', ['..###..', '.#...#.', '#.o...#', '#.....#', '#....+#', '.#..+#.', '..###..']],
  flame: ['Flames', ['...#..', '..##..', '.##.#.', '.####.', '##++##', '#+oo+#', '.#oo#.', '..##..']],
  bolt: ['Lightning', ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...', '#....']],
  coin: ['Coins', ['..xxx..', '.x###x.', 'x#o+##x', 'x#+x##x', 'x#+x##x', '.x###x.', '..xxx..']],
  leaf: ['Leaves', ['....xx', '..x##x', '.x#+#x', 'x#+##x', 'x+##x.', 'xxxx..']],
  skull: ['Skulls', ['.xxxxx.', 'x#####x', 'x#x#x#x', 'x#x#x#x', 'x##x##x', '.x###x.', '.x#x#x.', '..xxx..']],
  dot: ['Dots', ['.#.', '#o#', '.#.']],
};
const wave = (k) => Math.sin(TURN * k), fade = (k, a = 0.15, b = 0.35) => (k < a ? k / a : k > 1 - b ? (1 - k) / b : 1), some = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
/**
 * The ways they move: at(i, k, v) gives where one of them is at a moment k (0 to 1, coming round to its start): x from the
 * middle, y up from the feet, o how solid, s how large. `v.w` and `v.h`: how wide and how high it goes.
 */
const WAYS = {
  rise: ['Rise', (i, k, v) => ({ x: (some(i, 1) - 0.5) * v.w + 4 * wave(k + some(i, 3)), y: v.h * k, o: fade(k) })],
  fall: ['Fall', (i, k, v) => ({ x: (some(i, 1) - 0.5) * v.w + 6 * wave(k + some(i, 3)), y: v.h * (1 - k), o: fade(k, 0.15, 0.2) })],
  orbit: ['Circle round them', (i, k, v, n, t) => { const a = t + i / n; return { x: (Math.cos(TURN * a) * v.w) / 2, y: v.h * 0.45 + Math.sin(TURN * a) * -v.w * 0.14, o: 1 }; }],
  spiral: ['Spiral up', (i, k, v, n, t) => ({ x: (Math.cos(TURN * (k * 2 + i / n)) * v.w * (1 - k * 0.5)) / 2, y: v.h * k, o: fade(k) })],
  twinkle: ['Twinkle', (i, k, v) => ({ x: (some(i, 1) - 0.5) * v.w, y: some(i, 2) * v.h, o: Math.max(0, wave(k / 2)), s: k > 0.25 && k < 0.75 ? 1 : 0 })],
  burst: ['Burst outwards', (i, k, v, n) => { const a = TURN * (i / n), r = 1 - (1 - k) ** 2; return { x: (Math.cos(a) * r * v.w) / 2, y: v.h * 0.45 + (Math.sin(a) * r * v.h) / 2, o: fade(k, 0.1, 0.5) }; }],
  over: ['Circle over the head', (i, k, v, n, t) => { const a = t + i / n; return { x: (Math.cos(TURN * a) * v.w) / 2, y: v.h + Math.sin(TURN * a) * -v.w * 0.16, o: 1 }; }],
};
/** Those drawn whole, without shapes. */
const WHOLE = { aura: 'An aura of flames', glow: 'A soft glow', halo: 'A halo', ring: 'Rings on the floor' };
/** What there is to start from: [name, what to set]. `z`: -1 behind who wears it, 1 in front. */
const READY = [
  ['Hearts', { shape: 'heart', way: 'rise', a: '#ff4d7e', b: '#ffb3c8', n: 6, w: 80, h: 95, z: 1 }], ['Sparkles', { shape: 'sparkle', way: 'twinkle', a: '#ffd84a', b: '#fff4b8', n: 9, w: 90, h: 90, z: 1 }],
  ['Aura', { whole: 'aura', a: '#7a3cff', b: '#d8b8ff', n: 6, w: 74, h: 100, z: -1 }], ['Fire', { whole: 'aura', a: '#f03a12', b: '#ffd04a', n: 7, w: 78, h: 95, z: -1 }],
  ['Halo', { whole: 'halo', a: '#ffc93a', b: '#fff6c8', n: 4, w: 40, h: 84, z: 1 }], ['Glow', { whole: 'glow', a: '#5ab8ff', b: '#d8f0ff', n: 5, w: 110, h: 80, z: -1 }],
  ['Snow', { shape: 'flake', way: 'fall', a: '#8fd0ff', b: '#d8f0ff', n: 9, w: 110, h: 105, z: 1 }], ['Petals', { shape: 'petal', way: 'fall', a: '#ff9ac0', b: '#ffd6e6', n: 9, w: 110, h: 100, z: 1 }],
  ['Music', { shape: 'note', way: 'rise', a: '#3aa0ff', b: '#b8e0ff', n: 5, w: 90, h: 95, z: 1 }], ['Stars', { shape: 'star', way: 'orbit', a: '#ffc21f', b: '#fff0a0', n: 5, w: 90, h: 80, z: 1 }],
  ['Lightning', { shape: 'bolt', way: 'twinkle', a: '#ffe23a', b: '#fffbd0', n: 7, w: 90, h: 90, z: 1 }], ['Riches', { shape: 'coin', way: 'fall', a: '#ffbe1a', b: '#fff0a0', n: 8, w: 100, h: 100, z: 1 }],
  ['Bubbles', { shape: 'bubble', way: 'rise', a: '#5ac8e8', b: '#c8f4ff', n: 7, w: 90, h: 100, z: 1 }], ['Curse', { shape: 'skull', way: 'over', a: '#e8e0f4', b: '#a070d8', n: 4, w: 62, h: 82, z: 1 }],
  ['Leaves', { shape: 'leaf', way: 'spiral', a: '#4cb84a', b: '#b8ec7a', n: 6, w: 90, h: 95, z: 1 }], ['Power rings', { whole: 'ring', a: '#38e0a0', b: '#d0ffec', n: 3, w: 110, h: 20, z: -1 }],
];
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), css = (c, o = 1) => `rgba(${c.join(',')},${o})`;
const drawn = new Map();
/** A shape in its colours. */
function shapeOf(key, a, b) {
  const name = `${key} ${a} ${b}`;
  if (!drawn.has(name)) {
    if (drawn.size > 80) drawn.clear();
    const rows = SHAPES[key][1], c = canvasOf(rows[0].length, rows.length), g = c.getContext('2d'), one = rgb(a), COLOURS = { '#': one, '+': rgb(b), o: [255, 255, 255], x: mix(one, [20, 10, 30], 0.45) };
    rows.forEach((r, y) => [...r].forEach((p, x) => { if (COLOURS[p]) { g.fillStyle = css(COLOURS[p]); g.fillRect(x, y, 1, 1); } }));
    drawn.set(name, c);
  }
  return drawn.get(name);
}
const SIDE = 150, UP = 210, BELOW = 40;
/** The effect at a moment t (0 to 1): a picture with their feet at (SIDE, UP). */
function frameOf(v, t, own = null) {
  const c = canvasOf(SIDE * 2, UP + BELOW), g = c.getContext('2d'), A = rgb(v.a), B = rgb(v.b), dot = (x, y, col, o, s = v.size) => { g.fillStyle = css(col, o); g.fillRect(SIDE + Math.round(x), UP - Math.round(y), s, s); };
  g.imageSmoothingEnabled = false;
  if (v.whole === 'aura') {
    const s = v.size + 1;
    for (let x = -v.w / 2; x <= v.w / 2; x += s) {
      const u = x / (v.w / 2), body = Math.sqrt(Math.max(0, 1 - u * u)), lick = 0.5 + 0.28 * wave(t + u * v.n * 0.35) + 0.22 * wave(t * 2 - u * v.n * 0.6 + 0.3), top = v.h * body * (0.62 + 0.38 * lick);
      for (let y = 0; y < top; y += s) { const k = y / (top || 1), out = Math.abs(u); dot(x, y, k > 0.82 || out > 0.8 ? A : mix(B, A, Math.min(1, k * 0.8 + out * 0.5)), k > 0.9 ? 0.35 : 0.3 + 0.45 * Math.max(k, out), s); }
    }
  } else if (v.whole === 'glow') {
    const s = v.size + 1, beat = 1 + 0.12 * wave(t);
    for (let y = -v.h / 2; y <= v.h / 2; y += s) for (let x = -v.w / 2; x <= v.w / 2; x += s) { const r = Math.hypot(x / (v.w / 2), y / (v.h / 2)) / beat; if (r < 1) { const step = Math.floor((1 - r) * 6) / 6; if (step > 0) dot(x, y + v.h * 0.5, mix(A, B, step), step * 0.75, s); } }
  } else if (v.whole === 'halo') {
    const n = Math.round(v.w * 3), bob = Math.round(1.5 * wave(t));
    for (let i = 0; i < n; i++) { const a = i / n, x = (Math.cos(TURN * a) * v.w) / 2, y = Math.sin(TURN * a) * v.w * 0.15, k = Math.max(0, wave(a * Math.max(1, Math.round(v.n / 2)) - t)); dot(x, v.h + bob - y, mix(A, B, k), 1, v.size + 1); }
  } else if (v.whole === 'ring') {
    for (let i = 0; i < v.n; i++) { const k = (t + i / v.n) % 1, r = (v.w / 2) * (0.15 + 0.85 * k), n = Math.round(r * 7); for (let j = 0; j < n; j++) { const a = TURN * (j / n); dot(Math.cos(a) * r, Math.sin(a) * r * 0.26 + v.h * k, mix(B, A, k), 1 - k, v.size + 1); } }
  } else {
    const pic = own || shapeOf(v.shape, v.a, v.b);
    for (let i = 0; i < v.n; i++) {
      const k = (t + some(i, 7) * 0.4 + i / v.n) % 1, p = WAYS[v.way][1](i, k, v, v.n, t), small = p.s === 0 && v.size > 1 ? v.size - 1 : v.size, w = pic.width * small, hh = pic.height * small;
      if (p.o <= 0.03) continue;
      g.globalAlpha = Math.min(1, Math.round(p.o * 8) / 8); g.drawImage(pic, SIDE + Math.round(p.x - w / 2), UP - Math.round(p.y + hh / 2), w, hh); g.globalAlpha = 1;
    }
  }
  return c;
}
/**
 * The window. `on(ctx, front)` draws who it is seen on, their feet at 0, 0. Resolves { frames ({ 0: node, ... }, hung from
 * the feet), z } or nothing. `begin`: the one to start from.
 */
export function readyEffect({ id, folder, on, begin = 0 }) {
  const v = { size: 1, frames: 12, ms: 1200, ...READY[begin][1] };
  let own = null, alive = true, made = [], picked = begin;
  const redo = () => { made = Array.from({ length: v.frames }, (_, i) => frameOf(v, i / v.frames, own)); };
  redo();
  return dialog('A ready-made effect', (close) => {
    const cv = h('canvas', { class: 'fx-canvas fx-ready', width: 420, height: 400, 'aria-label': 'How it looks' }), ctx = cv.getContext('2d'), box = h('div', { class: 'fx-side' }), cards = h('div', { class: 'fx-cards', role: 'group', 'aria-label': 'What to start from' });
    const go = h('button', { type: 'button', class: 'primary', onclick: keep }, 'Use it'), says = h('span', { class: 'muted', role: 'status' });
    const paint = (now) => {
      if (!alive || !cv.isConnected) { if (alive) requestAnimationFrame(paint); return; }
      const f = made[Math.floor((now % v.ms) / (v.ms / v.frames)) % made.length];
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(2, 0, 0, 2, 210, 320); ctx.imageSmoothingEnabled = false;
      if (v.z < 0) ctx.drawImage(f, -SIDE, -UP);
      on(ctx);
      if (v.z >= 0) ctx.drawImage(f, -SIDE, -UP);
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
    const range = (key, label, lo, hi, step = 1, unit = '') => { const out = h('span', { class: 'muted' }, `${v[key]}${unit}`); return h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'range', min: lo, max: hi, step, value: v[key], oninput: (e) => { v[key] = Number(e.target.value); out.textContent = `${v[key]}${unit}`; redo(); } }), out); };
    const colour = (key, label) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'color', value: v[key], oninput: (e) => { v[key] = e.target.value; redo(); } }));
    const select = (label, now, items, fn) => h('label', { class: 'field' }, h('span', null, label), h('select', { onchange: (e) => { fn(e.target.value); redo(); draw(); } }, items.map(([k, n]) => h('option', { value: k, selected: k === now }, n))));
    function draw() {
      fill(cards, READY.map(([name, set], i) => h('button', { type: 'button', class: i === picked ? 'on' : null, 'aria-pressed': i === picked, onclick: () => { picked = i; own = null; delete v.whole; delete v.shape; delete v.way; Object.assign(v, set); redo(); draw(); } }, name)));
      fill(box, select('What it is', v.whole ? `w:${v.whole}` : own ? 'own' : `s:${v.shape}`, [...Object.entries(SHAPES).map(([k, [n]]) => [`s:${k}`, n]), ...Object.entries(WHOLE).map(([k, n]) => [`w:${k}`, n]), ...(own ? [['own', 'Your picture']] : [])], (k) => {
        if (k === 'own') return;
        own = null; if (k[0] === 'w') { v.whole = k.slice(2); } else { delete v.whole; v.shape = k.slice(2); v.way ||= 'rise'; }
      }),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { const p = await picturesWindow('item', { pick: true }); if (!p) return; try { own = await loadCanvas(pictureUrl('item', p.name, p.at)); delete v.whole; v.shape ||= 'heart'; v.way ||= 'rise'; redo(); draw(); } catch (e) { toast(e.message, true); } } }, own ? 'Another picture...' : 'Use a picture of mine...')),
      v.whole ? null : select('It moves', v.way, Object.entries(WAYS).map(([k, [n]]) => [k, n]), (k) => { v.way = k; }),
      own ? null : [colour('a', 'Colour'), colour('b', 'Second colour')],
      v.whole === 'glow' ? null : range('n', v.whole ? 'How lively' : 'How many', 1, 20), range('size', 'Size', 1, 4), range('w', 'How wide', 10, 240, 2), range('h', 'How high', 0, 160, 2),
      range('ms', 'Once round', 300, 4000, 50, ' ms'), range('frames', 'Pictures', 4, 24),
      h('label', { class: 'field' }, h('span', null, 'It is'), h('div', { class: 'segmented', role: 'group' }, [[-1, 'Behind them'], [1, 'In front']].map(([z, n]) => h('button', { type: 'button', class: v.z === z ? 'on' : null, 'aria-pressed': v.z === z, onclick: () => { v.z = z; draw(); } }, n)))));
    }
    draw();
    async function keep() {
      go.disabled = true;
      try {
        const cut = trimmed(made), at = [SIDE - cut.dx, UP - cut.dy], delay = Math.max(20, Math.round(v.ms / v.frames));
        const frames = await keepFrames('item', cut.list.map((canvas) => ({ canvas, origin: [...at], delay })), `${id}-fx`, folder, (i) => { says.textContent = `Keeping picture ${i + 1} of ${cut.list.length}...`; });
        alive = false; close({ frames, z: v.z });
      } catch (e) { says.textContent = ''; toast(e.message, true); go.disabled = false; }
    }
    return h('div', { class: 'form' }, cards, h('div', { class: 'fx-maker' }, cv, box), h('div', { class: 'dialog-foot' }, says, go));
  }, { wide: true }).then((r) => { alive = false; return r; });
}
