/**
 * Effects, on the Items tab: what the Cash Shop sells to have hearts, wings or an aura about you, on somebody who does what
 * players do (effectStage), all there is to set beside it (effectEditor), and making a new one (newEffect). One is an item
 * of Item/Cash/0501.img, and its `effect` is one of these:
 *
 *   default                        the same whatever they do
 *   action: '1', stand1, walk1...  pictures of its own for a pose; `default` for all the others
 *   follow: 1, 0 to 4              up to five things that come after them, each `loose` (percent) slower than they are
 *   spectrum, delay, interval, alpha   fading copies of themselves they leave behind, with any of the above
 *
 * Each of those is numbered frames with z (below 0: behind them), pos (1: it hangs from the head, else from the feet) and
 * fixed (it doesn't turn round with them). The game draws it by the same rules (Voyage-Client, characters/looks.js).
 */
import { h, fill, toast, dialog, pickFromList, pictureUrl, download } from './ui.js';
import { api } from './api.js';
import { drawParts, lookCanvases } from '../character.js';
import { gifWriter } from './gif.js';
import { shared } from './preview.js';
import { loadCanvas } from './picedit.js';
import { makeAnimation } from './effects.js';
import { picturesWindow, dropped } from './pictures.js';
import { bringIn } from './petboard.js';
import { sellPanel } from './petextras.js';
import { lookOf, model } from './playerstage.js';
import { framesFrom, iconFrom } from './chair.js';
import { EFFECT_OWN, MOVES, isEffectItem, plainEffect } from './effectitems.js';
import { readyEffect } from './effectmaker.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const numbered = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
const framesOf = (n) => numbered(n).map((k) => n[k]).filter(isPic), delayOf = (f) => Math.max(20, Number(f.delay) || 100);
const isFront = (n) => Number(n.z ?? 0) >= 0, onHead = (n) => Number(n.pos) === 1, wholeMs = (list) => list.reduce((t, f) => t + delayOf(f), 0);
const ZOOMS = [1, 2, 3, 4, 5], BROW = [0, -52], LOOSE = [10, 22, 37, 57, 79], canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh });
const folderOf = (rec) => (rec.words?.name || `Effect ${rec.id}`).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 40) || `Effect ${rec.id}`;
const POSES = Object.fromEntries(MOVES.map(([k, , poses]) => [k, poses]));

/** Its effect as it is edited: links replaced by what they show, and one that is only frames put in `default`. */
function effectOf(t) {
  const e = plainEffect(isObj(t.effect) ? t.effect : (t.effect = {}));
  if (!Number(e.follow) && !framesOf(e.default).length && framesOf(e).length) {
    const flat = {};
    for (const k of [...numbered(e), 'z', 'pos', 'fixed']) if (e[k] !== undefined) { flat[k] = e[k]; delete e[k]; }
    e.default = flat; delete e._order;
  }
  return e;
}
const wayOf = (e) => (Number(e.follow) ? 'trail' : Number(e.action) ? 'moves' : 'one');
/** The parts it can have, by how it works: [key, name]. */
const partsOf = (way) => (way === 'trail' ? LOOSE.map((_, i) => [String(i), `${i + 1}`]) : way === 'moves' ? [['default', 'Anything else'], ...MOVES.map(([k, name]) => [k, name])] : [['default', '']]);
const nodeOf = (e, key) => (POSES[key] ? e[POSES[key].find((p) => framesOf(e[p]).length) || POSES[key][0]] : e[key]);
const setNode = (e, key, node) => { for (const p of POSES[key] || [key]) { if (node) e[p] = p === (POSES[key] || [key])[0] ? node : structuredClone(node); else delete e[p]; } };
/** What the game shows of it in a pose: [[part, node]]. */
function shownIn(e, pose) {
  if (Number(e.follow)) { const out = []; for (let i = 0; i < 5 && framesOf(e[i]).length; i++) out.push([String(i), e[i]]); return out; }
  const own = Number(e.action) && framesOf(e[pose]).length ? e[pose] : null, n = own || e.default;
  return framesOf(n).length ? [[own ? MOVES.find(([, , l]) => l.includes(pose))?.[0] || 'default' : 'default', n]] : [];
}
/** What keeps it from working, for Publish. */
export const effectProblems = (rec) => { const e = effectOf(structuredClone(rec.tree)); return Number(e.spectrum) || Object.values(e).some((n) => framesOf(n).length) ? [] : ['It has no pictures: nothing would show on who uses it.']; };

