/**
 * The character of the Player tab: any skin, face, hair and clothes together, in any pose and expression, drawn by the
 * client's own character.js. The style being made is drawn as it is in the editor, not saved included: its files are
 * made here as publishing makes them (player.js) and handed to the drawing in place of the ones the server has.
 */
import { h, fill, toast, download } from './ui.js';
import { api } from './api.js';
import { prepare } from '../assets.js';
import { CharacterLook, drawParts, setCharSprites, lookCanvases } from '../character.js';
import { shared, putLive } from './preview.js';
import { gifWriter } from './gif.js';
import { withChanged } from './emotes.js';
import { EMOTES, EYE_COLOURS, FACE_FIRST, GAME_SKINS, HAIR_COLOURS, cleanStyle, eachPicture, isOwn, makeStyle, numbered, paintPixels, sourcesOf, styleFile, styleOf } from './player.js';

const raw = new Map(), pixels = new Map(), cut = new Map();   // (cut: pictures coloured here, by what they are of and the recipe)
/** A file of Character as the server has it, not made ready for drawing. */
const rawFile = (rel) => { if (!raw.has(rel)) raw.set(rel, fetch(`/assets/${rel}.json?base=1`).then((r) => (r.ok ? r.json() : null), () => { raw.delete(rel); return null; })); return raw.get(rel); };
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, hh) });
const wzOf = (canvas) => (canvas.startsWith('_custom/items/') || canvas.startsWith('Cash/') ? 'Item' : 'Character');
/** A picture of Character (or of an item) in a canvas of its own (null when it isn't there): not to be painted on, it is shared. */
export function sourceCanvas(canvas) {
  if (!pixels.has(canvas)) pixels.set(canvas, (async () => {
    const img = new Image();
    img.src = `/assets/${wzOf(canvas)}/${canvas}`;
    try { await img.decode(); } catch { pixels.delete(canvas); return null; }
    const c = canvasOf(img.naturalWidth, img.naturalHeight);
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
    return c;
  })());
  return pixels.get(canvas);
}
export const dataOf = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
/** A picture of yours was changed: read it again. */
export function forgetPicture(canvas) { pixels.delete(canvas); for (const key of cut.keys()) if (key.startsWith(`${canvas}|`)) cut.delete(key); shared().assets.imgCache.delete(`${wzOf(canvas)}/${canvas}`); }

/**
 * Makes a style as it is in the editor, for drawing: its files (of these colours, or all) in place of the server's.
 * Gives the canvas each of its pictures is drawn from now, by colour and place: get(colour, at).
 */
