/**
 * Mounts and saddles, on the Items tab: somebody riding the mount, to put it and its rider where they go (mountStage), all
 * there is to set beside it (mountEditor), and making a new one (newMount). What a mount is made of: mounts.js.
 *
 * The rider sits with their navel on the frame's navel, and every part of the mount and of the saddle is in front of or
 * behind them by its layer (Base/zmap). The game draws it by the same rules (Voyage-Client, characters/character.js).
 */
import { h, fill, toast, dialog, pickFromList, pictureUrl, download, savedElsewhere } from './ui.js';
import { api } from './api.js';
import { composeMounted, drawParts, lookCanvases } from '../character.js';
import { gifWriter } from './gif.js';
import { shared } from './preview.js';
import { loadCanvas } from './picedit.js';
import { LIVELY, keepFrames, lively, makeAnimation, trimmed } from './effects.js';
import { picturesWindow, dropped } from './pictures.js';
import { bringIn } from './petboard.js';
import { sellPanel } from './petextras.js';
import { lookOf, model } from './playerstage.js';
import { iconFrom } from './chair.js';
import { MOUNT_OWN, MOUNT_POSES, SADDLE_OWN, TWINS, climbs, delayIn, drawnOn, framesIn, isMount, isSaddle, numbered, partsIn, posesOf, putOnMount, riddenWith, sameAs, takeOffMount, untangle } from './mounts.js';

const ZOOMS = [1, 2, 3, 4, 5, 6], NOBODY = { compose: () => Object.assign([], { navel: [0, 0] }) };
const isPic = (v) => !!v && typeof v === 'object' && typeof v._canvas === 'string', label = (p) => MOUNT_POSES[p] || p;
const folderOf = (rec) => (rec.words?.name || `Mount ${rec.id}`).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 40) || `Mount ${rec.id}`;
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh });
/** The layers a part can be in, in words, for the front and for climbing (seen from behind). */
const LAYERS = { tamingMobFront: 'In front of all', saddleFront: 'In front, over the mount', tamingMobMid: 'In front of the rider', saddleMid: 'In front of the rider, under the mount', saddleRear: 'Behind the rider', tamingMobRear: 'Behind all', backTamingMobFront: 'Climbing: behind the rider', backSaddle: 'Climbing: behind, over the mount', backTamingMobMid: 'Climbing: behind all', backSaddleFront: 'Climbing: in front of all' };
/** What each animation starts as when it is made of one picture: the motion, how long it takes, its frames, and the one it keeps (when one is enough). */
const MOVES = { stand1: ['breathe', 1200, 6], walk1: ['waddle', 600, 6], jump: ['stretch', 400, 2, 1], prone: ['still', 500, 1], tired: ['breathe', 1800, 6], ladder: ['swing', 800, 4], fly: ['float', 900, 6] };
let stats = null;
/** How fast each of the game's kinds of mount goes: [[number, { speed, jump }]]. */
const kindsOfRide = () => (stats ??= Promise.all([1, 2, 3, 4, 5, 6, 7].map((n) => fetch(`/assets/TamingMob/000${n}.img.json`).then((r) => (r.ok ? r.json() : null)).then((t) => [n, t?.info], () => [n, null]))).then((l) => l.filter(([, i]) => i)));
const gear = () => api('/mount-gear');
const sheetOf = (acts) => Object.fromEntries(posesOf(acts).map((p) => [p, framesIn(acts, p)]));

// ---------------------------------------------------------------- pictures made into its frames
/** A frame of the mount: its picture, with where the rider's navel goes. */
function mountFrame(n, pose, navel) {
  const { delay, ...p } = n;
  return { 0: { ...p, map: { navel: [...navel] }, z: climbs(pose) ? 'backTamingMobMid' : 'tamingMobMid', lt: [-p.origin[0], -p.origin[1]], rb: [p._w - p.origin[0], p._h - p.origin[1]] }, delay: delay || 150 };
}
/** Pictures of yours, cut alike, standing on the floor in the middle: [{ origin, _w, _h, _canvas, delay }]. */
async function standing(pics, delay = 150) {
  const all = await Promise.all(pics.map((p) => loadCanvas(pictureUrl('equip', p.name, p.at)))), same = all.every((a) => a.width === all[0].width && a.height === all[0].height), cut = same ? trimmed(all) : null;
  return pics.map((p, i) => { const o = cut ? { w: cut.list[i].width, h: cut.list[i].height, dx: cut.dx, dy: cut.dy } : { w: p.w, h: p.h, dx: 0, dy: 0 }; return { origin: [o.dx + Math.round(o.w / 2), o.dy + o.h], _w: p.w, _h: p.h, _canvas: `_custom/equips/${p.name}.png`, delay }; });
}
/** Where who rides it sits to begin with: on top of it, their legs behind it, as on the game's. */
const seatOn = (hh) => [0, -Math.round(hh)];
/** A whole mount from one still picture: it breathes, walks, jumps, swims..., and who rides it goes along with every frame. */
async function mountFromPicture(rec, pic, tall, said) {
  const cut = trimmed([await loadCanvas(pictureUrl('equip', pic.name, pic.at))]).list[0], size = tall ? tall / cut.height : 1, hh = cut.height * size, seat = seatOn(hh), folder = folderOf(rec);
  Object.assign(rec.tree.info, await iconFrom(rec.id, cut, folder, 'equip'));
  for (const [pose, [motion, ms, n, keep]] of Object.entries(MOVES)) {
    said(label(pose));
    const { list, at } = lively(cut, motion, n, 1, size, 1), pick = keep === undefined ? list.map((_, i) => i) : [keep], out = trimmed(pick.map((i) => list[i]));
    const kept = await keepFrames('equip', out.list.map((canvas) => ({ canvas, origin: [at[0] - out.dx, at[1] - out.dy], delay: Math.round(ms / n) })), `${rec.id}-${pose}`, folder);
    rec.tree[pose] = Object.fromEntries(pick.map((i, k) => {
      const m = LIVELY[motion].at(i / n), a = m.a || 0, x = seat[0] * (m.w ?? 1), y = seat[1] * (m.h ?? 1);
      return [k, mountFrame(kept[k], pose, [Math.round(x * Math.cos(a) - y * Math.sin(a) + (m.x || 0) * hh), Math.round(x * Math.sin(a) + y * Math.cos(a) + (m.y || 0) * hh)])];
    }));
  }
  for (const [p, of] of Object.entries(TWINS)) rec.tree[p] = { _uol: of };
}
/** A picture (or several, in turn) as the saddle in these animations of a mount: it goes where the rider goes. */
function saddleActs(nodes, mount, poses) {
  const all = {};
  for (const pose of poses) all[pose] = Object.fromEntries(framesIn(mount, pose).map((_, i) => { const n = nodes[i % nodes.length]; return [i, { 0: { origin: [Math.round(n._w / 2), Math.round(n._h / 2) - 8], map: { navel: [0, 0] }, z: climbs(pose) ? 'backSaddle' : 'saddleFront', _w: n._w, _h: n._h, _canvas: n._canvas } }]; }));
  return all;
}

