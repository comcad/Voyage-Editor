/**
 * Chairs, on the Items tab: the chair with somebody on it, to put its pictures where they go (chairStage), all there
 * is to set beside it (chairEditor), and making a new one (newChair). A chair is an item of Item/Install/0301.img:
 *
 *   effect, effect2   its pictures, frame by frame, each layer with z (below 0: behind who sits, else in front) and
 *                     pos (1: it hangs from their head, else from their feet); each picture hangs by its origin
 *   info              recoveryHP and recoveryMP (what sitting gives back), reqLevel, price, tradeBlock, notSale; a
 *                     chair for two (3012xxx) also distanceX, distanceY, maxDiff and direction
 *
 * The game draws it by the same rules (Voyage-Client, world/field.js drawChair).
 */
import { h, fill, toast, dialog, pickFromList, pictureUrl, download } from './ui.js';
import { api } from './api.js';
import { drawParts, lookCanvases } from '../character.js';
import { gifWriter } from './gif.js';
import { shared } from './preview.js';
import { loadCanvas } from './picedit.js';
import { keepFrames, makeAnimation, trimmed } from './effects.js';
import { picturesWindow, dropped } from './pictures.js';
import { bringIn } from './petboard.js';
import { iconsOf } from './petmake.js';
import { sellPanel } from './petextras.js';
import { lookOf, model } from './playerstage.js';
import { CHAIR_OWN, isChair } from './chairs.js';

const forTwo = (id) => Math.floor(id / 1000) === 3012;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const numbered = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
const LAYERS = [['effect', 'The chair'], ['effect2', 'A second layer']], ZOOMS = [1, 2, 3, 4, 5, 6], BROW = [0, -52];
const folderOf = (rec) => (rec.words?.name || `Chair ${rec.id}`).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 40) || `Chair ${rec.id}`;
const framesOf = (t, k) => numbered(t[k]).map((f) => t[k][f]).filter(isPic), delayOf = (n) => Math.max(20, Number(n.delay) || 120);
const isFront = (n) => Number(n.z ?? 3) >= 0, onHead = (n) => Number(n.pos) === 1;
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh });

