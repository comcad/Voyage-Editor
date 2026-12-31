/**
 * Throwables, on the Items tab: stars, arrows, bullets, capsules and the Cash Shop's covers for them. Somebody throws one
 * at a monster, over the picture up close (throwStage), beside all there is to set (throwableEditor); newThrowable makes
 * another. One is an item of Item/Consume/0206, 0207 or 0233.img (a cover: Item/Cash/0502.img):
 *
 *   bullet            what flies, frame by frame (delay each, 100 ms without), pointing left; its origin goes along the
 *                     line of flight, and it is turned along it. rotatePeriod: ms for a whole turn as it flies
 *   hit               for a cover: played once where it strikes the monster
 *   info              incPAD, reqLevel, slotMax, price, unitPrice (filling one up), rechargeable (1 or 0; without it as
 *                     its number has it: stars and bullets are, arrows aren't)
 *
 * The game draws it by the same rules (Voyage-Client, combat/skill-art.js) and goes by the same for recharging
 * (Voyage-Client, items/recharge.js; Voyage-Server, ItemConstants.isRechargeable).
 */
import { h, fill, toast, dialog, pickFromList, pictureUrl, download } from './ui.js';
import { api } from './api.js';
import { drawParts, lookCanvases } from '../character.js';
import { gifWriter } from './gif.js';
import { shared } from './preview.js';
import { loadCanvas, shrink, sized } from './picedit.js';
import { keepFrames, makeAnimation, trimmed } from './effects.js';
import { picturesWindow, dropped } from './pictures.js';
import { bringIn } from './petboard.js';
import { sellPanel } from './petextras.js';
import { lookOf, model } from './playerstage.js';
import { iconFrom } from './chair.js';
import { plainEffect } from './effectitems.js';
import { LEAST_UNIT, THROWN, UNIT_PRICE, fullPrice, recharges, setRecharges, sortsFor, staysApart, thrownKind, unitFor, unitPrice } from './throwables.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const numbered = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
const framesOf = (n) => numbered(n).map((k) => n[k]).filter(isPic), delayOf = (f) => Math.max(10, Number(f.delay) || 100), wholeMs = (l) => l.reduce((t, f) => t + delayOf(f), 0);
const frameAt = (list, ms, loop = true) => { let t = loop ? ms % (wholeMs(list) || 1) : ms; for (const f of list) { if (t < delayOf(f)) return f; t -= delayOf(f); } return loop ? list[0] : null; };
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, hh) });
const folderOf = (rec) => (rec.words?.name || `Throwable ${rec.id}`).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 40) || `Throwable ${rec.id}`;
/** Somebody throws from 28 over their feet, 1.5 ms for each pixel of the way. */
const HIGH = 28, MS_PER_PX = 1.5, FAR = 240, MOB = 1210102, ZOOMS = [1, 2, 3, 4], CLOSE = [2, 4, 6, 8, 12];
const PARTS = { bullet: 'As it flies', hit: 'Where it strikes' };
/** How large a picture that is brought in gets, its longest side: about as the game's are. */
const SIDE = { star: 30, arrow: 44, bolt: 40, bullet: 20, fire: 22, ice: 22, starcover: 36, arrowcover: 50, bulletcover: 30 };

/** What keeps it from working, for Publish. */
export function throwableProblems(rec) {
  const i = rec.tree.info || {}, out = [];
  if (!framesOf(rec.tree.bullet).length) out.push('It has no picture as it flies: nobody would see it thrown.');
  if (recharges(rec.id, i) && !(Number(i.unitPrice) >= LEAST_UNIT)) out.push('It can be recharged, but has no price for it (0.04 mesos each at the least): shops fill it up only once it has one.');
  return out;
}
/** Pictures made into its frames: cut alike, no larger than `side`, held in the middle. */
async function flying(canvases, { side = 0, delay = 80, delays = null, base, folder }) {
  const same = canvases.every((a) => a.width === canvases[0].width && a.height === canvases[0].height), cut = same ? trimmed(canvases).list : canvases.map((c) => trimmed([c]).list[0]);
  const k = side ? Math.min(1, side / Math.max(...cut.flatMap((c) => [c.width, c.height]))) : 1;
  const list = k < 1 ? cut.map((c) => shrink(c, Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)))) : cut;
  const out = await keepFrames('item', list.map((canvas, i) => ({ canvas, origin: [Math.round(canvas.width / 2), Math.round(canvas.height / 2)], delay: delays?.[i] || delay })), base, folder);
  if (list.length < 2) delete out[0].delay;
  return out;
}
const canvasesOf = (pics) => Promise.all(pics.map((p) => loadCanvas(pictureUrl('item', p.name, p.at))));