// ---------------------------------------------------------------- the stage
/** Somebody riding it. `on`: what is picked, and what a drag does. */
function mountStage(c, on) {
  const { assets } = shared(), saddle = isSaddle(c.rec.id), cv = h('canvas', { class: 'studio-canvas', tabindex: 0, 'aria-label': 'Somebody on the mount: drag to move what is picked beside it, the arrow keys nudge it' }), ctx = cv.getContext('2d');
  const holder = h('div', { class: 'studio-holder pl-holder' }, cv), pics = new Map();
  let look = null, zoom = 2, right = false, running = true, alive = true, clock = 0, last = 0, drag = null, body = 0;
  const btn = (name, title, fn) => h('button', { type: 'button', title, onclick: fn }, name);
  const play = btn('Pause', 'Stop or go on', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; }), says = h('span', { class: 'muted' });
  const size = (by) => { zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))]; says.textContent = `${zoom}×`; };
  const who = h('select', { 'aria-label': 'Who rides it', onchange: () => dress() }, [['0', 'A man'], ['1', 'A woman'], ['', 'Nobody']].map(([v, n]) => h('option', { value: v }, n)));
  const gif = btn('Download GIF', 'Save the animation shown as a GIF', saveGif), hint = h('div', { class: 'studio-hint' });
  const el = h('div', { class: 'studio-stage' }, h('div', { class: 'studio-bar' }, who, play, btn('Turn', 'Face the other way', () => { right = !right; }), h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size(-1)), says, btn('+', 'Larger', () => size(1))), holder, hint);
  size(0);
  new ResizeObserver(() => { cv.width = Math.max(50, holder.clientWidth); cv.height = Math.max(50, holder.clientHeight); }).observe(holder);
  async function dress() {
    const mine = ++body, g = who.value;
    if (g === '') { look = null; return; }
    try { const l = await lookOf({ ...model, gender: Number(g), ...(g === '1' && !model.gender ? { face: 21000, hair: 31000 } : {}) }); await assets.preload(lookCanvases(l, ['sit', 'rope'])); if (mine === body) look = l; } catch (e) { toast(e.message, true); }
  }
  dress();
  /** A picture, once it has come in. */
  function img(node) {
    const url = c.picSrc(node);
    if (!pics.has(url)) { const i = new Image(); i.src = url; pics.set(url, i); }
    const i = pics.get(url);
    return i.complete && i.naturalWidth ? i : null;
  }
  /** Whether a picture has come in, or never will. */
  const come = (node) => !!img(node) || pics.get(c.picSrc(node)).complete;
  const mountFrames = () => framesIn(on.mount(), on.pose()), total = () => mountFrames().reduce((n, f) => n + delayIn(f), 0) || 1;
  const startOf = (i) => mountFrames().slice(0, i).reduce((n, f) => n + delayIn(f), 0);
  /** All that is drawn at a moment, in order: [{ node, x, y, own (of the mount or the saddle: 'mount' | 'saddle') }]. */
  function parts(ms) {
    const list = mountFrames(), pose = on.pose();
    if (!list.length) return [];
    const worn = framesIn(on.saddle(), pose), id = on.mountId(), of = new Map();
    list.forEach((f) => partsIn(f).forEach((k) => of.set(f[k], 'mount'))); worn.forEach((f) => partsIn(f).forEach((k) => of.set(f[k], 'saddle')));
    // (under both names: one of the game's that a skill calls has animations it never shows)
    const out = composeMounted(look || NOBODY, { [pose]: list, stand1: list }, 1900000 + (id % 10000), pose, null, ms, false, [{ [1900000 + (id % 10000)]: { [pose]: worn, stand1: worn } }]);
    for (const p of out) p.own = of.get(p.node);
    return out;
  }
  const now = (ms = clock) => parts(on.frame() === null ? ms % total() : startOf(on.frame()));
  const target = saddle ? 'saddle' : 'mount';
  /** Whether all the pictures of the animation shown are in, who rides it and the saddle too: until then what was there stays, so that nothing flashes. */
  function whole() {
    if (!on.settled() || (who.value !== '' && !look)) return false;
    let all = true;
    for (const f of [...mountFrames(), ...framesIn(on.saddle(), on.pose())]) for (const k of partsIn(f)) if (!come(f[k])) all = false;
    return all;
  }
  function paint(g, x, y, k, list, plain) {
    g.setTransform(k, 0, 0, k, x, y); g.imageSmoothingEnabled = false;
    if (!plain) { g.strokeStyle = 'rgba(128,128,128,0.4)'; g.lineWidth = 1 / k; g.beginPath(); g.moveTo(-140, 0.5); g.lineTo(140, 0.5); g.stroke(); }
    const one = on.partNode();
    g.save(); if (right) g.scale(-1, 1);
    for (const p of list) if (p.own) { const i = img(p.node); if (i) g.drawImage(i, p.x, p.y); } else drawParts(g, assets, [p], 0, 0, false, 1, false);
    if (!plain && on.what() === 'mount') { g.strokeStyle = 'rgba(31,102,189,0.8)'; g.lineWidth = 1 / k; for (const p of list) if (p.own === target && (!one || p.node === one)) g.strokeRect(p.x - 0.5 / k, p.y - 0.5 / k, p.node._w + 1 / k, p.node._h + 1 / k); }
    if (!plain && on.what() === 'rider' && list.navel) { const [nx, ny] = list.navel; g.strokeStyle = 'rgba(31,102,189,0.9)'; g.lineWidth = 1.5 / k; g.beginPath(); g.moveTo(nx - 6, ny); g.lineTo(nx + 6, ny); g.moveTo(nx, ny - 6); g.lineTo(nx, ny + 6); g.stroke(); }
    g.restore();
  }
  const feet = () => [Math.round(cv.width / 2), Math.round(cv.height * 0.78)];
  function tick(t) {
    if (!alive) return;
    if (el.isConnected && !document.hidden) {
      if (running && !drag && whole()) clock += Math.min(250, t - (last || t));
      last = t;
      if (whole()) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); paint(ctx, ...feet(), zoom, now(), false); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  cv.addEventListener('pointerdown', (e) => { if (e.button === 0) { drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true }); } });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = Math.round((e.clientX - drag.x) / zoom) * (right ? -1 : 1), dy = Math.round((e.clientY - drag.y) / zoom);
    if (dx !== drag.dx || dy !== drag.dy) { on.move(dx - drag.dx, dy - drag.dy); drag.dx = dx; drag.dy = dy; drag.did = true; }
  });
  const drop = () => { if (drag) { const did = drag.did; drag = null; if (did) on.moved(); } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by) return;
    e.preventDefault(); const n = e.shiftKey ? 5 : 1; on.move(by[0] * n * (right ? -1 : 1), by[1] * n); on.moved();
  });
  async function saveGif() {
    const list = mountFrames();
    if (!list.length) { toast('This animation has no pictures yet.', true); return; }
    gif.disabled = true;
    try {
      const at = list.map((_, i) => parts(startOf(i))), mine = at.flatMap((l) => l.filter((p) => p.own));
      await Promise.all(mine.map((p) => loadCanvas(c.picSrc(p.node)).then(() => { img(p.node); })));
      await new Promise((r) => { setTimeout(r, 80); });
      let [l, t, r, b] = [-20, -40, 20, 4];
      for (const p of at.flat()) { const w = p.node._w || 0, hh = p.node._h || 0; l = Math.min(l, p.x, -p.x - w); r = Math.max(r, p.x + w, -p.x); t = Math.min(t, p.y); b = Math.max(b, p.y + hh); }
      const w = Math.ceil(r - l) + 8, hh = Math.ceil(b - t) + 8, g = canvasOf(w, hh).getContext('2d', { willReadFrequently: true }), out = gifWriter(w, hh, w > 300 ? 1 : 2);
      at.forEach((p, i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); paint(g, 4 - Math.floor(l), 4 - Math.floor(t), 1, p, true); out.add(g.getImageData(0, 0, w, hh).data, delayIn(list[i])); });
      download(out.done(), `${folderOf(c.rec)} ${label(on.pose()).toLowerCase()}.gif`);
    } catch (e) { toast(`The GIF could not be made: ${e.message}`, true); }
    gif.disabled = false;
  }
  return { el, gif, hint, stop() { alive = false; }, forget: () => pics.clear(),
    /** Has every picture of these animations come in ahead of being shown. */
    ready(acts) { for (const p of posesOf(acts)) for (const f of framesIn(acts, p)) for (const k of partsIn(f)) img(f[k]); } };
}

