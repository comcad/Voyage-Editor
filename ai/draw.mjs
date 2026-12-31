/**
 * What the AI sees: maps, characters, NPCs, monsters, items and the UI, drawn by the page's own code (which is the
 * game's) into pictures. Drafts are drawn as they are, before anyone publishes them.
 */
import { openLinks, reactorPoses } from '../src/editor/reactordata.js';
import { GlobalFonts } from '@napi-rs/canvas';
import { Assets, prepare, isCanvas, frames, pad } from '../src/assets.js';
import { CharacterLook, loadZmap, drawParts, setCharSprites, equipPath, lookCanvases } from '../src/character.js';
import { MapView } from '../src/editor/mapview.js';
import { mapPath } from '../src/map.js';
import { MapDoc } from '../src/editor/mapdoc.js';
import { LookArt, placeOf } from '../src/editor/uiart.js';
import { windowUi } from '../src/editor/lookpieces.js';
import { wordsFor } from '../src/editor/lookrules.js';
import { COLOURS, LOGIN, filesOfLook } from '../src/editor/uilook.js';
import { eachPicture, isOwn, makeStyle, paintPixels, cleanStyle, sourcesOf, styleOf } from '../src/editor/player.js';
import { shrink } from '../src/editor/picedit.js';
import { config } from '../src/config.js';
import { api, wrong, isObj, DIRS } from './kit.mjs';
import { viewAt, SCREEN } from './tools/mapkit.mjs';
import { workerData } from 'worker_threads';
import fs from 'fs';
import path from 'path';

config.sheets = false;
setCharSprites(false);
void GlobalFonts;
export const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
export const FAMILY = { map: 'Map', npc: 'Npc', mob: 'Mob', mobskill: 'Skill', reactor: 'Reactor', item: 'Item', pet: 'Item', equip: 'Character', quest: 'Quest', job: 'Skill', skill: 'Skill', gjob: 'Skill', gskill: 'Skill', ui: 'UI', login: 'UI', hair: 'Character', face: 'Character', skin: 'Character' };
const MOST = 1400;   // (as large as an AI looks at one)
/** Behind see-through pictures: light squares, or `dark`. */
export function board(ctx, w, h, dark = false) { ctx.fillStyle = dark ? '#3a3d44' : '#e9ebef'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = dark ? '#43464e' : '#dfe2e8'; for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 8 : 0; x < w; x += 16) ctx.fillRect(x, y, 8, 8); }
/** A canvas no larger than an AI takes. */
export const fit = (c, most = MOST) => { const k = Math.min(1, most / c.width, most / c.height); return k < 1 ? shrink(c, Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))) : c; };

// ---------------------------------------------------------------- the game's files
let shared = null, zmap = null;
export function assets() { shared ??= new Assets('/assets'); zmap ??= loadZmap(shared); return shared; }
/** Before each call: what may have changed since the last is read again. */
export function fresh() {
  if (!shared) return;
  if (shared.imgCache.size > 6000) { shared = null; zmap = null; return; }
  shared.jsonCache.clear();
  for (const k of shared.imgCache.keys()) if (k.includes('_custom/')) shared.imgCache.delete(k);
}
/** Draws again and again until every picture it asks for has come in. */
async function settled(draw, a = assets()) {
  for (let i = 0; i < 12; i++) {
    const was = a.imgCache.size;
    draw();
    const wait = [...a.imgCache.values()].filter((e) => !e.ready && !e.err);
    if (!wait.length && a.imgCache.size === was) return;
    await Promise.race([Promise.all(wait.map((e) => e.promise)), new Promise((r) => setTimeout(r, 15000))]);
  }
}
/** The picture of a node of a tree of `family`, as a canvas. */
export async function pictureOf(node, family) {
  if (typeof node?._canvas !== 'string') return null;
  let img = null;
  // (a tree made ready by prepare() has the family in it already)
  for (const at of [...(node._canvas.startsWith(`${family}/`) ? [node._canvas] : []), `${family}/${node._canvas}`]) {
    const one = new Image();
    if (await new Promise((res) => { one.onload = () => res(true); one.onerror = () => res(false); one.src = `/assets/${at}`; })) { img = one; break; }
  }
  if (!img) return null;
  const c = canvasOf(img.naturalWidth, img.naturalHeight);
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}
const recordOf = (kind, id) => api(`/c/${kind}/${id}`).catch(() => null);
/** Has drafts of these stand in for what players have: [[kind, id]]. */
async function drafts(list) {
  const keys = [...new Set(list.filter(([k, id]) => ['npc', 'mob', 'equip'].includes(k) && id > 0).map(([k, id]) => `${k}:${id}`))];
  if (!keys.length) return;
  const here = await api('/here', { method: 'POST', body: { keys } });
  for (const key of keys) {
    if (here[key]?.here !== 'own') continue;
    const [k, id] = key.split(':'), r = await recordOf(k, id);
    if (r) assets().jsonCache.set(k === 'equip' ? equipPath(Number(id)) : `${FAMILY[k]}/${pad(id, 7)}.img`, Promise.resolve(prepare(structuredClone(r.tree), FAMILY[k])));
  }
}