// ---------------------------------------------------------------- the stage
/** Above, somebody throwing it at a monster; below, the picture itself, large, to drag to its place on the line. */
function throwStage(c, on) {
  const { assets } = shared(), sort = THROWN[thrownKind(c.rec.id)], pics = new Map();
  const cv = h('canvas', { class: 'studio-canvas', 'aria-label': 'Somebody throwing it at a monster' }), near = h('canvas', { class: 'studio-canvas', tabindex: 0, 'aria-label': 'The picture up close: drag it to its place on the line, the arrow keys to nudge it' });
  const top = h('div', { class: 'studio-holder pl-holder' }, cv), low = h('div', { class: 'studio-holder throw-near' }, near), ctx = cv.getContext('2d'), nctx = near.getContext('2d');
  let look = null, mob = null, zoom = 2, close = 6, right = true, running = true, alive = true, last = 0, clock = 0, spun = 0, drag = null, body = 0, pose = null;
  const btn = (label, title, fn) => h('button', { type: 'button', title, onclick: fn }, label);
  const play = btn('Pause', 'Stop or go on', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; }), says = h('span', { class: 'muted' }), says2 = h('span', { class: 'muted' });
  const size = (by) => { zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))]; says.textContent = `${zoom}×`; };
  const size2 = (by) => { close = CLOSE[Math.min(CLOSE.length - 1, Math.max(0, CLOSE.indexOf(close) + by))]; says2.textContent = `${close}×`; };
  const who = h('select', { 'aria-label': 'Who throws it', onchange: () => dress() }, [['0', 'A man'], ['1', 'A woman']].map(([v, n]) => h('option', { value: v }, n)));
  const gif = btn('Download GIF', 'Save it being thrown as a GIF', saveGif);
  const el = h('div', { class: 'studio-stage throw-stage' }, h('div', { class: 'studio-bar' }, who, play, btn('Turn', 'Throw it the other way', () => { right = !right; }), h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size(-1)), says, btn('+', 'Larger', () => size(1))), top,
    h('div', { class: 'studio-bar' }, h('strong', null, 'Up close'), h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size2(-1)), says2, btn('+', 'Larger', () => size2(1))), low,
    h('div', { class: 'studio-hint' }, 'It points left here, as the game keeps it, and is turned the way it flies. Drag it so that the cross is where it should be held on the line. The arrow keys move it by one, with Shift by five.'));
  size(0); size2(0);
  for (const [canvas, holder] of [[cv, top], [near, low]]) new ResizeObserver(() => { canvas.width = Math.max(50, holder.clientWidth); canvas.height = Math.max(50, holder.clientHeight); }).observe(holder);
  async function dress() {
    const mine = ++body, g = Number(who.value);
    try {
      const l = await lookOf({ ...model, gender: g, clothes: [...model.clothes, sort.weapon], ...(g && !model.gender ? { face: 21000, hair: 31000 } : {}) }), at = l.shootAction() || 'swingO1';
      await assets.preload(lookCanvases(l, [l.standAction(), at]));
      if (mine === body) { look = l; pose = at; clock = 0; }
    } catch (err) { toast(err.message, true); }
  }
  const dressed = dress();
  const there = assets.json(`Mob/${MOB}.img`).then(async (m) => { await assets.preload([...framesOf(m.stand), ...framesOf(m.hit1)]); mob = m; }).catch(() => {});
  function img(node) { const url = c.picSrc(node); if (!pics.has(url)) { const i = new Image(); i.src = url; pics.set(url, i); } const i = pics.get(url); return i.complete && i.naturalWidth ? i : null; }
  const list = (k) => framesOf(c.rec.tree[k]), spin = () => Number(c.rec.tree.bullet?.rotatePeriod) || 0;
  /** One throw: when it leaves, when it strikes, and when the next begins. */
  function times() {
    const t = look && pose ? look.attackDelay(pose) : 450, from = 0, box = framesOf(mob?.stand)[0], reach = FAR - (box?.origin?.[0] ?? 25) + 1, fly = reach * MS_PER_PX;
    const all = look && pose ? Array.from({ length: look.frameCount(pose) }, (_, i) => look.delay(pose, i)).reduce((a, b) => a + b, 0) : 600;
    const strikes = t + fly, hit = sort.cover ? wholeMs(list('hit')) : 0;
    return { leaves: t, from, reach, fly, strikes, body: all, all: Math.max(all, strikes + Math.max(350, hit)) + 500 };
  }
  const put = (g, node, i, x, y, flip, turn = 0) => { const o = node.origin || [0, 0]; g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (flip) g.scale(-1, 1); g.drawImage(i, -o[0], -o[1]); g.restore(); };
  /** The throw at `ms` of it, somebody's feet at 0, 0 and the monster to the right (or the other way about). */
  function paint(g, x, y, k, ms, plain) {
    const w = times(), at = ms % w.all, s = right ? 1 : -1;
    g.setTransform(k, 0, 0, k, x, y); g.imageSmoothingEnabled = false;
    if (!plain) { g.strokeStyle = 'rgba(128,128,128,0.4)'; g.lineWidth = 1 / k; g.beginPath(); g.moveTo(-60, 0.5); g.lineTo(FAR + 60, 0.5); g.stroke(); }
    const px = right ? 0 : FAR, mx = right ? FAR : 0;
    if (mob) {
      const struck = at > w.strikes && at < w.strikes + 350, n = struck && framesOf(mob.hit1)[0] ? framesOf(mob.hit1)[0] : frameAt(framesOf(mob.stand), ms), p = assets.slice(n);
      if (p) { g.save(); g.translate(mx + (struck ? s * 3 : 0), 0); if (!right) g.scale(-1, 1); g.drawImage(p.img, p.x, p.y, p.w, p.h, -(n.origin?.[0] || 0), -(n.origin?.[1] || 0), p.w, p.h); g.restore(); }
    }
    if (look && pose) {
      let act = look.standAction(), f = 0, t = at;
      if (at < w.body) { act = pose; for (; f < look.frameCount(pose) - 1; f++) { const d = look.delay(pose, f); if (t < d) break; t -= d; } }
      drawParts(g, assets, look.compose(act, f, null), px, 0, right, 1, false);
    }
    const fly = list('bullet'), hit = sort.cover ? list('hit') : [];
    if (fly.length && at >= w.leaves && at < w.strikes) {
      const gone = at - w.leaves, n = frameAt(fly, gone), i = img(n), turn = spin() ? ((s * Math.PI * 2 * gone) / spin()) : 0;
      if (i) put(g, n, i, px + s * (gone / MS_PER_PX), -HIGH, right, turn);
    }
    if (hit.length && at >= w.strikes) { const n = frameAt(hit, at - w.strikes, false), i = n && img(n); if (i) put(g, n, i, px + s * w.reach, -HIGH, right); }
  }
  function paintNear() {
    const g = nctx, l = list(on.part()), x = Math.round(near.width / 2), y = Math.round(near.height / 2), flies = on.part() === 'bullet';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, near.width, near.height); g.imageSmoothingEnabled = false;
    g.setLineDash([6, 5]); g.strokeStyle = 'rgba(128,128,128,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(near.width, y + 0.5); g.stroke(); g.setLineDash([]);
    const n = l.length ? (on.frame() === null ? frameAt(l, spun) : l[Math.min(on.frame(), l.length - 1)]) : null, i = n && img(n);
    if (i) { g.setTransform(close, 0, 0, close, x, y); put(g, n, i, 0, 0, false, flies && spin() && on.frame() === null && !drag ? -(Math.PI * 2 * spun) / spin() : 0); }
    g.setTransform(1, 0, 0, 1, 0, 0); for (const [colour, wide] of [['#fff', 4], ['#e0245e', 2]]) { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke(); }
  }
  function tick(t) {
    if (!alive) return;
    if (el.isConnected && !document.hidden) {
      const ms = running && !drag ? Math.min(250, t - (last || t)) : 0;
      clock += ms; spun += ms; last = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      const k = Math.min(zoom, Math.max(1, Math.floor(cv.width / (FAR + 130)))) || 1;
      paint(ctx, Math.round((cv.width - FAR * k) / 2), Math.round(Math.min(cv.height - 24, cv.height / 2 + 42 * k)), k, clock, false);
      paintNear();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  near.addEventListener('pointerdown', (ev) => { if (ev.button !== 0 || !list(on.part()).length) return; drag = { x: ev.clientX, y: ev.clientY, dx: 0, dy: 0 }; near.setPointerCapture(ev.pointerId); near.focus({ preventScroll: true }); });
  near.addEventListener('pointermove', (ev) => { if (!drag) return; const dx = Math.round((ev.clientX - drag.x) / close), dy = Math.round((ev.clientY - drag.y) / close); if (dx !== drag.dx || dy !== drag.dy) { on.move(dx - drag.dx, dy - drag.dy); drag.dx = dx; drag.dy = dy; } });
  const drop = () => { if (!drag) return; const m = drag.dx || drag.dy; drag = null; if (m) on.moved(); };
  near.addEventListener('pointerup', drop); near.addEventListener('pointercancel', drop);
  near.addEventListener('keydown', (ev) => { const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!by) return; ev.preventDefault(); const n = ev.shiftKey ? 5 : 1; on.move(by[0] * n, by[1] * n); on.moved(); });
  async function saveGif() {
    const all = [...list('bullet'), ...(sort.cover ? list('hit') : [])];
    if (!list('bullet').length) { toast('It has no picture yet.', true); return; }
    gif.disabled = true;
    try {
      await Promise.all(all.map((n) => loadCanvas(c.picSrc(n)).then(() => { img(n); })));
      await new Promise((r) => { setTimeout(r, 60); });
      const total = Math.round(times().all / 40) * 40, up = Math.max(95, ...list('hit').map((n) => (n.origin?.[1] || 0) + HIGH)), down = Math.max(8, ...list('hit').map((n) => n._h - (n.origin?.[1] || 0) - HIGH)), w = FAR + 130, hh = Math.ceil(up + down) + 8;
      const g = canvasOf(w, hh).getContext('2d', { willReadFrequently: true }), out = gifWriter(w, hh, 1);
      for (let ms = 0; ms < total; ms += 40) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); paint(g, 65, Math.ceil(up) + 4, 1, ms, true); out.add(g.getImageData(0, 0, w, hh).data, 40); }
      download(out.done(), `${folderOf(c.rec)}.gif`);
    } catch (err) { toast(`The GIF could not be made: ${err.message}`, true); }
    gif.disabled = false;
  }
  return { el, gif, again() { clock = 0; spun = 0; }, stop() { alive = false; }, forget: () => pics.clear(), saveGif: () => Promise.all([dressed, there]).then(saveGif) };
}
/** Saves it being thrown as a GIF, from a view without that stage. */
export async function throwGif(c) {
  const s = throwStage(c, { part: () => 'bullet', frame: () => null, move() {}, moved() {} });
  try { await s.saveGif(); } finally { s.stop(); }
}
/** The window that makes an animation of it, opened with the pictures it has. Whether one was made. */
async function newAnimation(c, part) {
  const { rec } = c, t = rec.tree, hit = part === 'hit', from = await Promise.all(framesOf(t[part]).map((n) => loadCanvas(c.picSrc(n)))).catch(() => []);
  const made = await makeAnimation({ slot: hit ? 'hit' : 'ball', id: rec.id, folder: folderOf(rec), kind: 'item', title: PARTS[part], where: hit ? 'Its middle goes where the throw strikes the monster.' : 'It points left; the game turns it the way it flies.', motion: hit ? 'burst' : 'spin', ms: hit ? 400 : 300, from });
  if (!made) return false;
  for (const n of framesOf(t[part])) c.dropEdit(n);
  const rest = Object.fromEntries(Object.entries(t[part] || {}).filter(([k]) => !/^\d+$/.test(k) && k !== '_order' && k !== 'rotatePeriod'));   // (its pictures move by themselves now)
  t[part] = { ...made, ...rest };
  c.touch();
  return true;
}
/** What the Animate view (studio.js) asks of it, besides what it asks of anything with frames. */
export function throwAnim(c) {
  const { rec } = c, t = rec.tree, parts = THROWN[thrownKind(rec.id)].cover ? ['bullet', 'hit'] : ['bullet'], has = (p) => framesOf(t[p]).length > 0;
  return {
    behind: null, whole: 'this animation', most: 8, empty: 'It has no picture yet.',
    nameOf: (p) => PARTS[p] || p, ownPoses: () => parts.filter(has), allPictures: (p) => framesOf(t[p]), turnOf: (p) => (p === 'bullet' ? Number(t.bullet?.rotatePeriod) || 0 : 0),
    more: (p, again) => h('div', { class: 'tool' }, h('div', { class: 'side-buttons' }, (p ? [p, ...parts.filter((x) => x !== p && !has(x))] : parts).map((x) => h('button', { type: 'button', class: p ? null : 'primary', title: 'Make a picture move, or use a GIF or a sheet of frames', onclick: async () => { if (await newAnimation(c, x)) again(); } }, x === p ? 'Make another...' : `Make one: ${PARTS[x].toLowerCase()}...`)))),
  };
}

