/** Pictures of the person's own, and putting them on things: brought in, drawn, cut up, animated, sorted; and music. */
import { MOTIONS, moved, trimmed, pointFor } from '../../src/editor/effects.js';
import { sendFile } from '../../src/editor/api.js';
import { isCanvas } from '../../src/assets.js';
import { api, str, int, num, bool, one, arr, obj, wrong, isObj, idOf, open, save, called, nameOf, slug, PICS, RESTART } from '../kit.mjs';
import { SOURCE, RECOLOUR, make, framesOf, keep, sizeTo, recoloured, within, bytesOf } from '../pics.mjs';
import { canvasOf, sheet, strip, pictureOf, FAMILY, poseFrames } from '../draw.mjs';
import { publish, problemsOf, wear } from './general.mjs';

const FOR = ['npc', 'mob', 'mobskill', 'reactor', 'item', 'equip', 'pet', 'map', 'skill', 'job', 'ui'];
export const SHEET = obj({ columns: int('Frames across', { minimum: 1, maximum: 40 }), rows: int('Rows of them (1)', { minimum: 1, maximum: 40 }), count: int('How many in all', { minimum: 1, maximum: 100 }) }, ['columns'], 'The picture is a sheet of frames in equal boxes: cut it up');
export const ANIMATION = obj({
  picture: SOURCE, frames: arr(SOURCE, 'Pictures, one after another', { maxItems: 40 }), sheet: SHEET,
  motion: one(Object.keys(MOTIONS), `One picture made to move: ${Object.entries(MOTIONS).map(([k, m]) => `${k} (${m.name.toLowerCase()})`).join(', ')}`), count: int('How many frames a motion has (8)', { minimum: 1, maximum: 40 }), amount: int('Turns, or copies, of a motion (1)', { minimum: 1, maximum: 8 }), backwards: bool('A motion goes the other way round'),
  ms: int('How long all of it takes, in ms (600)', { minimum: 20, maximum: 60000 }), height: int('How tall it is made', { minimum: 1, maximum: 1400 }), recolour: RECOLOUR,
}, [], 'An animation: a picture with a motion, a sheet cut up, several frames, or an animated GIF', { plain: () => 'picture', short: `An animation: { picture, motion: ${Object.keys(MOTIONS).join(' | ')} } or { picture, sheet: { columns, rows, count } } or { frames: [pictures] } or { picture } of an animated GIF; with ms (all of it), height, count, recolour. A picture is as make_picture’s source` });
export const cut = (c, s) => { const rows = s.rows || 1, w = Math.floor(c.width / s.columns), h = Math.floor(c.height / rows), n = Math.min(s.count || s.columns * rows, s.columns * rows); if (!w || !h) wrong('The sheet is smaller than that many frames.'); return Array.from({ length: n }, (_, i) => { const o = canvasOf(w, h); o.getContext('2d').drawImage(c, (i % s.columns) * w, Math.floor(i / s.columns) * h, w, h, 0, 0, w, h); return o; }); };

/** An animation's frames, with their points where `slot` has them (feet: the middle of the bottom edge): [{ canvas, origin, delay }]. */
export async function animation(x, slot, kind, a) {
  if (x.frames ? x.picture : !x.picture) wrong('An animation needs picture or frames.');
  let list = [];
  if (x.sheet) list = cut(await make({ ...x.picture, keep: x.picture.cut_out === undefined, trim: false }, { kind, answer: a }), x.sheet).map((canvas) => ({ canvas }));
  else for (const s of x.frames || [x.picture]) list.push(...await framesOf(s, { kind, answer: a }));
  if (x.height) { const tall = Math.max(...list.map((f) => f.canvas.height)), k = x.height / tall; list = list.map((f) => ({ ...f, canvas: sizeTo(f.canvas, f.canvas.width * k, f.canvas.height * k) })); }
  if (x.recolour) list = list.map((f) => ({ ...f, canvas: recoloured(f.canvas, x.recolour) }));
  if (x.motion) list = moved(list[0].canvas, x.motion, x.count || 8, x.amount || 1, 1, x.backwards ? -1 : 1).map((canvas) => ({ canvas }));
  if (list.length > 40) { a.note(`Only the first 40 of its ${list.length} frames were taken.`); list = list.slice(0, 40); }
  const same = list.every((f) => f.canvas.width === list[0].canvas.width && f.canvas.height === list[0].canvas.height), t = same && list.length > 1 ? trimmed(list.map((f) => f.canvas)) : { list: list.map((f) => f.canvas), dx: 0, dy: 0 }, each = Math.max(20, Math.round((x.ms || Math.max(600, list.length * 75)) / list.length));
  return t.list.map((canvas, i) => { const f = list[i].canvas, at = slot === 'feet' ? [Math.round(canvas.width / 2), canvas.height] : pointFor(slot, f.width, f.height).map((v, j) => v - (j ? t.dy : t.dx)); return { canvas, origin: at, delay: x.ms ? each : list[i].delay || each }; });
}
/** The frames kept as pictures of yours: { 0: node, ... }. */
export async function kept(list, kind, name, folder, more = () => ({})) {
  const out = {};
  for (const [i, f] of list.entries()) out[i] = { origin: f.origin, delay: f.delay, ...more(f), ...(await keep(f.canvas, kind, list.length > 1 ? `${slug(name, 30)}_${String(i).padStart(2, '0')}` : name, { folder })).node };
  return out;
}
/** A node's picture changed for another, its place kept: by its point's share of it ("middle" for an icon). */
export function replaced(node, k, fit = 'share') {
  const o = node.origin || [0, 0], sx = k.canvas.width / (node._w || k.canvas.width), sy = k.canvas.height / (node._h || k.canvas.height), out = { ...node, ...k.node };
  if (fit === 'icon') out.origin = [-Math.round((32 - k.canvas.width) / 2), k.canvas.height];
  else {
    // about where it is joined to the rest, else about its own point: that stays where it was
    const j = node.map && Object.keys(node.map)[0], p = j ? [o[0] + node.map[j][0], o[1] + node.map[j][1]] : o, q = [Math.round(p[0] * sx), Math.round(p[1] * sy)];
    out.origin = j ? [q[0] - node.map[j][0], q[1] - node.map[j][1]] : q;
  }
  if (Array.isArray(node.lt)) { out.lt = [-out.origin[0], -out.origin[1]]; out.rb = [k.canvas.width - out.origin[0], k.canvas.height - out.origin[1]]; }
  delete out._hash;
  return out;
}