/** The icon a picture of it makes. */
export async function iconFrom(id, canvas, folder, kind = 'item') {
  const { icon, origin } = iconsOf(canvas), kept = (await keepFrames(kind, [{ canvas: icon, origin: [origin[0], icon.height] }], `${id}-icon`, folder))[0];
  delete kept.delay;
  return { icon: kept, iconRaw: structuredClone(kept) };
}
/** Pictures of yours as the frames of a layer: cut alike, standing on the floor in the middle. */
export async function framesFrom(pics, delay = 120) {
  const all = await Promise.all(pics.map((p) => loadCanvas(pictureUrl('item', p.name, p.at)))), same = all.every((a) => a.width === all[0].width && a.height === all[0].height), cut = same ? trimmed(all) : null;
  return Object.fromEntries(pics.map((p, i) => {
    const one = cut ? { w: cut.list[i].width, h: cut.list[i].height, dx: cut.dx, dy: cut.dy } : { w: p.w, h: p.h, dx: 0, dy: 0 };
    return [i, { origin: [one.dx + Math.round(one.w / 2), one.dy + one.h], _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png`, ...(pics.length > 1 ? { delay } : {}) }];
  }));
}
/** What keeps it from working, for Publish. */
export const chairProblems = (rec) => (framesOf(rec.tree, 'effect').length || framesOf(rec.tree, 'effect2').length ? [] : ['It has no picture: nobody would see a chair under whoever sits on it.']);

// ---------------------------------------------------------------- the stage
/** Somebody sitting on it; the layer picked is dragged, or nudged with the arrow keys. */
function chairStage(c, on) {
  const { assets } = shared(), cv = h('canvas', { class: 'studio-canvas', tabindex: 0, 'aria-label': 'Somebody on the chair: drag the chair to move it, the arrow keys to nudge it' }), ctx = cv.getContext('2d');
  const holder = h('div', { class: 'studio-holder pl-holder' }, cv), pics = new Map();
  let look = null, zoom = 3, right = false, running = true, alive = true, clock = 0, last = 0, drag = null, body = 0;
  const btn = (label, title, fn) => h('button', { type: 'button', title, onclick: fn }, label);
  const play = btn('Pause', 'Stop or go on', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; }), says = h('span', { class: 'muted' });
  const size = (by) => { zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))]; says.textContent = `${zoom}×`; };
  const who = h('select', { 'aria-label': 'Who sits on it', onchange: () => dress() }, [['0', 'A man'], ['1', 'A woman'], ['', 'Nobody']].map(([v, n]) => h('option', { value: v }, n)));
  const gif = btn('Download GIF', 'Save it as a GIF, as it is shown here', saveGif);
  const el = h('div', { class: 'studio-stage' }, h('div', { class: 'studio-bar' }, who, play, btn('Turn', 'Face the other way', () => { right = !right; }), h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size(-1)), says, btn('+', 'Larger', () => size(1))), holder,
    h('div', { class: 'studio-hint' }, 'Drag the chair to where it belongs under them. The arrow keys move it by one, with Shift by five.'));
  size(0);
  new ResizeObserver(() => { cv.width = Math.max(50, holder.clientWidth); cv.height = Math.max(50, holder.clientHeight); }).observe(holder);
  async function dress() {
    const mine = ++body, g = who.value;
    if (g === '') { look = null; return; }
    try { const l = await lookOf({ ...model, gender: Number(g), ...(g === '1' && !model.gender ? { face: 21000, hair: 31000 } : {}) }); await assets.preload(lookCanvases(l, ['sit'])); if (mine === body) look = l; } catch (e) { toast(e.message, true); }
  }
  dress();
  const parts = () => (look?.has('sit') ? look.compose('sit', 0, null) : []), brow = () => { const p = parts(); return p.brow || BROW; };
  /** A picture, once it has come in. */
  function img(node) {
    const url = c.picSrc(node);
    if (!pics.has(url)) { const i = new Image(); i.src = url; pics.set(url, i); }
    const i = pics.get(url);
    return i.complete && i.naturalWidth ? i : null;
  }
  /** Whether every picture of it is in (or never will be), and who sits on it: until then what was there stays, so that nothing flashes. */
  const ready = () => (who.value === '' || !!look) && LAYERS.flatMap(([k]) => framesOf(c.rec.tree, k)).map((n) => !!img(n) || pics.get(c.picSrc(n)).complete).every(Boolean);
  const at = (list, ms) => { let t = ms % (list.reduce((n, f) => n + delayOf(f), 0) || 1); for (const f of list) { if (t < delayOf(f)) return f; t -= delayOf(f); } return list[0]; };
  /** The picture of a layer that shows now, and where: { node, x, y } from the feet, facing left. */
  function shown(k, ms = clock) {
    const list = framesOf(c.rec.tree, k);
    if (!list.length) return null;
    const node = k === on.layer() && on.frame() !== null ? list[Math.min(on.frame(), list.length - 1)] : at(list, ms), n = c.rec.tree[k], b = onHead(n) ? brow() : [0, 0], o = node.origin || [0, 0];
    return { node, x: b[0] - o[0], y: b[1] - o[1], front: isFront(n), fixed: !!Number(n.fixed) };
  }
  function paint(g, x, y, k, ms, plain) {
    const layers = LAYERS.map(([key]) => [key, shown(key, ms)]).filter(([, s]) => s);
    g.setTransform(k, 0, 0, k, x, y); g.imageSmoothingEnabled = false;
    const put = (front) => { for (const [, s] of layers) { const i = s.front === front && img(s.node); if (!i) continue; g.save(); if (right && !s.fixed) g.scale(-1, 1); g.drawImage(i, s.x, s.y); g.restore(); } };
    if (!plain) { g.strokeStyle = 'rgba(128,128,128,0.4)'; g.lineWidth = 1 / k; g.beginPath(); g.moveTo(-90, 0.5); g.lineTo(90, 0.5); g.stroke(); }
    put(false);
    if (look) drawParts(g, assets, parts(), 0, 0, right, 1, false);
    put(true);
    const s = !plain && layers.find(([key]) => key === on.layer())?.[1];
    if (s) { g.save(); if (right && !s.fixed) g.scale(-1, 1); g.strokeStyle = 'rgba(31,102,189,0.8)'; g.lineWidth = 1 / k; g.strokeRect(s.x - 0.5 / k, s.y - 0.5 / k, s.node._w + 1 / k, s.node._h + 1 / k); g.restore(); }
  }
  const feet = () => [Math.round(cv.width / 2), Math.round(cv.height * 0.72)];
  function tick(now) {
    if (!alive) return;
    if (el.isConnected && !document.hidden) {
      const all = ready();
      if (running && !drag && all) clock += Math.min(250, now - (last || now));
      last = now;
      if (all) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); paint(ctx, ...feet(), zoom, clock, false); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = cv.getBoundingClientRect(), [fx, fy] = feet(), x = ((e.clientX - r.left - fx) / zoom) * (right ? -1 : 1), y = (e.clientY - r.top - fy) / zoom;
    const hit = (k) => { const s = shown(k); return s && x >= s.x && y >= s.y && x < s.x + s.node._w && y < s.y + s.node._h; };
    if (!hit(on.layer())) { const other = LAYERS.map((l) => l[0]).find(hit); if (!other) return; on.pick(other); }
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true });
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = Math.round((e.clientX - drag.x) / zoom) * (right ? -1 : 1), dy = Math.round((e.clientY - drag.y) / zoom);
    if (dx !== drag.dx || dy !== drag.dy) { on.move(dx - drag.dx, dy - drag.dy); drag.dx = dx; drag.dy = dy; }
  });
  const drop = () => { if (drag) { drag = null; on.moved(); } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by) return;
    e.preventDefault(); const n = e.shiftKey ? 5 : 1; on.move(by[0] * n * (right ? -1 : 1), by[1] * n); on.moved();
  });
  async function saveGif() {
    const lists = LAYERS.map(([k]) => framesOf(c.rec.tree, k)).filter((l) => l.length);
    if (!lists.length) { toast('It has no pictures yet.', true); return; }
    gif.disabled = true;
    try {
      await Promise.all(lists.flat().map((n) => loadCanvas(c.picSrc(n)).then(() => { img(n); })));
      await new Promise((r) => { setTimeout(r, 60); });
      let [l, t, r, b] = [-45, -85, 45, 6];
      for (const [k] of LAYERS) for (const n of framesOf(c.rec.tree, k)) { const o = n.origin || [0, 0], w = onHead(c.rec.tree[k]) ? brow() : [0, 0], x0 = w[0] - o[0], y0 = w[1] - o[1]; l = Math.min(l, x0, -x0 - n._w); r = Math.max(r, x0 + n._w, -x0); t = Math.min(t, y0); b = Math.max(b, y0 + n._h); }
      const w = Math.ceil(r - l) + 8, hh = Math.ceil(b - t) + 8, total = Math.max(...lists.map((x) => x.reduce((n, f) => n + delayOf(f), 0))), marks = new Set([0]);
      for (const x of lists) for (let ms = 0; ms < total;) for (const f of x) { ms += delayOf(f); if (ms < total) marks.add(ms); }
      const g = canvasOf(w, hh).getContext('2d', { willReadFrequently: true }), out = gifWriter(w, hh, w > 300 ? 1 : 2), list = [...marks].sort((a, z) => a - z).slice(0, 200), was = on.frame();
      on.hold(null);
      list.forEach((ms, i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); paint(g, 4 - Math.floor(l), 4 - Math.floor(t), 1, ms, true); out.add(g.getImageData(0, 0, w, hh).data, (list[i + 1] ?? Math.max(total, 200)) - ms); });
      on.hold(was);
      download(out.done(), `${folderOf(c.rec)}.gif`);
    } catch (e) { toast(`The GIF could not be made: ${e.message}`, true); }
    gif.disabled = false;
  }
  return { el, gif, stop() { alive = false; }, brow, forget: () => pics.clear() };
}

// ---------------------------------------------------------------- the editor
/** The chair open, large, with everything about it beside it. `c`: what things.js gives (forMade). */
export function chairEditor(c) {
  const { rec } = c, t = rec.tree, info = (t.info ??= {});
  let layer = framesOf(t, 'effect').length || !framesOf(t, 'effect2').length ? 'effect' : 'effect2', frame = null;
  const side = h('aside', { class: 'studio-side chair-side' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
  const chosen = () => (frame === null ? framesOf(t, layer) : [framesOf(t, layer)[frame]].filter(Boolean));
  const stage = chairStage(c, { layer: () => layer, frame: () => frame, pick: (k) => { layer = k; frame = null; draw(); }, hold: (f) => { frame = f; },
    move(dx, dy) { for (const n of chosen()) n.origin = [(n.origin?.[0] || 0) - dx, (n.origin?.[1] || 0) - dy]; }, moved() { c.touch(); draw(); } });
  const did = () => { c.touch(); draw(); };
  /** Gives the layer picked these frames; what it was set to stays. */
  function give(frames) {
    const was = isObj(t[layer]) ? t[layer] : {}, set = Object.fromEntries(['z', 'pos', 'fixed'].filter((k) => was[k] !== undefined).map((k) => [k, was[k]]));
    if (Number(set.pos) === 1) for (const f of Object.values(frames)) f.origin = [f.origin[0] + stage.brow()[0], f.origin[1] + stage.brow()[1]];
    t[layer] = { ...frames, z: layer === 'effect' ? -1 : 1, ...set }; frame = null; did();
  }
  async function take(files) { try { if (files.length) give(await framesFrom(await bringIn(files, folderOf(rec), 'item'))); } catch (e) { toast(`That can’t be brought in: ${e.message}.`, true); } }
  async function fromPictures() { const l = await picturesWindow('item', { many: true }); if (l?.length) try { give(await framesFrom(l)); } catch (e) { toast(e.message, true); } }
  async function animate() {
    const made = await makeAnimation({ slot: 'chair', id: rec.id, folder: folderOf(rec), kind: 'item', alive: true, title: 'A chair', where: 'It stands on the floor, under whoever sits on it.', motion: 'breathe', ms: 1200, backdrop: () => {} });
    if (made) give(made);
  }
  const num = (node, k, label, hint, unit = '') => h('label', { class: 'field', title: hint || null }, h('span', null, label), h('input', { type: 'number', value: node[k] ?? '', placeholder: '0', onchange: (e) => { const n = Math.round(Number(e.target.value)); if (e.target.value === '') delete node[k]; else if (Number.isFinite(n)) node[k] = n; did(); } }), unit ? h('span', { class: 'muted' }, unit) : null);
  const check = (node, k, label, hint) => h('label', { class: 'check', title: hint || null }, h('input', { type: 'checkbox', checked: !!Number(node[k]), onchange: (e) => { if (e.target.checked) node[k] = 1; else delete node[k]; did(); } }), label);
  const seg = (items, now, pick, label) => h('div', { class: 'segmented', role: 'group', 'aria-label': label }, items.map(([k, name, title]) => h('button', { type: 'button', title: title || null, class: k === now ? 'on' : null, 'aria-pressed': k === now, onclick: () => pick(k) }, name)));
  /** Hangs the layer from the head or the feet, without moving what is seen. */
  function hang(head) {
    const n = t[layer];
    if (onHead(n) === head) return;
    const [bx, by] = stage.brow(), s = head ? 1 : -1;
    for (const f of framesOf(t, layer)) f.origin = [(f.origin?.[0] || 0) + s * bx, (f.origin?.[1] || 0) + s * by];
    if (head) n.pos = 1; else delete n.pos;
    did();
  }
  function layerPanel() {
    const n = t[layer], keys = numbered(n).filter((k) => isPic(n[k])), list = framesOf(t, layer), one = frame === null ? null : list[frame];
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } },
      list.length ? h('div', { class: 'nb-thumbs' }, list.map((f, i) => h('button', { type: 'button', class: `chair-frame${i === frame ? ' on' : ''}`, title: `Picture ${i + 1}: change it alone`, 'aria-pressed': i === frame, onclick: () => { frame = i === frame ? null : i; draw(); } }, h('img', { alt: `Picture ${i + 1}`, src: c.picSrc(f) })))) : h('p', { class: 'muted' }, 'Drop its picture here, or several to have it move.'));
    const renumber = (l) => { for (const k of numbered(n)) delete n[k]; l.forEach((f, i) => { n[i] = f; }); if (Array.isArray(n._order)) delete n._order; };
    const swap = (by) => { const l = keys.map((k) => n[k]), to = frame + by; if (to < 0 || to >= l.length) return; [l[frame], l[to]] = [l[to], l[frame]]; renumber(l); frame = to; did(); };
    return h('div', { class: 'form-group' }, seg(LAYERS, layer, (k) => { layer = k; frame = null; draw(); }, 'Which layer'),
      layer === 'effect2' && !list.length ? h('p', { class: 'muted' }, 'For a chair with something in front of who sits on it too: armrests, a table, sparkles.') : null, drop,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: fromPictures }, 'From your pictures...'), h('button', { type: 'button', onclick: animate, title: 'Make one picture move, or use a GIF or a sheet of frames' }, 'Animate...'),
        list.length ? h('button', { type: 'button', onclick: () => { delete t[layer]; frame = null; did(); } }, 'Take it off') : null),
      one ? h('div', { class: 'picked' }, h('strong', null, `Picture ${frame + 1} of ${list.length}`), num(one, 'delay', 'It shows for', 'How long this picture stays', 'ms'),
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: async () => { await c.paintDialog(one); stage.forget(); draw(); } }, 'Draw...'), list.length > 1 ? [h('button', { type: 'button', disabled: !frame, onclick: () => swap(-1) }, 'Earlier'), h('button', { type: 'button', disabled: frame === list.length - 1, onclick: () => swap(1) }, 'Later')] : null,
          h('button', { type: 'button', onclick: () => { const l = keys.map((k) => n[k]); c.dropEdit(l[frame]); l.splice(frame, 1); if (l.length) renumber(l); else delete t[layer]; frame = null; did(); } }, 'Remove'))) : null,
      list.length ? [h('label', { class: 'field' }, h('span', null, 'It is'), seg([[false, 'Behind them'], [true, 'In front of them']], isFront(n), (v) => { n.z = v ? 1 : -1; did(); }, 'Behind or in front')),
        h('label', { class: 'field', title: 'Where the game measures from. Most of the game’s chairs hang from the head.' }, h('span', null, 'It hangs from'), seg([[false, 'Their feet'], [true, 'Their head']], onHead(n), hang, 'What it hangs from')),
        list.length > 1 && !one ? h('label', { class: 'field' }, h('span', null, 'Each picture shows for'), h('input', { type: 'number', min: 20, max: 60000, value: delayOf(list[0]), onchange: (e) => { const v = Math.max(20, Math.round(Number(e.target.value)) || 120); for (const f of list) f.delay = v; did(); } }), h('span', { class: 'muted' }, 'ms')) : null,
        check(n, 'fixed', 'It doesn’t turn round with them', 'For writing, which would read backwards')] : null);
  }
  function draw() {
    const at = side.scrollTop;
    fill(side, file, h('h4', null, 'Its name'), c.wordsPanel(), h('h4', null, 'Its pictures'), layerPanel(),
      h('h4', null, 'Its icon'), h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, isPic(info.icon) ? h('img', { alt: 'Its icon', src: c.picSrc(info.icon) }) : h('span', { class: 'muted' }, 'none')), h('div', { class: 'side-buttons' },
        h('button', { type: 'button', onclick: async () => { const p = await c.pickPicture(); if (p) try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(pictureUrl('item', p.name, p.at)), folderOf(rec))); did(); } catch (e) { toast(e.message, true); } } }, 'Use a picture...'),
        h('button', { type: 'button', disabled: !framesOf(t, layer).length, onclick: async () => { try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(c.picSrc(framesOf(t, layer)[frame ?? 0])), folderOf(rec))); did(); } catch (e) { toast(e.message, true); } } }, 'Make it from the chair'),
        isPic(info.icon) ? h('button', { type: 'button', onclick: async () => { await c.paintDialog(info.icon); draw(); } }, 'Draw...') : null)),
      h('h4', null, 'What it does'), h('div', { class: 'fields' }, num(info, 'recoveryHP', 'HP it gives back', 'What sitting on it gives back each time'), num(info, 'recoveryMP', 'MP it gives back', 'What sitting on it gives back each time'), num(info, 'reqLevel', 'From level'), num(info, 'price', 'An NPC pays', '', 'mesos')),
      check(info, 'tradeBlock', 'It can’t be traded'), check(info, 'notSale', 'It can’t be sold to an NPC'), check(info, 'only', 'Players can have only one'),
      forTwo(rec.id) ? [h('h4', null, 'For two people'), h('p', { class: 'muted' }, 'Two people on this chair, this far apart, share what shows between them.'), h('div', { class: 'fields' }, num(info, 'distanceX', 'Apart, across', '', 'pixels'), num(info, 'distanceY', 'Apart, up or down', '', 'pixels'), num(info, 'maxDiff', 'Give or take', '', 'pixels'))] : null,
      sellPanel(c, { shop: 'cat=4&sub=0', price: 2900, what: 'chair', tab: 'Set-up' }));
    side.scrollTop = at;
  }
  draw();
  return { el: h('div', { class: 'chair-view' }, stage.el, side), gif: stage.gif, stop: stage.stop };
}

// ---------------------------------------------------------------- a new one
export async function newChair(like = null) {
  let free = CHAIR_OWN[0], way = like ? 'copy' : 'pics', pics = [], source = like;
  try { free = (await api('/free/chair')).id; } catch (e) { toast(e.message, true); return null; }
  return dialog('A new chair', (close) => {
    const name = h('input', { type: 'text', required: true, maxLength: 40, value: like?.name || '', placeholder: 'Cloud Sofa' }), id = h('input', { type: 'number', required: true, min: 3010000, max: 3019999, value: free });
    const note = h('p', { class: 'error', role: 'alert' }), box = h('div', { class: 'form-group' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make it');
    const WAYS = { pics: ['From pictures', 'One is enough. Several are its frames, in the order of their names.'], copy: ['A copy of a chair', 'One of the game’s, an imported one or yours, to change as you like.'], none: ['Empty', 'Add its pictures afterwards.'] };
    const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it starts as' }, Object.entries(WAYS).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'data-way': k, onclick: () => { way = k; draw(); } }, h('strong', null, title), h('span', null, hint))));
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
    const take = async (files) => { note.textContent = ''; try { pics = await bringIn(files, folderOf({ words: { name: name.value.trim() }, id: Number(id.value) }), 'item'); draw(); } catch (e) { note.textContent = `That can’t be brought in: ${e.message}.`; } };
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } });
    function draw() {
      for (const b of cards.children) { const o = b.dataset.way === way; b.classList.toggle('on', o); b.setAttribute('aria-checked', o); }
      if (way === 'pics') { fill(drop, pics.length ? h('div', { class: 'nb-thumbs' }, pics.slice(0, 12).map((p) => h('img', { alt: p.name, src: pictureUrl('item', p.name, p.at) }))) : h('p', { class: 'muted' }, 'Drop its picture here, as it looks when who sits on it faces left.'), h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('item', { many: true }); if (l?.length) { pics = l; draw(); } } }, 'From your pictures...'))); fill(box, drop, file); }
      else if (way === 'copy') fill(box, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList('A copy of which chair?', async (q) => (await api(`/c/item?only=chairs&q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
        if (r) { source = { id: r.id, name: r.label }; if (!name.value.trim()) name.value = r.label; draw(); }
      } }, source ? `${source.id} ${source.name || ''}` : 'Which chair...')));
      else fill(box);
    }
    draw();
    return h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim();
      if (!called) { note.textContent = 'Give it a name.'; return; }
      if (!isChair(n)) { note.textContent = 'A chair’s number starts with 301.'; return; }
      if (way === 'pics' && !pics.length) { note.textContent = 'Bring in a picture of it first, or start empty.'; return; }
      if (way === 'copy' && !source) { note.textContent = 'Say which chair it is a copy of.'; return; }
      go.disabled = true;
      try {
        const st = await api(`/c/item/${n}/state`);
        if (st.assets || st.draft || st.live) throw new Error(`Chair ${n} is there already. Take a free number.`);
        const rec = { id: n, kind: 'item', tree: { info: { price: 1, slotMax: 1, recoveryHP: 50 } }, words: { name: called, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } };
        if (way === 'copy') { const src = await api(`/c/item/${source.id}`); rec.tree = src.tree; rec.words = { ...src.words, name: called }; rec.layout = src.layout || {}; }
        else if (way === 'pics') { rec.tree.effect = { ...(await framesFrom(pics)), z: -1 }; Object.assign(rec.tree.info, await iconFrom(n, await loadCanvas(pictureUrl('item', pics[0].name, pics[0].at)), folderOf(rec))); }
        close(rec);
      } catch (err) { note.textContent = err.message; go.disabled = false; }
    } }, h('div', { class: 'pet-new-top' }, h('label', null, 'Its name', name), h('label', null, 'Number', id)), cards, box, note,
    h('p', { class: 'muted' }, `Take ${CHAIR_OWN[0]} to ${CHAIR_OWN[1]} for chairs of your own: the number is a free one already. One for two people starts with 3012.`), h('div', { class: 'dialog-foot' }, go));
  }, { wide: true });
}
