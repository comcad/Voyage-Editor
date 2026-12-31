/**
 * Making an animation for a skill: from one picture that is made to move (spin, burst, sweep...), from a few pictures in
 * order, from a sheet of frames, or from a GIF. It plays beside a character as it is made; what comes out is the
 * frames, brought in as pictures of yours, each to move, turn and paint in Animate like any other.
 */
import { crisp, stand, stretched } from './crisp.js';
import { h, fill, toast, dialog, pictureUrl, DIRS } from './ui.js';
import { sendPicture } from './api.js';
import { loadCanvas, pngOf, shrink } from './picedit.js';
import { picturesWindow } from './pictures.js';
import { readGif } from './gif.js';
import { LOOKS } from './made.js';

const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(hh)) });
const ease = (k) => 1 - (1 - k) ** 2, TURN = Math.PI * 2, MOST_FRAMES = 40, MOST_SIDE = 1400;
/**
 * How a still picture can move: at(k, s) gives, for a moment k (0 to 1) of it, where copies of the picture are drawn:
 * [{ x, y (from the middle, in pictures' widths), a (turn), s (size), o (how solid) }]; `loop`: its end meets its start.
 */
export const MOTIONS = {
  burst: { name: 'Grow and fade', at: (k) => [{ s: 0.3 + 0.9 * ease(k), o: k < 0.5 ? 1 : 2 - 2 * k }] },
  spin: { name: 'Spin', loop: true, at: (k, n) => [{ a: TURN * k * n }] },
  spinout: { name: 'Spin out and fade', at: (k, n) => [{ a: TURN * k * n, s: 0.4 + 0.8 * ease(k), o: k < 0.6 ? 1 : (1 - k) / 0.4 }] },
  slash: { name: 'Slash across', at: (k) => [2, 1, 0].map((i) => ({ i, t: ease(Math.max(0, Math.min(1, k * 1.2 - i * 0.12))) })).map(({ t, i }) => { const a = -1.3 + 2.4 * t; return { x: -0.75 * Math.cos(a), y: 0.75 * Math.sin(a), a: -a, o: (1 - i * 0.35) * (k > 0.75 ? (1 - k) * 3.2 + 0.2 : 1) }; }) },
  pulse: { name: 'Pulse', loop: true, at: (k) => [{ s: 1 + 0.18 * Math.sin(TURN * k), o: 0.8 + 0.2 * Math.sin(TURN * k) }] },
  rise: { name: 'Rise and fade', at: (k) => [{ y: 0.5 - k, o: k < 0.15 ? k / 0.15 : k > 0.6 ? (1 - k) / 0.4 : 1 }] },
  fall: { name: 'Fall and land', at: (k) => [{ y: k < 0.6 ? -1.6 * (1 - (k / 0.6) ** 2) : 0, s: k < 0.6 ? 1 : 1 + 0.4 * ((k - 0.6) / 0.4), o: k < 0.7 ? 1 : (1 - k) / 0.3 }] },
  ring: { name: 'Burst into a ring', at: (k, n) => Array.from({ length: 4 + n * 2 }, (_, i) => { const a = (TURN * i) / (4 + n * 2); return { x: Math.cos(a) * 1.3 * ease(k), y: Math.sin(a) * 1.3 * ease(k), a, s: 0.55, o: k < 0.5 ? 1 : 2 - 2 * k }; }) },
  orbit: { name: 'Circle around', loop: true, at: (k, n) => Array.from({ length: 1 + n }, (_, i) => { const a = TURN * (k + i / (1 + n)); return { x: Math.cos(a), y: Math.sin(a) * 0.35, s: 0.55 + 0.12 * Math.sin(a), o: 0.75 + 0.25 * Math.sin(a) }; }) },
  rain: { name: 'Rain down', at: (k, n) => Array.from({ length: 4 + n * 2 }, (_, i) => { const m = 4 + n * 2, t = (k * 1.5 - ((i * 7) % m) / m / 2); return { x: ((i + 0.5) / m - 0.5) * 3, y: -1.5 + 2 * t, s: 0.6, o: t < 0 || t > 1 ? 0 : t > 0.8 ? (1 - t) * 5 : 1 }; }) },
  flicker: { name: 'Flicker', loop: true, at: (k, n, i) => [{ x: ((i * 37) % 7 - 3) * 0.012, y: ((i * 53) % 7 - 3) * 0.012, s: 0.94 + ((i * 29) % 5) * 0.03, o: i % 2 ? 0.7 : 1 }] },
};
/** The frames of a picture moved so: all of one size, with the picture's place in the middle of each. */
export function moved(pic, motion, n, amount, size, way) {
  const m = MOTIONS[motion], w = pic.width * size, hh = pic.height * size, far = Math.max(w, hh), shots = [];
  for (let i = 0; i < n; i++) shots.push(m.at(m.loop ? i / n : n < 2 ? 0 : i / (n - 1), amount, i).filter((d) => (d.o ?? 1) > 0.01));
  let rx = 1, ry = 1;
  for (const d of shots.flat()) { const r = (Math.hypot(w, hh) / 2) * (d.s ?? 1), flat = !d.a; rx = Math.max(rx, Math.abs(d.x || 0) * far + (flat ? (w / 2) * (d.s ?? 1) : r)); ry = Math.max(ry, Math.abs(d.y || 0) * far + (flat ? (hh / 2) * (d.s ?? 1) : r)); }
  const k = Math.min(1, MOST_SIDE / 2 / Math.max(rx, ry));
  return shots.map((list) => {
    const c = canvasOf(Math.ceil(rx * k) * 2, Math.ceil(ry * k) * 2), ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    for (const d of list) {
      ctx.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
      ctx.translate((d.x || 0) * far * way, (d.y || 0) * far); ctx.rotate((d.a || 0) * way); ctx.scale(d.s ?? 1, d.s ?? 1);
      ctx.globalAlpha = Math.max(0, Math.min(1, d.o ?? 1));
      ctx.drawImage(pic, -w / 2, -hh / 2, w, hh);
    }
    return c;
  });
}
const sized = (c, size) => { if (size === 1) return c; if (size < 1) return shrink(c, Math.max(1, Math.round(c.width * size)), Math.max(1, Math.round(c.height * size))); const o = canvasOf(c.width * size, c.height * size), x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o; };
/** Cuts what is empty in every frame off all of them alike; gives the new middle too. */
export function trimmed(list) {
  let l = Infinity, t = Infinity, r = -1, b = -1;
  for (const c of list) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 4) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  }
  if (r < 0) return { list, dx: 0, dy: 0 };
  return { list: list.map((c) => { const o = canvasOf(r - l + 1, b - t + 1); o.getContext('2d').drawImage(c, -l, -t); return o; }), dx: l, dy: t };
}
/** Where a frame's point is when it is new: the middle of a character's body for what plays on one, its own middle else. */
export const pointFor = (slot, w, hh) => [Math.round(w / 2), slot === 'mob' ? hh : Math.round(hh / 2) + (AFLOAT.has(slot) ? 0 : 35)];
/** What has its point in its own middle: a shot, what plays on who is hit, a cloud. (What a monster has on it stands on its point, over its head.) */
const AFLOAT = new Set(['ball', 'hit', 'tile']);

