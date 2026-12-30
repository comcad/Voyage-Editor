/** Maps: made, read and changed, with everything that stands on them. */
import { MapDoc, blankMap, NO_MAP, KINDS } from '../../src/editor/mapdoc.js';
import { api, str, int, num, bool, one, arr, obj, ref, any, wrong, isObj, idOf, open, save, called, nameOf, numberFor, find, knownWords, RESTART } from '../kit.mjs';
import { SOURCE, make, within, keep, mine, settle } from '../pics.mjs';
import { drawMap, holes, keepRender } from '../draw.mjs';
import { publish, problemsOf } from './general.mjs';
import { THINGS_ON, COPIED } from '../actions.mjs';
import { lint, ways, standing } from './lint.mjs';
import { setTree, seatsOf, framesOf, viewAt, start, middle, storedFor, shownAt, footOf, backPicture, backsSeen, freeSeats, boxOf, copyOnto, measure, edges, summary } from './mapkit.mjs';

export const PLACE = obj({
  map: ref('Which map'), x: int('Where, across (the middle of the widest ground when left out)'), y: int('Where, down: it stands on the first ground at or under it (the lowest ground when left out)'), faces: one(['left', 'right']), roam: int('How far it may walk to each side', { minimum: 0 }),
  count: int('For a monster: how many, spread out', { minimum: 1, maximum: 60 }), from: int('For several: from this x'), to: int('For several: to this x'), respawn: int('For a monster: seconds until it comes back (as usual when left out; -1: never)'),
}, ['map'], 'Stands it on a map', { plain: () => 'map' });
const docOf = (r) => new MapDoc({ id: r.id, tree: r.tree, name: r.words });
/** The grounds one can stand on: runs of footholds going on without a gap, widest first: [{ l, r, y }]. */
function floors(doc) {
  const f = doc.footholds().filter((x) => x.n.x1 < x.n.x2), by = new Map(f.map((x) => [x.id, x])), seen = new Set(), out = [];
  for (const s of f) {
    if (seen.has(s.id)) continue;
    let a = s; const back = new Set([s.id]);
    while (by.has(a.n.prev) && !back.has(a.n.prev)) { a = by.get(a.n.prev); back.add(a.id); }
    const run = [];
    for (let b = a; b && !seen.has(b.id); b = by.get(b.n.next)) { seen.add(b.id); run.push(b); }
    const ys = run.flatMap((x) => [x.n.y1, x.n.y2]);
    out.push({ l: run[0].n.x1, r: run[run.length - 1].n.x2, top: Math.min(...ys), bottom: Math.max(...ys), layer: Number(run[0].layer) });
  }
  return out.sort((a, b) => (b.r - b.l) - (a.r - a.l));
}
const groundAt = (doc, x, y) => {
  if (y !== undefined) return doc.groundBelow(x, y - 4) || doc.groundBelow(x, -1e6);
  let best = null;
  for (const f of doc.footholds()) { const { x1, y1, x2, y2 } = f.n; if (!(x1 < x2) || x < x1 || x > x2) continue; const g = Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)); if (!best || g > best.y) best = { id: f.id, y: g, layer: Number(f.layer) }; }
  return best;
};
/** Puts an NPC ("n") or monsters ("m") on a map that is open; says where, in words. */
function putLife(doc, type, id, p) {
  const all = floors(doc);
  if (!all.length) wrong('The map has no ground to stand on.');
  const many = p.count || 1, wide = all[0], xs = [];
  if (many > 1) { let l = p.from ?? (p.x !== undefined ? p.x - 60 * many / 2 : wide.l + 40), r = p.to ?? (p.x !== undefined ? p.x + 60 * many / 2 : wide.r - 40); if (l > r) [l, r] = [r, l]; for (let i = 0; i < many; i++) xs.push(Math.round(l + ((r - l) * (i + 0.5)) / many)); } else xs.push(p.x ?? p.from ?? Math.round((wide.l + wide.r) / 2));
  const keys = [], out = [];
  for (const x of xs) {
    const g = groundAt(doc, x, p.y ?? (p.x === undefined && many === 1 ? wide.top - 20 : undefined));
    if (!g) { out.push(`there is no ground under x ${x}`); continue; }
    const run = all.find((f) => x >= f.l && x <= f.r && g.y >= f.top - 2 && g.y <= f.bottom + 2) || wide, roam = p.roam ?? (type === 'm' ? 400 : 50);
    const at = doc.add(['life'], { type, id: String(id).padStart(7, '0'), x, y: g.y, mobTime: type === 'm' ? p.respawn ?? 0 : 0, f: p.faces === 'right' ? 1 : 0, hide: 0, fh: g.id, cy: g.y, rx0: Math.max(run.l + 10, x - roam), rx1: Math.min(run.r - 10, x + roam) });
    keys.push(at.join('/')); out.push(`(${x}, ${g.y})`);
  }
  if (!keys.length) wrong(`It can’t stand there: ${out[0]}. The grounds: ${all.slice(0, 8).map((f) => `x ${f.l} to ${f.r} at y ${f.top}`).join('; ')}.`);
  return { keys, text: out.join(', ') };
}
export async function placeLife(type, id, place, a) {
  const n = await idOf('map', place.map, a), rec = await open('map', n), doc = docOf(rec), r = putLife(doc, type, id, place);
  await save(rec);
  return `Stands on ${called('map', n, nameOf('map', rec))} at ${r.text} (${r.keys.slice(0, 3).join(', ')}${r.keys.length > 3 ? '...' : ''}); the map is a draft too.`;
}
/** Puts a reactor on a map (place: { map, x, y, respawn }): on the ground there when y is left out. */
export async function placeReactor(id, place, a, back = 0) {
  const n = await idOf('map', place.map, a), rec = await open('map', n), doc = docOf(rec), x = Math.round(place.x), y = Math.round(place.y ?? groundAt(doc, x)?.y ?? 0), p = doc.addReactor(String(id).padStart(7, '0'), x, y, place.respawn ?? back);
  await save(rec);
  return `Stands on ${called('map', n, nameOf('map', rec))} at (${x}, ${y}), as ${p.join('/')}; the map is a draft too.`;
}

// ---------------------------------------------------------------- the ground, of tiles
const count = (o) => Object.keys(o || {}).filter((k) => /^\d+$/.test(k) && o[k]?._canvas).length;
/**
 * A block of ground from tiles, its floor at `y` from `x` (as near `width` as whole tiles go), `rows` tiles deep (0: a
 * thin platform), with its footholds and, for a block, the walls at its sides.
 */
/** The tile set a map has most of. */
const mostUsed = (tree) => [0, 1, 2, 3, 4, 5, 6, 7].map((l) => tree[l]).filter((l) => l?.info?.tS && l.info.tS !== 'custom').sort((p, q) => Object.keys(q.tile || {}).length - Object.keys(p.tile || {}).length)[0]?.info.tS;
/**
 * A block of ground: its body, edges and footholds. `down_to`: it stands on the ground at that height, as one with it: no
 * bottom edge, that ground's grass and floor under it gone, and one walks from the one onto the other.
 */