// ---------------------------------------------------------------- the editor
/** The mount or the saddle open, large, with everything about it beside it. `c`: what things.js gives (forMade). */
export function mountEditor(c) {
  const { rec } = c, t = rec.tree, info = (t.info ??= {}), saddle = isSaddle(rec.id);
  let mountId = saddle ? riddenWith(t)[0] || 0 : rec.id, pose = 'stand1', frame = null, part = null, what = 'mount', scope = 'all', all = { mounts: [], saddles: [] }, seat = 0, rides = [], settled = false;
  const trees = new Map();   // the mounts and saddles shown with it, by number
  if (saddle) { for (const m of riddenWith(t)) untangle(t, m); } else untangle(t);
  /** The animations being changed: the mount's own, or what the saddle has for the mount shown. */
  const acts = () => (saddle ? drawnOn(t, mountId) || {} : t), mount = () => (saddle ? trees.get(mountId) : t), base = () => sameAs(acts(), pose) || pose;
  const list = () => framesIn(acts(), pose), side = h('aside', { class: 'studio-side chair-side' });
  const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
  const chosen = () => (frame !== null ? [list()[frame]].filter(Boolean) : scope === 'pose' ? list() : posesOf(acts()).filter((p) => !sameAs(acts(), p)).flatMap((p) => framesIn(acts(), p)));
  const stage = mountStage(c, { mount, mountId: () => mountId, saddle: () => (saddle ? acts() : seat ? drawnOn(trees.get(seat), rec.id) : null), pose: () => pose, frame: () => frame, what: () => what, settled: () => settled,
    partNode: () => (part !== null && frame !== null ? list()[frame]?.[part] : null),
    move(dx, dy) {
      for (const f of chosen()) {
        const keys = partsIn(f), some = keys.some((k) => f[k].map?.navel);
        if (what === 'rider') { for (const k of keys) if (f[k].map?.navel || !some) { const n = f[k].map?.navel || [0, 0]; (f[k].map ??= {}).navel = [n[0] + dx, n[1] + dy]; } } else for (const k of part !== null && frame !== null ? [part] : keys) { const o = f[k].origin || [0, 0]; f[k].origin = [o[0] - dx, o[1] - dy]; }
      }
    }, moved() { c.touch(); draw(); } });
  const did = () => { c.touch(); draw(); };
  /** Reads a mount or a saddle to show with this one. */
  async function read(id, of) {
    if (!id || trees.has(id)) return;
    try { const r = await api(`/c/equip/${id}`); if (of) untangle(r.tree, of); else untangle(r.tree); trees.set(id, r.tree); } catch (e) { toast(e.message, true); }
  }
  async function begin() {
    kindsOfRide().then((l) => { rides = l; draw(); });
    try { all = await gear(); } catch (e) { toast(e.message, true); }
    if (saddle) { const here = riddenWith(t).filter((id) => !all.mounts.length || all.mounts.some((m) => m.id === id)); if (!here.includes(mountId)) mountId = here[0] || 0; await read(mountId); } else if (!seat) { seat = all.saddles.find((s) => s.on.includes(rec.id))?.id || 0; await read(seat, rec.id); }
    settled = true; draw();
  }
  /** Gives the animation shown these frames; where its rider was stays. */
  function give(nodes) {
    const was = framesIn(t, pose)[0], seatWas = (was && partsIn(was).map((k) => was[k].map?.navel).find(Boolean)) || (climbs(pose) ? null : framesIn(t, 'stand1')[0]?.[0]?.map?.navel), z = was?.[partsIn(was)[0]]?.z;
    t[pose] = Object.fromEntries(nodes.map((n, i) => { const f = mountFrame(n, pose, seatWas || seatOn(n._h)); if (z) f[0].z = z; return [i, f]; }));
    if (Array.isArray(t._order) && !t._order.includes(pose)) t._order.push(pose);
    for (const [p, of] of Object.entries(TWINS)) if (of === pose && !t[p]) t[p] = { _uol: of };
    frame = null; part = null; did();
  }
  async function use(pics) {
    if (!pics?.length) return;
    try {
      const nodes = await standing(pics);
      if (!saddle) { give(nodes); return; }
      if (!mount()) { toast('Say which mount it is for first.', true); return; }
      const poses = posesOf(mount()).filter((p) => !sameAs(mount(), p) && (scope === 'pose' ? p === pose : climbs(p) === climbs(pose))), made = saddleActs(nodes, mount(), scope === 'pose' ? [pose] : poses), a = { ...acts(), ...made };
      for (const [p, of] of Object.entries(TWINS)) if (made[of] && sameAs(mount(), p) === of) a[p] = { _uol: of };
      putOnMount(t, mountId, a); frame = null; part = null; did();
    } catch (e) { toast(e.message, true); }
  }
  async function take(files) { try { if (files.length) await use(await bringIn(files, folderOf(rec), 'equip')); } catch (e) { toast(`That can’t be brought in: ${e.message}.`, true); } }
  const fromPictures = async () => use(await picturesWindow('equip', { many: true }));
  async function animate() {
    const [motion, ms] = MOVES[pose] || MOVES.stand1;
    const made = await makeAnimation({ slot: 'mount', id: rec.id, folder: folderOf(rec), kind: 'equip', alive: true, title: `A mount: ${label(pose).toLowerCase()}`, where: 'It stands on the floor, under whoever rides it.', motion, ms, backdrop: () => {} });
    if (made) give(numbered(made).map((k) => made[k]));
  }
  /** Puts one more picture over the ones shown, as a layer of its own. */
  async function addLayer() {
    const p = await c.pickPicture();
    if (!p) return;
    try {
      const [n] = await standing([p]), { delay, ...pic } = n;
      for (const f of frame !== null ? [list()[frame]] : list()) { const keys = numbered(f), first = f[partsIn(f)[0]], key = String(keys.length ? Number(keys[keys.length - 1]) + 1 : 0); f[key] = { ...structuredClone(pic), map: { navel: [...(first?.map?.navel || seatOn(n._h))] }, z: saddle ? (climbs(pose) ? 'backSaddle' : 'saddleFront') : climbs(pose) ? 'backTamingMobFront' : 'tamingMobFront' }; }
      did(); toast(frame !== null ? 'Added to this picture.' : `Added to every picture of “${label(pose)}”. Pick one of them to move or change its layers.`);
    } catch (e) { toast(e.message, true); }
  }
  const num = (node, k, name, hint, unit = '') => h('label', { class: 'field', title: hint || null }, h('span', null, name), h('input', { type: 'number', value: node[k] ?? '', placeholder: '0', onchange: (e) => { const n = Math.round(Number(e.target.value)); if (e.target.value === '') delete node[k]; else if (Number.isFinite(n)) node[k] = n; did(); } }), unit ? h('span', { class: 'muted' }, unit) : null);
  const check = (node, k, name, hint) => h('label', { class: 'check', title: hint || null }, h('input', { type: 'checkbox', checked: !!Number(node[k]), onchange: (e) => { if (e.target.checked) node[k] = 1; else delete node[k]; did(); } }), name);
  const seg = (items, now, pick, name) => h('div', { class: 'segmented', role: 'group', 'aria-label': name }, items.map(([k, title, hint]) => h('button', { type: 'button', title: hint || null, class: k === now ? 'on' : null, 'aria-pressed': k === now, onclick: () => pick(k) }, title)));
  const button = (name, fn, title = null, disabled = false) => h('button', { type: 'button', title, disabled, onclick: fn }, name);

  function posePanel() {
    const there = saddle ? posesOf(mount()) : [...new Set([...Object.keys(MOUNT_POSES), ...posesOf(t)])], frames = list(), one = frame === null ? null : frames[frame], twin = sameAs(acts(), pose), box = acts()[base()];
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } },
      frames.length ? h('div', { class: 'nb-thumbs' }, frames.map((f, i) => { const p = f[partsIn(f)[0]]; return h('button', { type: 'button', class: `chair-frame${i === frame ? ' on' : ''}`, title: `Picture ${i + 1}: change it alone`, 'aria-pressed': i === frame, onclick: () => { frame = i === frame ? null : i; part = null; draw(); } }, p ? h('img', { alt: `Picture ${i + 1}`, src: c.picSrc(p) }) : `${i + 1}`); }))
        : h('p', { class: 'muted' }, saddle ? 'Drop the saddle’s picture here: it goes with the rider in every picture of the mount.' : 'Drop its pictures here, facing left: one, or several to have it move.'));
    const renumber = (l) => { for (const k of numbered(box)) delete box[k]; l.forEach((f, i) => { box[i] = f; }); if (Array.isArray(box._order)) delete box._order; };
    const swap = (by) => { const l = [...frames], to = frame + by; [l[frame], l[to]] = [l[to], l[frame]]; renumber(l); frame = to; did(); };
    const keys = one ? partsIn(one) : [], node = one && (part !== null ? one[part] : keys.length === 1 ? one[keys[0]] : null);
    // (what one layer is in, said for all the pictures when they have the same)
    const layerPick = (nodes) => { const z = nodes[0]?.z, same = nodes.every((n) => n.z === z), opts = Object.entries(LAYERS).filter(([k]) => /^back/.test(k) === climbs(pose)); return h('label', { class: 'field' }, h('span', null, 'It is'), h('select', { onchange: (e) => { for (const n of nodes) n.z = e.target.value; did(); } }, same ? null : h('option', { value: '', selected: true, disabled: true }, 'not all the same'), same && !opts.some(([k]) => k === z) ? h('option', { value: z ?? '', selected: true }, z || 'nowhere in particular') : null, opts.map(([k, v]) => h('option', { value: k, selected: same && k === z }, v)))); };
    return h('div', { class: 'form-group' },
      h('label', { class: 'field' }, h('span', null, 'Animation'), h('select', { onchange: (e) => { pose = e.target.value; frame = null; part = null; draw(); } }, there.map((p) => h('option', { value: p, selected: p === pose }, `${label(p)}${framesIn(acts(), p).length ? ` (${framesIn(acts(), p).length})` : ': none yet'}`)))),
      twin ? [h('p', { class: 'muted' }, `The same pictures as “${label(twin)}”: what you change here changes there.`), h('div', { class: 'side-buttons' }, button('Give it pictures of its own', () => { acts()[pose] = structuredClone(acts()[twin]); did(); }))] : null, drop,
      h('div', { class: 'side-buttons' }, button('Choose files...', () => file.click()), button('From your pictures...', fromPictures), saddle ? null : button('Animate...', animate, 'Make one picture move, or use a GIF or a sheet of frames'), frames.length ? button('Add a layer...', addLayer, 'One more picture over these, in front of or behind the rider') : null,
        frames.length && (saddle || pose !== 'stand1') ? button('Take it off', () => { if (twin) delete acts()[pose]; else { for (const p of posesOf(acts())) if (sameAs(acts(), p) === pose) delete acts()[p]; delete acts()[pose]; } frame = null; part = null; did(); }, saddle ? 'Nothing of it shows in this animation' : 'It stands instead') : null),
      one ? h('div', { class: 'picked' }, h('strong', null, `Picture ${frame + 1} of ${frames.length}`), saddle ? null : num(one, 'delay', 'It shows for', 'How long this picture stays', 'ms'),
        keys.length > 1 ? h('div', { class: 'nb-thumbs' }, keys.map((k, i) => h('button', { type: 'button', class: `chair-frame${k === part ? ' on' : ''}`, 'aria-pressed': k === part, title: `Layer ${i + 1}: ${LAYERS[one[k].z] || one[k].z || ''}`, onclick: () => { part = k === part ? null : k; draw(); } }, h('img', { alt: `Layer ${i + 1}`, src: c.picSrc(one[k]) })))) : null,
        keys.length > 1 && !node ? h('p', { class: 'muted' }, 'It has layers: pick one to move it alone, draw on it or put it in front of or behind the rider.') : null,
        node ? layerPick([node]) : null,
        h('div', { class: 'side-buttons' }, node ? h('button', { type: 'button', class: 'primary', onclick: async () => { await c.paintDialog(node); stage.forget(); draw(); } }, 'Draw...') : null, node && keys.length > 1 ? button('Remove this layer', () => { c.dropEdit(node); delete one[part]; part = null; did(); }) : null,
          !saddle && frames.length > 1 ? [button('Earlier', () => swap(-1), null, !frame), button('Later', () => swap(1), null, frame === frames.length - 1), button('Remove', () => { const l = [...frames]; for (const k of partsIn(l[frame])) c.dropEdit(l[frame][k]); l.splice(frame, 1); renumber(l); frame = null; part = null; did(); })] : null)) : null,
      frames.length && !one ? [frames.every((f) => partsIn(f).length === 1) ? layerPick(frames.map((f) => f[partsIn(f)[0]])) : null,
        !saddle && frames.length > 1 ? h('label', { class: 'field' }, h('span', null, 'Each picture shows for'), h('input', { type: 'number', min: 10, max: 60000, value: delayIn(frames[0]), onchange: (e) => { const v = Math.max(10, Math.round(Number(e.target.value)) || 100); for (const f of frames) f.delay = v; did(); } }), h('span', { class: 'muted' }, 'ms')) : null] : null);
  }
  const movePanel = () => h('div', { class: 'form-group' },
    saddle ? null : h('label', { class: 'field' }, h('span', null, 'Dragging moves'), seg([['mount', 'The mount'], ['rider', 'The rider', 'Where they sit on it; its saddle goes with them']], what, (v) => { what = v; draw(); }, 'What dragging moves')),
    frame !== null ? h('p', { class: 'muted' }, `Only in picture ${frame + 1}, which is picked. Pick it again to move all of them.`) : h('label', { class: 'field' }, h('span', null, 'In'), seg([['all', 'Every animation'], ['pose', 'Only this one']], scope, (v) => { scope = v; draw(); }, 'Where it moves')));
  /** Which saddles are drawn on this mount, and having another go on it too. */
  function saddlePanel() {
    const on = all.saddles.filter((s) => s.on.includes(rec.id));
    const putOn = async () => {
      const r = await pickFromList('Which saddle?', async (q) => all.saddles.filter((s) => s.on.length && !s.on.includes(rec.id) && `${s.id} ${s.name}`.toLowerCase().includes(String(q || '').toLowerCase())).map((s) => ({ id: s.id, label: s.name || '(no name)' })));
      if (!r) return;
      try {
        const { kind, id, state, ...s } = await api(`/c/equip/${r.id}`), from = riddenWith(s.tree)[0];
        untangle(s.tree, from); putOnMount(s.tree, rec.id, structuredClone(drawnOn(s.tree, from)));
        // (it has a picture for each of the mount's: where this one has more, they start again)
        const mine = drawnOn(s.tree, rec.id), theirs = sheetOf(mine);
        for (const p of posesOf(mine)) { const n = framesIn(t, p).length; if (n && !sameAs(mine, p) && theirs[p].length) mine[p] = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, structuredClone(theirs[p][i % theirs[p].length])])); }
        await api(`/c/equip/${r.id}`, { method: 'PUT', body: s }); savedElsewhere('equip', r.id);
        trees.delete(r.id); seat = r.id; all = await gear(); await read(seat, rec.id); draw();
        toast(`${r.label} goes on it now, saved as your draft of ${r.id}. Publish that one too. Open it to move it.`);
      } catch (e) { toast(e.message, true); }
    };
    return [h('p', { class: 'muted' }, 'Riding takes a saddle worn with it: any will do, and it shows when it is drawn for this mount.'),
      on.length ? h('label', { class: 'field' }, h('span', null, 'Shown with'), h('select', { onchange: async (e) => { seat = Number(e.target.value); await read(seat, rec.id); draw(); } }, h('option', { value: 0, selected: !seat }, 'No saddle'), on.map((s) => h('option', { value: s.id, selected: s.id === seat }, `${s.name || 'Saddle'} (${s.id})`)))) : h('p', { class: 'muted' }, 'No saddle is drawn for it yet.'),
      h('div', { class: 'side-buttons' }, seat ? button('Open this saddle', () => c.openHere('equip', seat)) : null, button('Have a saddle go on it...', putOn, 'It is drawn on this mount as on the one it was made for'))];
  }
  /** Which mounts the saddle is drawn on. */
  function mountsPanel() {
    const every = riddenWith(t), on = every.filter((id) => all.mounts.some((m) => m.id === id)), gone = every.length - on.length, nameOf = (id) => all.mounts.find((m) => m.id === id)?.name || 'Mount';
    const show = async (id) => { mountId = id; frame = null; part = null; await read(id); if (!posesOf(mount()).includes(pose)) pose = 'stand1'; draw(); };
    const add = async () => {
      const r = await pickFromList('Draw it on which mount?', async (q) => all.mounts.filter((m) => Math.floor(m.id / 10000) === 190 && !every.includes(m.id) && `${m.id} ${m.name}`.toLowerCase().includes(String(q || '').toLowerCase())).map((m) => ({ id: m.id, label: m.name || '(no name)' })));
      if (!r) return;
      await read(r.id);
      const now = acts(), start = {};
      for (const p of posesOf(trees.get(r.id))) { const n = framesIn(trees.get(r.id), p).length, same = sameAs(trees.get(r.id), p), l = framesIn(now, p); if (same) { start[p] = { _uol: same }; continue; } if (l.length) start[p] = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, structuredClone(l[i % l.length])])); }
      for (const p of Object.keys(start)) if (start[p]._uol && !start[start[p]._uol]) delete start[p];
      putOnMount(t, r.id, start); c.touch(); await show(r.id);
    };
    return [on.length ? h('label', { class: 'field' }, h('span', null, 'Shown on'), h('select', { onchange: (e) => show(Number(e.target.value)) }, on.map((id) => h('option', { value: id, selected: id === mountId }, `${nameOf(id)} (${id})`)))) : h('p', { class: 'muted' }, gone ? null : 'It is drawn on no mount yet.'),
      gone && settled ? h('p', { class: 'muted' }, `It is drawn on ${gone === 1 ? 'a mount that isn’t' : `${gone} mounts that aren’t`} here: ${every.filter((id) => !on.includes(id)).slice(0, 6).join(', ')}${gone > 6 ? '...' : ''}.`) : null,
      h('div', { class: 'side-buttons' }, button('Draw it on another...', add, 'It starts there as it is on this one'), on.length ? button('Open this mount', () => c.openHere('equip', mountId)) : null, on.length > 1 ? button('Take it off this one', () => { takeOffMount(t, mountId); show(on.find((id) => id !== mountId)); c.touch(); }) : null)];
  }
  function ridePanel() {
    const n = Number(info.tamingMob) || 0, now = rides.find(([k]) => k === n)?.[1], sp = now && Math.min(190, Math.max(80, Number(now.speed)) + (Number(info.incSpeed) || 0)), ju = now && Math.min(123, Math.max(80, Number(now.jump)) + (Number(info.incJump) || 0));
    return [h('div', { class: 'fields' }, h('label', { class: 'field' }, h('span', null, 'It goes'), h('select', { onchange: (e) => { const v = Number(e.target.value); if (v) info.tamingMob = v; else delete info.tamingMob; did(); } }, h('option', { value: 0, selected: !n }, 'Nowhere: it can’t be ridden'), rides.map(([k, i]) => h('option', { value: k, selected: k === n }, `speed ${i.speed}%, jump ${i.jump}%`)))),
      num(info, 'incSpeed', 'Speed added', 'On top of that', '%'), num(info, 'incJump', 'Jump added', 'On top of that', '%')),
    now ? h('p', { class: 'muted' }, `In the game: speed ${sp}%, jump ${ju}%, before the saddle’s. 190% and 123% are the most there is.`) : null];
  }
  function draw() {
    stage.ready(acts()); if (saddle) stage.ready(mount()); else if (seat) stage.ready(drawnOn(trees.get(seat), rec.id));
    const at = side.scrollTop, first = list()[frame ?? 0], iconOf = first?.[part ?? partsIn(first)[0]];
    stage.hint.textContent = `Drag ${saddle ? 'the saddle' : what === 'rider' ? 'the rider' : 'the mount'} to where it belongs. The arrow keys move it by one, with Shift by five.`;
    fill(side, file, h('h4', null, 'Its name'), c.wordsPanel(), saddle ? [h('h4', null, 'Its mounts'), mountsPanel()] : null, h('h4', null, 'Its pictures'), posePanel(), h('h4', null, 'Where it goes'), movePanel(), saddle ? null : [h('h4', null, 'Its saddle'), saddlePanel()],
      h('h4', null, 'Its icon'), h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, isPic(info.icon) ? h('img', { alt: 'Its icon', src: c.picSrc(info.icon) }) : h('span', { class: 'muted' }, 'none')), h('div', { class: 'side-buttons' },
        button('Use a picture...', async () => { const p = await c.pickPicture(); if (p) try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(pictureUrl('equip', p.name, p.at)), folderOf(rec), 'equip')); did(); } catch (e) { toast(e.message, true); } }),
        button(saddle ? 'Make it from the saddle' : 'Make it from the mount', async () => { try { Object.assign(info, await iconFrom(rec.id, await loadCanvas(c.picSrc(iconOf)), folderOf(rec), 'equip')); did(); } catch (e) { toast(e.message, true); } }, null, !iconOf),
        isPic(info.icon) ? button('Draw...', async () => { await c.paintDialog(info.icon); draw(); }) : null)),
      h('h4', null, 'What it does'), saddle ? h('div', { class: 'fields' }, num(info, 'incSpeed', 'Speed added', 'To the mount’s', '%'), num(info, 'incJump', 'Jump added', 'To the mount’s', '%')) : ridePanel(),
      h('div', { class: 'fields' }, num(info, 'reqLevel', 'From level')), check(info, 'cash', 'It is a Cash item', saddle ? 'Worn over an ordinary saddle, for a Cash mount' : 'Worn over an ordinary mount, with a Cash saddle made for it'), check(info, 'tradeBlock', 'It can’t be traded'), check(info, 'notSale', 'It can’t be sold to an NPC'), check(info, 'only', 'Players can have only one'),
      sellPanel(c, { shop: 'cat=5&sub=2', price: 4900, what: saddle ? 'saddle' : 'mount', tab: 'Game' }));
    side.scrollTop = at;
  }
  draw(); begin();
  return { el: h('div', { class: 'chair-view' }, stage.el, side), gif: stage.gif, stop: stage.stop };
}