export async function putStyle(k, id, tree, colours = null) {
  const { assets } = shared(), clean = cleanStyle(k, structuredClone(tree)), files = new Map();
  await Promise.all(sourcesOf(k, clean).map(async (rel) => files.set(rel, await rawFile(rel))));
  const made = makeStyle(k, id, clean, (rel) => files.get(rel) || null, colours), drawn = new Map();
  for (const f of made.files) eachPicture(f.tree, (node, at) => { node._kind = k; node._part = f.rel.startsWith('Character/0001') ? `head/${at}` : k === 'skin' ? `body/${at}` : at; });
  if (cut.size > 6000) cut.clear();
  await Promise.all(made.paints.map(async (p) => {
    const same = `${p.node._canvas}|${JSON.stringify(p.paint)}|${p.only}`;
    if (!cut.has(same)) cut.set(same, (async () => {
      const from = await sourceCanvas(p.node._canvas);
      if (!from) return null;
      const d = dataOf(from), c = canvasOf(from.width, from.height);
      paintPixels(d.data, p.paint, p.only);
      c.getContext('2d', { willReadFrequently: true }).putImageData(d, 0, 0);
      return c;
    })());
    p.canvas = await cut.get(same);
  }));
  let n = 0;
  for (const p of made.paints) if (p.canvas) { const key = `_live/${k}${id}/${n++}`; putLive(`Character/${key}`, p.canvas); p.node._canvas = key; }
  for (const f of made.files) {
    eachPicture(f.tree, (node) => drawn.set(`${f.colour}|${node._part}`, node));
    assets.jsonCache.set(f.rel, Promise.resolve(prepare(f.tree, 'Character')));
  }
  return { get: (c, at) => drawn.get(`${c}|${at}`) || null };
}
/** A picture being drawn, shown by the character as it is now; called again after each change to it (it is coloured anew). */
export function drawingPicture(canvas, c) { pixels.set(canvas, Promise.resolve(c)); for (const key of cut.keys()) if (key.startsWith(`${canvas}|`)) cut.delete(key); putLive(`${wzOf(canvas)}/${canvas}`, c); }
const tally = (c) => { const d = dataOf(c).data, n = new Map(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const x = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; n.set(x, (n.get(x) || 0) + 1); } return n; };
/** The most used of these colours (from tally()), the darkest first. */
function rampOf(n, most) {
  const light = (x) => 0.299 * (x >> 16) + 0.587 * ((x >> 8) & 255) + 0.114 * (x & 255);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, most).map(([x]) => x).sort((a, b) => light(a) - light(b)).map((x) => `#${x.toString(16).padStart(6, '0')}`);
}
let shades = null;
/** The shades the game's own hair, skins and faces are drawn in, read from its pictures: [{ name, colours }], those for `k` first. */
export async function gameShades(k) {
  const colours = async (rel, at) => { const t = await rawFile(rel), n = new Map(); for (const node of at(t || {})) { const c = typeof node?._canvas === 'string' ? await sourceCanvas(node._canvas) : null; if (c) for (const [x, v] of tally(c)) n.set(x, (n.get(x) || 0) + v); } return n; };
  shades ??= (async () => {
    const face = (c) => colours(`Character/Face/${String(20000 + 100 * c).padStart(8, '0')}.img`, (t) => [t.default?.face, t.hit?.[0]?.face, t.smile?.[0]?.face, t.troubled?.[0]?.face]);
    const [hair, skin, eyes] = await Promise.all([
      Promise.all(HAIR_COLOURS.map(([n], c) => colours(`Character/Hair/${String(30030 + c).padStart(8, '0')}.img`, (t) => [t.default?.hairOverHead || t.default?.hair]).then((x) => ['hair', `${n} hair`, rampOf(x, 9)]))),
      Promise.all(Object.entries(GAME_SKINS).map(([id, n]) => colours(`Character/${String(12000 + Number(id)).padStart(8, '0')}.img`, (t) => [t.front?.head]).then((x) => ['skin', `${n} skin`, rampOf(x, 6)]))),
      Promise.all(EYE_COLOURS.map((_, c) => face(c))),
    ]);
    // (what every eye colour has is the lines of the face; the rest is that colour's)
    const all = (x) => eyes.every((m) => !m.size || m.has(x));
    return [...hair, ...skin, ['face', 'Lines of a face', rampOf([...eyes[0]].filter(([x]) => all(x)), 9)], ...eyes.map((m, c) => ['face', `${EYE_COLOURS[c][0]} eyes`, rampOf([...m].filter(([x]) => !all(x)), 9)])].filter((s) => s[2].length).map(([of, name, l]) => ({ of, name, colours: l }));
  })();
  const l = await shades, first = k === 'expr' ? 'face' : k;
  return [...l.filter((s) => s.of === first), ...l.filter((s) => s.of !== first)];
}
const known = new Map(), put = new Set();   // (put: imported ones there is something of yours of, which are drawn as those)
/** Imported ones you changed: they are drawn as they are in the editor. */
export const changedStyles = (k, ids) => { for (const id of ids) put.add(`${k}${id}`); };
/** Makes sure one of yours can be drawn: from its draft, or what is published. (The game's need nothing.) */
export async function readyStyle(k, n) {
  const { id } = styleOf(k, n);
  if (!isOwn(k, id) && !put.has(`${k}${id}`)) return true;
  if (!known.has(`${k}${id}`)) known.set(`${k}${id}`, api(`/c/${k}/${id}`).then((r) => putStyle(k, id, r.tree)).then(() => true, () => { known.delete(`${k}${id}`); return false; }));
  return known.get(`${k}${id}`);
}
/** One of yours was saved, or thrown away: it is asked for again. */
export const forgetStyle = (k, id) => known.delete(`${k}${id}`);
/** One of yours is put from the editor from now on. */
export const keepStyle = (k, id) => { put.add(`${k}${id}`); known.set(`${k}${id}`, Promise.resolve(true)); };