export default [
  {
    name: 'make_picture', title: 'Bring in or draw pictures', idempotent: false,
    description: 'Keeps pictures as the person’s own (their Pictures window), to use by name anywhere: from an address, a sent file, an SVG or pixel art you write, or a changed copy of one of the game’s. Cuts out, sizes, recolours and outlines them, cuts sheets into frames, or makes one picture into an animation. Most tools take a source directly, so this is only needed to prepare a picture first, or for several uses. The answer shows them: check them.',
    input: obj({ for: one(FOR, 'What they are for: each kind has its own pictures'), pictures: arr(obj({ name: str('Letters, digits, - and _'), source: SOURCE, animation: ANIMATION }, ['name'], 'name, with a source or an animation'), 'Which', { minItems: 1, maxItems: 40 }), folder: str('The folder they are sorted into'), replace: bool('One of that name is replaced everywhere it is used; without it the new one gets another name') }, ['for', 'pictures']),
    async run(x, a) {
      const list = [], ready = [];
      for (const p of x.pictures) { if (!p.source === !p.animation) wrong(`${p.name} needs a source or an animation.`); ready.push([p, p.source ? [{ canvas: await make(p.source, { kind: x.for, answer: a }) }] : await animation(p.animation, 'feet', x.for, a)]); }
      for (const [p, frames] of ready) for (const [i, f] of frames.entries()) { const k = await keep(f.canvas, x.for, frames.length > 1 ? `${slug(p.name, 30)}_${String(i).padStart(2, '0')}` : p.name, { folder: x.folder, over: x.replace }); list.push({ canvas: f.canvas, label: `${k.name} ${f.canvas.width}x${f.canvas.height}` }); }
      a.did(`brought in ${list.length} picture${list.length > 1 ? 's' : ''}: ${list.slice(0, 3).map((l) => l.label.split(' ')[0]).join(', ')}`).line(`Kept for ${x.for}: ${list.map((l) => l.label).join('; ')}. Use one as { "picture": "name" }.`).show(list.length > 1 ? sheet(list, { cell: 130 }) : strip([{ canvas: list[0].canvas, origin: [0, 0] }], { ground: false }));
    },
  },
  {
    name: 'organise_pictures', title: 'Sort pictures', idempotent: true, destructive: true,
    description: 'Sorts the person’s pictures into folders (made when they aren’t there), or deletes pictures nothing needs any more.',
    input: obj({ for: one(FOR), move: arr(str(), 'These pictures, by name'), to: str('The folder they go into ("" for none)'), rename_folder: obj({ from: str(), to: str() }, ['from', 'to']), delete: arr(str(), 'Delete these pictures') }, ['for']),
    async run(x, a) {
      const k = PICS[x.for], list = await api(`/pictures/${k}`), known = new Set(list.map((p) => p.name)), check = (l) => { const no = l.find((n) => !known.has(n)); if (no) wrong(`There is no picture called “${no}”.`); };
      if (x.move) { check(x.move); if (x.to) { if (!(await api(`/folders/${k}`)).includes(x.to)) await api(`/folders/${k}`, { method: 'POST', body: { name: x.to } }); } await api(`/folders/${k}/move`, { method: 'POST', body: { names: x.move, to: x.to || '' } }); a.line(`Moved ${x.move.length} into ${x.to ? `“${x.to}”` : 'no folder'}.`); }
      if (x.rename_folder) { await api(`/folders/${k}/rename`, { method: 'POST', body: x.rename_folder }); a.line(`The folder is “${x.rename_folder.to}” now.`); }
      if (x.delete) { check(x.delete); for (const n of x.delete) await api(`/pictures/${k}/${n}`, { method: 'DELETE' }); a.line(`Deleted ${x.delete.length}.`); }
      a.did(`sorted pictures for ${x.for}`);
    },
  },
  {
    name: 'set_picture', title: 'Put a picture on something', idempotent: true,
    description: 'Changes how something that is there looks: a pose of an NPC or a monster ("stand", "move", "attack1"), a state of a reactor ("0", or "0/hit" as it is hit), any one picture of anything by its path ("info/icon", "stand1/0/weapon", "default/default"), or an animation of a skill ("effect", "ball", "hit", "affected"; of a monster skill "effect", "mob", "affected", "tile/0"). With only recolour, every picture under that path (or all of it) gets other colours. A picture put in another’s place keeps its joint, so a hat stays on the head.',
    input: obj({ kind: one(['npc', 'mob', 'mobskill', 'reactor', 'item', 'equip', 'pet', 'skill', 'gskill', 'job']), id: str('Its number, or its name'), at: str('A pose or a path; left out with recolour: all of it'), animation: ANIMATION, recolour: RECOLOUR, move: arr(num(), 'Then moved by so many pixels, [right, down]', { minItems: 2, maxItems: 2 }), keep_size: bool('A single picture is made as large as the one it takes the place of (true when left out)'), publish: bool('Put it in the game too') }, ['kind', 'id']),
    async run(x, a) {
      const n = await idOf(x.kind, x.id, a), rec = await open(x.kind, n), name = nameOf(x.kind, rec) || `${x.kind}${n}`, folder = slug(name, 30).replace(/_/g, ' '), keys = (x.at || '').split('/').filter(Boolean), fam = FAMILY[x.kind];
      const get = (k) => k.reduce((o, q) => (isObj(o) ? o[q] : undefined), rec.tree), now = get(keys);
      if (keys.some((k) => ['__proto__', 'constructor', 'prototype'].includes(k))) wrong('That is not a path.');
      if (x.animation) {
        if (!keys.length) wrong('Say where: at.');
        const parent = keys.length > 1 ? get(keys.slice(0, -1)) : rec.tree, last = keys[keys.length - 1];
        if (!isObj(parent)) wrong(`There is no ${keys.slice(0, -1).join('/')}.${x.kind === 'mob' && /^attack\d\/info\//.test(x.at) ? ' attacks in make_monster gives an attack its ball, hit and effect.' : ''}`);
        if (isCanvas(now) || /icon/i.test(last)) {
          const icon = /icon/i.test(last), f = (await animation(x.animation, 'feet', x.kind, a))[0]; let c = f.canvas;
          if (icon) c = within(c, 32, 32); else if (x.keep_size !== false && now?._w) { const k = Math.min(now._w / c.width, now._h / c.height); c = sizeTo(c, c.width * k, c.height * k); }
          const k = await keep(c, x.kind, `${slug(name, 22)}_${slug(last, 12)}`, { folder }); parent[last] = replaced(now || {}, k, icon ? 'icon' : 'share');
          if (last === 'icon' && 'iconRaw' in parent) parent.iconRaw = structuredClone(parent.icon);
        } else {
          const slot = ['skill', 'gskill', 'mobskill'].includes(x.kind) ? keys[0] : /^(bullet|ball|hit)$/.test(last) ? 'ball' : 'feet', list = await animation(x.animation, ['effect', 'effect0', 'ball', 'hit', 'affected', ...(x.kind === 'mobskill' ? ['mob', 'tile'] : [])].includes(slot) ? slot : 'feet', x.kind, a), was = isObj(now) ? Object.fromEntries(Object.entries(now).filter(([k]) => !/^\d+$/.test(k) && k !== '_order')) : {};
          if (rec.tree.info?.link) wrong(`It looks like ${rec.tree.info.link} (info/link). Give it all its looks with make_${x.kind} first.`);
          parent[last] = { ...was, ...(await kept(list, x.kind, `${slug(name, 20)}_${slug(last, 10)}`, folder, x.kind === 'mob' || x.kind === 'pet' ? (f) => ({ lt: [-f.origin[0], -f.origin[1]], rb: [f.canvas.width - f.origin[0], f.canvas.height - f.origin[1]] }) : undefined)) };
        }
      } else if (!x.recolour && !x.move) wrong('Give animation, recolour or move.');
      if (x.recolour || x.move) {
        const top = keys.length ? get(keys) : rec.tree, seen = new Map();
        if (!isObj(top)) wrong(`There is no ${x.at}.`);
        const each = async (o) => { if (typeof o._canvas === 'string') { if (x.recolour) { if (!seen.has(o._canvas)) { const c = await pictureOf(o, fam); seen.set(o._canvas, c ? (await keep(recoloured(c, x.recolour), x.kind, `${slug(name, 24)}_c${seen.size}`, { folder })).node._canvas : o._canvas); } o._canvas = seen.get(o._canvas); } if (x.move) o.origin = [(o.origin?.[0] || 0) - Math.round(x.move[0]), (o.origin?.[1] || 0) - Math.round(x.move[1])]; } for (const [k, v] of Object.entries(o)) if (isObj(v) && !k.startsWith('_') && k !== 'map') await each(v); };
        await each(top);
      }
      await save(rec);
      a.did(`changed how ${called(x.kind, n, name)} looks`).line(`Changed ${x.at || 'every picture'} of ${called(x.kind, n, name)}, a draft.`);
      if (x.kind === 'reactor') { const f = await poseFrames('reactor', rec.tree, /^\d+(\/hit)?$/.test(x.at || '') ? x.at : null); a.show(strip(f.list), `${f.pose}:`); }
      else if (x.kind === 'npc' || x.kind === 'mob' || x.kind === 'pet') { const f = await poseFrames(x.kind, rec.tree, keys[0] && rec.tree[keys[0]] && keys[0] !== 'info' ? keys[0] : null); a.show(strip(f.list), `${f.pose}:`); }
      else if (x.kind === 'equip' && !/^info/.test(x.at || '')) await wear(rec, a, rec.tree[keys[0]] && !['default', 'backDefault'].includes(keys[0]) ? keys[0] : null);
      else { const t = keys.length ? get(keys) : rec.tree.info?.icon || rec.tree.icon, l = isCanvas(t) ? [t] : Object.values(t || {}).filter(isCanvas), out = []; for (const y of l.slice(0, 8)) out.push({ canvas: await pictureOf(y, fam), origin: y.origin || [0, 0], delay: y.delay }); if (out.length) a.show(strip(out, { ground: x.kind === 'skill' })); }
      for (const b of await problemsOf(x.kind, rec)) a.note(b);
      if (x.publish) { const p = await publish(x.kind, n, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'add_music', title: 'Bring in music', idempotent: true, description: 'Brings in an MP3 for maps, from an address or a sent file; a map plays it as "BgmCustom/<name>" (edit_map, settings, music). Short ones do as sounds too (set_sounds, make_reactor).',
    input: obj({ name: str('Letters, digits, - and _'), from: obj({ file: str('Its path on the person’s computer'), upload: str('What sending it gave ("up_...")'), url: str('Its address') }, [], 'Where the MP3 is', { plain: SOURCE.plain }) }, ['name', 'from']),
    async run(x, a) {
      const b = await bytesOf(x.from, 40 * 1024 * 1024), ms = mp3Length(b), name = slug(x.name, 40);
      if (!ms) wrong('That is not an MP3.');
      await sendFile(`/music/${name}?ms=${ms}`, new Blob([b]), 'audio/mpeg');
      a.did(`brought in the track ${name}`).line(`Kept as BgmCustom/${name} (${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}).`);
    },
  },
];
/** How long an MP3 plays, in ms, by its frames; 0 when it isn't one. */
export function mp3Length(b) {
  const RATES = [[0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]], HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  let p = b.toString('latin1', 0, 3) === 'ID3' ? 10 + ((b[6] & 127) << 21) + ((b[7] & 127) << 14) + ((b[8] & 127) << 7) + (b[9] & 127) : 0, sec = 0, n = 0, lost = 0;
  while (p + 4 < b.length) {
    const v = (b[p + 1] >> 3) & 3, layer = (b[p + 1] >> 1) & 3, rate = RATES[v === 3 ? 0 : 1][b[p + 2] >> 4], hz = HZ[v]?.[(b[p + 2] >> 2) & 3];
    if (b[p] !== 0xff || (b[p + 1] & 0xe0) !== 0xe0 || layer !== 1 || !rate || !hz) { p++; if (++lost > 200000) break; continue; }
    const samples = v === 3 ? 1152 : 576;
    p += Math.floor((samples / 8 * rate * 1000) / hz) + ((b[p + 2] >> 1) & 1); sec += samples / hz; n++;
  }
  return n > 3 ? Math.round(sec * 1000) : 0;
}