// ---------------------------------------------------------------- the editor
/** One open, large, with everything about it beside it. `c`: what things.js gives (forMade). */
export function throwableEditor(c) {
  const { rec } = c, t = rec.tree, info = (t.info ??= {}), kind = thrownKind(rec.id), sort = THROWN[kind];
  plainEffect(t);
  let part = 'bullet', frame = null;
  const side = h('aside', { class: 'studio-side chair-side' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (ev) => { const l = [...ev.target.files]; ev.target.value = ''; take(l); } });
  const list = () => framesOf(t[part]), did = () => { c.touch(); draw(); };
  const stage = throwStage(c, { part: () => part, frame: () => frame, moved: did, move(dx, dy) { for (const n of frame === null ? list() : [list()[frame]].filter(Boolean)) n.origin = [(n.origin?.[0] || 0) - dx, (n.origin?.[1] || 0) - dy]; } });
  /** Puts these frames in the part picked; how it spins stays. */
  const keep = (l) => { const o = Object.fromEntries(Object.entries(t[part] || {}).filter(([k]) => !/^\d+$/.test(k) && k !== '_order')); if (l.length) t[part] = { ...Object.fromEntries(l.map((f, i) => [i, f])), ...o }; else delete t[part]; };
  const give = (frames) => { keep(framesOf(frames)); frame = null; stage.again(); did(); };
  const opts = (more = {}) => ({ side: part === 'hit' ? 120 : SIDE[kind], base: `${rec.id}-${part}`, folder: folderOf(rec), ...more });
  const use = async (pics) => { if (pics?.length) try { give(await flying(await canvasesOf(pics), opts())); } catch (err) { toast(`That can’t be brought in: ${err.message}.`, true); } };
  async function take(files) { try { if (files.length) await use(await bringIn(files, folderOf(rec), 'item')); } catch (err) { toast(`That can’t be brought in: ${err.message}.`, true); } }
  async function animate() { if (await newAnimation(c, part)) { frame = null; stage.again(); draw(); } }
  /** Every picture of it drawn anew: turned, or of another size. */
  async function again(fn) {
    try {
      const old = list(), all = await Promise.all(old.map((n) => loadCanvas(c.picSrc(n)))), done = old.map((n, i) => fn(all[i], n.origin || [0, 0]));
      const made = framesOf(await keepFrames('item', done.map((d, i) => ({ canvas: d.canvas, origin: d.origin, delay: old[i].delay })), `${rec.id}-${part}`, folderOf(rec)));
      for (const n of made) if (n.delay === undefined) delete n.delay;
      for (const n of old) c.dropEdit(n);
      keep(made); did();
    } catch (err) { toast(err.message, true); }
  }
  const flip = () => again((a, o) => { const n = canvasOf(a.width, a.height), g = n.getContext('2d'); g.translate(a.width, 0); g.scale(-1, 1); g.drawImage(a, 0, 0); return { canvas: n, origin: [a.width - o[0], o[1]] }; });
  const quarter = () => again((a, o) => { const n = canvasOf(a.height, a.width), g = n.getContext('2d'); g.translate(a.height, 0); g.rotate(Math.PI / 2); g.drawImage(a, 0, 0); return { canvas: n, origin: [a.height - o[1], o[0]] }; });
  async function resize() {
    const now = Math.max(...list().flatMap((n) => [n._w, n._h])), input = h('input', { type: 'number', min: 2, max: 600, value: now, required: true });
    const to = await dialog('How large it is', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(Number(input.value)); } }, h('label', null, 'Its longest side (pixels)', input), h('p', { class: 'muted' }, `The game’s are about ${SIDE[kind]}.`), h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Change it'))));
    if (!to || to === now) return;
    const k = to / now;
    again((a, o) => { const w = Math.max(1, Math.round(a.width * k)), hh = Math.max(1, Math.round(a.height * k)); return { canvas: k < 1 ? shrink(a, w, hh) : sized(a, w, hh), origin: [Math.round(o[0] * k), Math.round(o[1] * k)] }; });
  }
  const num = (n, k, label, hint, unit = '', plain = 0, step = 1, most = 2000000000) => h('label', { class: 'field', title: hint || null }, h('span', null, label), h('input', { type: 'number', min: 0, max: most, step, 'data-key': k, value: n[k] ?? '', placeholder: String(plain), onchange: (ev) => { const v = step === 1 ? Math.round(Number(ev.target.value)) : Number(ev.target.value); if (ev.target.value === '') delete n[k]; else if (Number.isFinite(v)) n[k] = Math.max(0, Math.min(most, v)); did(); } }), unit ? h('span', { class: 'muted' }, unit) : null);
  const check = (n, k, label, hint) => h('label', { class: 'check', title: hint || null }, h('input', { type: 'checkbox', checked: !!Number(n[k]), onchange: (ev) => { if (ev.target.checked) n[k] = 1; else delete n[k]; did(); } }), label);
  function lookPanel() {
    const fs = list(), one = frame === null ? null : fs[frame], n = t[part];
    const drop = h('div', { class: 'drop-here', ondragover: (ev) => { ev.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (ev) => { ev.preventDefault(); drop.classList.remove('over'); take((await dropped(ev.dataTransfer)).map(([f]) => f)); } },
      fs.length ? h('div', { class: 'nb-thumbs' }, fs.map((f, i) => h('button', { type: 'button', class: `chair-frame${i === frame ? ' on' : ''}`, title: `Picture ${i + 1}: change it alone`, 'aria-pressed': i === frame, onclick: () => { frame = i === frame ? null : i; draw(); } }, h('img', { alt: `Picture ${i + 1}`, src: c.picSrc(f) })))) : h('p', { class: 'muted' }, part === 'hit' ? 'Nothing: the monster is just struck. Drop a picture here, or several to have it move.' : 'Drop its picture here, pointing left, or several to have it move.'));
    const swap = (by) => { const l = [...fs], to = frame + by; if (to < 0 || to >= l.length) return; [l[frame], l[to]] = [l[to], l[frame]]; frame = to; keep(l); did(); };
    return h('div', { class: 'form-group' },
      sort.cover ? h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which part' }, Object.entries(PARTS).map(([k, name]) => h('button', { type: 'button', class: k === part ? 'on' : null, 'aria-pressed': k === part, onclick: () => { part = k; frame = null; stage.again(); draw(); } }, name))) : null, fs.length ? c.animateButton(part, 'Animate: move, turn, paint') : null, drop,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: fs.length ? null : 'primary', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => use(await picturesWindow('item', { many: true })) }, 'From your pictures...'), h('button', { type: 'button', onclick: animate, title: 'Make a picture move, or use a GIF or a sheet of frames' }, fs.length ? 'Make another...' : 'Make an animation...'),
        fs.length ? [h('button', { type: 'button', onclick: flip, title: 'It should point left: this turns it round when it doesn’t' }, 'Turn it round'), h('button', { type: 'button', onclick: quarter, title: 'A quarter turn, clockwise' }, 'Quarter turn'), h('button', { type: 'button', onclick: resize }, 'Size...'), h('button', { type: 'button', onclick: () => { for (const f of fs) c.dropEdit(f); keep([]); frame = null; did(); } }, 'Take it off')] : null),
      one ? h('div', { class: 'picked' }, h('strong', null, `Picture ${frame + 1} of ${fs.length}`), num(one, 'delay', 'It shows for', 'How long this picture stays', 'ms', 100),
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: async () => { await c.paintDialog(one); stage.forget(); did(); } }, 'Draw...'), fs.length > 1 ? [h('button', { type: 'button', disabled: !frame, onclick: () => swap(-1) }, 'Earlier'), h('button', { type: 'button', disabled: frame === fs.length - 1, onclick: () => swap(1) }, 'Later')] : null,
          h('button', { type: 'button', onclick: () => { const l = [...fs]; l.splice(frame + 1, 0, structuredClone(one)); keep(l); frame += 1; did(); } }, 'Copy'), h('button', { type: 'button', onclick: () => { const l = [...fs]; c.dropEdit(l[frame]); l.splice(frame, 1); frame = null; keep(l); did(); } }, 'Remove'))) : null,
      fs.length > 1 && !one ? h('label', { class: 'field' }, h('span', null, 'Each picture shows for'), h('input', { type: 'number', min: 10, max: 60000, value: delayOf(fs[0]), onchange: (ev) => { const v = Math.max(10, Math.round(Number(ev.target.value)) || 100); for (const f of fs) f.delay = v; did(); } }), h('span', { class: 'muted' }, 'ms')) : null,
      fs.length && part === 'bullet' ? [h('label', { class: 'check', title: 'The game turns it round and round on its way' }, h('input', { type: 'checkbox', checked: !!Number(n.rotatePeriod), onchange: (ev) => { if (ev.target.checked) n.rotatePeriod = 300; else delete n.rotatePeriod; did(); } }), 'It spins as it flies'), Number(n.rotatePeriod) ? num(n, 'rotatePeriod', 'A whole turn takes', 'Lower is faster', 'ms', 300) : null] : null);
  }
  /** What it is: one of them is ticked, and ticking another turns it into that. */
  function sortPanel() {
    const games = !!rec.state?.assets;
    return h('div', { class: 'form-group' }, h('div', { class: 'sort-checks', role: 'group', 'aria-label': 'What it is' }, sortsFor(rec.id).map((k) => h('label', { class: 'check', title: `Thrown with ${THROWN[k].with}` },
      h('input', { type: 'checkbox', checked: k === kind, 'data-sort': k, onchange: async (ev) => { const el = ev.target; if (k === kind) { el.checked = true; return; } for (const b of side.querySelectorAll('.sort-checks input')) { b.checked = b === el; b.disabled = true; } if (!(await c.sortInto(k))) draw(); } }), THROWN[k].name))),
      h('p', { class: 'muted' }, `Thrown with ${sort.with}. ${games ? 'It is one of the game’s own, which stays as it is: ticking another makes a copy of your own that is that.' : 'It is one of these at a time. Ticking another gives it a new number, as the number says what throws it.'}`));
  }
  function rechargePanel() {
    if (sort.cover) return h('p', { class: 'muted' }, `It is only how the ${sort.cover} they throw look: it is never used up, so there is nothing to recharge.`);
    const now = recharges(rec.id, info);
    return h('div', { class: 'form-group' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: now, 'data-key': 'rechargeable', onchange: (ev) => { setRecharges(rec.id, info, ev.target.checked); did(); } }), 'Rechargeable'),
      h('p', { class: 'muted' }, `${now ? 'On: a stack that runs out stays in the inventory, and any shop fills it up again.' : 'Off: a stack that runs out is gone, and shops can’t fill it up.'} ${staysApart(rec.id, info) ? 'Two stacks never merge into one, on or off.' : 'Stacks of the game’s own arrows merge, as they always did.'}`),
      now ? pricePanel() : null);
  }
  /** What a shop asks to fill it up: for the whole stack, or each; they are one value, and go together. */
  function pricePanel() {
    const most = Number(info.slotMax) || 1, whole = fullPrice(info), n = (v) => Number(v).toLocaleString('en');
    const field = (key, label, hint, value, take, step) => h('label', { class: 'field', title: hint }, h('span', null, label), h('input', { type: 'number', min: 0, max: 2000000000, step, 'data-key': key, value, onchange: (ev) => { const v = Number(ev.target.value); if (ev.target.value !== '' && v > 0) take(v); did(); draw(); } }), h('span', { class: 'muted' }, 'mesos'));
    return [h('div', { class: 'fields' },
      field('fullPrice', 'Recharge price', `What a shop asks to fill an empty stack of ${n(most)}`, whole, (v) => { info.unitPrice = unitFor(info, v); if (Math.abs(fullPrice(info) - v) >= 1) toast(`The nearest the game can count is ${n(fullPrice(info))} mesos.`); }, 1),
      field('unitPrice', 'That is, each', 'The same price for one of them. The game counts it in 1/32 of a meso', unitPrice(info), (v) => { info.unitPrice = v; }, 'any')),
    h('p', { class: 'muted' }, `A shop asks ${n(whole)} mesos to fill an empty stack of ${n(most)}, and ${n(Math.ceil(unitPrice(info) * Math.ceil(most / 2)))} for half of one: players pay for what is missing.`)];
  }
  function draw() {
    const at = side.scrollTop, best = framesOf(t.bullet)[part === 'bullet' && frame !== null ? frame : 0];
    fill(side, file, h('h3', null, sort.name), h('h4', null, 'What it is'), sortPanel(), h('h4', null, 'Its name'), c.wordsPanel(), h('h4', null, 'How it looks'), lookPanel(),
      h('h4', null, 'Whether it can be recharged'), rechargePanel(),
      sort.cover ? null : [h('h4', null, 'What it does'), h('div', { class: 'fields' }, num(info, 'incPAD', 'Attack', 'Weapon attack it adds to whoever throws it'), num(info, 'reqLevel', 'From level', 'Nobody below it can throw it'), num(info, 'slotMax', 'Most in one slot', 'How many a stack holds', '', 100, 1, 30000), num(info, 'price', 'Sells for', recharges(rec.id, info) ? 'What a shop gives for the stack, besides what is left in it' : 'What a shop gives for one'))],
      check(info, 'tradeBlock', 'It can’t be traded'), check(info, 'notSale', 'It can’t be sold'),
      h('h4', null, 'Its icon'), h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, isPic(info.icon) ? h('img', { alt: 'Its icon', src: c.picSrc(info.icon) }) : h('span', { class: 'muted' }, 'none')), h('div', { class: 'side-buttons' },
        h('button', { type: 'button', onclick: async () => { const p = await c.pickPicture(); if (p) try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(pictureUrl('item', p.name, p.at)), folderOf(rec))); did(); } catch (err) { toast(err.message, true); } } }, 'Use a picture...'),
        h('button', { type: 'button', disabled: !best, onclick: async () => { try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(c.picSrc(best)), folderOf(rec))); did(); } catch (err) { toast(err.message, true); } } }, 'Make it from the picture'),
        isPic(info.icon) ? h('button', { type: 'button', onclick: async () => { await c.paintDialog(info.icon); draw(); } }, 'Draw...') : null)),
      sort.cover ? h('p', { class: 'muted' }, `Players have it on the Cash tab: with it there, the ${sort.cover} they throw look like this.`) : h('p', { class: 'muted' }, 'Players have it on the Use tab. The first one there that fits the weapon is thrown.'),
      sellPanel(c, sort.cover ? { shop: 'cat=2&sub=8', price: 4800, what: sort.name.toLowerCase(), tab: 'Equip' } : { shop: null, what: sort.name.toLowerCase(), npc: recharges(rec.id, info) ? [10000, 1] : [10, 100], count: recharges(rec.id, info) ? 1 : 100 }));
    side.scrollTop = at;
  }
  draw();
  return { el: h('div', { class: 'chair-view' }, stage.el, side), gif: stage.gif, stop: stage.stop };
}