export const HATS = [[0, 'No hat'], [1002001, 'A cap'], [1002019, 'A headband'], [1002005, 'A helmet']];
/** What the character wears and is, kept while the page is open. */
export const model = { skin: 0, face: 20000, hair: 30030, gender: 0, hat: 0, clothes: [1040002, 1060002, 1072001] };

// the game's expressions as they are changed: what is published, and over it the one being made
let published = null, making = null;
export function changedExpressions(all) { published = all ? prepare(structuredClone(all), 'Item') : null; }
/** The one being made ([key, { who, faces, face }], its pictures ready), or null. */
export function changingExpression(one) { making = one; }
const changesNow = () => (making ? { ...published, [making[0]]: { ...making[1], always: true } } : published);
/** A look of these numbers, ready to draw. */
export async function lookOf(who) {
  const { assets, zmap } = shared();
  setCharSprites(false);
  await zmap;
  await Promise.all([readyStyle('hair', who.hair), readyStyle('face', who.face), readyStyle('skin', who.skin)]);
  const look = new CharacterLook(assets, { skin: who.skin, face: who.face, hair: who.hair, gender: who.gender, equips: [...(who.clothes || []), who.hat].filter(Boolean) });
  await look.load();
  look.face = withChanged(look.face, who.face, changesNow());
  return look;
}
/** The pictures of a frame of a face, or of all its frames. */
const facePics = (n) => (!n || typeof n !== 'object' || Array.isArray(n) ? [] : typeof n._canvas === 'string' ? [n] : Object.values(n).flatMap(facePics));
/** Draws a head (or all of a character, `whole`) in a small canvas; `who`: what differs from a plain one. */
export async function drawHead(canvas, who, { whole = false, expr = null, action = 'stand1', pri = 0 } = {}) {
  const full = { skin: 0, face: 20000, hair: 30030, gender: 0, hat: 0, clothes: model.clothes, ...who }, { assets } = shared(), files = ['hair', 'face'].map((k) => [k, styleFile(k, full[k]).replace(/\.json$/, '')]);
  // (what didn't come in, the server restarting or the line dropped, is asked for again: nobody is drawn without their hair)
  for (let tries = 0; tries < 5; tries++) {
    if (tries) await new Promise((r) => { setTimeout(r, 600 * tries); });
    const look = await lookOf(full).catch(() => null), lacks = files.filter(([k]) => !look?.[k]);
    if (!look || lacks.length) { for (const [, f] of lacks) assets.forget(f); if (tries < 4) continue; if (!look) return; }
    if (expr) await assets.preload(facePics((look.face?.[expr.name] || expr.node)?.[expr.frame]), null, pri);   // (without them it is drawn with the plain face)
    await assets.preload(look.compose(action, 0, expr).map((p) => p.node), null, pri);
    const now = look.compose(action, 0, expr);
    const left = now.filter((p) => !assets.ready(p.node));
    if (tries < 4 && left.length) { for (const { node } of left) for (const n of [node, node._sheet]) if (n && assets.imgCache.get(n._canvas)?.err) assets.imgCache.delete(n._canvas); continue; }
    const g = canvas.getContext('2d'), k = canvas.width / (whole ? 90 : 58);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.imageSmoothingEnabled = false; g.scale(k, k);
    drawParts(g, assets, now, whole ? 45 : 29, whole ? 82 : (now.brow ? 32 - now.brow[1] : 70), false, 1, false);
    return;
  }
}
/** The small pictures waiting to be drawn, a few at a time: one that has left the screen again waits for its next turn on it. */
const waiting = new Set();
let drawing = 0;
function nextThumb() {
  while (drawing < 6 && waiting.size) {
    const run = [...waiting].pop(); waiting.delete(run);   // (the last to come into view first)
    drawing++; run().finally(() => { drawing--; nextThumb(); });
  }
}
/** A small picture of a style, drawn when it comes into view. */
export function styleThumb(k, n, size = 58, gender = -1) {
  const c = h('canvas', { class: 'pl-thumb', width: size, height: size, 'aria-hidden': 'true' });
  const run = () => { seen.disconnect(); return drawHead(c, { ...(gender === 1 ? { gender: 1, face: 21000, hair: 31000 } : {}), [k]: n, ...(k === 'skin' ? { hair: 30080 } : {}) }, { pri: 1 }).catch(() => {}); };
  const seen = new IntersectionObserver((l) => { if (l[l.length - 1].isIntersecting) { waiting.add(run); nextThumb(); } else waiting.delete(run); });
  seen.observe(c);
  return c;
}