async function buildGround(doc, { tiles, x, y, width, rows = 2, layer, slope_left: up = 0, slope_right: down = 0, down_to: base }, a) {
  const t = await setTree('Tile', tiles);
  if (!t || tiles === 'custom') wrong(`There is no tile set “${tiles}”. search (kind tile_set) lists them; some: grassySoil, woodMarble, snowyLightrock, deepCave, dayDesert.`);
  const L = doc.tileLayer(layer ?? 1, tiles);
  if (L === null) wrong(`Every layer has tiles of another set already, so ${tiles} can’t be added.`);
  const surface = (n) => { const f = Array.isArray(n?.foothold) ? n.foothold : null; return f ? f[0][1] : null; }, drop = -(surface(t.enH0?.[0]) ?? -25), side = Math.abs(t.enV0?.[0]?.foothold?.[0]?.[0] ?? 38), cols = Math.max(1, Math.round(width / 90)), top = y + drop, on = base !== undefined;
  if (on) { if (base <= y) wrong('down_to has to be below y (a larger number).'); rows = Math.ceil((base - y) / 60); }
  let k = 0;
  const pick = (u) => { const n = count(t[u]); return n ? String((k++ * 7 + 3) % n) : null; }, put = (u, tx, ty) => { const no = pick(u); if (no !== null) doc.addTile(L, { tS: tiles, u, no }, tx, ty); };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) put('bsc', x + 90 * c, top + 60 * r);
  for (let c = 0; c < cols; c++) { put('enH0', x + 90 * c, top); if (!on) put('enH1', x + 90 * c, top + 60 * rows); }
  for (let r = 0; r < rows; r++) { if (!up) put('enV0', x, top + 60 * r); if (!down) put('enV1', x + 90 * cols, top + 60 * r); }
  if (!up) { put('edU', x, top); if (!on) put('edD', x, top + 60 * rows); }
  if (!down) { put('edU', x + 90 * cols, top); if (!on) put('edD', x + 90 * cols, top + 60 * rows); }
  const end = x + 90 * cols, pts = [];
  // slopes lead down from the floor, 90 across and 60 down a step, the block's body under them
  const steps = async (n, right) => { if (!n) return []; const u = right ? 'slRU' : 'slLU'; if (!count(t[u])) { a.note(`${tiles} has no slopes.`); return []; } const out = []; for (let i = 0; i < n; i++) { const sx = right ? end + 90 * i : x - 90 * i, sy = top + 60 * (i + 1); put(u, sx, sy); for (let r = i + 1; r < rows; r++) put('bsc', right ? sx : sx - 90, top + 60 * r); if (rows > i && !on) put('enH1', right ? sx : sx - 90, top + 60 * Math.max(rows, i + 1)); out.push({ x: right ? sx + 90 : sx - 90, y: y + 60 * (i + 1) }); } return out; };
  const l = await steps(up, false), r = await steps(down, true);
  if (rows && !up) pts.push({ x: x - side, y: top + 60 * rows }, { x: x - side, y });
  else if (!up) pts.push({ x: x - side, y });
  pts.push(...l.reverse(), { x, y });
  for (let c = 1; c <= cols; c++) pts.push({ x: x + 90 * c, y });
  pts.push(...r);
  if (!down) pts.push({ x: end + side, y });
  if (rows && !down) pts.push({ x: end + side, y: top + 60 * rows });
  const at = { layer: L, l: x - (up ? 90 * up : side), r: end + (down ? 90 * down : side), y, bottom: on ? base : top + 60 * rows };
  if (!on) { doc.addFootholds(L, pts); return at; }
  while (pts.length && pts[0].y > base) pts.shift();
  while (pts.length && pts[pts.length - 1].y > base) pts.pop();
  if (pts[0].y !== base) pts.unshift({ x: pts[0].x, y: base });
  if (pts[pts.length - 1].y !== base) pts.push({ x: pts[pts.length - 1].x, y: base });
  const had = new Set(doc.footholds().map((f) => f.id)), low = doc.footholds().filter((f) => f.n.y1 === base && f.n.y2 === base && f.n.x1 < f.n.x2 && f.n.x2 > at.l && f.n.x1 < at.r);
  doc.addFootholds(L, pts);
  const mine = doc.footholds().filter((f) => !had.has(f.id)), first = mine.find((f) => !f.n.prev), last = mine.find((f) => !f.n.next), all = new Map(doc.footholds().map((f) => [f.id, f]));
  let next = Math.max(...all.keys()) + 1;
  for (const f of low) {
    const { x1, x2 } = f.n, list = doc.tree.foothold[f.layer][f.group], after = all.get(Number(f.n.next)), before = all.get(Number(f.n.prev));
    if (x1 < at.l) {   // (what is left of it on the left leads onto the block; what is on the right gets a number of its own)
      if (x2 > at.r) { const id = next++; list[id] = { ...f.n, x1: at.r, x2, prev: last.id }; last.n.next = id; if (after) after.n.prev = id; }
      f.n.x2 = at.l; f.n.next = first.id; first.n.prev = f.id;
    } else if (x2 > at.r) { f.n.x1 = at.r; f.n.prev = last.id; last.n.next = f.id; }
    else { if (x1 === at.l && before) { before.n.next = first.id; first.n.prev = before.id; } if (x2 === at.r && after) { after.n.prev = last.id; last.n.next = after.id; } delete list[f.id]; }
  }
  const from = x - 90 * Math.max(0, up - 1), to = end + 90 * Math.max(0, down - 1);
  for (let l = 0; l < 8; l++) for (const [k, n] of Object.entries(doc.tree[l]?.tile || {})) if (/^(?:enH0|edU)$/.test(n?.u) && Math.abs(n.y - (base + drop)) < 8 && n.x >= from - 45 && n.x + (n.u === 'enH0' ? 90 : 0) <= to + 45 && !(n.u === 'edU' && (n.x < from || n.x > to))) delete doc.tree[l].tile[k];
  // who stood there stands on it now, and so do those who arrive
  const over = (n) => n.x > at.l && n.x < at.r && Math.abs((n.cy ?? n.y) - base) < 30;
  for (const n of Object.values(doc.tree.life || {})) if (n && over(n)) { const g = groundAt(doc, n.x); if (g) Object.assign(n, { y: g.y, cy: g.y, fh: g.id }); }
  for (const n of Object.values(doc.tree.portal || {})) if (n && over(n)) { const g = groundAt(doc, n.x); if (g) n.y = g.y - (n.pt === 0 ? 10 : 0); }
  return at;
}

const ACTION = { type: 'object', properties: { do: one(Object.keys(THINGS_ON)) }, required: ['do'], additionalProperties: true };
const ACTIONS = arr(ACTION, `What to do, in order (guide topic actions has an example of each); each { "do": ... } with: ${Object.entries(THINGS_ON).map(([k, [, need, may]]) => `${k}: ${need}${may ? `${need ? '; ' : ''}may have ${may}` : ''}`).join(' | ')}`, { minItems: 1, maxItems: 400 });
const N = (v, what, d) => { if (v === undefined || v === null) { if (d !== undefined) return d; wrong(`${what} is needed.`); } const n = Number(v); if (!Number.isFinite(n)) wrong(`${what} has to be a number.`); return n; };
const PORTAL = { visible: 2, invisible: 1, touch: 3, spawn: 0, script: 7, hidden: 10 }, REPEAT = { no: 0, across: 1, down: 2, both: 3 };
const GROUPS = { npcs: (i) => i.kind === 'life' && i.n.type === 'n', monsters: (i) => i.kind === 'life' && i.n.type === 'm', portals: (i) => i.kind === 'portal' && i.n.pt !== 0, ropes: (i) => i.kind === 'rope', seats: (i) => i.kind === 'seat', reactors: (i) => i.kind === 'reactor', objects: (i) => i.kind === 'obj', tiles: (i) => i.kind === 'tile', backgrounds: (i) => i.kind === 'back', ground: (i) => i.kind === 'foothold' };