// ---------------------------------------------------------------- a new one
const HINTS = { star: 'For claws. It can be recharged.', arrow: 'It is used up.', bolt: 'It is used up.', bullet: 'For guns. It can be recharged.', fire: 'What Flamethrower shoots.', ice: 'What Ice Splitter shoots.', starcover: 'Sold in the Cash Shop: how all their stars look.', arrowcover: 'The same for bows and crossbows.', bulletcover: 'The same for guns.' };
const START = { star: { price: 1, slotMax: 500, unitPrice: 0.3, incPAD: 15, reqLevel: 10 }, arrow: { price: 1, slotMax: 2000 }, bolt: { price: 1, slotMax: 2000 }, bullet: { price: 1, slotMax: 800, unitPrice: 0.3, incPAD: 10, reqLevel: 10 }, fire: { price: 1, slotMax: 800, unitPrice: 0.5, incPAD: 16, reqLevel: 70 }, ice: { price: 1, slotMax: 800, unitPrice: 0.5, incPAD: 16, reqLevel: 70 } };
export function newThrowable(like = null) {
  let kind = like ? thrownKind(like.id) : 'star', way = like ? 'copy' : 'pics', pics = [], source = like, right = false, asked = 0;
  return dialog('A new throwable', (close) => {
    const name = h('input', { type: 'text', required: true, maxLength: 40, value: like?.name || '', placeholder: 'Snowflake Star' }), id = h('input', { type: 'number', required: true });
    const note = h('p', { class: 'error', role: 'alert' }), box = h('div', { class: 'form-group' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make it'), free = h('p', { class: 'muted' });
    const sorts = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it is' }, Object.entries(THROWN).map(([k, s]) => h('button', { type: 'button', role: 'radio', 'data-sort': k, onclick: () => { kind = k; number(); draw(); } }, h('strong', null, s.name), h('span', null, HINTS[k]))));
    const WAYS = { pics: ['From pictures', 'One is enough. Several are its frames, in the order of their names.'], copy: ['A copy', 'Of one of the game’s, an imported one or yours, to change as you like.'], none: ['Empty', 'Add its picture afterwards, or draw it.'] };
    const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it starts as' }, Object.entries(WAYS).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'data-way': k, onclick: () => { way = k; draw(); } }, h('strong', null, title), h('span', null, hint))));
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
    const take = async (files) => { note.textContent = ''; try { pics = await bringIn(files, folderOf({ words: { name: name.value.trim() }, id: Number(id.value) }), 'item'); draw(); } catch (e) { note.textContent = `That can’t be brought in: ${e.message}.`; } };
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } });
    async function number() {
      const mine = ++asked, [lo, hi] = THROWN[kind].own;
      free.textContent = `Take ${lo} to ${hi} for ${THROWN[kind].name.toLowerCase()}s of your own: the number is a free one already.`;
      try { const r = await api(`/free/${kind}`); if (mine === asked) id.value = r.id; } catch (e) { if (mine === asked) note.textContent = e.message; }
    }
    function draw() {
      for (const [row, key, now] of [[sorts, 'sort', kind], [cards, 'way', way]]) for (const b of row.children) { const o = b.dataset[key] === now; b.classList.toggle('on', o); b.setAttribute('aria-checked', o); }
      if (way === 'pics') {
        fill(drop, pics.length ? h('div', { class: 'nb-thumbs' }, pics.slice(0, 12).map((p) => h('img', { alt: p.name, src: pictureUrl('item', p.name, p.at) }))) : h('p', { class: 'muted' }, 'Drop its picture here. It is made as small as the game’s are.'), h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('item', { many: true }); if (l?.length) { pics = l; draw(); } } }, 'From your pictures...')));
        fill(box, file, drop, THROWN[kind].spins ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: right, onchange: (e) => { right = e.target.checked; } }), 'It points right in the picture'));
      } else if (way === 'copy') fill(box, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList('A copy of which?', async (q) => (await api(`/c/item?only=throwables&q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
        if (r) { source = { id: r.id, name: r.label }; if (!name.value.trim()) name.value = r.label; kind = thrownKind(r.id); number(); draw(); }
      } }, source ? `${source.id} ${source.name || ''}` : 'Which one...')));
      else fill(box);
    }
    draw(); number();
    return h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim(), sort = THROWN[kind];
      if (!called) { note.textContent = 'Give it a name.'; return; }
      if (thrownKind(n) !== kind) { note.textContent = `The number of a ${sort.name.toLowerCase()} is from ${sort.own[0]} to ${sort.own[1]}.`; return; }
      if (way === 'pics' && !pics.length) { note.textContent = 'Bring in a picture of it first, or start empty.'; return; }
      if (way === 'copy' && !source) { note.textContent = 'Say which one it is a copy of.'; return; }
      go.disabled = true;
      try {
        const st = await api(`/c/item/${n}/state`);
        if (st.assets || st.draft || st.live) throw new Error(`Item ${n} is there already. Take a free number.`);
        const fresh = sort.cover ? { cash: 1 } : { ...START[kind] }, rec = { id: n, kind: 'item', tree: { info: fresh }, words: { name: called, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } };
        if (way === 'copy') {
          const src = await api(`/c/item/${source.id}`), was = thrownKind(source.id), { icon, iconRaw } = src.tree.info || {};
          rec.words = { ...src.words, name: called }; rec.tree = src.tree; plainEffect(rec.tree);
          if (was !== kind) rec.tree.info = { ...fresh, ...(icon ? { icon } : {}), ...(iconRaw ? { iconRaw } : {}) };
        } else if (way === 'pics') {
          let all = await canvasesOf(pics);
          if (right && !sort.spins) all = all.map((a) => { const m = canvasOf(a.width, a.height), g = m.getContext('2d'); g.translate(a.width, 0); g.scale(-1, 1); g.drawImage(a, 0, 0); return m; });
          rec.tree.bullet = await flying(all, { side: SIDE[kind], base: `${n}-bullet`, folder: folderOf(rec) });
          if (sort.spins && pics.length === 1) rec.tree.bullet.rotatePeriod = 300;
          Object.assign(rec.tree.info, await iconFrom(n, all[0], folderOf(rec)));
        }
        close(rec);
      } catch (err) { note.textContent = err.message; go.disabled = false; }
    } }, h('div', { class: 'pet-new-top' }, h('label', null, 'Its name', name), h('label', null, 'Number', id)), sorts, cards, box, note, free, h('div', { class: 'dialog-foot' }, go));
  }, { wide: true });
}