const POSES = [['stand1', 'Standing'], ['walk1', 'Walking'], ['alert', 'On guard'], ['jump', 'Jumping'], ['sit', 'Sitting'], ['prone', 'Lying down'], ['ladder', 'On a ladder'], ['rope', 'On a rope'], ['fly', 'Swimming'], ['swingO1', 'Swinging'], ['swingT1', 'Swinging, two hands'], ['swingP1', 'Swinging a polearm'], ['stabO1', 'Stabbing'], ['shoot1', 'Shooting a bow'], ['shoot2', 'Shooting a crossbow'], ['proneStab', 'Attacking, lying'], ['heal', 'Healing'], ['dead', 'Dead']];
const SHEET = ['stand1', 'walk1', 'alert', 'jump', 'sit', 'prone', 'ladder', 'rope', 'fly', 'swingO1', 'swingT1', 'swingP1', 'stabO1', 'shoot1', 'heal', 'dead'];
const ZOOMS = [1, 2, 3, 4, 5, 6, 8];

/**
 * The stage. o = { onPick(at), onMove(at, dx, dy, done), extra: () => own expressions [{ key, name, node }], changed() }.
 * It is the caller's to say who is on it (show) and which of the parts can be moved (canMove).
 */
export function playerStage(o) {
  const { assets } = shared();
  setCharSprites(false);
  let look = null, ghost = null, who = { ...model }, seq = 0, action = 'stand1', frame = 0, back = false, t = 0, last = 0, right = false, running = true, sheet = false, zoom = o.zoom || 4, alive = true;
  let drawnAt = '';   // (the size of the stage when it was last drawn)
  let expr = '', ef = 0, et = 0, sel = null, hover = null, drag = null, onion = null, single = null;
  const cv = h('canvas', { class: 'studio-canvas', tabindex: 0, 'aria-label': 'The character: click a part to pick it, drag it to move it, the arrow keys to nudge it' }), ctx = cv.getContext('2d');
  const probe = canvasOf(1, 1).getContext('2d', { willReadFrequently: true }), holder = h('div', { class: 'studio-holder pl-holder' }, cv), hint = h('div', { class: 'studio-hint' });
  const pose = h('select', { 'aria-label': 'Pose', onchange: () => setPose(pose.value) }), face = h('select', { 'aria-label': 'Expression', onchange: () => setExpr(face.value) });
  const btn = (label, title, fn) => h('button', { type: 'button', title, onclick: fn }, label);
  const play = btn('Pause', 'Stop or go on', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; }), turn = btn('Turn', 'Face the other way', () => { right = !right; }), step = btn('Next frame', 'The next frame', () => { if (!look) return; running = false; play.textContent = 'Play'; advance(); if (expr) advanceFace(); });
  const all = btn('All poses', 'Every pose at once', () => { sheet = !sheet; all.classList.toggle('on', sheet); all.setAttribute('aria-pressed', sheet); ready(); }), gif = btn('Download GIF', 'Save it as a GIF, as it is shown here', saveGif), zoomSays = h('span', { class: 'muted' });
  const hat = h('select', { 'aria-label': 'Hat', onchange: () => { model.hat = Number(hat.value); o.changed(); } });
  const bar = h('div', { class: 'studio-bar' }, pose, face, hat, play, step, turn, all, h('span', { class: 'spacer' }), btn('−', 'Smaller', () => size(-1)), zoomSays, btn('+', 'Larger', () => size(1)));
  const el = h('div', { class: 'studio-stage' }, bar, holder, hint);
  new ResizeObserver(() => { cv.width = Math.max(50, holder.clientWidth); cv.height = Math.max(50, holder.clientHeight); }).observe(holder);
  function size(by) { zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))]; zoomSays.textContent = `${zoom}×`; }
  size(0);
  const feet = () => [Math.round(cv.width / 2), Math.round(cv.height / 2 + 40 * zoom)];
  /** The expression shown now, for compose(). */
  const exprNow = () => (expr ? { name: expr, frame: ef, node: o.extra().find((x) => x.key === expr)?.node } : null);
  const framesOfFace = () => { const n = look?.face?.[expr] || exprNow()?.node; return n ? numbered(n) : []; };
  /** Whether the frame of the expression that is on now has come in (or can't): until then what was drawn stays, never the plain face in between. */
  const faceIn = () => !expr || facePics((look?.face?.[expr] || exprNow()?.node)?.[ef]).every((n) => assets.ready(n) || assets.imgCache.get(n._canvas)?.err);
  function advance() { if (!look?.has(action)) return; const n = look.nextFrame(action, frame, back); frame = n.frame; back = n.back; }
  function advanceFace() { const n = framesOfFace().length; ef = n > 1 ? (ef + 1) % n : 0; }
  const partsNow = () => (look?.loaded && look.has(action) ? look.compose(action, frame, exprNow()) : []);
  function setPose(p) { action = p; pose.value = p; frame = 0; back = false; t = 0; ready(); }
  function setExpr(x, f = 0) { expr = x; ef = f; et = 0; single = null; if (face.value !== x) lists(); ready(); }
  function ready() { if (look?.loaded) { assets.preload(lookCanvases(look, sheet ? SHEET : [action])); if (expr) assets.preload(facePics(look.face?.[expr] || exprNow()?.node)); if (ghost) assets.preload(lookCanvases(ghost, [action])); } }
  function lists() {
    fill(pose, POSES.map(([id, n]) => h('option', { value: id }, n)), h('optgroup', { label: 'Skills' }, (look?.actionList() || []).filter((a) => !POSES.some((x) => x[0] === a)).map((a) => h('option', { value: a }, a))));
    pose.value = action;
    const has = (k) => !look?.face || numbered(look.face[k]).length || look.face[k]?.face, own = o.extra();
    fill(face, h('option', { value: '' }, FACE_FIRST.default[0]), h('option', { value: 'blink' }, FACE_FIRST.blink[0]), Object.entries(EMOTES).map(([k, [n]]) => h('option', { value: k }, `${n}${has(k) ? '' : ' (plain)'}`)),
      own.length ? h('optgroup', { label: 'Yours' }, own.map((x) => h('option', { value: x.key }, x.name))) : null);
    face.value = expr;
    fill(hat, HATS.map(([id, n]) => h('option', { value: id }, n)), HATS.some(([id]) => id === model.hat) ? null : h('option', { value: model.hat }, `Hat ${model.hat}`));
    hat.value = model.hat;
  }
  /** Whether every part has come in (or can't): a character is shown whole or not at all, never without what it wears. */
  const whole = (parts) => { let ok = true; for (const p of parts) if (!assets.ready(p.node) && !assets.imgCache.get(p.node._canvas)?.err) ok = false; return ok; };
  function draw(g = ctx, w = cv.width, hh = cv.height, plain = false) {
    if (g === ctx && look?.loaded && !faceIn()) return;
    // (until all of the next one is in, the one before stays: cleared first, it would flash)
    if (g === ctx && !sheet && (!look?.loaded || !whole(partsNow())) && drawnAt === `${w} ${hh}`) return;
    if (g === ctx) drawnAt = `${w} ${hh}`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh); g.imageSmoothingEnabled = false;
    if (!look?.loaded) return;
    if (sheet) {
      const cols = Math.max(1, Math.floor(w / 130)), rows = Math.ceil(SHEET.length / cols), cw = w / cols, ch = hh / rows, k = Math.max(1, Math.floor(Math.min(cw / 90, ch / 100)));
      SHEET.forEach((a, i) => {
        if (!look.has(a)) return;
        const n = look.frameCount(a), f = running ? Math.floor(last / 250 + i) % n : 0, x = (i % cols + 0.5) * cw, y = Math.floor(i / cols) * ch + ch * 0.82;
        g.setTransform(k, 0, 0, k, Math.round(x), Math.round(y)); const parts = look.compose(a, f, exprNow());
        if (whole(parts)) drawParts(g, assets, parts, 0, 0, right, 1, false);
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(128,128,128,0.95)'; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText((POSES.find((p) => p[0] === a) || [])[1] || a, x, Math.min(hh - 4, y + ch * 0.15));
      });
      return;
    }
    const [x, y] = feet();
    g.setTransform(zoom, 0, 0, zoom, x, y);
    if (!plain) { g.strokeStyle = 'rgba(128,128,128,0.4)'; g.lineWidth = 1 / zoom; g.beginPath(); g.moveTo(-60, 0.5); g.lineTo(60, 0.5); g.stroke(); }
    const parts = partsNow();
    if (!whole(parts)) return;
    drawParts(g, assets, parts, 0, 0, right, 1, false);
    if (plain) return;
    if (onion && ghost?.loaded && ghost.has(action)) {
      const only = Object.assign(ghost.compose(action, frame, null).filter((p) => onion.test(p.node)), { });
      drawParts(g, assets, only, 0, 0, right, 0.45, false);
    }
    for (const [at, colour] of [[hover, 'rgba(31,102,189,0.45)'], [sel, 'rgba(31,102,189,1)']]) {
      const p = at && parts.find((q) => q.node._part === at);
      if (!p) continue;
      g.save(); if (right) g.scale(-1, 1); g.strokeStyle = colour; g.lineWidth = 1 / zoom; g.strokeRect(p.x - 0.5 / zoom, p.y - 0.5 / zoom, p.node._w + 1 / zoom, p.node._h + 1 / zoom); g.restore();
    }
  }
  function tick(now) {
    if (!alive) return;
    if (el.isConnected && !document.hidden) {
      const ms = Math.min(250, now - (last || now));
      if (look?.loaded && running && !drag) {
        if (look.has(action)) { t += ms; const d = Math.max(20, look.delay(action, frame)); if (t >= d) { t = Math.min(t - d, d); advance(); } }
        if (expr && single === null && faceIn()) { et += ms; const n = (look.face?.[expr] || exprNow()?.node)?.[ef], d = Math.max(20, Number(n?.delay) || 500); if (et >= d) { et = 0; advanceFace(); } }
      }
      last = now;
      draw();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------------------------------------------------------------- picking and moving
  /** The parts under a place on the stage that can be picked, the front one first. */
  function under(e) {
    const r = cv.getBoundingClientRect(), [fx, fy] = feet(), x = ((e.clientX - r.left - fx) / zoom) * (right ? -1 : 1), y = (e.clientY - r.top - fy) / zoom;
    if (sheet) return [];
    return partsNow().slice().reverse().filter((p) => p.node._part && o.canMove(p.node) && x >= p.x && y >= p.y && x < p.x + p.node._w && y < p.y + p.node._h && (() => {
      const s = assets.slice(p.node);
      if (!s) return false;
      probe.clearRect(0, 0, 1, 1); probe.drawImage(s.img, s.x + Math.floor(x - p.x), s.y + Math.floor(y - p.y), 1, 1, 0, 0, 1, 1);
      return probe.getImageData(0, 0, 1, 1).data[3] > 20;
    })());
  }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const list = under(e).map((p) => p.node._part), at = list.includes(sel) ? sel : list[0] || null;
    sel = at; o.onPick(at);
    if (at) { drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, at, running }; cv.setPointerCapture(e.pointerId); }
    cv.focus({ preventScroll: true });
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) { hover = under(e)[0]?.node._part || null; cv.style.cursor = hover ? 'grab' : ''; return; }
    const dx = Math.round((e.clientX - drag.x) / zoom) * (right ? -1 : 1), dy = Math.round((e.clientY - drag.y) / zoom);
    if (dx === drag.dx && dy === drag.dy) return;
    o.onMove(drag.at, dx - drag.dx, dy - drag.dy, false); drag.dx = dx; drag.dy = dy;
  });
  const drop = () => { if (!drag) return; const d = drag; drag = null; if (d.dx || d.dy) o.onMove(d.at, 0, 0, true); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by || !sel) return;
    e.preventDefault(); o.onMove(sel, by[0] * (right ? -1 : 1) * (e.shiftKey ? 5 : 1), by[1] * (e.shiftKey ? 5 : 1), true);
  });

  /** What is on the stage once round, saved as a GIF: the character by itself, or every pose. */
  async function saveGif() {
    if (!look || gif.disabled) return;
    gif.disabled = true; gif.textContent = 'Making it...';
    const was = [frame, back, ef, running, last], scale = 2, w = sheet ? 560 : 150, hh = sheet ? 480 : 130, c = canvasOf(w, hh).getContext('2d', { willReadFrequently: true });
    const paper = (() => { for (let e = cv; e; e = e.parentElement) { const v = getComputedStyle(e).backgroundColor; if (v && v !== 'transparent' && !/, 0\)$/.test(v)) return v; } return '#fff'; })();
    try {
      await assets.preload([...lookCanvases(look, sheet ? SHEET : [action]), ...framesOfFace().flatMap((f) => look.compose(action, 0, { ...exprNow(), frame: Number(f) }).map((p) => p.node))]);
      const out = gifWriter(w, hh, scale), snap = (f, x, at) => {
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, hh);
        if (sheet) { running = true; last = at; draw(c, w, hh, true); } else drawParts(c, assets, look.compose(action, f, exprNow() && { ...exprNow(), frame: x }), w / 2, hh - 30, right, 1, true);
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-over'; c.fillStyle = paper; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = 'source-over';
        return c.getImageData(0, 0, w, hh).data;
      };
      if (sheet) for (let i = 0; i < 12; i++) out.add(snap(0, 0, i * 250), 250);
      else {
        // every frame of the pose and of the expression, each for its own time, until both have been round
        const body = []; let f = 0, b = false; do { body.push([f, Math.max(20, look.delay(action, f))]); const n = look.nextFrame(action, f, b); f = n.frame; b = n.back; if (n.wrapped) break; } while (body.length < 60);
        const fn = look.face?.[expr] || exprNow()?.node, faces = framesOfFace().map((x) => [Number(x), Math.max(20, Number(fn?.[x]?.delay) || 500)]), sum = (l) => l.reduce((s, x) => s + x[1], 0), total = Math.max(sum(body), sum(faces), 200);
        const at = (l, ms) => { if (!l.length) return 0; let r = ms % sum(l); for (const [x, d] of l) { if (r < d) return x; r -= d; } return l[0][0]; };
        const marks = new Set([0]); for (const l of [body, faces]) if (l.length) for (let ms = 0; ms < total;) for (const [, d] of l) { ms += d; if (ms < total) marks.add(ms); }
        const list = [...marks].sort((x, y) => x - y).slice(0, 200);
        list.forEach((ms, i) => out.add(snap(at(body, ms), at(faces, ms), ms), (list[i + 1] ?? total) - ms));
      }
      download(out.done(), `${o.name().replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'character'}.gif`);
    } catch (e) { toast(`The GIF could not be made: ${e.message}`, true); }
    [frame, back, ef, running, last] = was;
    gif.disabled = false; gif.textContent = 'Download GIF';
  }
  return {
    el, setPose, setExpr, gif,
    /** Shows this one: { skin, face, hair }, in the clothes of the model. */
    async show(next) {
      const mine = ++seq;
      who = { ...model, ...next };
      const l = await lookOf(who).catch((e) => { toast(e.message, true); return null; });
      if (mine !== seq || !l) return;
      look = l;
      if (!look.has(action)) action = 'stand1';
      if (frame >= look.frameCount(action)) frame = 0;
      if (ef >= Math.max(1, framesOfFace().length)) ef = 0;
      lists(); ready();
    },
    /** Another one shown through this one (`test(node)`: which of its parts), or none. */
    async under(other, test) { if (!other) { ghost = null; onion = null; return; } const g = await lookOf({ ...who, ...other }).catch(() => null); ghost = g; onion = g ? { test } : null; ready(); },
    pick(at) { sel = at; },
    /** Holds an expression on one frame (null: it plays). */
    hold(f) { single = f; if (f !== null) ef = f; },
    say(text) { hint.textContent = text; },
    lists, get action() { return action; }, get expr() { return expr; }, get frame() { return frame; }, get picked() { return sel; },
    stop() { alive = false; },
  };
}