/** Where on a map a portal back goes when nobody says: near where players arrive, on ground they see, off its other portals. */
function backPlace(doc) {
  const e = edges(doc), doors = Object.values(doc.tree.portal || {}).filter(isObj), start = doors.find((p) => p.pt === 0), clear = (x, y) => !doors.some((p) => p.pt !== 0 && Math.abs(p.x - x) < 90 && Math.abs(p.y - y) < 60);
  const at = (x, y) => { if (x < e.l + 40 || x > e.r - 40) return false; const g = groundAt(doc, x, y); return g && g.y > e.t + 60 && g.y <= e.b && (y === undefined || Math.abs(g.y - y) < 160) && clear(x, g.y); };
  if (start) for (let d = 120; d <= 1200; d += 60) for (const s of [1, -1]) if (at(start.x + s * d, start.y)) return Math.round(start.x + s * d);
  for (const f of floors(doc)) for (let x = Math.max(f.l + 60, e.l + 60); x < Math.min(f.r - 40, e.r - 40); x += 60) if (at(x)) return Math.round(x);
  return start && at(start.x, start.y) ? start.x : null;
}
/** The layer something that stands on the ground goes in: the ground's own, so that people walk in front of it. */
const layerAt = (doc, x, y) => { const g = groundAt(doc, x, y); return g && (y === undefined || Math.abs(g.y - y) < 80) ? g.layer : null; };
/** Does a list of things to a map that is open; gives what was done in words, and other maps that changed (saved after). */
async function act(doc, actions, a) {
  const said = [], others = new Map();
  for (const [i, x] of actions.entries()) {
    const at = `actions[${i}] (${x.do})`, t = doc.tree;
    try {
      if (THINGS_ON[x.do]) knownWords(x, THINGS_ON[x.do].slice(1, 3).filter(Boolean).join('; may have '), ['id', 'back_x', 'back_y', 'set', 'y1', 'y2', 'picture', 'rx', 'ry', 'cx', 'cy']);
      if (x.do === 'place_npc') { const n = await idOf('npc', x.npc ?? x.id, a), r = putLife(doc, 'n', n, x); said.push(`NPC ${n} at ${r.text}: ${r.keys.join(', ')}`); }
      else if (x.do === 'place_monster') { const n = await idOf('mob', x.monster ?? x.id, a), r = putLife(doc, 'm', n, x); said.push(`${r.keys.length} of monster ${n} at ${r.text}`); }
      else if (x.do === 'place_portal') {
        const px = N(x.x, 'x'), g = groundAt(doc, px, x.y), kind = x.script && !x.kind ? 'script' : x.kind || 'visible', to = x.to_map === undefined ? NO_MAP : await idOf('map', x.to_map, a);
        if (!(kind in PORTAL)) wrong(`kind is one of ${Object.keys(PORTAL).join(', ')}.`);
        const path = kind === 'spawn' ? doc.addSpawn(px, (g?.y ?? N(x.y, 'y')) - 10) : doc.addPortal(px, g ? g.y : N(x.y, 'y')), p = doc.at(path);
        Object.assign(p, { pt: PORTAL[kind], tm: to, tn: String(x.to_portal ?? '') });
        if (x.name) p.pn = String(x.name);
        if (x.script) p.script = String(x.script);
        if (to !== NO_MAP) {
          const other = to === doc.id ? { rec: null, doc } : others.get(to) || (() => null)() || await open('map', to).then((rec) => ({ rec, doc: docOf(rec) }));
          const doors = Object.values(other.doc.tree.portal || {}).filter((q) => isObj(q) && q.pt !== 0 && q.pt !== 6);
          if (x.back) { const bx = N(x.back_x, 'back_x', backPlace(other.doc) ?? wrong(`Map ${to} has no ground for a portal back that players would see: give back_x and back_y.`)), f = { top: 0 }, bg = groundAt(other.doc, bx, x.back_y), bp = other.doc.at(other.doc.addPortal(bx, bg?.y ?? f.top)); Object.assign(bp, { tm: doc.id, tn: p.pn }); p.tn = bp.pn; others.set(to, other); said.push(`a portal back on map ${to} at (${bp.x}, ${bp.y}) named ${bp.pn}${x.back_x === undefined ? ' (back_x and back_y choose the place)' : ''}`); }
          else if (p.tn && !Object.values(other.doc.tree.portal || {}).some((q) => q?.pn === p.tn)) a.note(`Map ${to} has no portal named ${p.tn}; it has ${doors.map((q) => q.pn).join(', ') || 'none'}. Players arrive at its start instead.`);
        }
        said.push(`portal ${p.pn} at (${p.x}, ${p.y})${to !== NO_MAP ? ` to map ${to}${p.tn ? ` (${p.tn})` : ''}` : ''}: ${path.join('/')}`);
      } else if (x.do === 'place_rope') { const p = doc.addRope(N(x.x, 'x'), N(x.top ?? x.y1, 'top'), N(x.bottom ?? x.y2, 'bottom'), !!x.ladder, N(x.layer, 'layer', 1)); said.push(`a ${x.ladder ? 'ladder' : 'rope'}: ${p.join('/')}`); if (x.picture !== false) await ropeArt(doc, doc.at(p), !!x.ladder, x, a); }
      else if (x.do === 'place_seat') said.push(`a seat: ${doc.addSeat(N(x.x, 'x'), N(x.y, 'y')).join('/')}`);
      else if (x.do === 'place_seats') {
        const on = x.on === undefined ? null : new Set([].concat(x.on).map(String)), had = await sitting(doc, on), free = (await freeSeats(doc)).filter((s) => !on || on.has(s[2]));
        for (const [sx, sy] of free) doc.addSeat(sx, sy);
        said.push(free.length ? `${free.length} seats: ${free.slice(0, 8).map(([sx, sy, p]) => `(${sx}, ${sy}) on ${p}`).join(', ')}${free.length > 8 ? '...' : ''}` : 'no new seats');
        if (had.full.length) said.push(`they have their seats already: ${had.full.slice(0, 12).join(', ')}`);
        if (had.none.length) said.push(`no place to sit in the picture of ${had.none.slice(0, 20).join(', ')}${had.none.length > 20 ? ` and ${had.none.length - 20} more` : ''}: use place_seat with x, y for those`);
        if (!free.length && !had.full.length && !had.none.length) said.push('nothing on the map has a place to sit in its picture (list_pieces tells which objects do); place_seat puts one anywhere');
      } else if (x.do === 'copy_from') {
        const r = await open('map', await idOf('map', x.map, a)), from = docOf(r), what = [].concat(x.what ?? wrong(`what is needed: a list of ${COPIED.join(', ')}.`)).map(String), odd = what.filter((w) => !COPIED.includes(w));
        if (odd.length) wrong(`what is a list of ${COPIED.join(', ')}; not ${odd.join(', ')}.`);
        if (x.area !== undefined && !(Array.isArray(x.area) && x.area.length === 4 && x.area.every((n) => Number.isFinite(Number(n))))) wrong('area is [left, top, right, bottom].');
        const c = copyOnto(doc, from, { what, area: x.area?.map(Number), dx: Math.round(N(x.dx, 'dx', 0)), dy: Math.round(N(x.dy, 'dy', 0)) });
        if (!Object.keys(c.counts).length) wrong(`There is nothing of that on map ${r.id}${x.area ? ' in that area' : ''}.`);
        said.push(`from ${called('map', r.id, nameOf('map', r))}: ${Object.entries(c.counts).map(([k, n]) => `${n} ${k === 'ground' ? 'footholds' : k} (from ${c.first[k]} on)`).join(', ')}`);
        for (const [p, q] of c.moved) a.note(`What was in layer ${p} there is in layer ${q} here: layer ${p} has tiles of another set, and a layer’s tiles are all of one.`);
        if (c.loose) a.note(`${c.loose} of those who came along have no ground under them: copy the ground too, or move them.`);
        const e = edges(doc), out = doc.items().filter((y) => (y.kind === 'tile' || y.kind === 'obj' || y.kind === 'foothold') && (y.x < e.l - 200 || y.x > e.r + 200 || y.y < e.t - 200 || y.y > e.b + 200)).length;
        if (out) a.note(`${out} things are outside what the view shows (x ${e.l} to ${e.r}, y ${e.t} to ${e.b}): settings with limits makes it larger, area takes less.`);
      }
      else if (x.do === 'place_reactor') { const id = String(x.reactor ?? x.id ?? wrong('reactor is needed.')).padStart(7, '0'), is = await api('/here', { method: 'POST', body: { keys: [`reactor:${Number(id)}`] } }); if (!is[`reactor:${Number(id)}`]?.here) wrong(`There is no reactor ${x.reactor ?? x.id}.`); const g = groundAt(doc, N(x.x, 'x'), x.y), p = doc.addReactor(id, N(x.x, 'x'), x.y ?? g?.y ?? 0); Object.assign(doc.at(p), { reactorTime: N(x.respawn, 'respawn', (await open('reactor', Number(id))).does?.back ?? 0), name: String(x.name ?? '') }); said.push(`reactor ${id}: ${p.join('/')}`); }
      else if (x.do === 'place_object') {
        const [l0, l1, l2] = String(x.piece ?? '').split('/'), set = await setTree('Obj', String(x.set)), node = set?.[l0]?.[l1]?.[l2];
        if (!node) wrong(!set ? `There is no object set “${x.set}”.` : `${x.set} has no piece ${x.piece}. ${isObj(set[l0]?.[l1]) ? `${l0}/${l1} has ${Object.keys(set[l0][l1]).filter((k) => framesOf(set[l0][l1][k]).length).slice(0, 60).join(', ')}` : `list_pieces (kind object_set, set ${x.set}) lists them`}.`);
        const px = N(x.x, 'x'), pic = framesOf(node)[0], [ox, oy] = pic?.origin || [0, 0], y = x.y === undefined ? groundAt(doc, px)?.y ?? 0 : N(x.y, 'y');
        // (where it stands, not where the point of its picture is)
        const p = doc.addObj(N(x.layer, 'layer', layerAt(doc, px, x.by_origin ? undefined : x.y === undefined ? undefined : y) ?? 2), { oS: String(x.set), l0, l1, l2 }, x.by_origin ? px : Math.round(px + (x.flip ? -1 : 1) * (ox - (pic?._w || 2 * ox) / 2)), x.by_origin ? y : Math.round(y + oy - (pic?._h || oy)));
        const o = doc.at(p), sits = x.seats === false ? [] : seatsOf(node);
        if (x.z !== undefined) o.z = N(x.z, 'z'); if (x.zM !== undefined) o.zM = N(x.zM, 'zM'); if (x.flip) o.f = 1; if (x.hide) o.hide = 1;
        for (const s of sits) doc.addSeat(o.x + (o.f ? -s[0] : s[0]), o.y + s[1]);
        const bx = await boxOf(doc, { kind: 'obj', x: o.x, y: o.y, n: o });
        said.push(`${x.set}/${x.piece}: ${p.join('/')}, its point at (${o.x}, ${o.y})${bx ? `, covering x ${bx.l} to ${bx.r}, y ${bx.t} to ${bx.b}` : ''}${sits.length ? `, with ${sits.length} seat${sits.length > 1 ? 's' : ''}` : ''}`);
      } else if (x.do === 'place_tile') {
        const [u, no = '0'] = String(x.piece ?? '').split('/'), set = await setTree('Tile', String(x.set));
        if (!set?.[u]?.[no]) wrong(!set ? `There is no tile set “${x.set}”.` : `There is no tile ${x.piece} in ${x.set}. It has ${Object.keys(set).filter((k) => k !== 'info' && isObj(set[k])).map((k) => `${k}/${Object.keys(set[k]).filter((n) => /^\d+$/.test(n)).join(',')}`).join('; ')}.`);
        const l = doc.tileLayer(N(x.layer, 'layer', 1), String(x.set));
        if (l === null) wrong('Every layer has tiles of another set.');
        const p = doc.addTile(l, { tS: String(x.set), u, no }, N(x.x, 'x'), N(x.y, 'y'));
        if (x.z !== undefined) doc.at(p).z = N(x.z, 'z');
        if (l !== N(x.layer, 'layer', 1)) a.note(`Tiles of ${x.set} went on layer ${l}: layer ${N(x.layer, 'layer', 1)} has another set’s.`);
        said.push(`tile ${x.piece} in layer ${l}: ${p.join('/')}`);
      } else if (x.do === 'place_background') {
        const set = await setTree('Back', String(x.set)), no = String(x.piece ?? '0').replace(/^ani\D*/, ''), ani = x.animated || /^ani/.test(String(x.piece));
        if (!(ani ? set?.ani : set?.back)?.[no]) wrong(!set ? `There is no background set “${x.set}”.` : `${x.set} has no ${ani ? 'animated ' : ''}piece ${no}. view (kind background_set) shows them.`);
        said.push(await background(doc, { bS: String(x.set), no, ani: ani ? 1 : 0 }, x, a));
      } else if (x.do === 'place_picture') {
        const { read } = await import('../kit.mjs'), s = read(SOURCE, x.picture ?? wrong('picture is needed.'), 'picture'), own = s.picture && Object.keys(s).length === 1 ? await mine(s.picture, 'map') : null, as = x.as || 'object';
        let name = own?.kind === 'map' ? own.name : null, w = own?.w, h = own?.h;
        if (!name || x.width) { let c = await make(x.width ? { ...s, width: Math.round(N(x.width, 'width')) } : s, { kind: 'map', answer: a }); c = within(c, 4000, 3000); const k = await keep(c, 'map', x.name || s.picture || 'map_picture'); name = k.name; w = c.width; h = c.height; }
        if (as === 'background') { const p = (await mine(name, 'map')); said.push(`${name} (${w}x${h}) as a ${await background(doc, { bS: 'custom', no: p.no, ani: 0 }, x, a)}`); }
        else if (as === 'tile') { const l = doc.tileLayer(N(x.layer, 'layer', 0), 'custom'); if (l === null) wrong('Every layer has tiles of another set.'); const p = doc.addTile(l, { tS: 'custom', u: name, no: 0 }, N(x.x, 'x'), N(x.y, 'y')); if (x.z !== undefined) doc.at(p).z = N(x.z, 'z'); said.push(`${name} (${w}x${h}) as a tile: ${p.join('/')}`); }
        else { const px = N(x.x, 'x'), g = groundAt(doc, px, x.y), p = doc.addObj(N(x.layer, 'layer', layerAt(doc, px, x.y) ?? 2), { oS: 'custom', l0: 'pictures', l1: name, l2: '0' }, px, x.y ?? g?.y ?? 0); if (x.z !== undefined) doc.at(p).z = N(x.z, 'z'); if (x.flip) doc.at(p).f = 1; said.push(`${name} (${w}x${h}) as an object, the middle of its bottom edge at (${doc.at(p).x}, ${doc.at(p).y}): ${p.join('/')}`); }
      } else if (x.do === 'build_ground') { const set = x.tiles ?? x.set ?? mostUsed(t) ?? 'grassySoil', g = await buildGround(doc, { ...x, tiles: set, x: N(x.x, 'x'), y: N(x.y, 'y'), width: N(x.width, 'width'), rows: Math.max(0, Math.min(40, N(x.rows, 'rows', 2))), slope_left: N(x.slope_left, 'slope_left', 0), slope_right: N(x.slope_right, 'slope_right', 0), down_to: x.down_to === undefined ? undefined : N(x.down_to, 'down_to') }, a); said.push(`ground of ${set} in layer ${g.layer}, its floor at y ${g.y} from x ${g.l} to ${g.r}, down to y ${g.bottom}`); }
      else if (x.do === 'place_foothold') { const pts = (x.points || wrong('points is needed.')).map((p) => (Array.isArray(p) ? { x: N(p[0], 'x'), y: N(p[1], 'y') } : { x: N(p.x, 'x'), y: N(p.y, 'y') })); if (pts.length < 2) wrong('It needs two points or more.'); if (pts[0].x > pts[pts.length - 1].x) pts.reverse(); said.push(`${doc.addFootholds(N(x.layer, 'layer', 1), pts).length} footholds`); }
      else if (x.do === 'move' || x.do === 'change' || x.do === 'remove') {
        const list = doc.items(), found = (w) => list.find((y) => y.path.join('/') === String(w)) || wrong(`There is no ${w} on this map. read_map lists what there is.`), whats = [].concat(x.what ?? []);
        if (x.do === 'remove') {
          const gone = x.all_of ? [].concat(x.all_of).flatMap((g) => list.filter(GROUPS[g] || wrong(`all_of is one of ${Object.keys(GROUPS).join(', ')}.`))) : whats.map(found);
          if (!gone.length && !x.all_of) wrong('Say what, or all_of.');
          // (a rope's picture is objects of its own, which would stay behind)
          const pics = x.picture === false ? [] : gone.filter((g) => g.kind === 'rope').flatMap((g) => list.filter((o) => o.kind === 'obj' && o.n.oS === 'connect' && Math.abs(o.x - g.x) <= 12 && o.y >= Math.min(g.n.y1, g.n.y2) - 60 && o.y <= Math.max(g.n.y1, g.n.y2) + 20 && !gone.includes(o)));
          for (const g of [...new Set([...gone, ...pics])].reverse()) doc.remove(g);
          if (pics.length) said.push(`with ${new Set(pics).size} objects that were the picture of ${gone.filter((g) => g.kind === 'rope').length === 1 ? 'the rope' : 'the ropes'}`);
          said.push(`removed ${gone.length <= 4 ? gone.map((g) => g.path.join('/')).join(', ') : `${gone.length} things`}`);
        } else for (const w of whats) {
          const it = found(w);
          if (x.do === 'move') { const dx = x.x !== undefined ? N(x.x, 'x') - it.x : N(x.dx, 'dx', 0), dy = x.y !== undefined ? N(x.y, 'y') - it.y : N(x.dy, 'dy', 0); doc.move(it, Math.round(dx), Math.round(dy)); if (it.kind === 'life' && !doc.settle(it.n)) a.note(`${w} has no ground under it there.`); said.push(`moved ${w} by (${Math.round(dx)}, ${Math.round(dy)})`); }
          else { if (!isObj(x.values)) wrong('values is { field: value }.'); if (it.kind === 'seat') wrong('A seat has only its place: use move.'); Object.assign(it.n, x.values); said.push(`changed ${w}`); }
        }
        if (!whats.length && !x.all_of) wrong('Say what.');
      } else if (x.do === 'settings') await settings(doc, x, a, said);
      else if (x.do === 'backgrounds_like') { const r = await open('map', await idOf('map', x.map, a)); t.back = structuredClone(r.tree.back || {}); said.push(`the backgrounds of ${called('map', r.id, nameOf('map', r))}`); }
      else wrong(`There is no “${x.do}”.`);
    } catch (e) { e.message = `${at}: ${e.message} Nothing was saved.`; throw e; }
  }
  return { said, others };
}
/** Puts a background on the map; says which it is and where it is seen from. */
async function background(doc, pick, x, a) {
  const r = x.repeat || 'no', pair = (v, what, d) => (Array.isArray(v) ? [N(v[0], what, d), N(v[1], what, d)] : [N(v, what, d), N(v, what, d)]), [mx, my] = pair(x.moves, 'moves', 0), [gx, gy] = pair(x.gap, 'gap', 0), rate = (m) => -Math.max(-200, Math.min(200, m));
  if (!(r in REPEAT)) wrong(`repeat is one of ${Object.keys(REPEAT).join(', ')}.`);
  let path = doc.addBack(pick.bS, pick.no); const b = doc.at(path);
  Object.assign(b, { ani: pick.ani, x: Math.round(N(x.x, 'x', 0)), y: Math.round(N(x.y, 'y', 0)), rx: N(x.rx, 'rx', rate(mx)), ry: N(x.ry, 'ry', rate(my)), cx: N(x.cx, 'cx', gx), cy: N(x.cy, 'cy', gy), type: REPEAT[r], a: N(x.see, 'see', 255), front: x.front ? 1 : 0, f: x.flip ? 1 : 0 });
  if (x.drift) { b.type = r === 'both' ? 6 : 4; b.rx = N(x.drift, 'drift'); }
  const pic = await backPicture(b), foot = footOf(pic, b.f), point = (v, what) => (Array.isArray(v) && v.length === 2 ? [N(v[0], what), N(v[1], what)] : wrong(`${what} is [x, y].`)), from = x.seen_from ? point(x.seen_from, 'seen_from') : start(doc), mid = middle(viewAt(doc, from));
  if (x.shows_at !== undefined) { const at = point(x.shows_at, 'shows_at'); [b.x, b.y] = storedFor(b, [at[0] - foot[0], at[1] - foot[1]], mid); }
  if (x.behind) {   // (they are drawn in the order of their numbers)
    const all = doc.tree.back, keys = Object.keys(all).filter((k) => /^\d+$/.test(k)).sort((p, q) => p - q), nodes = keys.map((k) => all[k]);
    nodes.unshift(nodes.pop()); keys.forEach((k, n) => { all[k] = nodes[n]; }); path = ['back', keys[0]];
    if (keys.length > 1) a.note('It is behind the other backgrounds: their numbers went up by one (back/0 is back/1 now).');
  }
  const [sx, sy] = shownAt(b, mid);
  return `background: ${path.join('/')}, stored at (${b.x}, ${b.y}); a player at (${from.join(', ')}) sees the middle of its bottom edge at ${sx === null ? 'any x (it drifts)' : `x ${sx + foot[0]}`}, ${sy === null ? 'any y (it drifts)' : `y ${sy + foot[1]}`}${REPEAT[r] ? `, repeated ${r}` : ''}`;
}
async function settings(doc, x, a, said) {
  const i = (doc.tree.info ??= {});
  if (x.name !== undefined) doc.name.mapName = String(x.name);
  if (x.street !== undefined) doc.name.streetName = String(x.street);
  if (x.music !== undefined) i.bgm = String(x.music);
  if (x.town !== undefined) i.town = x.town ? 1 : 0;
  if (x.return_map !== undefined) i.returnMap = await idOf('map', x.return_map, a);
  if (x.limits) { const [l, t, r, b] = x.limits.map(Number); if (![l, t, r, b].every(Number.isFinite) || l >= r || t >= b) wrong('limits is [left, top, right, bottom].'); Object.assign(i, { VRLeft: l, VRTop: t, VRRight: r, VRBottom: b }); }
  if (isObj(x.values)) for (const [k, v] of Object.entries(x.values)) if (v === null) delete i[k]; else i[k] = v;
  said.push('settings');
}
/** The rope or ladder as it is seen, of the game's own pieces: a top, middles as many as it takes, an end (they start a little over where one can hold on). */
async function ropeArt(doc, rope, ladder, x, a) {
  const set = await setTree('Obj', 'connect'), l0 = ladder ? 'ladder' : 'rope', l1 = String(x.style ?? 0), g = set?.[l0]?.[l1], is = (k) => (g?.[k]?.[0]?._canvas ? k : null), first = is('0'), mid = is('1') || first, last = ladder ? is('3') || is('2') : null;
  if (!mid) { a.note(`The ${l0} can be climbed but has no picture: place an object for it.`); return; }
  const size = (k) => g[k][0]._h, put = (k, top) => doc.addObj(rope.page, { oS: 'connect', l0, l1, l2: k }, rope.x, top + (g[k][0].origin?.[1] || 0)), end = rope.y2 - 20 - (last ? size(last) : 0);
  let y = rope.y1 - 20;
  const under = [];
  if (first) { under.push([first, y]); y += size(first); }
  while (y < end) { const top = Math.max(rope.y1 - 20 + (first ? size(first) : 0), Math.min(y, end - size(mid))); put(mid, top); y += size(mid); }
  if (last) under.push([last, end]);
  for (const [k, top] of under) put(k, top);
}
/** A map told in words: its settings, grounds and what is on it, each with its path. */
/** What else a record has that matters to how it looks, in words. */
const extras = (n, keys) => keys.filter((k) => n[k] !== undefined && n[k] !== '' && Number(n[k]) !== 0).map((k) => ` ${k} ${n[k]}`).join('');
async function tell(doc, a, all) {
  const t = doc.tree, i = t.info || {}, b = doc.bounds(), f = floors(doc), items = doc.items(), names = new Map();
  for (const n of items.filter((y) => y.kind === 'life')) { const k = `${n.n.type === 'm' ? 'mob' : 'npc'}:${Number(n.n.id)}`; if (!names.has(k)) { const [kind, id] = k.split(':'); names.set(k, (await find(kind, id)).find((r) => r.id === Number(id))?.name || ''); } }
  a.line(`${called('map', doc.id, [doc.name.streetName, doc.name.mapName].filter(Boolean).join(': '))}; it covers x ${b.l} to ${b.r}, y ${b.t} to ${b.b} (y grows downwards). Music ${i.bgm}; return map ${i.returnMap}${i.town ? '; a town' : ''}.`);
  a.line(`Ground (${f.length} runs): ${f.slice(0, all ? 200 : 25).map((g) => `x ${g.l} to ${g.r} at y ${g.top}${g.bottom !== g.top ? `-${g.bottom}` : ''} (layer ${g.layer})`).join('; ')}`);
  const put = (title, list, line, most = 60) => { if (list.length) a.line(`${title} (${list.length}):`, ...list.slice(0, all ? 500 : most).map((y) => `  ${y.path.join('/')}  ${line(y)}`), list.length > (all ? 500 : most) ? '  ... (everything: true lists more)' : null); };
  put('NPCs', items.filter(GROUPS.npcs), (y) => `${Number(y.n.id)} ${names.get(`npc:${Number(y.n.id)}`)} at (${y.x}, ${y.y})`);
  const mobs = items.filter(GROUPS.monsters), by = {};
  for (const m of mobs) (by[Number(m.n.id)] ??= []).push(m);
  if (mobs.length) a.line(`Monsters (${mobs.length}):`, ...Object.entries(by).map(([id, l]) => `  ${l.length} x ${id} ${names.get(`mob:${id}`)}: ${l.slice(0, all ? 100 : 6).map((m) => `${m.path.join('/')} (${m.x}, ${m.y})`).join(', ')}${l.length > 6 && !all ? '...' : ''}`));
  put('Portals', items.filter((y) => y.kind === 'portal'), (y) => `${y.n.pn}, kind ${y.n.pt}, at (${y.x}, ${y.y})${y.n.tm !== NO_MAP ? ` to map ${y.n.tm}${y.n.tn ? ` (${y.n.tn})` : ''}` : ''}${y.n.script ? `, script ${y.n.script}` : ''}`);
  put('Ropes and ladders', items.filter(GROUPS.ropes), (y) => `x ${y.x}, y ${y.n.y1} to ${y.n.y2}`, 30);
  put('Reactors', items.filter(GROUPS.reactors), (y) => `${y.n.id} at (${y.x}, ${y.y})`, 30);
  put('Seats', items.filter(GROUPS.seats), (y) => `(${y.x}, ${y.y})`, 5);
  const feet = new Map();
  for (const y of items.filter(GROUPS.objects)) { const bx = await boxOf(doc, y); if (bx) feet.set(y, `(${Math.round((bx.l + bx.r) / 2)}, ${bx.b})`); }
  if (feet.size) a.line('An object has two places: its own point (what the map keeps; give it with by_origin: true) and the middle of its bottom edge (what place_object takes without it).');
  put('Objects', items.filter(GROUPS.objects), (y) => `${y.n.oS}/${y.n.l0}/${y.n.l1}/${y.n.l2} point (${y.x}, ${y.y}), bottom ${feet.get(y) || '?'}, z ${y.n.z ?? 0}${y.n.f ? ' flipped' : ''}${extras(y.n, ['zM', 'hide', 'r', 'flow', 'rx', 'ry', 'cx', 'cy', 'name', 'tags', 'reactor'])}`, 25);
  const tiles = items.filter(GROUPS.tiles);
  if (tiles.length) { if (all) put('Tiles', tiles, (y) => `${t[y.layer].info?.tS} ${y.n.u}/${y.n.no} at (${y.x}, ${y.y})${extras(y.n, ['z', 'zM'])}`); else a.line(`Tiles (${tiles.length}): ${[0, 1, 2, 3, 4, 5, 6, 7].map((l) => [l, tiles.filter((y) => y.layer === l).length]).filter(([, n]) => n).map(([l, n]) => `${n} of ${t[l].info?.tS} in layer ${l}`).join(', ')}`); }
  const from = start(doc), seen = new Map((await backsSeen(doc, from)).map((s) => [s.it.path.join('/'), s])), range = (p, size) => (p === null ? 'drifting' : `${p} to ${p + size}`);
  if (seen.size) a.line(`Backgrounds are listed from the back to the front; where each is seen is for a player at the start (${from.join(', ')}).`);
  put('Backgrounds', items.filter(GROUPS.backgrounds), (y) => { const s = seen.get(y.path.join('/')); return `${y.n.bS} ${y.n.ani ? 'ani ' : ''}${y.n.no} (${s.w}x${s.h}), stored at (${y.x}, ${y.y}), rx ${y.n.rx} ry ${y.n.ry}, type ${y.n.type}${y.n.front ? ', in front of everything' : ''}${y.n.f ? ', flipped' : ''}${extras({ ...y.n, see: y.n.a === 255 ? 0 : y.n.a }, ['cx', 'cy', 'see'])}; seen at x ${range(s.l, s.w)}, y ${range(s.t, s.h)}`; }, 30);
  a.line(`More: read_map with json ("objects", "tiles", "all"...) gives the whole records, every field of each, to build from; open with path "tree/2" one layer. view with player [x, y] shows a player’s screen, lint_map what looks or plays wrong.`);
}
void KINDS; void any;
/** Which of these objects (all that look like something to sit on, when none are said) have their seats, and which have no place for one. */
async function sitting(doc, on) {
  const have = new Set(doc.items().filter((y) => y.kind === 'seat').map((y) => `${y.x},${y.y}`)), full = [], none = [];
  for (const it of doc.items().filter((y) => y.kind === 'obj')) {
    const path = it.path.join('/'), n = it.n, name = `${n.oS}/${n.l0}/${n.l1}/${n.l2}`;
    if (on && !on.has(path)) continue;
    const s = seatsOf((await setTree('Obj', n.oS))?.[n.l0]?.[n.l1]?.[n.l2]);
    if (!s.length) { if (on || /bench|chair|sofa|stool|seat/i.test(name)) none.push(`${path} (${name})`); } else if (s.every(([x, y]) => have.has(`${it.x + (n.f ? -x : x)},${it.y + y}`))) full.push(path);
  }
  return { full, none };
}
const LOOKS = { preview: bool('Only try it: shows how it would be, and saves nothing'), player: arr(num(), 'Show the game’s own screen (800 by 600) of a player standing at [x, y]: the only picture with the backgrounds where players see them', { minItems: 2, maxItems: 2 }), clean: bool('Without grid, ground lines, portals’ marks and the map’s edge: only what players see'), save_as: str('Keep the picture under this name: it gives an address to download it from, and view (kind render) shows it again, beside others') };