// ---------------------------------------------------------------- the stage
/** Somebody with the effect on, doing what is picked; the part picked is dragged, or nudged with the arrow keys. */
function effectStage(c, on) {
  const { assets } = shared(), cv = h('canvas', { class: 'studio-canvas', tabindex: 0, 'aria-label': 'Somebody with the effect on: drag it to move it, the arrow keys to nudge it' }), ctx = cv.getContext('2d');
  const holder = h('div', { class: 'studio-holder pl-holder' }, cv), pics = new Map();
  let look = null, zoom = 2, right = false, running = true, alive = true, last = 0, drag = null, body = 0, doing = 'stand';
  const btn = (label, title, fn) => h('button', { type: 'button', title, onclick: fn }, label), e = () => effectOf(c.rec.tree);
  const play = btn('Pause', 'Stop or go on', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; }), says = h('span', { class: 'muted' });
  const size = (by) => { zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))]; says.textContent = `${zoom}×`; };
  const who = h('select', { 'aria-label': 'Who has it on', onchange: () => dress() }, [['0', 'A man'], ['1', 'A woman']].map(([v, n]) => h('option', { value: v }, n)));
  const does = h('select', { 'aria-label': 'What they do', onchange: () => { act(does.value); on.does(does.value); } }, MOVES.map(([k, n]) => h('option', { value: k }, n)));
  const gif = btn('Download GIF', 'Save it as a GIF, as it is shown here', saveGif);
  const el = h('div', { class: 'studio-stage' }, h('div', { class: 'studio-bar' }, who, does, play, btn('Turn', 'Face the other way', () => { right = !right; }), h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size(-1)), says, btn('+', 'Larger', () => size(1))), holder,
    h('div', { class: 'studio-hint' }, 'Drag the effect to where it belongs. The arrow keys move it by one, with Shift by five.'));
  size(0);
  new ResizeObserver(() => { cv.width = Math.max(50, holder.clientWidth); cv.height = Math.max(50, holder.clientHeight); }).observe(holder);
  /** Where everything is at a moment; GIFs have one of their own. */
  const begin = () => ({ ms: 0, pose: null, frame: 0, back: false, t: 0, x: 0, way: -1, ghosts: [], after: 0, at: new Map() });
  let now1 = begin();
  const poseOf = () => (look ? POSES[doing].find((p) => look.has(p)) || 'stand1' : 'stand1');
  function act(k) { doing = k; does.value = k; now1 = begin(); look && assets.preload(lookCanvases(look, [poseOf()])); }
  async function dress() {
    const mine = ++body, g = Number(who.value);
    try { const l = await lookOf({ ...model, gender: g, ...(g && !model.gender ? { face: 21000, hair: 31000 } : {}) }); await assets.preload(lookCanvases(l, ['stand1', 'walk1', poseOf()])); if (mine === body) look = l; } catch (err) { toast(err.message, true); }
  }
  dress();
  const parts = (s) => (look?.has(poseOf()) ? look.compose(poseOf(), s.frame, null) : []);
  function img(node) { const url = c.picSrc(node); if (!pics.has(url)) { const i = new Image(); i.src = url; pics.set(url, i); } const i = pics.get(url); return i.complete && i.naturalWidth ? i : null; }
  const moving = () => doing === 'walk';
  /** So many ms later. Walking, they go to and fro, so that what comes after them shows. */
  function step(s, ms) {
    const pose = poseOf();
    if (s.pose !== pose) { s.pose = pose; s.frame = 0; s.t = 0; s.back = false; }
    s.ms += ms;
    if (look?.has(pose)) { s.t += ms; for (let n = 0; n < 40; n++) { const d = look.delay(pose, s.frame); if (s.t < d) break; s.t -= d; const next = look.nextFrame(pose, s.frame, s.back); s.frame = next.frame; s.back = next.back; } }
    if (moving()) { s.x += (s.way * ms * 125) / 1000; if (Math.abs(s.x) > 110) { s.x = Math.sign(s.x) * 110; s.way = -s.way; } }
  }
  const faces = (s) => (moving() ? s.way > 0 : right);
  /** The parts of it that show: { key, node, f (the picture), x, y (its corner, from the middle; turned round with them), turned }. */
  function shown(s, ms = 16) {
    const p = parts(s), brow = p.brow || BROW, r = faces(s), trail = Number(e().follow) === 1;
    return shownIn(e(), poseOf()).map(([key, node]) => {
      const list = framesOf(node), picked = key === on.part() && on.frame() !== null ? list[Math.min(on.frame(), list.length - 1)] : null;
      let t = s.ms % (wholeMs(list) || 1), f = list[0];
      for (const one of list) { if (t < delayOf(one)) { f = one; break; } t -= delayOf(one); }
      const head = onHead(node) || trail;
      let x = s.x + (head ? brow[0] * (r ? -1 : 1) : 0), y = head ? brow[1] : 0;
      if (Number(node.loose)) { const was = s.at.get(key) || { x, y }, k = ms ? 1 - (Number(node.loose) / 100) ** (Math.min(100, ms) / 16) : 0; was.x += (x - was.x) * k; was.y += (y - was.y) * k; s.at.set(key, was); ({ x, y } = was); }
      const n = picked || f, o = n.origin || [0, 0];
      return { key, node, f: n, ax: x, ay: y, ox: -o[0], oy: -o[1], turned: r && !Number(node.fixed), front: isFront(node) };
    });
  }
  function paint(g, x, y, k, s, ms, plain) {
    g.setTransform(k, 0, 0, k, x, y); g.imageSmoothingEnabled = false;
    if (!plain) { g.strokeStyle = 'rgba(128,128,128,0.4)'; g.lineWidth = 1 / k; g.beginPath(); g.moveTo(-160, 0.5); g.lineTo(160, 0.5); g.stroke(); }
    const e1 = e(), list = shown(s, ms), p = parts(s), r = faces(s);
    const put = (front) => { for (const d of list) { const i = d.front === front && img(d.f); if (!i) continue; g.save(); g.translate(d.ax, d.ay); if (d.turned) g.scale(-1, 1); g.drawImage(i, d.ox, d.oy); g.restore(); } };
    if (Number(e1.spectrum)) {
      const life = Number(e1.delay) || 1000, a = Number(e1.alpha ?? 128) / 255;
      if (s.ms - s.after >= (Number(e1.interval) || 100)) { s.after = s.ms; s.ghosts.push({ p, x: s.x, r, t: s.ms }); }
      s.ghosts = s.ghosts.filter((q) => s.ms - q.t < life);
      for (const q of s.ghosts) drawParts(g, assets, q.p, q.x, 0, q.r, a * (1 - (s.ms - q.t) / life), false);
    }
    put(false);
    if (look) drawParts(g, assets, p, s.x, 0, r, 1, false);
    put(true);
    const d = !plain && list.find((q) => q.key === on.part());
    if (d) { g.save(); g.translate(d.ax, d.ay); if (d.turned) g.scale(-1, 1); g.strokeStyle = 'rgba(31,102,189,0.8)'; g.lineWidth = 1 / k; g.strokeRect(d.ox - 0.5 / k, d.oy - 0.5 / k, d.f._w + 1 / k, d.f._h + 1 / k); g.restore(); }
  }
  const feet = () => [Math.round(cv.width / 2), Math.round(cv.height * 0.72)];
  const ready = () => !!look && shownIn(e(), poseOf()).flatMap(([, n]) => framesOf(n)).map((n) => !!img(n) || pics.get(c.picSrc(n)).complete).every(Boolean);
  function tick(t) {
    if (!alive) return;
    if (el.isConnected && !document.hidden) {
      const all = ready(), ms = running && !drag && all ? Math.min(250, t - (last || t)) : 0;
      if (ms) step(now1, ms);
      last = t;
      if (all) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); paint(ctx, ...feet(), zoom, now1, ms, false); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  cv.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const r = cv.getBoundingClientRect(), [fx, fy] = feet(), x = (ev.clientX - r.left - fx) / zoom, y = (ev.clientY - r.top - fy) / zoom, list = shown(now1, 0);
    const hit = (d) => { const lx = (x - d.ax) * (d.turned ? -1 : 1), ly = y - d.ay; return lx >= d.ox && ly >= d.oy && lx < d.ox + d.f._w && ly < d.oy + d.f._h; };
    const d = list.find((q) => q.key === on.part() && hit(q)) || list.find(hit);
    if (!d) return;
    if (d.key !== on.part()) on.pick(d.key);
    drag = { x: ev.clientX, y: ev.clientY, dx: 0, dy: 0, k: d.turned ? -1 : 1 }; cv.setPointerCapture(ev.pointerId); cv.focus({ preventScroll: true });
  });
  cv.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const dx = Math.round((ev.clientX - drag.x) / zoom) * drag.k, dy = Math.round((ev.clientY - drag.y) / zoom);
    if (dx !== drag.dx || dy !== drag.dy) { on.move(dx - drag.dx, dy - drag.dy); drag.dx = dx; drag.dy = dy; }
  });
  const drop = () => { if (!drag) return; const m = drag.dx || drag.dy; drag = null; if (m) on.moved(); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('keydown', (ev) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!by) return;
    ev.preventDefault(); const n = ev.shiftKey ? 5 : 1; on.move(by[0] * n * (faces(now1) ? -1 : 1), by[1] * n); on.moved();
  });
  async function saveGif() {
    const list = shownIn(e(), poseOf()), all = list.flatMap(([, n]) => framesOf(n));
    if (!all.length && !Number(e().spectrum)) { toast('It has no pictures yet.', true); return; }
    gif.disabled = true;
    const was = on.frame();
    try {
      await Promise.all(all.map((n) => loadCanvas(c.picSrc(n)).then(() => { img(n); })));
      await new Promise((r) => { setTimeout(r, 60); });
      on.hold(null);
      const s = begin(), brow = parts(s).brow || BROW, far = moving() ? 110 : 0;
      let [l, t, r, b] = [-45, -85, 45, 6];
      for (const [, n] of list) for (const f of framesOf(n)) { const o = f.origin || [0, 0], a = onHead(n) || Number(e().follow) ? brow : [0, 0], x0 = a[0] - o[0], y0 = a[1] - o[1]; l = Math.min(l, x0, -x0 - f._w); r = Math.max(r, x0 + f._w, -x0); t = Math.min(t, y0); b = Math.max(b, y0 + f._h); }
      l -= far; r += far;
      const w = Math.ceil(r - l) + 8, hh = Math.ceil(b - t) + 8, total = moving() ? 3520 : Math.min(6000, Math.max(600, ...list.map(([, n]) => wholeMs(framesOf(n))))), pace = Math.max(50, Math.ceil(total / 90 / 10) * 10);
      const g = canvasOf(w, hh).getContext('2d', { willReadFrequently: true }), out = gifWriter(w, hh, w > 300 ? 1 : 2);
      if (moving()) for (let ms = 0; ms < total; ms += pace) { step(s, pace); paint(g, 4 - Math.floor(l), 4 - Math.floor(t), 1, s, pace, true); }   // (once round first: what comes after them is on its way)
      for (let ms = 0; ms < total; ms += pace) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); paint(g, 4 - Math.floor(l), 4 - Math.floor(t), 1, s, pace, true); out.add(g.getImageData(0, 0, w, hh).data, pace); step(s, pace); }
      download(out.done(), `${folderOf(c.rec)}.gif`);
    } catch (err) { toast(`The GIF could not be made: ${err.message}`, true); }
    on.hold(was); gif.disabled = false;
  }
  return { el, gif, act, get doing() { return doing; }, stop() { alive = false; }, brow: () => parts(now1).brow || BROW, forget: () => pics.clear(),
    /** Somebody standing there, their feet at 0, 0, for the window of ready-made ones. */
    body(g) { if (look) drawParts(g, assets, look.compose('stand1', 0, null), 0, 0, false, 1, false); } };
}