const WAYS = [['one', 'One picture, moving'], ['many', 'A few pictures'], ['sheet', 'A sheet of frames'], ['gif', 'A GIF']];
/**
 * How a still picture of something alive moves, its feet on the ground: at(k) gives, for a moment k (0 to 1), { x, y (from
 * where it stands, in its own height), a (turn about its feet), w, h (how wide and tall it is) }. All of them loop.
 */
export const LIVELY = {
  breathe: { name: 'Breathe', at: (k) => ({ w: 1 + 0.03 * Math.sin(TURN * k), h: 1 - 0.05 * Math.sin(TURN * k) }) },
  hop: { name: 'Hop', at: (k) => ({ y: -0.28 * Math.sin(Math.PI * k), w: 1 - 0.06 * Math.sin(TURN * k), h: 1 + 0.08 * Math.sin(TURN * k) }) },
  waddle: { name: 'Waddle', at: (k) => ({ a: 0.14 * Math.sin(TURN * k), y: -0.06 * Math.abs(Math.sin(TURN * k)) }) },
  stretch: { name: 'Stretch', at: (k) => ({ w: 1 - 0.12 * Math.sin(Math.PI * k), h: 1 + 0.18 * Math.sin(Math.PI * k) }) },
  shake: { name: 'Shake', at: (k) => ({ x: 0.05 * Math.sin(TURN * 2 * k) }) },
  float: { name: 'Float', at: (k) => ({ y: -0.12 - 0.07 * Math.sin(TURN * k) }) },
  swing: { name: 'Swing', at: (k) => ({ a: 0.1 * Math.sin(TURN * k) }) },
  still: { name: 'Keep still', at: () => ({}) },
};
/** The frames of a picture moved so, every pixel of it whole, and where its feet are in each: { list, at: [x, y] }. */
export function lively(pic, motion, n, amount, size, way) {
  const p = crisp(pic, size), w = p.w, hh = p.h, side = Math.ceil(w * 0.7 + hh * 0.3) + 1, up = Math.ceil(hh * 1.6), below = Math.ceil(w * 0.12) + 1;
  const list = Array.from({ length: motion === 'still' ? 1 : n }, (_, i) => {
    const m = LIVELY[motion].at(i / n), s = (v, rest) => rest + ((v ?? rest) - rest) * amount, c = canvasOf(side * 2, up + below);
    const now = stretched(p, Math.max(1, Math.round(w * s(m.w, 1))), Math.max(1, Math.round(hh * s(m.h, 1))));
    stand(c, now, side + Math.round(s(m.x, 0) * hh * way), up + Math.round(s(m.y, 0) * hh), s(m.a, 0) * way, (w >> 1) + ((now.w - w) >> 1));
    return c;
  });
  return { list, at: [side, up] };
}
/** A sheet cut into frames of the same size: [canvas]. */
export function cutSheet(pic, cols, rows, count) {
  const w = Math.floor(pic.width / cols), hh = Math.floor(pic.height / rows);
  return w && hh ? Array.from({ length: Math.min(count, cols * rows) }, (_, i) => { const c = canvasOf(w, hh); c.getContext('2d').drawImage(pic, (i % cols) * w, Math.floor(i / cols) * hh, w, hh, 0, 0, w, hh); return c; }) : [];
}
/** Kept as frames of `kind`'s pictures ([{ canvas, origin, delay }]): { 0: node, ... }. `said(i)` as each goes. */
export async function keepFrames(kind, frames, base, folder, said = () => {}) {
  const out = {}, stamp = Date.now().toString(36);
  for (const [i, f] of frames.entries()) {
    said(i);
    const p = await sendPicture(`/pictures/${kind}/${`${base}-${stamp}`.slice(0, 37)}-${String(i).padStart(2, '0')}?folder=${encodeURIComponent(folder)}`, await pngOf(f.canvas));
    out[i] = { origin: f.origin, delay: f.delay, _w: p.w, _h: p.h, _canvas: `_custom/${DIRS[kind]}/${p.name}.png` };
  }
  return out;
}