/** Saves a map and those changed with it, shows it, and publishes when asked. */
async function finish(rec, doc, others, a, { publish: pub, area, player, clean, preview, save_as: keepAs, done }) {
  rec.words = { ...rec.words, ...doc.name };
  if (preview) {   // (the editor takes back what it put away for it, too: pictures)
    a.preview = true; await settle();
    for (const l of await lint(doc)) a.note(l.text);
    a.line('This is only a try: nothing was saved. Do the same without preview to have it.');
    a.show((await drawMap(rec, { area, player, clean })).canvas, 'How it would be:');
    if (keepAs) a.note('A try’s picture isn’t kept: save_as works with what is saved.');
    return;
  }
  await save(rec);
  for (const [, o] of others) if (o.rec) await save(o.rec);
  const again = await open('map', rec.id);
  a.did(`${done} ${called('map', rec.id, nameOf('map', again))}`);
  for (const b of (await problemsOf('map', again)).slice(0, 10)) a.note(b);
  const looks = await lint(doc);
  for (const l of looks.slice(0, 6)) a.note(l.text);
  if (looks.length > 6) a.note(`${looks.length - 6} more of that kind: lint_map lists them.`);
  const m = await drawMap(again, { area, player, clean });
  a.show(m.canvas, player ? 'What a player there sees now:' : 'How it is now:');
  a.line(player ? 'Next: lint_map looks over the whole map.' : 'Next: view with player [x, y] and screen_size [1920, 1080] shows it as a player sees it; lint_map finds what looks or plays wrong. edit_map can also move, change, remove (all_of), copy_from another map and set limits: guide topic actions.');
  if (keepAs) keepRender(m.canvas, keepAs, a);
  if (pub) { const p = await publish('map', rec.id, a); for (const [id, o] of others) if (o.rec && a.may.publish) p.push(...await publish('map', id, a)); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); } else if (others.size) a.note(`Map ${[...others.keys()].join(', ')} has a draft now too, for the way back: publish it as well.`);
}
const RECORDS = { tiles: 'tile', objects: 'obj', backgrounds: 'back', ground: 'foothold', life: 'life', portals: 'portal', ropes: 'rope', seats: 'seat', reactors: 'reactor' };
/** A map's records as they are, one a line, as many as fit. */
function records(doc, what, area, from, a) {
  const t = doc.tree;
  if (what === 'info') { a.line(JSON.stringify(t.info || {})); return; }
  const b = area ? { l: Math.min(area[0], area[2]), t: Math.min(area[1], area[3]), r: Math.max(area[0], area[2]), b: Math.max(area[1], area[3]) } : null;
  const list = doc.items().filter((y) => (what === 'all' || y.kind === RECORDS[what]) && (!b || y.kind === 'back' || (Math.max(y.x, y.x2 ?? y.x) >= b.l && Math.min(y.x, y.x2 ?? y.x) <= b.r && Math.max(y.y, y.y2 ?? y.y) >= b.t && Math.min(y.y, y.y2 ?? y.y) <= b.b)));
  let size = 0, n = from;
  const lines = [];
  for (; n < list.length && size < 60000; n++) { const y = list[n], l = `"${y.path.join('/')}": ${JSON.stringify(y.n)}`; lines.push(l); size += l.length + 1; }
  const sets = [0, 1, 2, 3, 4, 5, 6, 7].filter((l) => t[l]?.info?.tS).map((l) => `${l} ${t[l].info.tS}`);
  a.line(`${list.length} records${b ? ' there' : ''}${from || n < list.length ? `, ${from} to ${n - 1} here` : ''}.${n < list.length ? ` More: from ${n}.` : ''}${what === 'tiles' || what === 'all' ? ` Tile sets by layer: ${sets.join(', ') || 'none'}.` : ''} In open and edit each is at "tree/" and its path.${what === 'objects' || what === 'all' ? ' x and y of an object are its own point: place it again with place_object, by_origin: true, z, zM, and flip where f is 1 (or have copy_from do all of it).' : ''}`, ...lines);
}
export default [
  {
    name: 'read_map', title: 'Read a map', readOnly: true, description: 'What is on a map, in words, each thing with its path to use in edit_map: ground, NPCs, monsters, portals, ropes, objects, backgrounds. With json it gives the full records instead (tiles, objects... of the game’s maps too, to learn from or build on). view shows it as a picture; analyze_map tells how it is made up, in numbers.',
    input: obj({ map: ref('Which map'), everything: bool('List every tile and object too'), json: one(['tiles', 'objects', 'backgrounds', 'ground', 'life', 'portals', 'ropes', 'seats', 'reactors', 'info', 'all'], 'Instead of words: the whole records of these as the map has them, one a line with its path, no field left out'), area: arr(num(), 'With json: only what is in [left, top, right, bottom]', { minItems: 4, maxItems: 4 }), from: int('With json: go on from this one (the answer says when there is more)', { minimum: 0 }) }, ['map']),
    async run({ map, everything, json, area, from = 0 }, a) { const n = await idOf('map', map, a), rec = await open('map', n); if (json) { records(docOf(rec), json, area, from, a); return; } await tell(docOf(rec), a, everything); const bad = await problemsOf('map', rec); if (bad.length) a.line('What is wrong with it:', ...bad.slice(0, 12).map((b) => `- ${b}`)); },
  },
  {
    name: 'make_map', title: 'Make a map', idempotent: false,
    description: 'Makes a new map: its size, ground and platforms from a tile set of the game’s, backgrounds and music as another map has them, and then anything edit_map can do (NPCs, monsters, portals, objects, pictures). The view goes from y margin_bottom - height to y margin_bottom, and x -width / 2 to width / 2. To start from a whole map of the game’s use copy instead; for parts of one, the action copy_from. x goes right and y goes DOWN: a platform above the ground has a smaller y. One can jump up about 70, so platforms further apart need ropes (place_rope). Guide topics maps and actions say how the game’s own maps are made and all the actions there are. It answers with a picture.',
    input: obj({
      id: int('Its number (a free one when left out)'), name: str('Its name'), street: str('The region’s name above it'), like: ref('A map whose backgrounds, music and tile set it takes'), width: int('How wide (1600)', { minimum: 800, maximum: 12000 }), height: int('How tall (900)', { minimum: 600, maximum: 6000 }), margin_bottom: int('How much of the height is under the ground’s floor, which is at y 0 (180, about what the game’s maps have; more leaves room for things in front of the ground)', { minimum: 60, maximum: 1500 }),
      tiles: str('The tile set of its ground ("grassySoil"): search kind tile_set'), platforms: arr(obj({ x: int('Where its left end is'), y: int('Where its floor is: the ground is at 0, up is below 0'), width: int(), rows: int('How deep, in tiles of 60 (0: a thin one)', { minimum: 0, maximum: 20 }) }, ['x', 'y', 'width']), 'Floors above the ground, which itself is at y 0, right across'),
      music: str('As "Bgm00/GoPicnic", or "BgmCustom/name" for the person’s own'), town: bool(), return_map: ref('Where one goes after dying (this map when left out)'), actions: { ...ACTIONS, minItems: 0, description: 'Then do these, as edit_map does (its description says which there are)' }, publish: bool('Put it in the game too'), ...LOOKS,
    }, ['name']),
    async run(x, a) {
      const like = x.like ? await open('map', await idOf('map', x.like, a)) : null, id = await numberFor('map', x.id), w = x.width || 1600, h = x.height || 900, under = x.margin_bottom ?? 180, tree = blankMap(id, w, h), doc = new MapDoc({ id, tree, name: { mapName: x.name, streetName: x.street || like?.words?.streetName || '' } });
      const set = x.tiles || (like ? mostUsed(like.tree) : null) || 'grassySoil';
      tree.foothold = {};
      Object.assign(tree.info, { VRTop: under - h, VRLeft: -Math.round(w / 2), VRBottom: under, VRRight: Math.round(w / 2), town: x.town ? 1 : 0, bgm: x.music || like?.tree.info?.bgm || 'Bgm00/GoPicnic', mapMark: like?.tree.info?.mapMark || 'None' });
      if (x.return_map) tree.info.returnMap = await idOf('map', x.return_map, a);
      if (like) tree.back = structuredClone(like.tree.back || {}); else a.note('It has no backgrounds yet: give like, or use backgrounds_like, place_background or place_picture.');
      const cols = Math.ceil(w / 90) + 2;
      await buildGround(doc, { tiles: set, x: -Math.round((cols * 90) / 2), y: 0, width: cols * 90, rows: Math.max(1, Math.ceil(under / 60)) }, a);
      for (const p of x.platforms || []) await buildGround(doc, { tiles: set, rows: 0, layer: 1, ...p }, a);
      tree.portal = { 0: { pn: 'sp', pt: 0, x: 0, y: -10, tm: NO_MAP, tn: '' } };
      const { said, others } = await act(doc, x.actions || [], a), rec = { id, kind: 'map', tree, words: {} };
      a.line(`Made map ${id} “${x.name}”, a draft: the view from x ${-Math.round(w / 2)} to ${Math.round(w / 2)} and y ${under - h} to ${under}, ground of ${set} at y 0${x.platforms?.length ? ` and ${x.platforms.length} platforms` : ''}.`, ...said.map((s) => `- ${s}`));
      await finish(rec, doc, others, a, { ...x, done: 'made' });
    },
  },
  {
    name: 'edit_map', title: 'Change a map', idempotent: false,
    description: 'Changes a map, any number of things at once: places NPCs, monsters, portals (with the way back), ropes, objects, tiles, backgrounds and pictures of the person’s own, builds ground, moves, changes and removes things, sets its name and music. Read it with read_map and look at it with view first. x goes right and y goes DOWN. Nothing is saved if one of them can’t be done; preview shows it without saving. It answers with a picture of the map, or of area.',
    input: obj({ map: ref('Which map'), actions: ACTIONS, area: arr(num(), 'Show only [left, top, right, bottom] afterwards', { minItems: 4, maxItems: 4 }), publish: bool('Put it in the game too'), ...LOOKS }, ['map', 'actions']),
    async run(x, a) {
      const rec = await open('map', await idOf('map', x.map, a)), doc = docOf(rec), { said, others } = await act(doc, x.actions, a);
      a.line(`Changed ${called('map', rec.id, nameOf('map', rec))}, a draft:`, ...said.map((s) => `- ${s}`));
      await finish(rec, doc, others, a, { ...x, done: 'changed' });
    },
  },
  {
    name: 'analyze_map', title: 'See how a map is made up', readOnly: true,
    description: 'The numbers of any map, the game’s too: how large, how much is under the ground, its runs of ground and the steps between them, tiles by kind, how many objects and how close together, in which layers, and its backgrounds from back to front with how each moves. It says for each number whether it is as in the game’s own maps, and with compare_to whether it is as in that one ("is mine as dense as Florina Beach?"). Look at two or three of the game’s maps of the mood you want before you make one.',
    input: obj({ map: ref('Which map'), compare_to: ref('One of the game’s maps it should be like: a verdict for each number'), maps: arr(ref(), 'Several, each told by itself', { maxItems: 8 }) }),
    async run({ map, maps, compare_to: like }, a) {
      const ids = [map, ...(maps || [])].filter((m) => m !== undefined);
      if (!ids.length) wrong('Say which map.');
      const take = async (m) => { const n = await idOf('map', m, a), rec = await open('map', n), doc = docOf(rec); return { n, rec, m: await measure(doc, floors(doc)), name: called('map', n, nameOf('map', rec)) }; };
      const other = like === undefined ? null : await take(like);
      for (const id of ids) {
        const { rec, m: r, name } = await take(id), v = summary(r, !!Number(rec.tree.info?.town), other?.m);
        a.line(`${name}${rec.tree.info?.link ? ` (it uses what map ${rec.tree.info.link} has)` : ''}, next to ${other ? `${other.name} and ` : ''}the game’s ${Number(rec.tree.info?.town) ? 'towns' : 'maps that aren’t towns'}:`, ...v.lines, v.verdict);
        if (!other) a.line('All of it:', ...Object.entries(r).map(([k, x]) => (k === 'backgrounds' ? `  backgrounds: ${JSON.stringify({ ...x, back_to_front: undefined })}\n${x.back_to_front.slice(0, 40).map((b) => `    ${b.path} ${b.piece}: type ${b.type}, rx ${b.rx}, ry ${b.ry}${b.front ? ', in front' : ''}`).join('\n')}` : `  ${k}: ${JSON.stringify(x)}`)));
      }
    },
  },
  {
    name: 'lint_map', title: 'Find what looks or plays wrong on a map', readOnly: true,
    description: 'Looks a map over without a picture, by what the game’s own maps keep to: objects in the air, ropes that lead nowhere, ground nobody can get to by jumping (77 up) or climbing, ground with nothing drawn, floor tiles one falls through, objects outside the view, doubled ones, one piece stamped at the same distance, near-empty stretches, benches without seats, and places where the backgrounds leave a hole on a player’s screen, at 800 by 600 and 1920 by 1080. check is for what would keep a map from working; this is for how it looks and plays. All are hints: compare with one of the game’s maps before you change what may be its style.',
    input: obj({ map: ref('Which map'), screen_size: arr(int(), 'Look for holes on a screen of this size only', { minItems: 2, maxItems: 2 }) }, ['map']),
    async run({ map, screen_size: size }, a) {
      const n = await idOf('map', map, a), rec = await open('map', n), doc = docOf(rec), l = await lint(doc), w = ways(doc);
      for (const [sw, sh] of size ? [size.map((v) => Math.max(320, Math.min(3840, v)))] : [[800, 600], [1920, 1080]]) {
        const h = await holes(rec, standing(w, doc), [sw, sh]), bad = h.filter((q) => q.share >= 0.008);
        if (bad.length) l.push({ rule: `holes_${sw}x${sh}`, text: `Nothing is drawn on part of the screen at ${bad.length} of ${h.length} places looked at (${sw} by ${sh}): ${bad.sort((p, q) => q.share - p.share).slice(0, 4).map((q) => `a player at (${q.player.join(', ')}) has ${(100 * q.share).toFixed(q.share < 0.1 ? 1 : 0)}% empty, within x ${q.box.l} to ${q.box.r}, y ${q.box.t} to ${q.box.b}`).join('; ')}. Black there: a background that repeats across or both ways, or more ground, covers it.${sw > 800 ? ' The game’s own old maps have such places too, and the game covers some of them by itself.' : ''}` });
      }
      a.line(`${called('map', n, nameOf('map', rec))}: ${l.length ? `${l.length} thing${l.length > 1 ? 's' : ''} to look at.` : 'nothing found.'}`, ...l.map((x) => `- ${x.rule}: ${x.text}`), `Looked at: ${w.runs.length} runs of ground (${w.got.size} can be got to), ${w.ropes.length} ropes and ladders, ${doc.items().filter(GROUPS.objects).length} objects.${rec.tree.info?.link ? ` It shows what map ${rec.tree.info.link} has: look at that one.` : ''}`);
    },
  },
];