// ---------------------------------------------------------------- the editor
/** The effect open, large, with everything about it beside it. `c`: what things.js gives (forMade). */
export function effectEditor(c) {
  const { rec } = c, t = rec.tree, info = (t.info ??= {}), e = effectOf(t);
  let part = partsOf(wayOf(e)).find(([k]) => framesOf(nodeOf(e, k)).length)?.[0] || partsOf(wayOf(e))[0][0], frame = null;
  const side = h('aside', { class: 'studio-side chair-side' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (ev) => { const l = [...ev.target.files]; ev.target.value = ''; take(l); } });
  const node = () => nodeOf(e, part), list = () => framesOf(node()), headed = () => wayOf(e) === 'trail' || onHead(node() || {});
  const did = () => { if (POSES[part] && node()) setNode(e, part, node()); c.touch(); draw(); };
  const stage = effectStage(c, { part: () => part, frame: () => frame, hold: (f) => { frame = f; }, pick: (k) => { part = k; frame = null; draw(); },
    does: (k) => { if (wayOf(e) === 'moves') { part = framesOf(nodeOf(e, k)).length ? k : 'default'; frame = null; draw(); } },
    move(dx, dy) { for (const n of frame === null ? list() : [list()[frame]].filter(Boolean)) n.origin = [(n.origin?.[0] || 0) - dx, (n.origin?.[1] || 0) - dy]; }, moved: did });
  if (wayOf(e) === 'trail' || Number(e.spectrum)) stage.act('walk');
  if (POSES[part]) stage.act(part);
  /** Gives the part picked these frames, hung from the feet; what it was set to stays. */
  function give(frames, z = 1) {
    const was = isObj(node()) ? node() : {}, set = Object.fromEntries(['z', 'pos', 'fixed', 'loose'].filter((k) => was[k] !== undefined).map((k) => [k, was[k]])), trail = wayOf(e) === 'trail';
    if (trail) { set.pos ??= 1; set.loose ??= LOOSE[Number(part)]; set.z ??= -1; }
    if (trail || Number(set.pos) === 1) { const b = stage.brow(); for (const f of Object.values(frames)) f.origin = [f.origin[0] + b[0], f.origin[1] + b[1]]; }
    setNode(e, part, { ...frames, z, ...set }); frame = null; did();
  }
  /** Pictures as they come in stand on the floor; small ones float at the middle of them. */
  const floats = (frames) => { for (const f of Object.values(frames)) if (f._h < 60) f.origin = [f.origin[0], Math.round(f._h / 2) + 36]; return frames; };
  async function take(files) { try { if (files.length) give(floats(await framesFrom(await bringIn(files, folderOf(rec), 'item'), 100))); } catch (err) { toast(`That can’t be brought in: ${err.message}.`, true); } }
  async function fromPictures() { const l = await picturesWindow('item', { many: true }); if (l?.length) try { give(floats(await framesFrom(l, 100))); } catch (err) { toast(err.message, true); } }
  async function animate() { const made = await makeAnimation({ slot: 'chair', id: rec.id, folder: folderOf(rec), kind: 'item', alive: true, title: 'An effect', where: 'It is about who uses it.', motion: 'breathe', ms: 1200, backdrop: () => {} }); if (made) give(made); }
  async function readyMade() { const made = await readyEffect({ id: rec.id, folder: folderOf(rec), on: (g) => stage.body(g) }); if (made) give(made.frames, made.z); }
  const num = (n, k, label, hint, unit = '', plain = 0) => h('label', { class: 'field', title: hint || null }, h('span', null, label), h('input', { type: 'number', value: n[k] ?? '', placeholder: String(plain), onchange: (ev) => { const v = Math.round(Number(ev.target.value)); if (ev.target.value === '') delete n[k]; else if (Number.isFinite(v)) n[k] = v; did(); } }), unit ? h('span', { class: 'muted' }, unit) : null);
  const check = (n, k, label, hint) => h('label', { class: 'check', title: hint || null }, h('input', { type: 'checkbox', checked: !!Number(n[k]), onchange: (ev) => { if (ev.target.checked) n[k] = 1; else delete n[k]; did(); } }), label);
  const seg = (items, now, pick, label) => h('div', { class: 'segmented', role: 'group', 'aria-label': label }, items.map(([k, name, title]) => h('button', { type: 'button', title: title || null, class: k === now ? 'on' : null, 'aria-pressed': k === now, onclick: () => { if (k !== now) pick(k); } }, name)));
  /** Has it work another way: what it shows now stays, in the new one's first part. */
  function setWay(way) {
    const now = wayOf(e), kept = Object.keys(e).filter((k) => isObj(e[k]) && framesOf(e[k]).length), first = nodeOf(e, part) && framesOf(nodeOf(e, part)).length ? nodeOf(e, part) : e[kept[0]];
    if (now !== 'one' && way !== 'moves' && kept.length > 1 && !confirm('It keeps the pictures of the one picked. Those of the others are taken off. Go on?')) return;
    const one = first && structuredClone(first), b = stage.brow(), shift = (s) => { for (const f of framesOf(one)) f.origin = [(f.origin?.[0] || 0) + s * b[0], (f.origin?.[1] || 0) + s * b[1]]; };
    for (const k of Object.keys(e)) if (isObj(e[k]) || k === 'action' || k === 'follow') delete e[k];
    if (one && way === 'trail') { if (!onHead(one)) shift(1); one.pos = 1; one.loose = LOOSE[0]; one.z = -1; e[0] = one; } else if (one) { delete one.loose; e.default = one; }
    if (way === 'trail') e.follow = 1;
    if (way === 'moves') e.action = '1';
    part = way === 'trail' ? '0' : 'default'; frame = null; stage.act(way === 'trail' || Number(e.spectrum) ? 'walk' : 'stand'); did();
  }
  function hang(head) {
    const n = node(), b = stage.brow(), s = head ? 1 : -1;
    for (const f of framesOf(n)) f.origin = [(f.origin?.[0] || 0) + s * b[0], (f.origin?.[1] || 0) + s * b[1]];
    if (head) n.pos = 1; else delete n.pos;
    did();
  }
  function partPanel() {
    const way = wayOf(e), n = node(), fs = list(), one = frame === null ? null : fs[frame];
    const drop = h('div', { class: 'drop-here', ondragover: (ev) => { ev.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (ev) => { ev.preventDefault(); drop.classList.remove('over'); take((await dropped(ev.dataTransfer)).map(([f]) => f)); } },
      fs.length ? h('div', { class: 'nb-thumbs' }, fs.map((f, i) => h('button', { type: 'button', class: `chair-frame${i === frame ? ' on' : ''}`, title: `Picture ${i + 1}: change it alone`, 'aria-pressed': i === frame, onclick: () => { frame = i === frame ? null : i; draw(); } }, h('img', { alt: `Picture ${i + 1}`, src: c.picSrc(f) })))) : h('p', { class: 'muted' }, way === 'moves' && part !== 'default' ? 'Nothing of its own: what is set for Anything else shows. Drop pictures here to give it some.' : 'Drop its picture here, or several to have it move.'));
    const keep = (l) => { const o = Object.fromEntries(Object.entries(n).filter(([k]) => !/^\d+$/.test(k) && k !== '_order')); setNode(e, part, l.length ? { ...Object.fromEntries(l.map((f, i) => [i, f])), ...o } : null); };
    const swap = (by) => { const l = [...fs], to = frame + by; if (to < 0 || to >= l.length) return; [l[frame], l[to]] = [l[to], l[frame]]; frame = to; keep(l); did(); };
    const has = (k) => !!framesOf(nodeOf(e, k)).length, goPart = (k) => { part = k; frame = null; if (POSES[k]) stage.act(k); else if (way === 'moves') stage.act('stand'); draw(); };
    return h('div', { class: 'form-group' },
      seg([['one', 'Always the same', 'The same pictures whatever they do'], ['moves', 'By what they do', 'Others for standing, walking, jumping...'], ['trail', 'It follows them', 'Up to five things that come after them']], way, setWay, 'How it works'),
      way === 'one' ? null : h('div', { class: 'fx-parts', role: 'group', 'aria-label': 'Which part' }, partsOf(way).map(([k, name], i, all) => h('button', { type: 'button', class: `${k === part ? 'on' : ''}${has(k) ? ' has' : ''}`, 'aria-pressed': k === part, disabled: way === 'trail' && i > 0 && !has(all[i - 1][0]) && !has(k), onclick: () => goPart(k) }, way === 'trail' ? `No. ${name}` : name))),
      way === 'trail' ? h('p', { class: 'muted' }, 'No. 1 is the nearest to them. Pick Walking above to see them come after.') : null, drop,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: fs.length ? null : 'primary', onclick: readyMade, title: 'Hearts, sparkles, an aura, a halo... in your colours, or with a picture of yours flying about' }, 'Ready-made...'), h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: fromPictures }, 'From your pictures...'), h('button', { type: 'button', onclick: animate, title: 'Make one picture move, or use a GIF or a sheet of frames' }, 'Animate...'),
        way === 'trail' && fs.length && part !== '4' ? h('button', { type: 'button', title: 'The next one gets the same pictures', onclick: () => { const to = String(Number(part) + 1); e[to] = { ...structuredClone(n), loose: LOOSE[Number(to)] }; part = to; frame = null; did(); } }, 'Copy to the next') : null,
        fs.length ? h('button', { type: 'button', onclick: () => { if (way === 'trail') { for (let i = Number(part); i < 5; i++) { if (e[i + 1]) e[i] = e[i + 1]; else delete e[i]; } part = String(Math.max(0, Number(part) - (has(part) ? 0 : 1))); } else setNode(e, part, null); frame = null; did(); } }, 'Take it off') : null),
      one ? h('div', { class: 'picked' }, h('strong', null, `Picture ${frame + 1} of ${fs.length}`), num(one, 'delay', 'It shows for', 'How long this picture stays', 'ms', 100),
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: async () => { await c.paintDialog(one); stage.forget(); did(); } }, 'Draw...'), fs.length > 1 ? [h('button', { type: 'button', disabled: !frame, onclick: () => swap(-1) }, 'Earlier'), h('button', { type: 'button', disabled: frame === fs.length - 1, onclick: () => swap(1) }, 'Later')] : null,
          h('button', { type: 'button', onclick: () => { const l = [...fs]; l.splice(frame + 1, 0, structuredClone(one)); keep(l); frame += 1; did(); } }, 'Copy'), h('button', { type: 'button', onclick: () => { const l = [...fs]; c.dropEdit(l[frame]); l.splice(frame, 1); frame = null; keep(l); did(); } }, 'Remove'))) : null,
      fs.length ? [h('label', { class: 'field' }, h('span', null, 'It is'), seg([[false, 'Behind them'], [true, 'In front of them']], isFront(n), (v) => { n.z = v ? 1 : -1; did(); }, 'Behind or in front')),
        way === 'trail' ? h('label', { class: 'field', title: 'How far it stays behind them' }, h('span', null, 'How far behind'), h('input', { type: 'range', min: 0, max: 95, value: Number(n.loose) || 0, onchange: (ev) => { n.loose = Number(ev.target.value); did(); } })) : h('label', { class: 'field', title: 'Where the game measures from' }, h('span', null, 'It hangs from'), seg([[false, 'Their feet'], [true, 'Their head']], headed(), hang, 'What it hangs from')),
        fs.length > 1 && !one ? h('label', { class: 'field' }, h('span', null, 'Each picture shows for'), h('input', { type: 'number', min: 20, max: 60000, value: delayOf(fs[0]), onchange: (ev) => { const v = Math.max(20, Math.round(Number(ev.target.value)) || 100); for (const f of fs) f.delay = v; did(); } }), h('span', { class: 'muted' }, 'ms')) : null,
        check(n, 'fixed', 'It doesn’t turn round with them', 'For writing, which would read backwards')] : null,
      h('label', { class: 'check', title: 'They leave fading copies of themselves behind as they move' }, h('input', { type: 'checkbox', checked: !!Number(e.spectrum), onchange: (ev) => { if (ev.target.checked) { e.spectrum = '1'; e.delay ??= 600; e.interval ??= 100; e.alpha ??= 224; stage.act('walk'); } else for (const k of ['spectrum', 'delay', 'interval', 'alpha']) delete e[k]; did(); } }), 'They leave fading copies of themselves'),
      Number(e.spectrum) ? h('div', { class: 'fields' }, num(e, 'delay', 'A copy lasts', '', 'ms', 1000), num(e, 'interval', 'A new one every', '', 'ms', 100), num(e, 'alpha', 'How solid', '0 can’t be seen, 255 is solid', 'of 255', 128)) : null);
  }
  function draw() {
    const at = side.scrollTop, best = list()[frame ?? Math.floor(list().length / 2)];
    fill(side, file, h('h4', null, 'Its name'), c.wordsPanel(), h('h4', null, 'How it looks'), partPanel(),
      h('h4', null, 'Its icon'), h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, isPic(info.icon) ? h('img', { alt: 'Its icon', src: c.picSrc(info.icon) }) : h('span', { class: 'muted' }, 'none')), h('div', { class: 'side-buttons' },
        h('button', { type: 'button', onclick: async () => { const p = await c.pickPicture(); if (p) try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(pictureUrl('item', p.name, p.at)), folderOf(rec))); did(); } catch (err) { toast(err.message, true); } } }, 'Use a picture...'),
        h('button', { type: 'button', disabled: !best, onclick: async () => { try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(c.picSrc(best)), folderOf(rec))); did(); } catch (err) { toast(err.message, true); } } }, 'Make it from the effect'),
        isPic(info.icon) ? h('button', { type: 'button', onclick: async () => { await c.paintDialog(info.icon); draw(); } }, 'Draw...') : null)),
      h('p', { class: 'muted' }, 'Players find it on the Cash tab. A double click puts it on, and another, two seconds later or more, takes it off. It can go on a key too.'),
      sellPanel(c, { shop: 'cat=5&sub=5', price: 2900, what: 'effect', tab: 'Etc' }));
    side.scrollTop = at;
  }
  draw();
  return { el: h('div', { class: 'chair-view' }, stage.el, side), gif: stage.gif, stop: stage.stop };
}