/**
 * The window. `name`: what the skill is called (its pictures go in a folder of that name); `backdrop(ctx)` draws what it
 * is seen with, its point at 0, 0. Resolves the frames ({ 0: canvas node, ... }) or nothing.
 * For something alive (a pet): `alive`, with `kind` (whose pictures), `title`, `where` (a line about it), `motion` and
 * `ms` (what it starts with) and `pointOf(w, h)` (a frame's point, its feet otherwise). `from`: the pictures it opens with (canvases).
 */
export function makeAnimation({ slot, id, folder, backdrop, kind = 'skill', alive = false, title = LOOKS[slot]?.[0] || slot, where = LOOKS[slot]?.[1] || '', motion: first = null, ms = 600, pointOf = (w, hh) => [Math.round(w / 2), hh], start: begin = 'one', from = [] }) {
  const moves = alive ? LIVELY : MOTIONS;
  let way = begin, pic = from[0] || null, pics = [...from], gif = [], frames = [], motion = first || (slot === 'ball' ? 'spin' : slot === 'effect' ? 'slash' : 'burst');
  const v = { frames: alive ? 6 : 8, ms, size: 100, amount: 1, cols: 4, rows: 1, count: 4, back: false };
  return dialog(`An animation: ${title.toLowerCase()}`, (close) => {
    const cv = h('canvas', { class: 'fx-canvas', width: 420, height: 340, 'aria-label': 'How it looks' }), ctx = cv.getContext('2d');
    const box = h('div', { class: 'fx-side' }), strip = h('div', { class: 'nb-thumbs fx-strip' }), says = h('p', { class: 'muted', role: 'status' });
    const go = h('button', { type: 'button', class: 'primary', disabled: true, onclick: keep }, 'Use it');
    const tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Made from' }, WAYS.map(([k, label]) => h('button', { type: 'button', onclick: () => { way = k; draw(); make(); } }, label)));
    const load = async (p) => loadCanvas(pictureUrl(kind, p.name, p.at));
    const fromFile = (accept, fn, label) => { const input = h('input', { type: 'file', accept, hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await fn(f); draw(); make(); } catch (err) { toast(`${f.name} can’t be used: ${err.message}.`, true); } } }); return [input, h('button', { type: 'button', class: 'primary', onclick: () => input.click() }, label)]; };
    const pickOne = async () => { const p = await picturesWindow(kind, { pick: true }); if (p) { pic = await load(p); draw(); make(); } };
    const num = (key, label, lo, hi, unit = '') => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'number', min: lo, max: hi, value: v[key], oninput: (e) => { const n = Number(e.target.value); if (Number.isFinite(n) && e.target.value !== '') { v[key] = Math.max(lo, Math.min(hi, n)); make(); } } }), unit ? h('span', { class: 'muted' }, unit) : null);
    function draw() {
      WAYS.forEach(([k], i) => { tabs.children[i].classList.toggle('on', k === way); tabs.children[i].setAttribute('aria-pressed', k === way); });
      const shown = pic ? h('p', { class: 'muted' }, `The picture is ${pic.width} × ${pic.height}.`) : null;
      fill(box, way === 'one' ? [h('p', null, 'Pick a picture and how it moves: the frames are made for you.'), h('button', { type: 'button', class: pic ? null : 'primary', onclick: pickOne }, pic ? 'Another picture...' : 'Pick the picture...'), shown,
        h('label', { class: 'field' }, h('span', null, 'It moves'), h('select', { onchange: (e) => { motion = e.target.value; make(); } }, Object.entries(moves).map(([k, m]) => h('option', { value: k, selected: k === motion }, m.name)))),
        num('frames', 'Frames', 1, MOST_FRAMES), num('ms', 'Takes', 50, 10000, 'ms'), num('amount', alive ? 'How much' : 'Turns, or copies', alive ? 0.2 : 1, alive ? 3 : 8), num('size', 'Size', 5, 400, '%'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: v.back, onchange: (e) => { v.back = e.target.checked; make(); } }), 'The other way round')]
        : way === 'many' ? [h('p', null, 'Pick pictures that follow each other: each is a frame, in the order of their names.'), h('button', { type: 'button', class: pics.length ? null : 'primary', onclick: async () => { const list = await picturesWindow(kind, { many: true }); if (list?.length) { pics = await Promise.all(list.slice(0, MOST_FRAMES).map(load)); draw(); make(); } } }, pics.length ? 'Pick again...' : 'Pick the pictures...'), num('ms', 'Takes', 50, 20000, 'ms'), num('size', 'Size', 5, 400, '%')]
          : way === 'sheet' ? [h('p', null, 'One picture with all the frames on it, in rows of the same size.'), h('button', { type: 'button', class: pic ? null : 'primary', onclick: pickOne }, pic ? 'Another picture...' : 'Pick the sheet...'), shown, num('cols', 'Frames across', 1, 40), num('rows', 'Rows', 1, 40), num('count', 'Frames in all', 1, MOST_FRAMES), num('ms', 'Takes', 50, 20000, 'ms'), num('size', 'Size', 5, 400, '%')]
            : [h('p', null, 'Every frame of an animated GIF, at its own speed.'), fromFile('image/gif,.gif', async (f) => { gif = readGif(await f.arrayBuffer()).slice(0, MOST_FRAMES); }, gif.length ? 'Another GIF...' : 'Choose the GIF...'), num('size', 'Size', 5, 400, '%')],
      h('p', { class: 'muted' }, where));
    }
    function make() {
      const size = v.size / 100;
      let list = [], delays = null, feet = null;
      try {
        if (way === 'one' && pic && alive) ({ list, at: feet } = lively(pic, motion, v.frames, v.amount, size, v.back ? -1 : 1));
        else if (way === 'one' && pic) list = moved(pic, motion, v.frames, Math.round(v.amount), size, v.back ? -1 : 1);
        if (way === 'many') list = pics.map((c) => sized(c, size));
        if (way === 'sheet' && pic) list = cutSheet(pic, v.cols, v.rows, v.count).map((c) => sized(c, size));
        if (way === 'gif') { list = gif.map((f) => sized(f.canvas, size)); delays = gif.map((f) => f.delay); }
      } catch (e) { toast(e.message, true); }
      const big = list.find((c) => c.width > MOST_SIDE || c.height > MOST_SIDE);
      if (big) { frames = []; says.textContent = `That is ${big.width} × ${big.height}: make it smaller, ${MOST_SIDE} at most.`; } else {
        const same = list.every((c) => c.width === list[0].width && c.height === list[0].height), cut = same && list.length ? trimmed(list) : { list, dx: 0, dy: 0 };
        frames = cut.list.map((c, i) => { const at = pointFor(slot, list[i].width, list[i].height), stands = alive && (feet ? [feet[0] - cut.dx, feet[1] - cut.dy + pointOf(c.width, c.height)[1] - c.height] : pointOf(c.width, c.height)); return { canvas: c, origin: stands || [at[0] - cut.dx, at[1] - cut.dy], delay: delays ? delays[i] : Math.max(10, Math.round(v.ms / cut.list.length)) }; });
        says.textContent = frames.length ? `${frames.length} frame${frames.length === 1 ? '' : 's'}, ${frames.reduce((t, f) => t + f.delay, 0)} ms.` : '';
      }
      fill(strip, frames.map((f) => { const k = Math.min(1, 44 / Math.max(f.canvas.width, f.canvas.height)), c = canvasOf(f.canvas.width * k, f.canvas.height * k); c.getContext('2d').drawImage(f.canvas, 0, 0, c.width, c.height); return c; }));
      go.disabled = !frames.length;
    }
    async function keep() {
      go.disabled = true;
      try {
        close(await keepFrames(kind, frames, `${alive ? '' : 's'}${id}-${slot}`, folder, (i) => { go.textContent = `Keeping ${i + 1} of ${frames.length}...`; }));
      } catch (e) { toast(`It couldn’t be kept: ${e.message}`, true); go.disabled = false; go.textContent = 'Use it'; }
    }
    const start = performance.now();
    const tick = (now) => {
      if (!cv.isConnected && now - start > 1000) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      const tall = Math.max(120, ...frames.flatMap((f) => [f.origin[1], (f.canvas.height - f.origin[1]) * 2, f.origin[0] * 1.6, (f.canvas.width - f.origin[0]) * 1.6])), k = Math.min(2, 235 / tall);
      ctx.translate(cv.width / 2, AFLOAT.has(slot) ? cv.height / 2 : slot === 'mob' ? 220 : 260); ctx.scale(k, k); ctx.imageSmoothingEnabled = k < 1;
      backdrop?.(ctx);
      const all = frames.reduce((t, f) => t + f.delay, 0), rest = alive || (MOTIONS[motion].loop && way === 'one') ? 0 : 400;
      let t = all ? (now - start) % (all + rest) : 0;
      for (const f of frames) { if (t < f.delay) { ctx.drawImage(f.canvas, -f.origin[0], -f.origin[1]); break; } t -= f.delay; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    draw();
    if (from.length) make();
    return [tabs, h('div', { class: 'fx-maker' }, h('div', null, cv, says, strip), box), h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(undefined) }, 'Cancel'), go)];
  }, { wide: true });
}