// ---------------------------------------------------------------- characters
export const SKINS = { 0: 'light', 1: 'tan', 2: 'dark', 3: 'pale', 4: 'blue', 5: 'green', 9: 'white', 10: 'pink' };
/** Has a hair, a face or a skin of the person's drawn as its draft is: made here as publishing makes it. */
export async function putOwn(k, id, tree) {
  const a = assets(), t = cleanStyle(k, structuredClone(tree)), files = new Map(), done = new Map();
  await Promise.all(sourcesOf(k, t).map(async (rel) => files.set(rel, await fetch(`/assets/${rel}.json`).then((r) => (r.ok ? r.json() : null), () => null))));
  const made = makeStyle(k, id, t, (rel) => files.get(rel) || null);
  for (const p of made.paints) {
    const same = `${p.node._canvas}|${JSON.stringify(p.paint)}`;
    if (!done.has(same)) {
      const c = await pictureOf(p.node, 'Character');
      if (c) { const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), key = `_custom/live/${k}${id}/${done.size}`; paintPixels(img.data, p.paint, p.only); g.putImageData(img, 0, 0); a.imgCache.set(`Character/${key}`, { img: c, ready: true, started: true, pri: 0, tries: 0, promise: Promise.resolve(c) }); done.set(same, key); } else done.set(same, p.node._canvas);
    }
    p.node._canvas = done.get(same);
  }
  for (const f of made.files) a.jsonCache.set(f.rel, Promise.resolve(prepare(f.tree, 'Character')));
}
/** The person's own among what a character is, and the game's own they changed. */
async function ownStyles(look) {
  for (const k of ['hair', 'face', 'skin']) { const n = look[k]; if (n === undefined) continue; const { id } = styleOf(k, n), r = await recordOf(k, id); if (r && (isOwn(k, id) || r.state?.draft || r.state?.live)) await putOwn(k, id, r.tree); }
}
/** A character put together: { skin, hair, face, equips, gender }; `worn`: equips not saved yet, by number. */
export async function character(look, worn = null) {
  const a = assets();
  await zmap;
  await drafts((look.equips || []).map((id) => ['equip', id])); await ownStyles(look);
  for (const [id, tree] of worn || []) a.jsonCache.set(equipPath(id), Promise.resolve(prepare(structuredClone(tree), 'Character')));
  const c = new CharacterLook(a, { skin: look.skin ?? 0, face: look.face ?? 20000, hair: look.hair ?? 30030, equips: look.equips || [], gender: look.gender ?? 0 });
  await c.load();
  if (!c.body) wrong(`There is no skin ${look.skin}.`);
  if (!c.hair) wrong(`There is no hair ${look.hair}. Find one with search (kind hair).`);
  if (!c.face) wrong(`There is no face ${look.face}. Find one with search (kind face).`);
  return c;
}
/** A character's frame in a pose, cut to what there is of it: { canvas, origin (its feet), delay }. */
export async function characterFrame(c, action, frame = 0, expr = null, right = false) {
  const a = assets();
  if (!c.has(action)) wrong(`A character has no pose ${action}. There is: ${c.actionList().join(', ')}.`);
  await a.preload(lookCanvases(c, [action]));
  if (expr) { const e = c.face?.[expr.name]; if (e) await a.preload(Object.values(e).flatMap((x) => [x, ...(isObj(x) ? Object.values(x) : [])])); }
  const W = 500, H = 500, big = canvasOf(W, H), g = big.getContext('2d');
  const draw = () => { g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false; drawParts(g, a, c.compose(action, frame, expr), W / 2, 350, right, 1, true); };
  await settled(draw, a);
  draw();
  const cut = trim(big);
  if (!cut) wrong('Nothing of that character shows.');
  return { canvas: cut.canvas, origin: [W / 2 - cut.x, 350 - cut.y], delay: c.delay(action, frame) };
}
/** What isn't empty of a canvas: { canvas, x, y }, or null. */
export function trim(c, least = 4) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let l = Infinity, t = Infinity, r = -1, b = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > least) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  if (r < 0) return null;
  const o = canvasOf(r - l + 1, b - t + 1);
  o.getContext('2d').drawImage(c, -l, -t);
  return { canvas: o, x: l, y: t };
}