// ---------------------------------------------------------------- a new one
export async function newEffect(like = null) {
  let free = EFFECT_OWN[0], way = like ? 'copy' : 'ready', pics = [], source = like;
  try { free = (await api('/free/effect')).id; } catch (e) { toast(e.message, true); return null; }
  return dialog('A new effect', (close) => {
    const name = h('input', { type: 'text', required: true, maxLength: 40, value: like?.name || '', placeholder: 'Falling Hearts' }), id = h('input', { type: 'number', required: true, min: 5010000, max: 5019999, value: free });
    const note = h('p', { class: 'error', role: 'alert' }), box = h('div', { class: 'form-group' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make it');
    const WAYS = { ready: ['Ready-made', 'Hearts, sparkles, an aura, fire, a halo... in your colours, or a picture of yours flying about.'], pics: ['From pictures', 'One is enough. Several are its frames, in the order of their names.'], copy: ['A copy of an effect', 'One of the game’s, an imported one or yours, to change as you like.'], none: ['Empty', 'Add its pictures afterwards, or draw them.'] };
    const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it starts as' }, Object.entries(WAYS).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'data-way': k, onclick: () => { way = k; draw(); } }, h('strong', null, title), h('span', null, hint))));
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
    const take = async (files) => { note.textContent = ''; try { pics = await bringIn(files, folderOf({ words: { name: name.value.trim() }, id: Number(id.value) }), 'item'); draw(); } catch (e) { note.textContent = `That can’t be brought in: ${e.message}.`; } };
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } });
    function draw() {
      for (const b of cards.children) { const o = b.dataset.way === way; b.classList.toggle('on', o); b.setAttribute('aria-checked', o); }
      if (way === 'pics') { fill(drop, pics.length ? h('div', { class: 'nb-thumbs' }, pics.slice(0, 12).map((p) => h('img', { alt: p.name, src: pictureUrl('item', p.name, p.at) }))) : h('p', { class: 'muted' }, 'Drop its pictures here, as they look when who has it on faces left.'), h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('item', { many: true }); if (l?.length) { pics = l; draw(); } } }, 'From your pictures...'))); fill(box, file, drop); }
      else if (way === 'copy') fill(box, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList('A copy of which effect?', async (q) => (await api(`/c/item?only=effects&q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
        if (r) { source = { id: r.id, name: r.label }; if (!name.value.trim()) name.value = r.label; draw(); }
      } }, source ? `${source.id} ${source.name || ''}` : 'Which effect...')));
      else fill(box);
    }
    draw();
    return h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim();
      if (!called) { note.textContent = 'Give it a name.'; return; }
      if (!isEffectItem(n)) { note.textContent = 'An effect’s number starts with 501.'; return; }
      if (way === 'pics' && !pics.length) { note.textContent = 'Bring in a picture of it first, or start empty.'; return; }
      if (way === 'copy' && !source) { note.textContent = 'Say which effect it is a copy of.'; return; }
      go.disabled = true;
      try {
        const st = await api(`/c/item/${n}/state`);
        if (st.assets || st.draft || st.live) throw new Error(`Item ${n} is there already. Take a free number.`);
        const rec = { id: n, kind: 'item', tree: { info: { cash: 1 }, effect: {} }, words: { name: called, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } };
        if (way === 'copy') { const src = await api(`/c/item/${source.id}`); rec.tree = src.tree; rec.words = { ...src.words, name: called }; rec.layout = src.layout || {}; }
        else if (way === 'pics') { const f = await framesFrom(pics, 100); for (const p of Object.values(f)) if (p._h < 60) p.origin = [p.origin[0], Math.round(p._h / 2) + 36]; rec.tree.effect.default = { ...f, z: 1 }; Object.assign(rec.tree.info, await iconFrom(n, await loadCanvas(pictureUrl('item', pics[0].name, pics[0].at)), folderOf(rec))); }
        else if (way === 'ready') {
          const { assets } = shared(), look = await lookOf({ ...model }), body = await assets.preload(lookCanvases(look, ['stand1'])).then(() => look.compose('stand1', 0, null));
          const made = await readyEffect({ id: n, folder: folderOf(rec), on: (g) => drawParts(g, assets, body, 0, 0, false, 1, false) });
          if (!made) { go.disabled = false; return; }
          rec.tree.effect.default = { ...made.frames, z: made.z };
          const all = framesOf(made.frames), mid = all[Math.floor(all.length / 2)];
          Object.assign(rec.tree.info, await iconFrom(n, await loadCanvas(pictureUrl('item', mid._canvas.replace(/^.*\/|\.png$/g, ''), Date.now())), folderOf(rec)));
        }
        close(rec);
      } catch (err) { note.textContent = err.message; go.disabled = false; }
    } }, h('div', { class: 'pet-new-top' }, h('label', null, 'Its name', name), h('label', null, 'Number', id)), cards, box, note,
    h('p', { class: 'muted' }, `Take ${EFFECT_OWN[0]} to ${EFFECT_OWN[1]} for effects of your own: the number is a free one already.`), h('div', { class: 'dialog-foot' }, go));
  }, { wide: true });
}