/** A skill's icon with the round corners the game's have: 3, 2 and 1 pixels off its first rows. A line all along its edge goes round them. */
export function roundIcon(c) {
  const { width: w, height: h } = c, x = c.getContext('2d'), d = x.getImageData(0, 0, w, h), at = (px, py) => (py * w + px) * 4, rgba = (px, py) => d.data.slice(at(px, py), at(px, py) + 4);
  const line = rgba(w >> 1, 0), same = (px, py) => rgba(px, py).every((v, i) => v === line[i]);
  let lined = line[3] > 0;
  for (let i = 3; lined && i < w - 3; i++) lined = same(i, 0) && same(i, h - 1);
  for (let i = 3; lined && i < h - 3; i++) lined = same(0, i) && same(w - 1, i);
  for (const right of [false, true]) for (const low of [false, true]) {
    const put = (px, py, v) => d.data.set(v, at(right ? w - 1 - px : px, low ? h - 1 - py : py));
    for (const [px, py] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2]]) put(px, py, [0, 0, 0, 0]);
    if (lined) for (const [px, py] of [[2, 1], [1, 2]]) put(px, py, line);
  }
  x.putImageData(d, 0, 0);
  return c;
}
/** An icon of 32 by 32 from a picture (a canvas), its corners round as the game's skills have them (a job's, of another size, are left), and its lit and greyed looks: { icon, iconMouseOver, iconDisabled } as canvases. */
export function iconsFrom(pic, w = 32, hh = 32) {
  const k = Math.min(w / pic.width, hh / pic.height), small = k < 1 ? shrink(pic, Math.max(1, Math.round(pic.width * k)), Math.max(1, Math.round(pic.height * k))) : pic;
  const base = canvasOf(w, hh);
  base.getContext('2d').drawImage(small, Math.round((w - small.width) / 2), Math.round((hh - small.height) / 2));
  if (w === 32 && hh === 32) roundIcon(base);
  const change = (fn) => { const c = canvasOf(w, hh), x = c.getContext('2d'); x.drawImage(base, 0, 0); const d = x.getImageData(0, 0, w, hh); for (let i = 0; i < d.data.length; i += 4) fn(d.data, i); x.putImageData(d, 0, 0); return c; };
  return { icon: base, iconMouseOver: change((d, i) => { for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, Math.round(d[i + j] * 1.15 + 30)); }), iconDisabled: change((d, i) => { const g = Math.round((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.7 + 50); d[i] = d[i + 1] = d[i + 2] = g; }) };
}
/** A plain icon to start with: the name's first letter on a tile. */
export function letterIcon(name, hue) {
  const c = canvasOf(32, 32), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, `hsl(${hue} 70% 58%)`); g.addColorStop(1, `hsl(${hue} 75% 34%)`);
  x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, 32, 32); x.fillStyle = g; x.fillRect(1, 1, 30, 30);
  x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowOffsetY = 1; x.shadowBlur = 1;
  x.fillText((String(name).trim()[0] || '?').toUpperCase(), 16, 17);
  return c;
}
/** Icons kept as pictures of yours: { icon: node, ... }. `kind`: whose they are (skill or job). */
export async function keepIcons(kind, id, icons, origin, folder = '') {
  const out = {}, stamp = Date.now().toString(36);
  for (const [k, c] of Object.entries(icons)) {
    const p = await sendPicture(`/pictures/${kind}/${kind[0]}${id}-${k}-${stamp}?folder=${encodeURIComponent(folder)}`, await pngOf(c));
    out[k] = { origin: [...origin], z: 0, _w: p.w, _h: p.h, _canvas: `_custom/${DIRS[kind]}/${p.name}.png` };
  }
  return out;
}