// ---------------------------------------------------------------- things with poses
export const posesOf = (tree) => Object.keys(tree || {}).filter((k) => k !== 'info' && isObj(tree[k]) && Object.keys(tree[k]).some((n) => /^\d+$/.test(n) && (isCanvas(tree[k][n]) || typeof tree[k][n]?._uol === 'string')));
/** An NPC's or a monster's frames in a pose, links followed: [{ canvas, origin, delay }]. */
export async function poseFrames(kind, tree, pose = null) {
  let t = prepare(structuredClone(tree), FAMILY[kind]);
  const link = t?.info?.link;
  if (link !== undefined && link !== null && link !== '') t = (await assets().json(`${FAMILY[kind]}/${pad(link, 7)}.img`)) || t;
  if (kind === 'reactor') t = { info: t.info, ...reactorPoses(openLinks(structuredClone(t))) };
  const all = posesOf(t), name = pose || (all.includes('stand') ? 'stand' : all.includes('stand0') ? 'stand0' : all.includes('fly') ? 'fly' : all[0]);
  if (!all.includes(name)) wrong(pose ? `It has no pose ${pose}. It has: ${all.join(', ') || 'none'}.` : 'It has no pictures yet.');
  const out = [];
  for (const n of frames(t[name])) { const canvas = await pictureOf(n, FAMILY[kind]); if (canvas) out.push({ canvas, origin: n.origin || [0, 0], delay: Math.abs(Number(n.delay) || 100) }); }
  return { pose: name, poses: all, list: out };
}
/** Frames side by side on one ground, two times their size when they are small. */
export function strip(list, { most = 8, label = null, ground = true } = {}) {
  const some = list.slice(0, most), l = Math.max(...some.map((f) => f.origin[0])), r = Math.max(...some.map((f) => f.canvas.width - f.origin[0])), t = Math.max(...some.map((f) => f.origin[1])), b = Math.max(...some.map((f) => f.canvas.height - f.origin[1]));
  const k = Math.max(l + r, t + b) < 160 ? 3 : Math.max(l + r, t + b) < 300 ? 2 : 1, w = Math.max(40, (l + r + 16) * k), h = (t + b + 16) * k + (label ? 14 : 0), c = canvasOf(w * some.length, h), g = c.getContext('2d');
  board(g, c.width, c.height); g.imageSmoothingEnabled = false;
  some.forEach((f, i) => {
    const x = i * w + (l + 8) * k, y = (t + 8) * k;
    if (ground) { g.strokeStyle = 'rgba(200, 60, 60, 0.5)'; g.beginPath(); g.moveTo(i * w + 6, y + 0.5); g.lineTo(i * w + w - 6, y + 0.5); g.stroke(); }
    g.drawImage(f.canvas, x - f.origin[0] * k, y - f.origin[1] * k, f.canvas.width * k, f.canvas.height * k);
    if (label) text(g, label(f, i), i * w + w / 2, h - 13);
  });
  return fit(c);
}
export function text(g, s, x, y, { align = 'center', size = 11, ink = '#20242c', back = null } = {}) {
  g.font = `${size}px Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'top';
  if (back) { const w = g.measureText(s).width + 6; g.fillStyle = back; g.fillRect(align === 'center' ? x - w / 2 : x - 3, y - 1, w, size + 4); }
  g.fillStyle = ink; g.fillText(s, x, y);
}
/** Many pictures with a word under each: [{ canvas, label }]. */
export function sheet(list, { cell = 84, across = 0, cap = 2 } = {}) {
  const n = across || Math.min(list.length, Math.max(1, Math.floor(1200 / cell))), rows = Math.ceil(list.length / n), H = cell + 26, c = canvasOf(n * cell, rows * H), g = c.getContext('2d');
  board(g, c.width, c.height);
  list.forEach(({ canvas, label }, i) => {
    const x = (i % n) * cell, y = Math.floor(i / n) * H;
    g.strokeStyle = '#c4c9d2'; g.strokeRect(x + 0.5, y + 0.5, cell, H);
    if (canvas) {
      const k = Math.min(cap, (cell - 8) / canvas.width, (cell - 8) / canvas.height), kk = k >= 1 ? Math.floor(k) : k, img = kk < 1 ? shrink(canvas, Math.max(1, Math.round(canvas.width * kk)), Math.max(1, Math.round(canvas.height * kk))) : canvas;
      g.imageSmoothingEnabled = false;
      const w = canvas.width * kk, h = canvas.height * kk;
      g.drawImage(img, Math.round(x + (cell - w) / 2), Math.round(y + (cell - h) / 2), w, h);
    }
    const lines = String(label).match(new RegExp(`.{1,${Math.floor(cell / 5.6)}}`, 'g')) || [''];
    lines.slice(0, 2).forEach((l, j) => text(g, l, x + cell / 2, y + cell + j * 11, { size: 10 }));
  });
  return c;
}

// ---------------------------------------------------------------- maps
/**
 * A map, or the part `area` ([left, top, right, bottom]) of it, as the editor draws it. `marks`: the ground, the ropes,
 * the portals and who stands where; `grid`: lines with their numbers, to place things by. `clean`: neither. `player`:
 * the game's screen for one standing there, with the backgrounds where they are then.
 */
/**
 * How much of a player's screen nothing is drawn on, for each of these places: [{ player, share (0 to 1), box }]. Drawn
 * at a quarter of the size, without anyone on the map.
 */
export async function holes(rec, players, screen) {
  if (!players.length) return [];
  const doc = new MapDoc({ id: rec.id, tree: rec.tree, name: rec.words }), z = 0.25, c = canvasOf(screen[0] * z, screen[1] * z), out = [];
  Object.assign(c, { clientWidth: c.width, clientHeight: c.height, addEventListener() {}, focus() {}, style: {} });
  const v = new MapView(c, {});
  v.assets = assets(); v.layer = -1; v.show.life = false; v.show.reactors = false; v.marks = () => {}; v.redraw = () => {}; v.fit = () => {};
  await v.open(doc);
  if (!v.map) return [];
  // (what it is wiped with isn't drawn: what nothing covers stays clear)
  const g = v.ctx, fill = g.fillRect.bind(g);
  g.fillRect = (x, y, w, h) => { if (!x && !y && w === c.width && h === c.height && g.fillStyle === '#2b2d31') g.clearRect(x, y, w, h); else fill(x, y, w, h); };
  v.zoom = z;
  for (const player of players) {
    const b = viewAt(doc, player, screen); v.cam = { x: b.l, y: b.t };
    await settled(() => { v.listItems(); v.draw(); }); v.draw();
    const { data } = g.getImageData(0, 0, c.width, c.height); let n = 0, l = Infinity, t = Infinity, r = -1, m = -1;
    for (let i = 3, p = 0; i < data.length; i += 4, p++) if (data[i] < 128) { const x = p % c.width, y = (p - x) / c.width; n++; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); m = Math.max(m, y); }
    out.push({ player, share: n / (c.width * c.height), box: n ? { l: Math.round(b.l + l / z), r: Math.round(b.l + (r + 1) / z), t: Math.round(b.t + t / z), b: Math.round(b.t + (m + 1) / z) } : null });
  }
  return out;
}
export async function drawMap(rec, { area = null, player = null, screen = SCREEN, clean = false, marks = !clean && !player, grid = !clean && !player, width = 1200, layer = -1, only = null } = {}) {
  const doc = new MapDoc({ id: rec.id, tree: rec.tree, name: rec.words }), b = player ? viewAt(doc, player, screen) : area ? { l: Math.min(area[0], area[2]), t: Math.min(area[1], area[3]), r: Math.max(area[0], area[2]), b: Math.max(area[1], area[3]) } : doc.bounds();
  const w = Math.max(40, b.r - b.l), h = Math.max(40, b.b - b.t), z = player ? Math.min(1, MOST / w, MOST / h) : Math.min(2, width / w, 1000 / h), c = canvasOf(w * z, h * z);
  Object.assign(c, { clientWidth: c.width, clientHeight: c.height, addEventListener() {}, focus() {}, style: {} });
  await drafts(Object.values(rec.tree.life || {}).filter(isObj).map((n) => [n.type === 'm' ? 'mob' : 'npc', Number(n.id)]));
  const v = new MapView(c, {});
  v.assets = assets(); v.layer = layer;
  const on = marks === true ? null : marks === false ? [] : marks;
  if (on) Object.assign(v.show, { footholds: on.includes('ground'), ropes: on.includes('ropes'), portals: on.includes('portals'), seats: on.includes('seats') });
  if (marks === false) v.marks = () => {};
  if (only) Object.assign(v.show, { backs: only.includes('backgrounds'), scenery: only.includes('scenery'), life: only.includes('life') });
  v.redraw = () => {}; v.fit = () => {};
  await v.open(doc);
  if (!v.map) wrong(v.busy || 'This map can’t be drawn.');
  v.zoom = z; v.cam = { x: b.l, y: b.t };
  await settled(() => { v.listItems(); v.draw(); });
  v.draw();
  if (/can’t be drawn/.test(v.busy)) wrong(v.busy);
  if (grid) {
    const g = c.getContext('2d'), step = [50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => s * z >= 90) || 10000;
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 1;
    for (let x = Math.ceil(b.l / step) * step; x <= b.r; x += step) { const p = Math.round((x - b.l) * z) + 0.5; g.strokeStyle = x ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, c.height); g.stroke(); text(g, `x ${x}`, Math.min(c.width - 40, p + 3), 2, { align: 'left', ink: '#fff', back: 'rgba(0,0,0,0.6)' }); }
    for (let y = Math.ceil(b.t / step) * step; y <= b.b; y += step) { const p = Math.round((y - b.t) * z) + 0.5; g.strokeStyle = y ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(0, p); g.lineTo(c.width, p); g.stroke(); text(g, `y ${y}`, 3, Math.min(c.height - 14, p + 2), { align: 'left', ink: '#fff', back: 'rgba(0,0,0,0.6)' }); }
  }
  return { canvas: c, bounds: b, zoom: z };
}

// ---------------------------------------------------------------- pictures kept, to compare and to download
const RENDERS = path.join(path.dirname(workerData?.uploads || '.'), 'renders'), KEPT = 200;
const renderFile = (name) => { const n = String(name).trim().replace(/\.png$/i, ''); if (!/^[\w][\w .-]{0,59}$/.test(n)) wrong('A kept picture’s name is letters, digits, spaces, - and _, 60 at most.'); return path.join(RENDERS, `${n}.png`); };
export const rendersKept = () => { try { return fs.readdirSync(RENDERS).filter((f) => f.endsWith('.png')).map((f) => ({ name: f.slice(0, -4), at: fs.statSync(path.join(RENDERS, f)).mtimeMs })).sort((p, q) => q.at - p.at); } catch { return []; } };
/** Keeps a picture under a name, and gives its address with the answer. */
export function keepRender(canvas, name, answer) {
  const file = renderFile(name);
  fs.mkdirSync(RENDERS, { recursive: true });
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
  for (const r of rendersKept().slice(KEPT)) fs.rmSync(path.join(RENDERS, `${r.name}.png`), { force: true });
  const n = path.basename(file, '.png');
  answer.offer = { file, name: `${n}.png` };
  answer.line(`Kept the picture as “${n}”: data/ai/renders/${n}.png in the editor’s own folder, if you can read files there. To download it, within 30 minutes: curl -o "${n}.png" "{{file}}"`, `To see it again or beside others: view, kind render, ids ["${n}", ...].`);
}
export async function readRender(name) { const file = renderFile(name); if (!fs.existsSync(file)) wrong(`No picture is kept as “${name}”. There are: ${rendersKept().slice(0, 40).map((r) => r.name).join(', ') || 'none'}.`); const { loadImage } = await import('@napi-rs/canvas'), i = await loadImage(fs.readFileSync(file)), c = canvasOf(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c; }

// ---------------------------------------------------------------- the UI and the login
let recorded = null;
async function recordedScreens() {
  if (!recorded) {
    const data = await fetch('/ui-screens.json').then((r) => r.json());
    recorded = () => data.screens.map((s) => ({ ...s, ops: s.ops.map((o) => (o[0] === 'i' ? { k: 'i', p: data.pics[o[1]], x: o[2], y: o[3], w: o[4], h: o[5], o: o[6], a: o[7] ?? 1, s: o[8] || null } : o[0] === 't' ? { k: 't', t: o[1], x: o[2], y: o[3], c: o[4], f: o[5], al: o[6], b: o[7] } : { k: o[0], x: o[1], y: o[2], w: o[3], h: o[4], c: o[5] })) }));
  }
  return recorded();
}
/** The windows (or the login's steps) there are: [{ id, name, group, cls }]. */
export async function screenList(kind) { return (await recordedScreens()).filter((s) => (s.cls === 'Login') === (kind === 'login')); }

/** A look (or a login screen) with the tools the editor's page has for it. `size`: the player's screen, for the bar. */
export async function dressing(kind, rec, size = null) {
  const LOG = kind === 'login', art = new LookArt(() => {}, Object.keys(filesOfLook(kind)));
  await art.loadAll();
  art.wear(rec.tree);
  const screens = await screenList(kind), known = new Map(), paths = new Set(screens.flatMap((s) => s.ops.filter((o) => o.k === 'i' && placeOf(o.p)).map((o) => o.p)));
  for (const p of paths) { const e = art.piece(p); if (e) known.set(e.base, e); }
  const pieceOf = (p) => art.piece(p)?.base || p;
  const host = {
    login: LOG, rec: () => rec, theirs: () => false, image: (url) => art.image(url), settled: (url) => art.settled(url), urlOf: (n) => `/assets/UI/${n._canvas}`, hidden: () => true, keep() {}, touched() { art.wear(rec.tree); }, redraw() {}, side() {}, picked() {}, picPicked: () => null, pickPic() {},
    sizeOf: (path) => { const n = art.node(path, false) || art.node(path, true); return n ? [n._w, n._h] : null; },
    grownBy: (path) => { const was = art.node(path, true), now = art.node(path, false); return was && now ? [now._w - was._w, now._h - was._h] : [0, 0]; },
    keysOf: (pic) => { const e = known.get(pic) || art.piece(pic); return e ? e.parts.map((x) => x.path) : [pic]; }, pieceOf, isPiece: (p) => !!placeOf(p), nameOf: (pic) => art.piece(pic)?.name || pic,
  };
  const own = windowUi(host);
  own.prepare(screens);
  if (size) own.sizeBar?.(size);
  return { art, own, screens, rec, LOG, pieceOf };
}
/** One window, or one step of the login, drawn as a look has it: { canvas, rows (what is on it, the one on top first), box }. */
export async function drawScreen(d, id, { labels = false, scale = 0 } = {}) {
  const { art, own, LOG, rec } = d, s = d.screens.find((x) => x.id === id) || d.screens.find((x) => x.name.toLowerCase() === String(id).toLowerCase());
  if (!s) wrong(`There is no screen ${id}. There is: ${d.screens.map((x) => `${x.id} (${x.name})`).join(', ')}.`);
  own.at(s);
  const c0 = rec.tree[LOG ? LOGIN : COLOURS] || {}, map = LOG ? c0.colours || {} : { ...c0.every, ...c0.windows?.[s.cls] }, col = (c) => map[c] || c, all = own.sequence(s), see = own.seeAll();
  const placed = (o) => {
    const [sx, sy] = own.shift(o), n = placeOf(o.p) ? art.node(o.p) : null, b = n && art.node(o.p, true);
    if (placeOf(o.p) && (!n || !b)) return null;
    let d2 = { url: n ? art.urlOf(o.p, n) : `/assets/${o.p}.png`, x: o.x + sx, y: o.y + sy, w: o.w, h: o.h, crop: o.s };
    if (n) {
      if (o.o) { d2.x += (b.origin?.[0] || 0) - (n.origin?.[0] || 0); d2.y += (b.origin?.[1] || 0) - (n.origin?.[1] || 0); }
      const rx = n._w / b._w, ry = n._h / b._h, q = o.s;
      if (o.on === 'frame' && !own.view().plain) Object.assign(d2, { x: 0, y: 0, crop: null });
      else Object.assign(d2, { w: (q ? o.w === q[2] : o.w === b._w) ? o.w * rx : o.w, h: (q ? o.h === q[3] : o.h === b._h) ? o.h * ry : o.h, crop: q ? [q[0] * rx, q[1] * ry, q[2] * rx, q[3] * ry] : null });
    }
    const r = own.ruleOf(o, d2);
    return r ? { ...d2, x: d2.x + r.dx - (d2.w * (r.size - 1)) / 2, y: d2.y + r.dy - (d2.h * (r.size - 1)) / 2, w: d2.w * r.size, h: d2.h * r.size, see: r.see, flip: r.flip, hide: r.hide } : d2;
  };
  const boxOf = (o) => { const b = o.key ? own.boxAt(o) : o.k === 'i' ? placed(o) : own.rectOf(o); if (!b) return null; const t = own.putOf(o); return { x: b.x * t.kx + t.x, y: b.y * t.ky + t.y, w: b.w * t.kx, h: b.h * t.ky, hide: b.hide || (o.k !== 'i' && own.ruleOf(o)?.hide) }; };
  // the view: all of the login or of a whole-screen window, else round what the window draws
  let box = { x: 0, y: 0, w: s.w, h: s.h };
  if (LOG) { const v = own.view(); box = { x: 0, y: 0, w: v.w, h: v.h }; } else if (s.cls === 'StatusBar') { const v = own.canvas?.(); box = v && (v.w !== 800 || v.h !== 600) ? { x: 0, y: 0, w: v.w, h: v.h } : { x: 0, y: Math.max(0, Math.min(...s.ops.map((o) => o.y)) - 12), w: 800, h: 0 }; if (!box.h) box.h = 600 - box.y; } else if (s.w < 790) {
    for (const o of all) { const b = boxOf(o); if (!b || b.hide) continue; const r = Math.max(box.x + box.w, Math.min(s.w + 300, b.x + b.w)), q = Math.max(box.y + box.h, Math.min(s.h + 300, b.y + b.h)); box.x = Math.min(box.x, Math.max(-300, b.x)); box.y = Math.min(box.y, Math.max(-300, b.y)); box.w = r - box.x; box.h = q - box.y; }
    box = { x: Math.floor(box.x - 6), y: Math.floor(box.y - 6), w: Math.ceil(box.w + 12), h: Math.ceil(box.h + 12) };
  }
  const k = scale || (box.w < 420 && box.h < 420 ? 2 : Math.min(1, MOST / box.w, MOST / box.h)), c = canvasOf(box.w * k, box.h * k), g = c.getContext('2d');
  const paint = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); board(g, c.width, c.height, true);
    for (const o of all) {
      const t = own.putOf(o);
      g.save(); g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k); g.imageSmoothingEnabled = k % 1 !== 0;
      g.translate(t.x, t.y); g.scale(t.kx, t.ky);
      if (o.key) { own.paint(g, o); g.restore(); continue; }
      if (o.k === 'i') {
        const p = placed(o), img = p && !p.hide ? art.image(p.url) : null;
        if (img) { g.globalAlpha = o.a * (p.see ?? 1) * see; let { x, y } = p; if (p.flip) { g.translate(x + p.w, y); g.scale(-1, 1); x = 0; y = 0; } if (p.crop) g.drawImage(img, ...p.crop, x, y, p.w, p.h); else g.drawImage(img, x, y, p.w, p.h); }
      } else {
        const r = own.ruleOf(o);
        if (!r?.hide) {
          g.globalAlpha = (r?.see ?? 1) * see;
          if (o.k === 't') {
            const [mx, my] = own.shift(o), x = o.x + mx + (r?.dx || 0), y = o.y + my + (r?.dy || 0), says = wordsFor(o.t, r);
            g.font = own.fontOf(o, r); g.textAlign = o.al; g.textBaseline = o.b;
            if (r?.edge) { g.strokeStyle = r.edge; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(says, x, y); }
            g.fillStyle = r?.ink || col(o.c); g.fillText(says, x, y);
          } else { const b = own.rectOf(o); if (o.k === 'r') { g.fillStyle = r?.ink || col(o.c); g.fillRect(b.x, b.y, b.w, b.h); } else { g.strokeStyle = r?.ink || o.c; g.strokeRect(b.x, b.y, b.w, b.h); } }
        }
      }
      g.restore();
    }
  };
  for (let i = 0; i < 6; i++) { const was = art.images.size; paint(); await Promise.all([...art.images.values()].map((e) => e.done)); if (was === art.images.size) break; }
  paint();
  const rows = own.rowsOf(all).map((r) => {
    const bs = r.ops.map(boxOf).filter(Boolean), l = Math.min(...bs.map((b) => b.x)), t = Math.min(...bs.map((b) => b.y)), rr = Math.max(...bs.map((b) => b.x + b.w)), b = Math.max(...bs.map((x) => x.y + x.h));
    return { ref: r.ref, name: own.nameOfRow(r), hidden: !(r.ops[0].key && r.ops[0].k !== 'own') && own.isHidden(r), fixed: !!r.fixed, inside: r.inside?.map((x) => x.ref), box: bs.length ? [l, t, rr - l, b - t].map(Math.round) : null, text: r.ops[0].k === 't' ? r.ops[0].t : undefined };
  });
  if (labels) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 1;
    rows.forEach((r, i) => { if (!r.box || r.hidden) return; const [x, y, w, h] = [(r.box[0] - box.x) * k, (r.box[1] - box.y) * k, r.box[2] * k, r.box[3] * k]; if (w * h > c.width * c.height * 0.5) return; g.strokeStyle = '#ff2e88'; g.strokeRect(x + 0.5, y + 0.5, w, h); text(g, String(i + 1), Math.max(0, x), Math.max(0, y), { align: 'left', size: 10, ink: '#fff', back: '#ff2e88' }); });
  }
  return { canvas: fit(c), rows, box, screen: s };
}
export { MapDoc, mapPath, DIRS, prepare, placeOf };