// ---------------------------------------------------------------- a new one
export async function newMount(like = null) {
  let saddle = !!like && isSaddle(like.id), way = like ? 'copy' : 'pics', pics = [], source = like, onto = null, all;
  const free = {};
  try { [free.mount, free.saddle, all] = await Promise.all([api('/free/mount').then((r) => r.id), api('/free/saddle').then((r) => r.id), gear()]); } catch (e) { toast(e.message, true); return null; }
  return dialog('A new mount or saddle', (close) => {
    const name = h('input', { type: 'text', required: true, maxLength: 40, value: like?.name || '', placeholder: 'Cloud Whale' }), id = h('input', { type: 'number', required: true, min: MOUNT_OWN[0], max: SADDLE_OWN[1], value: saddle ? free.saddle : free.mount }), tall = h('input', { type: 'number', min: 0, max: 600, value: 80, class: 'deg' });
    const note = h('p', { class: 'error', role: 'alert' }), box = h('div', { class: 'form-group' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make it'), what = h('div', { class: 'segmented', role: 'group', 'aria-label': 'What to make' }), range = h('p', { class: 'muted' });
    const ways = () => (saddle ? { pics: ['From a picture', 'It goes with the rider in every picture of the mount you pick.'], copy: ['A copy of a saddle', 'One of the game’s, an imported one or yours, to change as you like.'] } : { pics: ['From pictures', 'One is enough: it is made to stand, walk, jump and swim. Several are its frames, standing, in the order of their names.'], copy: ['A copy of a mount', 'One of the game’s, an imported one or yours, to change as you like.'], none: ['Empty', 'Add its pictures afterwards.'] });
    const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it starts as' });
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; take(l); } });
    const take = async (files) => { note.textContent = ''; try { pics = await bringIn(files, folderOf({ words: { name: name.value.trim() }, id: Number(id.value) }), 'equip'); draw(); } catch (e) { note.textContent = `That can’t be brought in: ${e.message}.`; } };
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } });
    const among = (rows) => async (q) => rows.filter((r) => `${r.id} ${r.name}`.toLowerCase().includes(String(q || '').toLowerCase())).map((r) => ({ id: r.id, label: r.name || '(no name)' }));
    function draw() {
      fill(what, [[false, 'A mount'], [true, 'A saddle']].map(([v, n]) => h('button', { type: 'button', class: v === saddle ? 'on' : null, 'aria-pressed': v === saddle, onclick: () => { if (v === saddle) return; saddle = v; source = null; id.value = v ? free.saddle : free.mount; if (!ways()[way]) way = 'pics'; draw(); } }, n)));
      fill(cards, Object.entries(ways()).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'data-way': k, class: k === way ? 'on' : null, 'aria-checked': k === way, onclick: () => { way = k; draw(); } }, h('strong', null, title), h('span', null, hint))));
      if (way === 'pics') {
        fill(drop, pics.length ? h('div', { class: 'nb-thumbs' }, pics.slice(0, 12).map((p) => h('img', { alt: p.name, src: pictureUrl('equip', p.name, p.at) }))) : h('p', { class: 'muted' }, saddle ? 'Drop the saddle’s picture here, facing left.' : 'Drop pictures of it here, facing left, with nobody on it.'), h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('equip', { many: true }); if (l?.length) { pics = l; draw(); } } }, 'From your pictures...')));
        fill(box, saddle ? h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { const r = await pickFromList('For which mount?', among(all.mounts.filter((m) => Math.floor(m.id / 10000) === 190))); if (r) { onto = r; draw(); } } }, onto ? `For ${onto.id} ${onto.label}` : 'For which mount...')) : null, drop, file,
          !saddle && pics.length === 1 ? h('label', { class: 'field' }, h('span', null, 'Its height in the game'), tall, h('span', { class: 'muted' }, 'pixels (0: as the picture is; a character is about 65)')) : null);
      } else if (way === 'copy') fill(box, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList(saddle ? 'A copy of which saddle?' : 'A copy of which mount?', among(saddle ? all.saddles : all.mounts));
        if (r) { source = { id: r.id, name: r.label }; if (!name.value.trim()) name.value = r.label; draw(); }
      } }, source ? `${source.id} ${source.name || ''}` : saddle ? 'Which saddle...' : 'Which mount...')));
      else fill(box);
      const [a, b] = saddle ? SADDLE_OWN : MOUNT_OWN; range.textContent = `${saddle ? 'Saddles' : 'Mounts'} of your own are ${a} to ${b}: the number is a free one already.`;
    }
    draw();
    return h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim(), [a, b] = saddle ? SADDLE_OWN : MOUNT_OWN, stop = (s) => { note.textContent = s; };
      if (!called) return stop('Give it a name.');
      if (!Number.isInteger(n) || n < a || n > b) return stop(`Its number has to be from ${a} to ${b}.`);
      if (way === 'pics' && !pics.length) return stop('Bring in a picture of it first.');
      if (way === 'pics' && saddle && !onto) return stop('Say which mount it is for.');
      if (way === 'copy' && !source) return stop('Say which one it is a copy of.');
      go.disabled = true;
      try {
        const st = await api(`/c/equip/${n}/state`);
        if (st.assets || st.draft || st.live) throw new Error(`${n} is there already. Take a free number.`);
        const rec = { id: n, kind: 'equip', folder: 'TamingMob', tree: { info: saddle ? { islot: 'Sd', vslot: 'Sd', reqLevel: 0, tuc: 0 } : { islot: 'Tm', vslot: 'Tm', reqJob: 0, reqLevel: 0, tuc: 0, tamingMob: 1 } }, words: { name: called, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } };
        if (way === 'copy') { const src = await api(`/c/equip/${source.id}`); rec.tree = src.tree; rec.words = { ...src.words, name: called }; rec.layout = src.layout || {}; if (!saddle) untangle(rec.tree); }
        else if (way === 'pics' && saddle) {
          const m = await api(`/c/equip/${onto.id}`); untangle(m.tree);
          const poses = posesOf(m.tree).filter((p) => !sameAs(m.tree, p) && !climbs(p)), acts = saddleActs(await standing(pics), m.tree, poses);
          for (const [p, of] of Object.entries(TWINS)) if (acts[of] && sameAs(m.tree, p) === of) acts[p] = { _uol: of };
          putOnMount(rec.tree, onto.id, acts); Object.assign(rec.tree.info, await iconFrom(n, await loadCanvas(pictureUrl('equip', pics[0].name, pics[0].at)), folderOf(rec), 'equip'));
        } else if (way === 'pics' && pics.length === 1) await mountFromPicture(rec, pics[0], Math.max(0, Number(tall.value) || 0), (s) => { go.textContent = `Making it: ${s.toLowerCase()}...`; });
        else if (way === 'pics') {
          const nodes = await standing(pics);
          rec.tree.stand1 = Object.fromEntries(nodes.map((x, i) => [i, mountFrame(x, 'stand1', seatOn(nodes[0]._h))])); rec.tree.stand2 = { _uol: 'stand1' };
          Object.assign(rec.tree.info, await iconFrom(n, await loadCanvas(pictureUrl('equip', pics[0].name, pics[0].at)), folderOf(rec), 'equip'));
        }
        close(rec);
      } catch (err) { note.textContent = err.message; go.disabled = false; go.textContent = 'Make it'; }
    } }, what, h('div', { class: 'pet-new-top' }, h('label', null, 'Its name', name), h('label', null, 'Number', id)), cards, box, note, range, h('div', { class: 'dialog-foot' }, go));
  }, { wide: true });
}
