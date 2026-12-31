/** The tools for anything at all: finding, reading, seeing, changing, publishing, zips, scripts. */
import { describeMobSkill, mobSkillProblems, partsOfSkill, skillId } from '../../src/editor/mobskills.js';
import { showMobSkill } from './mobskills.mjs';
import { NOTHING, reactorProblems } from '../../src/editor/reactordata.js';
import { soundsOfCopy } from '../../src/editor/sounddata.js';
import { isPetEquip, petFrameAt, wearProblems, wearersOf, wornAt } from '../../src/editor/petwear.js';
import fs from 'fs';
import path from 'path';
import { EMOTES, inColourNo, isOwn, isStyle, numbered as framesIn, styleOf, styleProblems } from '../../src/editor/player.js';
import { numbered, petProblems, setEvolving } from '../../src/editor/pets.js';
import { workerData } from 'worker_threads';
import { gatherer, savePack, readPack, plan, missing as lacking, bringIn } from '../../src/editor/pack.js';
import { MapDoc } from '../../src/editor/mapdoc.js';
import { compileDialogue } from '../../src/editor/dialogue-script.js';
import { classProblems, skillProblems, gameSkillProblems, describe, topOf } from '../../src/editor/made.js';
import { entryProblem, isMakeable, itemKind } from '../../src/editor/shop.js';
import { lookProblem } from '../../src/editor/uilook.js';
import { refs } from '../../src/editor/refs.js';
import { SCRIPT_PATH, scriptsOf } from '../../src/editor/scripts.js';
import { sendFile } from '../../src/editor/api.js';
import { api, str, int, num, bool, one, arr, obj, any, wrong, isObj, find, idOf, itemOf, open, save, stateOf, called, nameOf, missing, draftsNamed, numberFor, THINGS, KIND_WORDS, PICS, RESTART, whenLive, slug } from '../kit.mjs';
import { SOURCE, bytesOf, mine } from '../pics.mjs';
import { drawMap, keepRender, readRender, rendersKept, poseFrames, strip, sheet, text, fit, character, characterFrame, dressing, drawScreen, pictureOf, FAMILY, canvasOf, SKINS, posesOf } from '../draw.mjs';
import { TOPICS, readTopic } from '../guide.mjs';
import { objectGroups, piecesIn, pieceLine, docFrom, carried, start } from './mapkit.mjs';
import { lint } from './lint.mjs';

const SETS = { tile_set: 'tile', object_set: 'obj', background_set: 'back' };
const FIND = [...THINGS, 'picture', 'music', ...Object.keys(SETS)];
const clean = (s) => String(s || '').toLowerCase();
let looksList = null;
/** The hairs or faces there are, by name: [{ id, name }]. */
export async function looks(kind) {
  looksList ??= await fetch('/assets/String/Eqp.img.json').then((r) => r.json());
  return Object.entries((looksList.Eqp || looksList)[kind === 'hair' ? 'Hair' : 'Face'] || {}).map(([id, n]) => ({ id: Number(id), name: n?.name || '' }));
}
/** A hair's or a face's number from its number or name. */
export async function lookId(kind, v, answer) {
  const s = String(v).trim();
  if (/^\d+$/.test(s)) return Number(s);
  const mine = (await api('/player'))[kind].find((x) => clean(x.name) === clean(s));
  if (mine) return inColourNo(kind, mine.id, mine.colours[0]?.[0] || 0);
  const all = await looks(kind), want = clean(s), hit = all.find((x) => clean(x.name) === want) || all.find((x) => clean(x.name).includes(want));
  if (!hit) wrong(`There is no ${kind} called “${s}”. search (kind ${kind}) finds them; without words it lists them all.`);
  if (clean(hit.name) !== want) answer?.note(`“${s}” was taken as the ${kind} ${hit.id} ${hit.name}.`);
  return hit.id;
}

// ---------------------------------------------------------------- reading a tree
/** A path's steps in something: a name with slashes of its own ("UI/CustomUI.img") is one of them. */
export function steps(o, p) {
  const s = String(p || '').split('/').filter(Boolean), out = [];
  for (let i = 0; i < s.length;) {
    let n = 1;
    for (let j = s.length - i; j > 1; j--) if (isObj(o) && Object.hasOwn(o, s.slice(i, i + j).join('/'))) { n = j; break; }
    if (n === 1 && !(isObj(o) && Object.hasOwn(o, s[i])) && /^(?:UI|Map)$/.test(s[i])) { const j = s.findIndex((x, q) => q > i && x.endsWith('.img')); if (j > 0) n = j - i + 1; }
    const k = s.slice(i, i + n).join('/');
    out.push(k); o = o === null || typeof o !== 'object' ? undefined : o[k]; i += n;
  }
  return out;
}
const at = (o, p) => steps(o, p).reduce((n, k) => (n === null || typeof n !== 'object' ? undefined : n[k]), o);
const sizeOf = (v) => JSON.stringify(v)?.length || 0;
/** JSON with each group that fits on a line on one: easy to read, and short. */
function written(v, pad = '') {
  const one = JSON.stringify(v);
  if (v === null || typeof v !== 'object' || one.length < 100) return one;
  const in1 = `${pad} `, list = Array.isArray(v) ? v.map((x) => written(x, in1)) : Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${written(x, in1)}`);
  return `${Array.isArray(v) ? '[' : '{'}\n${list.map((l) => in1 + l).join(',\n')}\n${pad}${Array.isArray(v) ? ']' : '}'}`;
}
/** A value as JSON, what is deep or long told in a few words. */
function outline(v, depth, most) {
  const short = (x, d) => {
    if (Array.isArray(x)) return x.length > 40 || (d <= 0 && x.some((y) => typeof y === 'object')) ? `[${x.length} values]` : x.map((y) => short(y, d - 1));
    if (!isObj(x)) return typeof x === 'string' && x.length > 1500 ? `${x.slice(0, 1500)}... (${x.length} letters)` : x;
    const keys = Object.keys(x);
    if (d <= 0 && sizeOf(x) > 160) return `{ ${keys.slice(0, 12).join(', ')}${keys.length > 12 ? `, ... ${keys.length} in all` : ''} }`;
    return Object.fromEntries((keys.length > 60 ? keys.slice(0, 60) : keys).map((k) => [k, short(x[k], d - 1)]).concat(keys.length > 60 ? [['...', `${keys.length - 60} more`]] : []));
  };
  for (let d = depth; d > 0; d--) { const s = written(short(v, d)); if (s.length <= most || d === 1) return s.length > most ? `${s.slice(0, most)}\n... (cut; open a part of it with path)` : s; }
  return '';
}
let mobSkills = null;
/** Why a monster can't have a skill at a level, in words; null when it can. */
export async function noSuchSkill(skill, level) {
  const s = await api(`/c/mobskill/${skillId(skill, level)}/state`).catch(() => null);
  if (s?.assets || s?.draft || s?.live) return null;
  mobSkills ??= await fetch('/assets/Skill/MobSkill.img.json').then((r) => r.json());
  const l = mobSkills[skill]?.level;
  if (!l) return `There is no monster skill ${skill}. There is ${Object.keys(mobSkills).filter((k) => /^\d+$/.test(k)).join(', ')}.`;
  return l[level] ? null : `Monster skill ${skill} has no level ${level}: it has ${Object.keys(l).filter((k) => /^\d+$/.test(k)).length} (${Object.keys(l).filter((k) => /^\d+$/.test(k)).slice(0, 40).join(', ')}).`;
}
const NOT_LOADED = 'the server won’t load it';
/** What is wrong with a monster besides its values. */
async function mobProblems(tree) {
  const out = [], i = tree.info || {};
  if (i.elemAttr !== undefined && i.elemAttr !== '' && !/^([FILSHDP][1-4])+$/i.test(String(i.elemAttr))) out.push(`Its elements are “${i.elemAttr}”: letters F, I, L, S, H, D or P, each with 1 to 4, or ${NOT_LOADED}.`);
  for (const [k, s] of Object.entries(isObj(i.skill) ? i.skill : {})) if (isObj(s)) { const why = await noSuchSkill(s.skill, s.level); if (why) out.push(`info/skill/${k}: ${why} It won’t use it.`); if (!i.link && !tree[`skill${s.action}`]) out.push(`info/skill/${k} takes the pose skill${s.action}, which it hasn’t: it won’t use it.`); }
  const n = Object.keys(tree).filter((k) => /^attack\d+$/.test(k)).map((k) => Number(k.slice(6))).sort((p, q) => p - q);
  if (n.some((v, k) => v !== k + 1)) out.push(`Its attacks are ${n.map((v) => `attack${v}`).join(', ')}: they have to go from attack1 without a gap.`);
  for (const v of n) { const at = tree[`attack${v}`]?.info; if (!at) out.push(`attack${v} has no info (its reach, when it hits), so it is never used: attacks in make_monster gives it one.`); else { if (at.disease) { const why = await noSuchSkill(at.disease, at.level); if (why) out.push(`attack${v}: ${why}`); } if (Number(at.type) === 2 && !at.ball) out.push(`attack${v} throws a ball (type 2) and has none.`); } }
  return out;
}
/** Portals of a map that lead to one the other map hasn't. */
async function doorProblems(rec) {
  const out = [], doors = Object.values(rec.tree.portal || {}).filter((p) => isObj(p) && p.tn && Number.isFinite(Number(p.tm)) && Number(p.tm) !== 999999999), maps = new Map([[Number(rec.id), rec]]);
  for (const p of doors) {
    const m = Number(p.tm);
    if (!maps.has(m)) maps.set(m, await open('map', m).catch(() => null));
    const there = maps.get(m), names = Object.values(there?.tree.portal || {}).filter((q) => isObj(q) && q.pn).map((q) => q.pn);
    if (there && !names.includes(p.tn)) out.push(`Portal ${p.pn} leads to “${p.tn}” on map ${m}, which has no portal of that name (${[...new Set(names.filter((q) => q !== 'sp'))].slice(0, 12).join(', ') || 'none but where players arrive'}): players arrive at its start.`);
  }
  return out;
}
/** What is wrong with a reactor; one that uses another's states is looked at with those. */
async function reactorTrouble(rec) {
  const link = Number(rec.tree.info?.link) || 0, from = link ? await open('reactor', link).catch(() => null) : null;
  return reactorProblems(from ? { ...rec, tree: { ...from.tree, ...rec.tree, info: { ...rec.tree.info, activateByTouch: 1 } } } : rec);
}
/** All that would keep something from working, in words. */
export async function problemsOf(kind, rec) {
  const out = [];
  if (kind === 'map') out.push(...new MapDoc({ id: rec.id, tree: rec.tree, name: rec.words }).problems().map((p) => p.text + (p.path ? ` (${p.path.join('/')})` : '')));
  if (kind === 'map') out.push(...await doorProblems(rec));
  if (kind === 'npc') { const d = compileDialogue(rec.dialogue || {}, rec.id); if (d.script || (rec.dialogue?.nodes || []).length > 1) out.push(...d.problems); if (!posesOf(rec.tree).length && !rec.tree.info?.link) out.push('It has no picture: give it a look.'); if (!rec.words?.name) out.push('It has no name.'); if (rec.shop && d.script && !(rec.dialogue.nodes || []).some((n) => n.type === 'act' && n.data?.what === 'shop')) out.push('It has a shop and a dialogue, but the dialogue never opens the shop.'); }
  if (kind === 'mob') { for (const k of ['maxHP', 'level', 'PADamage', 'PDDamage', 'MADamage', 'MDDamage']) if (!Number.isFinite(Number(rec.tree.info?.[k])) || rec.tree.info[k] === '') out.push(`info has no ${k}: ${NOT_LOADED}.`); if (!posesOf(rec.tree).length && !rec.tree.info?.link) out.push('It has no picture.'); for (const d of rec.drops || []) if (d.item === 0 && d.max <= d.min) out.push('Its meso drop needs max to be more than min.'); out.push(...await mobProblems(rec.tree)); }
  if (kind === 'reactor') { const p = await reactorTrouble(rec); out.push(...p.stop.map((s) => `${s} With that ${NOT_LOADED}.`), ...p.note); }
  if (kind === 'quest') { if (!rec.tree.QuestInfo?.name) out.push('It has no name.'); if (rec.id > 32767) out.push('A quest’s number is 32767 at most.'); for (const [n, what] of [['0', 'giving it'], ['1', 'to hand it in to']]) if (!Number(rec.tree.Check?.[n]?.npc) && !rec.tree.QuestInfo?.autoStart) out.push(`It has no NPC ${what}.`); }
  if (kind === 'equip' && isPetEquip(rec.id)) { const p = wearProblems(rec); out.push(...p.stop, ...p.note); }
  else if (kind === 'item' || kind === 'equip') { if (!rec.words?.name) out.push('It has no name.'); if (!rec.tree.info?.icon) out.push('It has no icon.'); }
  if (isStyle(kind)) { const p = styleProblems(kind, rec); out.push(...p.stop, ...p.note); }
  if (kind === 'pet') { const p = petProblems(rec); out.push(...p.stop, ...p.note); }
  if (kind === 'job') { const m = await api('/made'), known = new Map(m.classes.flatMap((x) => x.jobs.flatMap((j) => j.quests.map((q) => [q.id, q])))); out.push(...classProblems(rec, known)); }
  if (kind === 'skill') out.push(...skillProblems(rec));
  if (kind === 'gskill') out.push(...gameSkillProblems(rec));
  if (kind === 'mobskill') { const p = mobSkillProblems(rec); out.push(...p.stop, ...p.note); }
  if (kind === 'cash') { const p = entryProblem(rec.tree, rec.id); if (p) out.push(p); }
  if (kind === 'ui' || kind === 'login') { const p = lookProblem(rec.tree, kind); if (p) out.push(p); }
  return [...out, ...(kind === 'ui' ? [] : await missing(kind, rec, kind === 'login' ? 'bgm:' : ''))];
}
/** What of the person's names a thing: [{ kind, id, name }]. */
async function namedBy(kind, id) {
  const key = `${kind}:${id}`, out = [];
  if (isStyle(kind)) return api(`/player/uses/${kind}/${id}`);
  for (const k of THINGS.filter((q) => !['ui', 'login', 'emote', 'hits', 'locale', 'gjob', 'gskill'].includes(q))) {
    const rows = (await find(k, '').catch(() => [])).filter((r) => (r.draft || r.live) && !(k === kind && r.id === id));
    for (let i = 0; i < rows.length; i += 8) for (const r of await Promise.all(rows.slice(i, i + 8).map((q) => open(k, q.id).catch(() => null)))) if (r && refs(k, r).some((q) => q.key === key)) out.push({ kind: k, id: r.id, name: nameOf(k, r) });
  }
  return out;
}
export const stateWords = (s) => [s?.live ? 'published' : null, s?.draft ? 'draft' : null, s?.assets && !s.live && !s.draft ? 'the game’s own' : null].filter(Boolean).join(', ');

/** Publishes something, and what else has to be for it to work. Gives what was published, in words. */
export async function publish(kind, id, answer, { along = true, seen = new Set() } = {}) {
  if (!answer.may.publish) { answer.note('This key may not publish, so it is a draft: the person publishes it in the editor (or lets the key publish, on the AI tab).'); return []; }
  const key = `${kind}:${id}`, out = [];
  if (seen.has(key)) return out;
  seen.add(key);
  const rec = await open(kind, id), st = await stateOf(kind, id), bad = await problemsOf(kind, rec);
  if (bad.length) answer.note(`${called(kind, id, nameOf(kind, rec))} isn’t all right yet: ${bad.slice(0, 6).join(' ')}`);
  if ((kind === 'mob' || kind === 'reactor') && bad.some((b) => b.includes(NOT_LOADED))) { answer.note(`${called(kind, id, nameOf(kind, rec))} was not published: the game server would stop at it. Put that right first.`); return out; }
  if (kind === 'quest' && rec.line && !rec.line.live) { answer.note(`Quest ${id} is part of ${rec.line.className}: it goes in when that is published.`); return out; }
  if (along) {
    const list = await draftsNamed(kind, rec);
    if (kind === 'npc') for (const q of await api(`/npc-quests/${id}`)) if (q.draft && !q.live) list.push({ kind: 'quest', id: q.id });
    if (kind === 'job') { const m = await api('/made'); for (const s of m.skills.filter((x) => x.waits && x.jobs.some((j) => j >= id && j < id + 100))) list.push({ kind: 'skill', id: s.id }); }
    for (const x of list) if (!(x.kind === 'job' && kind === 'skill')) out.push(...await publish(x.kind, x.id, answer, { along, seen }));
  }
  if (st.draft || !st.live) await api(`/c/${kind}/${id}/publish`, { method: 'POST', body: {} }).catch((e) => wrong(`${called(kind, id)} could not be published: ${e.message}`));
  out.push(called(kind, id, nameOf(kind, rec)));
  if (kind === 'npc' && along) {
    // (published with nowhere to stand, nobody would see it)
    const maps = (await find('map', '')).filter((m) => m.draft && !seen.has(`map:${m.id}`)), on = [];
    for (const m of maps) if (Object.values((await open('map', m.id)).tree.life || {}).some((l) => l?.type === 'n' && Number(l.id) === id)) on.push(called('map', m.id, m.name));
    if (on.length) answer.note(`${called(kind, id, nameOf(kind, rec))} stands on ${on.join(', ')}, whose changes are still a draft: publish the map too, or players don’t see it there.`);
  }
  return out;
}

// ---------------------------------------------------------------- the tools
/** What change_number takes: the others are named by too much that can’t be followed. */
const NUMBERED = ['map', 'pet', 'equip', 'hair', 'face', 'skin', 'mobskill', 'item'];
const CHANGE = obj({
  path: str('Where, with slashes, from the record: "tree/info/price", "words/name", "drops/0/chance". What is on the way and missing is made'),
  set: any('The new value (any JSON)'), merge: { type: 'object', description: 'Put these values into the { ... } there' }, add: any('Put this at the end of the list there (an array, or a numbered { "0": ... })'), remove: bool('Take it out'),
}, ['path'], 'One change: a path with one of set, merge, add, remove');
export function applyChanges(rec, changes) {
  const parts = ['tree', 'words', 'dialogue', 'drops', 'shop', 'layout', 'pet', 'does', 'sounds'], said = [];
  for (const c of changes) {
    const keys = steps(rec, c.path);
    if (!parts.includes(keys[0])) { const k = steps(rec.tree, c.path); if (k[0] in (rec.tree || {})) keys.splice(0, keys.length, 'tree', ...k); else wrong(`A path begins with one of ${parts.join(', ')}; “${c.path}” doesn’t.`); }
    if (keys.some((k) => ['__proto__', 'constructor', 'prototype'].includes(k))) wrong('That is not a path.');
    const last = keys[keys.length - 1], has = ['set', 'merge', 'add', 'remove'].filter((k) => c[k] !== undefined && c[k] !== false);
    if (has.length !== 1) wrong(`${c.path} needs one of set, merge, add and remove.`);
    let o = rec;
    for (const k of keys.slice(0, -1)) { if (o[k] === undefined || o[k] === null) { if (has[0] === 'remove') { o = null; break; } o[k] = {}; } o = o[k]; if (typeof o !== 'object') wrong(`${c.path}: ${k} is ${JSON.stringify(o)}, not something with parts.`); }
    if (has[0] === 'remove') {
      if (!o || !(last in o)) wrong(`There is no ${c.path}.`);
      if (Array.isArray(o)) o.splice(Number(last), 1); else { delete o[last]; if (Array.isArray(o._order)) o._order = o._order.filter((k) => String(k) !== last); }
    } else if (has[0] === 'merge') { if (o[last] === undefined || o[last] === null) o[last] = {}; if (!isObj(o[last])) wrong(`${c.path} is not a { ... } to put things into.`); Object.assign(o[last], c.merge); }
    else if (has[0] === 'add') { if (o[last] === undefined || o[last] === null) o[last] = last === 'drops' || last === 'nodes' || last === 'wires' || last === 'sells' || last === 'buys' || last === 'acts' ? [] : {}; if (Array.isArray(o[last])) o[last].push(c.add); else o[last][String(Object.keys(o[last]).reduce((m, k) => (/^\d+$/.test(k) ? Math.max(m, Number(k) + 1) : m), 0))] = c.add; }
    else o[last] = c.set;
    said.push(`${has[0]} ${c.path}`);
  }
  return said;
}

export default [
  {
    name: 'guide', title: 'Read the guide', readOnly: true,
    description: `How things are made here, by topic. Read "start" once before making anything, and a topic before editing its JSON by hand. Topics: ${Object.entries(TOPICS).map(([k, x]) => `${k} (${x.about})`).join('; ')}.`,
    input: obj({ topic: one(Object.keys(TOPICS), 'Which page; "start" when left out') }),
    async run({ topic = 'start' }, a) { a.line(readTopic(topic)); },
  },
  {
    name: 'search', title: 'Find things', readOnly: true,
    description: 'Finds anything by name or number: the game’s own and the person’s. Kinds: map, npc, mob (monsters), item (use, etc, set-up, cash), equip, quest, job (classes of the person’s), skill (skills of the person’s), gskill and gjob (the game’s), ui (looks), login (login screens), hair, face, skin, picture (the person’s own), music, tile_set, object_set (by what is in it too: "beach", "lamp", "nature"), background_set, reactor. Without words it lists what the person made themselves (or, for hair, face, sets and music, all there are). Look here before inventing a number.',
    input: obj({ kind: one(FIND, 'What to look for'), query: str('Words of its name, or the start of its number'), only: str('For kind equip: only this sort ("Weapon", "Cap", "Longcoat"...). For kind picture: whose ("npc", "item", "map"...)'), imported: bool('For kind equip, item or pet: only what was imported in bulk from another game’s files (8,000 equips can be there: only takes the first three digits of their numbers, "130" one-handed swords)'), limit: int('How many at most (40 when left out)', { minimum: 1, maximum: 300 }) }, ['kind']),
    async run({ kind, query = '', only, imported, limit = 40 }, a) {
      const q = clean(query).trim(), cut = (l, line) => { a.line(`${l.length} found${l.length > limit ? `, the first ${limit}` : ''}:`, ...l.slice(0, limit).map(line)); if (!l.length) a.line(q ? 'Nothing by that name. Try fewer words.' : 'There are none yet.'); };
      if (imported) {
        if (!['equip', 'item', 'pet'].includes(kind)) wrong('imported goes with the kinds equip, item and pet.');
        const got = await api(`/packs/${kind}?q=${encodeURIComponent(query)}&type=${/^\d{3}$/.test(only || '') ? only : ''}`);
        a.line(`${got.all} found${got.all > Math.min(limit, got.rows.length) ? `, the first ${Math.min(limit, got.rows.length)}` : ''}:`, ...got.rows.slice(0, limit).map((r) => `${r.id} ${r.name}${r.live || r.draft ? ` [changed: ${stateWords(r)}]` : ''}`));
        return undefined;
      }
      const mine = ['hair', 'face', 'skin'].includes(kind) ? (await api('/player'))[kind].filter((x) => !q || String(x.id).startsWith(q) || clean(x.name).includes(q)) : [];
      if (mine.length) a.line('The person’s own:', ...mine.map((x) => `${x.id} ${x.name} [${stateWords(x)}]${x.colours.length ? `: ${x.colours.map(([, n]) => n).join(', ')}` : ''}`));
      if (kind === 'salon') return cut((await api('/player')).salons.filter((x) => !q || String(x.id).startsWith(q) || clean(x.name).includes(q)), (x) => `${x.id} ${x.name}: ${x.styles} offered${x.closed ? ', closed' : ''} [${stateWords(x)}]`);
      if (kind === 'hair' || kind === 'face') return cut((await looks(kind)).filter((x) => !q || String(x.id).startsWith(q) || clean(x.name).includes(q)), (x) => `${x.id} ${x.name}`);
      if (kind === 'skin') return a.line(...Object.entries(SKINS).map(([k, v]) => `${k} ${v}`));
      if (kind === 'music') { const m = await api('/music'), all = [...m.tracks.map((x) => `BgmCustom/${x.name} (the person’s)`), ...m.sets.flatMap((s) => s.names.map((n) => `${s.set}/${n}`))].filter((x) => !q || clean(x).includes(q)); return cut(all, (x) => x); }
      if (kind === 'object_set' && q) {   // (a set's name says little: what is in it is looked through too)
        const all = await api('/sets/obj'), rows = (await objectGroups(all)).filter((g) => clean(g.set).includes(q) || clean(`${g.group} ${Object.keys(g.kinds).join(' ')}`).includes(q));
        return cut(rows, (g) => `${g.set}: ${g.group} (${Object.entries(g.kinds).map(([k, n]) => `${k} ${n}`).join(', ')})`), rows.length ? a.line('Each line is a set: a group in it (its kinds, and how many pieces). A piece is placed as set "acc2", piece "sandBeach/nature/8". list_pieces gives their sizes, view shows them (kind object_set, id the set, group).') : a;
      }
      if (SETS[kind]) return cut((await api(`/sets/${SETS[kind]}`)).filter((x) => !q || clean(x).includes(q)), (x) => (x === 'custom' ? 'custom (the person’s own pictures)' : x));
      if (kind === 'picture') {
        const kinds = only ? [PICS[only] || wrong(`only is one of ${Object.keys(PICS).join(', ')}.`)] : [...new Set(Object.values(PICS))], all = [];
        for (const k of kinds) for (const p of await api(`/pictures/${k}`)) if ((!q || clean(`${p.folder} ${p.label} ${p.name}`).includes(q)) && !p.name.startsWith('made--')) all.push(`${p.name} (${k}, ${p.w}x${p.h}${p.folder ? `, in “${p.folder}”` : ''})`);
        return cut(all, (x) => x);
      }
      const rows = (await find(kind, query)).filter((r) => !only || clean(r.sub) === clean(only));
      return cut(rows, (r) => `${r.id} ${kind === 'map' && r.sub ? `${r.sub}: ` : ''}${r.name || '(no name)'}${kind !== 'map' && r.sub ? ` (${r.sub})` : ''}${r.live || r.draft ? ` [the person’s: ${stateWords(r)}]` : ''}`);
    },
  },
  {
    name: 'list_pieces', title: 'List the pieces of a set', readOnly: true,
    description: 'Every piece of a tile set, object set or background set as words: the name to place it by, its size in pixels, where its own point is, its order, frames and seats. What you need to lay pieces edge to edge without guessing. Of an object set without group it gives its groups and kinds. view shows them as pictures.',
    input: obj({ kind: one(['tile_set', 'object_set', 'background_set']), set: str('The set’s name'), group: str('For an object set: a group ("sandBeach"), or a kind in it ("sandBeach/nature")'), from: int('Go on from this one', { minimum: 0 }) }, ['kind', 'set']),
    async run({ kind, set, group, from = 0 }, a) {
      const all = await piecesIn(kind, set);
      if (!all) wrong(`There is no ${kind.replace('_', ' ')} “${set}”. search (kind ${kind}) lists them.`);
      if (kind === 'object_set' && !group && all.length > 80) { const by = new Map(); for (const p of all) { const k = by.get(p.group) || by.set(p.group, {}).get(p.group); k[p.kind] = (k[p.kind] || 0) + 1; } a.line(`${set} has ${all.length} pieces, in these groups (give group to have their sizes):`, ...[...by].map(([g, k]) => `${g}: ${Object.entries(k).map(([l, n]) => `${l} (${n})`).join(', ')}`)); return; }
      const some = group ? all.filter((p) => p.name.startsWith(`${group.replace(/\/$/, '')}/`)) : all;
      if (!some.length) wrong(`${set} has no group “${group}”. It has ${[...new Set(all.map((p) => p.group))].join(', ')}.`);
      const show = some.slice(from, from + 400), wide = Math.max(0, ...show.map((p) => p.frames[0]._w));
      a.line(`${kind.replace('_', ' ')} ${set}${group ? `, ${group}` : ''}: ${some.length} pieces${some.length > show.length ? `, ${from} to ${from + show.length - 1} here` : ''}${from + 400 < some.length ? ` (more: from ${from + 400})` : ''}.`, ...show.map((p) => pieceLine(p, kind)),
        kind === 'tile_set' ? 'x and y of a tile are where its point goes. Tiles are 90 apart across and 60 down; a higher z is in front.' : kind === 'object_set' ? 'place_object puts the middle of a piece’s bottom edge at x, y (by_origin: its point instead).' : `shows_at puts the middle of a piece’s bottom edge somewhere; repeat across puts copies side by side (the widest here is ${wide}).`);
    },
  },
  {
    name: 'open', title: 'Read something', readOnly: true,
    description: 'Everything about one thing as JSON: its words (name...), its tree (what the game reads), an NPC’s dialogue and shop, a monster’s drops, and what is wrong with it. Large ones are told in outline: give path to read a part ("tree/life", "dialogue/nodes"), and full to have all of it. For maps, read_map is easier (it has json too).',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name'), path: str('Only this part of it, as "tree/info"'), depth: int('How many levels deep (4 when left out)', { minimum: 1, maximum: 12 }), full: bool('Everything there, nothing told in outline (with path)'), from: int('With full: go on from this entry (the answer says when there is more)', { minimum: 0 }) }, ['kind', 'id']),
    async run({ kind, id, path: p, depth = 4, full, from = 0 }, a) {
      const n = await idOf(kind, id, a), rec = await open(kind, n), keep = Object.fromEntries(['words', 'tree', 'dialogue', 'drops', 'shop', 'pet', 'does', 'sounds', 'folder'].filter((k) => rec[k] !== undefined && rec[k] !== null).map((k) => [k, rec[k]]));
      if (full && !p) wrong('full goes with a path: a whole thing is too much at once.');
      if (p) {
        const v = at(keep, p) ?? at(rec.tree, p);
        if (v === undefined && kind === 'map' && /^(?:tree\/)?(?:tile|obj)s?$/.test(p)) wrong(`Tiles and objects are in their layers: tree/0/tile to tree/7/tile, and tree/0/obj to tree/7/obj. This map has ${[0, 1, 2, 3, 4, 5, 6, 7].map((l) => [l, ['tile', 'obj'].map((k) => [k, Object.keys(rec.tree[l]?.[k] || {}).filter((n) => /^\d+$/.test(n)).length]).filter((y) => y[1])]).filter((y) => y[1].length).map(([l, y]) => `in ${l} ${y.map(([k, n]) => `${n} ${k}`).join(' and ')}`).join(', ') || 'none'}. read_map with json lists them all at once.`);
        if (full && v !== null && typeof v === 'object') {
          const rows = Object.entries(v).filter(([k]) => k !== '_order'), lines = []; let size = 0, n = from;
          for (; n < rows.length && size < 60000; n++) { const l = `${Array.isArray(v) ? '' : `${JSON.stringify(rows[n][0])}: `}${JSON.stringify(rows[n][1])}`; lines.push(l); size += l.length; }
          a.line(`${p}: ${rows.length} entries${from || n < rows.length ? `, ${from} to ${n - 1} here` : ''}.${n < rows.length ? ` More: from ${n}.` : ''}`, ...lines); return;
        }
        if (v === undefined) wrong(`There is no ${p}. It has: ${Object.keys(keep).join(', ')}; its tree: ${Object.keys(rec.tree).filter((k) => !k.startsWith('_')).slice(0, 40).join(', ')}.`);
        a.line(outline(v, depth, 24000)); return;
      }
      a.line(`${called(kind, n, nameOf(kind, rec))} [${stateWords(rec.state) || 'the game’s own'}]`);
      if (kind === 'npc') { const q = await api(`/npc-quests/${n}`); if (q.length) a.line(`Its quests: ${q.map((x) => `${x.id} ${x.name || ''}`).join(', ')}`); }
      if (kind === 'skill') a.line(...[1, topOf(rec.tree)].map((l) => `Level ${l}: ${describe(rec.tree, l)}`));
      a.line(outline(keep, depth, 16000));
      const bad = await problemsOf(kind, rec);
      if (bad.length) a.line('', 'What is wrong with it:', ...bad.slice(0, 20).map((b) => `- ${b}`));
    },
  },
  {
    name: 'view', title: 'Look at something', readOnly: true,
    description: 'Shows a picture of something as players see it, drafts included: a map (whole, or an area of it, with a grid of coordinates), an NPC or a monster in a pose, an item, an equip worn, a character with a look, a window of the UI or a step of the login with a look on, one of the person’s pictures. Give ids to compare many at once with their names (hairs, faces, items, NPCs...). For a tile_set, object_set or background_set it shows every piece with the name to place it by. kind render shows pictures kept with save_as, side by side with ids (before and after). Look at what you made before you say it is done.',
    input: obj({
      kind: one([...THINGS.filter((k) => !['quest', 'job', 'gjob'].includes(k) && k !== 'salon'), 'character', 'picture', 'tile_set', 'object_set', 'background_set', 'render']), id: str('Its number or name (a set’s or a picture’s name)'), ids: arr(str(), 'Many at once, side by side', { maxItems: 60 }),
      pose: str('For an NPC, a monster, an equip or a character: which pose ("stand", "move", "die1"; "stand1", "walk1", "swingO1")'), area: arr(num(), 'For a map: only [left, top, right, bottom]', { minItems: 4, maxItems: 4 }), marks: bool('For a map: show the ground, ropes and portals (true when left out)'), clean: bool('For a map: only what players see, no grid, lines or edge'), beside: any('With a map and player: another map to show next to it, the same way, to judge by ({ map, player }, or its number: from its start)'), player: arr(num(), 'For a map: the game’s own screen of a player standing at [x, y]. Backgrounds move with the view, so only here are they where players see them', { minItems: 2, maxItems: 2 }), save_as: str('Keep the picture under this name: it gives an address to download it from, and kind render shows it again'), layer: int('For a map: this layer clearly, the others faint', { minimum: 0, maximum: 7 }), group: str('For an object_set: only this group of it ("sandBeach"), or a kind in it ("sandBeach/nature")'),
      screen: str('For ui and login: which window or step ("inventory", "bar.main", "login.char"); read_look lists them'), labels: bool('For ui and login: number each piece, as read_look lists them'), screen_size: arr(int(), 'For the bar, or a map with player: the player’s screen, [1280, 720]', { minItems: 2, maxItems: 2 }),
      look: obj({ skin: str(), hair: str(), face: str(), equips: arr(str()), gender: one(['male', 'female']), expression: one(['blink', ...Object.keys(EMOTES)], 'The face it makes (smile, cry...)') }, [], 'For a character: skin, hair, face, what is worn'),
    }, ['kind']),
    async run(args, a) { await view(args, a); if (args.save_as && a.pictures.length) keepRender(a.pictures[0][0], args.save_as, a); },
  },
  {
    name: 'edit', title: 'Change anything', idempotent: false,
    description: 'Changes any value of anything, by its path: for what the make_ tools have no word for. Several changes are done together, and nothing is saved if one is wrong. It is saved as a draft. Changing one of the game’s own makes the person’s version of it (the game’s files stay). Read the thing with open, and its guide topic, first.',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name'), changes: arr(CHANGE, 'What to change, in order', { minItems: 1, maxItems: 500 }), publish: bool('Put it in the game too') }, ['kind', 'id', 'changes']),
    async run({ kind, id, changes, publish: pub }, a) {
      const n = await idOf(kind, id, a), rec = await open(kind, n), said = applyChanges(rec, changes);
      await save(rec);
      const again = await open(kind, n);
      a.did(`changed ${called(kind, n, nameOf(kind, again))}: ${said.slice(0, 3).join(', ')}${said.length > 3 ? ` and ${said.length - 3} more` : ''}`).line(`Saved ${called(kind, n, nameOf(kind, again))} as a draft (${said.length} change${said.length > 1 ? 's' : ''}).`);
      const bad = await problemsOf(kind, again);
      if (bad.length) a.line('What is wrong with it now:', ...bad.slice(0, 12).map((b) => `- ${b}`));
      if (pub) { const p = await publish(kind, n, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${whenLive(kind)}`); }
    },
  },
  {
    name: 'copy', title: 'Copy something', idempotent: false,
    description: 'Makes a new one of the person’s own from a copy of anything there is, under a free number: a map with everything on it, an NPC, a monster with all its poses, an item, an equip, a quest. Then change the copy with the make_ tools (give its id) or edit.',
    input: obj({ kind: one(['map', 'npc', 'mob', 'mobskill', 'reactor', 'item', 'equip', 'pet', 'quest', 'ui', 'login']), from: str('Which one: its number, or its name'), name: str('What the copy is called'), id: int('The number it gets (a free one when left out)') }, ['kind', 'from']),
    async run({ kind, from, name, id }, a) {
      const n = await idOf(kind, from, a), rec = await open(kind, n), to = await numberFor(kind, id, n);
      if (kind === 'equip' && Math.floor(to / 10000) !== Math.floor(n / 10000)) wrong(`Its number has to start with ${Math.floor(n / 10000)}, as the one it copies does.`);
      rec.id = to; rec.origin = undefined;
      if (kind === 'map' && Number(rec.tree.info?.returnMap) === n) rec.tree.info.returnMap = to;
      if (name) { if (kind === 'quest') (rec.tree.QuestInfo ??= {}).name = name; else if (kind === 'map') rec.words = { ...rec.words, mapName: name }; else rec.words = { ...rec.words, name }; }
      if (kind === 'mob') rec.drops ??= [];
      if (kind === 'mob' || kind === 'reactor') rec.sounds = soundsOfCopy(kind, rec, await api(`/sounds/${kind}/${n}`));
      if (kind === 'reactor') { rec.does ??= NOTHING(); delete rec.tree.action; }
      if (kind === 'pet') { if (rec.state?.assets) rec.pet = { ...rec.pet, like: n }; setEvolving(rec.tree, { way: '' }); }
      await save(rec);
      a.did(`made ${called(kind, to, nameOf(kind, rec))} from a copy of ${n}`).line(`Made ${called(kind, to, nameOf(kind, rec))}, a copy of ${n}, as a draft.${kind === 'map' ? ` It has ${carried(docFrom(rec))}.` : kind === 'npc' ? ` It has ${rec.dialogue?.nodes?.length || 0} steps of dialogue${rec.shop ? ' and a shop' : ''}.` : kind === 'mob' ? ` It has ${rec.drops?.length || 0} drops.` : ''}`);
      if (kind === 'map') { const to2 = [...new Set(Object.values(rec.tree.portal || {}).map((p) => p?.tm).filter((m) => Number.isFinite(m) && m !== 999999999 && m !== to))]; if (to2.length) a.note(`Its portals still lead where the first one’s do: map ${to2.slice(0, 12).join(', ')}.`); }
    },
  },
  {
    name: 'change_number', title: 'Give something another number', destructive: true, idempotent: false,
    description: 'Gives something of the person’s another number: a map, a pet, what pets wear or use, a hair, a face, a skin colour, a star, arrow or bullet (a number of another sort turns it into that: 2071000 on is a throwing star, 2060100 a bow’s arrow, 2061100 a crossbow’s, 2333000 a bullet). What is published of it moves too, and whatever of the person’s names it follows (portals, dialogues, quests, shops, parlours, coupons). Scripts written by hand don’t: the answer lists those. Players who have the old one keep the old number, so do it before many do.',
    input: obj({ kind: one(NUMBERED), id: str('Its number, or its name'), to: int('The new number. Left out: the next free one') }, ['kind', 'id']),
    async run({ kind, id, to }, a) {
      const n = await idOf(kind, id, a), rec = await open(kind, n), s = await stateOf(kind, n), name = nameOf(kind, rec);
      if (!s.draft && !s.live) wrong(`${called(kind, n, name)} is the game’s own, which keeps its number. copy makes one of the person’s own from it.`);
      if (s.live && !a.may.publish) wrong('It is published, and this key may not publish, so its number can’t be changed: the person can do it in the editor.');
      const r = await api(`/c/${kind}/${n}/number`, { method: 'POST', body: { to: to ?? await numberFor(kind, undefined, n) } });
      a.did(`gave ${called(kind, n, name)} the number ${r.id}`).line(`${called(kind, n, name)} is ${KIND_WORDS[kind]} ${r.id} now.${r.live ? ` ${RESTART}` : ''}`);
      if (r.links.length) a.line(`These name it, and follow: ${r.links.slice(0, 40).map((l) => called(l.kind, l.id, l.name)).join(', ')}${r.links.length > 40 ? ` and ${r.links.length - 40} more` : ''}.`);
      if (r.scripts.length) a.note(`These scripts still say ${n}: ${r.scripts.join(', ')}. Change them with write_script.`);
    },
  },
  {
    name: 'check', title: 'Check something', readOnly: true,
    description: 'Says what would keep something from working: things it names that aren’t there, missing values, no ground, a dialogue that leads nowhere, drafts it needs; for a map also hints about how it looks and plays (lint_map has them all). Without an id, checks everything of the person’s that is still a draft.',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name') }),
    async run({ kind, id }, a) {
      const list = id ? [[kind || wrong('Say its kind.'), await idOf(kind, id, a)]] : (await Promise.all((kind ? [kind] : THINGS).map(async (k) => (await find(k, '')).filter((r) => r.draft).map((r) => [k, r.id])))).flat();
      let fine = 0;
      for (const [k, n] of list.slice(0, 200)) {
        const rec = await open(k, n), bad = await problemsOf(k, rec), waits = k === 'ui' || k === 'login' ? [] : await draftsNamed(k, rec);
        const hints = [];
        if (k === 'map') { for (const l of await lint(docFrom(rec))) hints.push(`- ${l.text}`); if (id) hints.push('- lint_map looks for holes in the backgrounds too, and shows what can be got to.'); }
        if (!bad.length && !waits.length && !hints.length && !id) { fine++; continue; }
        a.line(`${called(k, n, nameOf(k, rec))} [${stateWords(rec.state) || 'the game’s own'}]: ${bad.length ? '' : 'nothing wrong found.'}`, ...bad.map((b) => `- ${b}`), ...(hints.length ? ['To look at (it works as it is):', ...hints] : []), ...(waits.length ? [`- It needs these, which are only drafts: ${waits.map((w) => called(w.kind, w.id, w.name)).join(', ')} (publish does them along with it).`] : []));
      }
      if (fine) a.line(`${fine} more draft${fine > 1 ? 's' : ''} with nothing wrong.`);
      if (!list.length) a.line('There are no drafts.');
    },
  },
  {
    name: 'publish', title: 'Put things in the game', idempotent: true,
    description: 'Publishes drafts: players get them once the game server and client have been restarted. What a thing needs and is still a draft (an NPC’s quests, a map’s NPCs and monsters, a class’s skills) is published with it. Do it when the person asked for it to be in the game, or said to go on.',
    input: obj({ things: arr(obj({ kind: one(THINGS), id: str('Its number, or its name') }, ['kind', 'id']), 'What to publish', { minItems: 1, maxItems: 200 }), alone: bool('Only these, without what they need') }, ['things']),
    async run({ things, alone }, a) {
      if (!a.may.publish) wrong('This key may not publish. The person can publish it in the editor, or let this key publish on the editor’s AI tab.');
      const done = [], seen = new Set();
      for (const t of things) done.push(...await publish(t.kind, await idOf(t.kind, t.id, a), a, { along: !alone, seen }));
      a.did(`published ${done.slice(0, 4).join(', ')}${done.length > 4 ? ` and ${done.length - 4} more` : ''}`).line(done.length ? `Published: ${done.join(', ')}. ${whenLive(...things.map((t) => t.kind))}` : 'Nothing was published.');
    },
  },
  {
    name: 'check_live', title: 'See what players really get', readOnly: true,
    description: 'After publishing (and restarting): reads back what is in the game for a thing and compares it with what the editor has: whether the draft was changed since, whether the files the game server and client read are what was published, and what the game client’s own address hands out to players now.',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name') }, ['kind', 'id']),
    async run({ kind, id }, a) {
      const n = await idOf(kind, id, a), r = await api(`/c/${kind}/${n}/served`), bad = r.files.filter((f) => !f.same), off = r.files.filter((f) => f.client && f.client !== 'same');
      a.line(`${called(kind, n, nameOf(kind, await open(kind, n)))}: ${r.live ? 'published' : 'NOT published'}${r.at ? `, last put in ${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')} UTC` : ''}.`);
      if (!r.live) { a.line(r.draft ? 'It is only a draft: publish puts it in the game.' : 'The game has its own of it, or none.'); return; }
      a.line(r.waits ? '- draft: CHANGED since it was published. Players have the one before; publish again to give them this one.' : '- draft: the same as what is published.');
      a.line(bad.length ? `- files for the game: ${bad.length} of ${r.files.length} are NOT what was published: ${bad.slice(0, 8).map((f) => `${f.file} (${f.why})`).join('; ')}. Publishing again writes them anew.` : `- files for the game: all ${r.files.length} are what was published (${r.files.slice(0, 4).map((f) => f.file).join(', ')}${r.files.length > 4 ? '...' : ''}).`);
      a.line(!r.client ? '- game client: not asked. Its address isn’t set (Editor.ClientUrl in conf/editor.conf).' : r.clientDown ? `- game client: it doesn’t answer (${r.clientDown}).` : off.length ? `- game client: hands out something else for ${off.length}: ${off.slice(0, 8).map((f) => `${f.file} (${f.client})`).join('; ')}.` : `- game client: hands out all ${r.files.filter((f) => f.client).length} as published.`);
      if (kind === 'cash') a.line('- game server: it reads the shop anew by itself, so no restart is needed for it. (An item of the person’s that it sells does need one.)');
      else a.line('- game server: it reads the same files, but keeps what it has read until it is restarted, and that can’t be seen from here. If it wasn’t restarted since, tell the person to.');
    },
  },
  {
    name: 'unpublish', title: 'Take out of the game, or throw a draft away', destructive: true, idempotent: true,
    description: 'how "unpublish": takes something out of the game again; players get the game’s own back, or have it no more, and it stays here as a draft. how "discard": throws the draft away; what is published stays. how "delete": both, so nothing of the person’s is left of it. undo brings any of it back.',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name'), how: one(['unpublish', 'discard', 'delete']) }, ['kind', 'id', 'how']),
    async run({ kind, id, how }, a) {
      const n = await idOf(kind, id, a), s = await stateOf(kind, n), rec = await open(kind, n), name = called(kind, n, nameOf(kind, rec));
      if (s.pack && !s.off) s.live = true;   // (imported, and published as it came)
      if (!s.draft && !s.live) wrong(s.pack ? `${name} was imported and isn’t in the game: there is nothing to take out.` : `${name} is the game’s own, with nothing changed.`);
      if (!s.assets && (how === 'delete' || (how === 'unpublish' && s.live) || !s.live)) { const by = await namedBy(kind, n); if (by.length) a.note(`${by.slice(0, 12).map((r) => called(r.kind, r.id, r.name)).join(', ')}${by.length > 12 ? ` and ${by.length - 12} more` : ''} still name${by.length === 1 ? 's' : ''} it: change ${by.length === 1 ? 'that' : 'those'} too, or undo this.`); }
      if (how !== 'discard') { if (s.live) { if (how === 'unpublish' && !s.draft && !s.pack) await save(rec); await api(`/c/${kind}/${n}/live`, { method: 'DELETE' }); } else if (how === 'unpublish') wrong(`${name} isn’t published.`); }
      if (how !== 'unpublish') { const now = await stateOf(kind, n); if (now.draft) await api(`/c/${kind}/${n}/draft`, { method: 'DELETE' }); else if (how === 'discard') wrong(`${name} has no draft.`); }
      a.did(`${{ unpublish: 'unpublished', discard: 'threw away the draft of', delete: 'deleted' }[how]} ${name}`).line(`${{ unpublish: 'Unpublished', discard: 'Threw away the draft of', delete: 'Deleted' }[how]} ${name}.${how !== 'discard' && s.live ? ` ${whenLive(kind).replace('get it', 'see that')}` : ''}`);
    },
  },
  {
    name: 'export_zip', title: 'Export as a zip', readOnly: true,
    description: 'Makes a zip of something with everything of the person’s it needs (pictures, music, NPCs, quests, scripts...), to give to somebody else, whose editor’s Import/Export tab (or import_zip) takes it. With also and pack_name it is a pack: any mix of things as one file. Answers with an address to download it from.',
    input: obj({ kind: one(THINGS), id: str('Its number, or its name'), also: arr(obj({ kind: one(THINGS), id: str() }, ['kind', 'id']), 'More things for the same zip, of any kind: several entries of the Cash Shop, a coupon and its parlour...', { maxItems: 500 }), pack_name: str('What to call it, when it is a pack of several things'), about: str('A line about the pack, shown to whoever imports it'), only_this: bool('Without the other monsters, NPCs, maps, items and quests it names: only itself (and also), with its pictures, music and scripts. What it names has to be there where it is brought in') }, ['kind', 'id']),
    async run({ kind, id, also = [], pack_name: called2, about, only_this: alone }, a) {
      const n = await idOf(kind, id, a), rec = await open(kind, n), more = [];
      for (const x of also) more.push([x.kind, await idOf(x.kind, x.id, a)]);
      const gather = gatherer(rec, more), all = await gather(), own = new Set([`${kind}:${n}`, ...more.map(([k, i]) => `${k}:${i}`)]), rest = [...all.things.values()].filter((t) => !own.has(`${t.kind}:${t.id}`)), g = alone && rest.length ? await gather(new Set(rest.map((t) => `${t.kind}:${t.id}`))) : all;
      if (rest.length) a.note(alone ? `Left out, though it names them: ${rest.map((t) => called(t.kind, t.id, nameOf(t.kind, t))).join(', ')}.` : `${rest.length} thing${rest.length > 1 ? 's' : ''} came along because something in it names ${rest.length > 1 ? 'them' : 'it'}. only_this: true leaves such out.`);
      if (g.offers.size) a.note(`Not in it, though it has to do with them: ${[...g.offers.values()].map((t) => called(t.kind, t.id, nameOf(t.kind, t))).join(', ')}. What the Player tab makes goes by itself; name those in also to send them along.`);
      let made = null;
      const was = globalThis.voyageSave;
      globalThis.voyageSave = (blob, name) => { made = [blob, name]; };
      let lost;
      try { lost = await savePack(called2 ? { ...g, pack: { name: called2.slice(0, 60), about: String(about || '').slice(0, 500) }, file: `pack-${slug(called2, 40) || 'voyage'}.zip` } : g); } finally { globalThis.voyageSave = was; }
      if (!made) wrong('The zip could not be made.');
      fs.mkdirSync(workerData.uploads, { recursive: true });
      const file = path.join(workerData.uploads, `zip_${Date.now()}_${Math.random().toString(36).slice(2)}.zip`);
      fs.writeFileSync(file, Buffer.from(await made[0].arrayBuffer()));
      a.offer = { file, name: made[1] };
      a.line(`${made[1]} (${Math.ceil(fs.statSync(file).size / 1024)} KB) has ${[...g.things.values()].map((x) => called(x.kind, x.id, nameOf(x.kind, x))).join(', ')}, ${g.pictures.size} pictures, ${g.music.size} tracks and ${g.scripts.size} scripts.`, 'Download it within 30 minutes: {{file}}', lost.length ? `Left out, because it couldn’t be read: ${lost.join(', ')}.` : null);
    },
  },
  {
    name: 'import_zip', title: 'Import a zip', idempotent: false,
    description: 'Brings in a zip made with Export zip: everything in it becomes drafts of the person’s. When something of theirs has one of its numbers, or is an older or newer version of the same thing, nothing is brought in until taken or numbers says what to do: ask the person, don’t choose for them. With look: true it only says what is in it, what is missing and which numbers are taken.',
    input: obj({ from: obj({ file: str('Its path on the person’s computer'), upload: str('What sending it gave ("up_...")'), url: str('Its address') }, [], 'Where the zip is', { plain: SOURCE.plain }), look: bool('Only say what is in it'), taken: one(['new_numbers', 'replace', 'leave_out'], 'What the person wants for things whose number is taken: free numbers for those in the zip, those in the zip in place of theirs, or to leave them out'), numbers: arr(obj({ kind: str('What it is, as the zip says: item, equip, map...'), id: int('Its number in the zip'), to: int('The number it gets here') }, ['kind', 'id', 'to']), 'Numbers of the person’s choice for things in the zip'), shop_with_changes: bool('Entries of the Cash Shop go among the changes in the shop now. When left out they are kept as a draft of their own (shop_drafts), so several can be brought in and one of them published') }, ['from']),
    async run({ from, look, taken, numbers = [], shop_with_changes: along }, a) {
      const bytes = await bytesOf(from, 300 * 1024 * 1024), pack = await readPack(new Blob([bytes])).catch((e) => wrong(`It can’t be brought in: ${e.message}.`)), shop = along ? [] : pack.things.filter((t) => t.kind === 'cash'), off = new Set(shop.map((t) => t.key)), asked = new Map(numbers.map((n) => [`${n.kind}:${n.id}`, n.to]));
      for (const k of asked.keys()) if (!pack.things.some((t) => t.key === k)) wrong(`The zip has no ${k.replace(':', ' ')}.`);
      let p = await plan(pack, { off, asked, replace: taken === 'replace' });
      const other = (r) => r.was === 'update' && !asked.has(r.t.key);   // (theirs came from the same thing, and is different now: which of the two is newer can't be known)
      if (taken === 'leave_out') { for (const r of p.rows) if ((r.clash || r.was === 'update') && !asked.has(r.t.key)) off.add(r.t.key); p = await plan(pack, { off, asked }); }
      if (taken === 'new_numbers' && p.rows.some(other)) p = await plan(pack, { off, asked, origins: Object.fromEntries(Object.entries(p.origins).filter(([o]) => !p.rows.some((r) => other(r) && r.t.origin === o))) });
      const clashes = p.rows.filter((r) => r.on && (r.clash || other(r)) && (asked.has(r.t.key) ? r.was !== 'new' : !taken)), gone = await lacking(pack, p);
      const words = { new: 'new', same: 'already here, the same', game: 'changes the game’s own', yours: 'takes the place of one of the person’s', update: 'the person has it already, and theirs is different now', bad: 'has no place here', full: 'no number is free', twice: 'is there twice' };
      if (shop.length) a.line(`${shop.length} entries of the Cash Shop, for a draft of their own: ${shop.slice(0, 30).map((t) => `SN ${t.id} ${t.called || ''}`).join(', ')}.`);
      a.line(...p.rows.filter((r) => r.on).map((r) => `${called(r.t.kind, r.t.id, nameOf(r.t.kind, r.t))}: ${words[r.was]}${r.id !== r.t.id ? `, as ${r.id}` : ''}`), `${pack.pictures.size} pictures, ${pack.music.size} tracks, ${pack.scripts.size} scripts.`);
      if (gone.length) a.line('Missing, both in it and here:', ...gone.map((m) => `- ${KIND_WORDS[m.kind] || m.kind} ${m.id}, for ${m.by.kind} ${m.by.id}${m.fix ? ` (it will be taken out: ${m.fix})` : ''}`));
      const code = p.scripts.filter((s) => s.js !== null && (s.was === 'new' || s.was === 'other'));
      if (code.length) a.note(a.may.scripts ? `Its scripts run on the game server: ${code.map((s) => s.to).join(', ')}.` : `It has scripts (${code.map((s) => s.to).join(', ')}), which this key may not write: they are left out. The person can import the zip themselves to have them.`);
      if (clashes.length) a.line('Already here, and different:', ...clashes.map((r) => `- ${called(r.t.kind, r.t.id, nameOf(r.t.kind, r.t))}: ${!r.clash ? `the person has it under ${r.id}, changed since, or this zip is newer: one would take the place of the other` : `${r.clash.game ? 'the game has' : 'the person has'} “${r.clash.name || 'a different one'}” under ${r.clash.id}${r.was === 'new' ? `; ${r.id} is free` : ''}`}`));
      if (look) return;
      if (clashes.length) { a.line('', '**Nothing was brought in.** Ask the person whether these get other numbers, take the place of theirs or are left out, then call this again with taken, or with numbers for numbers of their choice.'); return; }
      const rows = await bringIn(pack, p, gone.filter((m) => m.fix), () => {}, a.may.scripts ? code : []);
      if (shop.length) {
        const k = await api('/shop/kept', { method: 'POST', body: { name: String(from.name || '').trim() || nameOf('cash', shop[0]), entries: Object.fromEntries(shop.map((t) => [t.id, isMakeable(t.tree.ItemId) ? { ...t.tree, ItemId: p.to(itemKind(t.tree.ItemId), t.tree.ItemId) } : t.tree])) } });
        a.line('', `${k.had ? 'That shop was here already, as the draft' : 'Kept as the draft of the shop'} “${k.name}” (${k.id}). shop_drafts looks at it and publishes it.`);
      }
      a.did(`imported ${rows.length} thing${rows.length === 1 ? '' : 's'} from a zip`).line('', !rows.length && shop.length ? null : rows.length ? `Brought in as drafts: ${rows.map((r) => called(r.t.kind, r.id)).join(', ')}. Publish them to put them in the game.` : 'There was nothing new to bring in.');
    },
  },
  {
    name: 'scripts', title: 'Read scripts', readOnly: true,
    description: 'Reads the server scripts that go with something (or one by its path, as "npc/9010000", "portal/market00", "reactor/2001", "quest/1021", "map/onUserEnter/name", "event/Zakum"): only those in the customs folder can be read. An NPC’s dialogue made here has its script made for it: change the dialogue, not the script.',
    input: obj({ path: str('Which script, without .js'), kind: one(['map', 'npc', 'mob', 'item', 'quest', 'equip']), id: str('Or: the scripts this thing runs') }),
    async run({ path: p, kind, id }, a) {
      const list = p ? [p.replace(/^scripts\/|\.js$/g, '')] : kind && id ? scriptsOf(await open(kind, await idOf(kind, id, a))) : wrong('Give a path, or a kind and an id.');
      if (!list.length) a.line('It runs no scripts.');
      for (const s of list) { if (!SCRIPT_PATH.test(s)) wrong(`${s} is not where a script is.`); const r = await fetch(`/assets/scripts/${s}.js`); a.line(r.ok ? `// scripts/${s}.js\n${(await r.text()).slice(0, 60000)}` : `scripts/${s}.js isn’t in the customs folder (the game server may have its own).`); }
    },
  },
  {
    name: 'write_script', title: 'Write a server script', needs: 'scripts', destructive: true,
    description: 'Writes a script the game server runs, into the customs folder, at once (there is no draft): for what a dialogue made with set_dialogue can’t do, such as a portal with a condition, or an event; a reactor’s most often needs none (make_reactor). JavaScript as Voyage-Server’s own scripts have it (start() and action(mode, type, selection) with cm for NPCs; enter(pi) for portals; act() with rm for reactors). The server reads it after a restart.',
    input: obj({ path: str('Where: "npc/9800001", "portal/my_door", "quest/30001", "reactor/9100001", "map/onUserEnter/my_map", "item/my_item", "event/MyEvent"'), code: str('All of the script') }, ['path', 'code']),
    async run({ path: p, code }, a) {
      const s = p.replace(/^scripts\/|\.js$/g, '');
      if (!SCRIPT_PATH.test(s)) wrong(`${s} is not where a script goes: npc/, portal/, quest/, item/, reactor/, event/, map/onUserEnter/ or map/onFirstUserEnter/ and a name.`);
      try { new Function(code); } catch (e) { if (e instanceof SyntaxError) wrong(`That script has a mistake: ${e.message}.`); }
      await sendFile(`/scripts/${s}`, new Blob([code]), 'text/javascript');
      a.did(`wrote the script ${s}.js`).line(`Wrote scripts/${s}.js. ${RESTART.replace('Players get it', 'It runs')}`);
    },
  },
  {
    name: 'history', title: 'What was changed', readOnly: true, description: 'The changes AI apps made lately, newest first, each with its number for undo. With change it shows what that one did: every value that was added, taken out or changed, before and after.', input: obj({ change: int('Show what this change did, by its number', { minimum: 1 }), path: str('With change: only what is under this ("tree/2/obj")'), limit: int('How many (20 when left out)', { minimum: 1, maximum: 100 }) }),
  },
  {
    name: 'undo', title: 'Undo', idempotent: false, description: 'Takes back changes made by AI apps, whatever they were: the last of yours, the last few (last), or these (changes, by their numbers from history). Undoing can be undone too.',
    input: obj({ last: int('How many of your last changes', { minimum: 1, maximum: 50 }), changes: arr(int(), 'Or: these changes, by number'), force: bool('Even when something was changed again since') }),
  },
  {
    name: 'upload_link', title: 'Send a file', readOnly: true, description: 'Gives an address to send a picture, an MP3 or a zip to (with curl or any program, one file a request), for when you have a file rather than an address of it: a picture you generated, a file the person gave you. The answer to sending has an "upload" to use as a source.',
    input: obj({}),
  },
];

// ---------------------------------------------------------------- seeing
/** Pictures next to each other, two in a row, each with its name over it. */
function beside(list) {
  const W = 690, gap = 10, top = 20, z = list.map((y) => Math.min(1, W / y.canvas.width)), rows = [];
  for (let i = 0; i < list.length; i += 2) rows.push(Math.max(...[i, i + 1].filter((n) => n < list.length).map((n) => list[n].canvas.height * z[n])) + top + gap);
  const c = canvasOf(W * 2 + gap, rows.reduce((n, h) => n + h, 0)), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let y = 0;
  list.forEach((p, i) => { const x = (i % 2) * (W + gap); text(g, p.label, x + 4, y + 3, { align: 'left', ink: '#222' }); g.drawImage(p.canvas, x, y + top, p.canvas.width * z[i], p.canvas.height * z[i]); if (i % 2) y += rows[(i - 1) / 2]; });
  return fit(c);
}
async function view(x, a) {
  const { kind } = x, many = x.ids?.length ? x.ids : null;
  if (kind === 'render') {
    if (!many && !x.id) { const l = rendersKept(); a.line(`${l.length} pictures are kept${l.length ? `, the newest first: ${l.slice(0, 60).map((r) => r.name).join(', ')}` : ' (save_as keeps one)'}.`); return; }
    const list = [];
    for (const n of (many || [x.id]).slice(0, 6)) list.push({ canvas: await readRender(n), label: n });
    a.line(list.map((y) => y.label).join('; ')).show(list.length > 1 ? beside(list) : list[0].canvas);
    return;
  }
  if (!many && !x.id && kind !== 'character') wrong('Say which one (id), or several (ids).');
  if (kind === 'character') {
    const l = x.look || {}, c = await character({ skin: l.skin === undefined ? 0 : (await api('/player')).skin.find((y) => clean(y.name) === clean(l.skin))?.id ?? (Number(l.skin) || 0), hair: l.hair ? await lookId('hair', l.hair, a) : undefined, face: l.face ? await lookId('face', l.face, a) : undefined, gender: l.gender === 'female' ? 1 : 0, equips: await Promise.all((l.equips || []).map((e) => idOf('equip', e, a))) });
    if (x.pose && !c.has(x.pose)) wrong(`A character has no pose ${x.pose}. There is: ${c.actionList().join(', ')}.${x.pose in EMOTES || x.pose === 'blink' ? ` For a face it makes: look, expression: "${x.pose}".` : ''}`);
    const pose = x.pose || c.standAction(), list = [];
    if (l.expression) for (const f of framesIn(c.face[l.expression]).slice(0, 8)) list.push(await characterFrame(c, pose, 0, { name: l.expression, frame: Number(f) }));
    else for (let i = 0; i < Math.min(6, c.frameCount(pose)); i++) list.push(await characterFrame(c, pose, i));
    if (!list.length) wrong(`Face ${c.faceId} has no pictures for ${l.expression}: it shows its plain face.`);
    a.line(`Hair ${c.hairId}, face ${c.faceId}, skin ${c.skin}${c.equipIds.length ? `, wearing ${c.equipIds.join(', ')}` : ''}; pose ${pose}${l.expression ? `, ${l.expression}` : ''}.`).show(strip(list));
    return;
  }
  if (kind === 'skin') { const list = []; for (const v of many || [x.id]) { const own = (await api('/player')).skin.find((y) => String(y.id) === String(v).trim() || clean(y.name) === clean(v)), n = own ? own.id : Number(v), c = await character({ skin: Number.isInteger(n) ? n : 0 }); list.push({ canvas: (await characterFrame(c, 'stand1')).canvas, label: own?.name || `skin ${n}` }); } a.line(list.map((y) => y.label).join('; ')).show(sheet(list, { cell: 100 })); return; }
  if (kind === 'hair' || kind === 'face') {
    const list = [], own = (await api('/player'))[kind], names = await looks(kind), expr = kind === 'face' && x.pose ? (x.pose === 'blink' || x.pose in EMOTES ? x.pose : wrong(`A face has no ${x.pose}. There is: blink, ${Object.keys(EMOTES).join(', ')}.`)) : null, pose = kind === 'hair' && x.pose ? x.pose : 'stand1';
    for (const v of many || [x.id]) {
      const n = await lookId(kind, v, a), c = await character({ [kind]: n, gender: 0 }).catch(() => null), mine = isOwn(kind, styleOf(kind, n).id) && own.find((y) => y.id === styleOf(kind, n).id), f = expr && c ? framesIn(c.face[expr])[0] : null;
      if (expr && c && f === undefined) a.note(`Face ${n} has no pictures for ${expr}: it shows its plain face.`);
      list.push({ canvas: c && (await characterFrame(c, pose, 0, f ? { name: expr, frame: Number(f) } : null)).canvas, label: `${n} ${mine ? `${mine.name}${mine.colours.length > 1 ? `, ${mine.colours.find(([y]) => inColourNo(kind, mine.id, y) === n)?.[1] || ''}` : ''}` : names.find((y) => y.id === n)?.name || ''}` });
    }
    a.line(list.map((y) => y.label).join('; ')).show(sheet(list, { cell: 100 }));
    return;
  }
  if (kind === 'picture') {
    const list = [];
    for (const v of many || [x.id]) { const p = await mine(v); if (!p) wrong(`There is no picture called “${v}”.`); list.push({ canvas: await pictureOf({ _canvas: `_custom/${p.dir}/${p.name}.png` }, FAMILY[p.kind]), label: `${p.name} ${p.w}x${p.h}` }); }
    a.line(list.map((y) => y.label).join('; ')).show(list.length > 1 ? sheet(list, { cell: 110 }) : strip([{ canvas: list[0].canvas, origin: [0, 0] }], { ground: false }));
    return;
  }
  if (kind === 'tile_set' || kind === 'object_set' || kind === 'background_set') { await viewSet(kind, x.id || many[0], x.group, a); return; }
  if (many) {
    const list = [];
    for (const v of many) {
      const n = await idOf(kind, v, a), rec = await open(kind, n);
      let c = null;
      if (kind === 'cash') c = await entryIcon(rec); else if (kind === 'npc' || kind === 'mob' || kind === 'reactor') c = (await poseFrames(kind, rec.tree, x.pose).catch(() => null))?.list[0]?.canvas; else c = await pictureOf(rec.tree.info?.icon || rec.tree.icon, FAMILY[kind]);
      list.push({ canvas: c, label: `${n} ${nameOf(kind, rec)}` });
    }
    a.line(list.map((y) => y.label).join('; ')).show(sheet(list, { cell: kind === 'npc' || kind === 'mob' || kind === 'reactor' ? 130 : 84 }));
    return;
  }
  const n = await idOf(kind, x.id, a), rec = await open(kind, n), name = called(kind, n, nameOf(kind, rec));
  if (kind === 'map') {
    const plain = x.clean || x.player, m = await drawMap(rec, { area: x.area, player: x.player, screen: x.player && x.screen_size ? x.screen_size.map((n) => Math.max(320, Math.min(3840, n))) : undefined, clean: x.clean, marks: x.marks ?? !plain, layer: x.layer ?? -1 }), b = m.bounds; a.line(`${name}, ${x.player ? `what a player at (${x.player.join(', ')}) sees: ` : 'from '}x ${Math.round(b.l)} to ${Math.round(b.r)} and y ${Math.round(b.t)} to ${Math.round(b.b)} (y grows downwards).${plain ? '' : ' Blue lines are the ground, orange ones ropes.'}${x.player ? '' : ' Backgrounds move with the view, so in a picture of more than a screen they aren’t where players see them. To see it as a player does, add player [x, y] and screen_size [1920, 1080] (or [800, 600]); beside puts one of the game’s maps next to it; clean leaves the lines away; save_as keeps the picture.'}`);
    if (x.beside === undefined) { a.show(m.canvas); return; }
    if (!x.player) wrong('beside goes with player: two maps are judged by what a player sees.');
    const o = isObj(x.beside) ? x.beside : { map: x.beside }, r2 = await open('map', await idOf('map', o.map ?? wrong('beside is { map, player }.'), a)), at2 = Array.isArray(o.player) ? o.player.map(Number) : start(docFrom(r2)), m2 = await drawMap(r2, { player: at2, screen: x.screen_size, clean: x.clean, marks: x.marks ?? !plain });
    a.line(`Beside it ${called('map', r2.id, nameOf('map', r2))}, from (${at2.join(', ')}).`).show(beside([{ canvas: m.canvas, label: `${rec.id}` }, { canvas: m2.canvas, label: `${r2.id}` }])); return;
  }
  if (kind === 'npc' || kind === 'mob' || kind === 'pet' || kind === 'reactor') { const f = await poseFrames(kind, rec.tree, x.pose); a.line(`${name}, pose ${f.pose}: ${f.list.length} frame${f.list.length === 1 ? '' : 's'}. Its poses: ${f.poses.join(', ')}. The red line is the ground.`).show(strip(f.list, { label: (y) => `${y.canvas.width}x${y.canvas.height}, ${y.delay} ms` })); return; }
  if (kind === 'ui' || kind === 'login') { const d = await dressing(kind, rec, x.screen_size), s = await drawScreen(d, x.screen || (kind === 'ui' ? 'inventory' : 'login.title'), { labels: x.labels }); a.line(`${s.screen.name} (${s.screen.id}) with ${name}.`).show(s.canvas); return; }
  const icon = kind === 'cash' ? await entryIcon(rec) : await pictureOf(rec.tree.info?.icon || rec.tree.icon, FAMILY[kind]);
  a.line(name);
  if (icon) a.show(strip([{ canvas: icon, origin: [0, icon.height] }], { ground: false }), 'Its icon:');
  if (kind === 'equip' && isPetEquip(rec.id)) await wornOnPets(rec, a, x.pose);
  else if (kind === 'equip' && Object.keys(rec.tree).some((k) => k !== 'info')) await wear(rec, a, x.pose);
  if (kind === 'mobskill') { a.line(`${name}: ${describeMobSkill(rec.id, rec.tree)}.`); await showMobSkill(rec, a); return; }
  if (kind === 'skill' || kind === 'gskill') for (const g of ['effect', 'effect0', 'ball', 'hit', 'affected']) { const list = [], group = rec.tree[g]; for (const f of Object.values(group?.[0]?._canvas ? group : group?.[0] || {})) if (f?._canvas && list.length < 8) { const c = await pictureOf(f, 'Skill'); if (c) list.push({ canvas: c, origin: f.origin || [0, 0], delay: f.delay || 100 }); } if (list.length) a.show(strip(list), `${g}:`); }
}
/** The picture of what an entry of the Cash Shop sells. */
async function entryIcon(rec) { const k = itemKind(rec.tree.ItemId), r = await open(k, rec.tree.ItemId).catch(() => null); return r && pictureOf(r.tree.info?.icon || r.tree.icon, FAMILY[k]); }
/** What pets wear, on a few of them standing, or on the first in one animation. */
export async function wornOnPets(rec, a, pose = null, pets = null) {
  const all = wearersOf(rec.tree), list = [];
  if (!all.length) return;
  for (const id of (pets?.length ? pets : all).slice(0, pose ? 1 : 8)) {
    const p = await open('pet', id), at = pose || 'stand0', fs = numbered(p.tree[at]);
    if (!fs.length) wrong(`Pet ${id} has no animation ${at}.`);
    for (const f of fs.slice(0, pose ? 8 : 1)) {
      const n = petFrameAt(p.tree, at, f), w = wornAt(rec.tree, id, at, f), c = n && await pictureOf(n, 'Item'), d = w && await pictureOf(w, 'Character');
      if (!c) continue;
      const o = n.origin || [0, 0], q = w?.origin || [0, 0], l = Math.max(o[0], d ? q[0] : -999), t = Math.max(o[1], d ? q[1] : -999), r = Math.max(c.width - o[0], d ? d.width - q[0] : -999), b = Math.max(c.height - o[1], d ? d.height - q[1] : -999);
      const both = canvasOf(l + r, t + b), g = both.getContext('2d');
      g.drawImage(c, l - o[0], t - o[1]); if (d) g.drawImage(d, l - q[0], t - q[1]);
      list.push({ canvas: both, origin: [l, t], label: pose ? `${at} ${f}` : String(id) });
    }
  }
  if (list.length) a.show(strip(list, { most: 8, label: (f) => f.label }), pose ? `Worn by pet ${all[0]}:` : `Worn by ${all.length} pet${all.length === 1 ? '' : 's'}${all.length > list.length ? `, ${list.length} of them` : ''}:`);
}
/** An equip not saved yet, or saved, on a character. */
export async function wear(rec, a, pose = null, more = []) {
  const c = await character({ equips: [rec.id, ...more], gender: 0 }, [[rec.id, rec.tree]]), poses = pose ? [pose] : [c.standAction(), c.walkAction(), ...(rec.id >= 1300000 && rec.id < 1700000 ? c.attackAction ? [c.attackAction()] : [] : ['alert'])].filter((p) => c.has(p)), list = [];
  for (const p of poses) for (let i = 0; i < Math.min(pose ? 8 : 3, c.frameCount(p)); i++) list.push({ ...(await characterFrame(c, p, i)), label: `${p} ${i}` });
  a.show(strip(list, { most: 9, label: (f) => f.label }), 'Worn:');
}
/** Every piece of a set of tiles, objects or backgrounds, with what to call it. */
async function viewSet(kind, set, group, a) {
  const dir = { tile_set: 'Tile', object_set: 'Obj', background_set: 'Back' }[kind], t = await fetch(`/assets/Map/${dir}/${encodeURIComponent(set)}.img.json`).then((r) => (r.ok ? r.json() : null)), list = [];
  if (!t) wrong(`There is no ${kind.replace('_', ' ')} “${set}”. search (kind ${kind}) lists them.`);
  const first = (n) => (n?._canvas ? n : Object.entries(n || {}).filter(([k, v]) => /^\d+$/.test(k) && v?._canvas).sort(([p], [q]) => p - q)[0]?.[1]);
  if (kind === 'tile_set') { for (const [u, l] of Object.entries(t)) if (u !== 'info' && isObj(l)) for (const [no, n] of Object.entries(l)) if (n?._canvas) list.push([`${u}/${no}`, n]); }
  else if (kind === 'background_set') { for (const [no, n] of Object.entries(t.back || {})) if (n?._canvas) list.push([`${no}`, n]); for (const [no, n] of Object.entries(t.ani || {})) if (first(n)) list.push([`ani ${no}`, first(n)]); }
  else {
    for (const [l0, g] of Object.entries(t)) if (isObj(g) && (!group || l0 === group.split('/')[0])) for (const [l1, h] of Object.entries(g)) if (isObj(h) && (!group?.includes('/') || l1 === group.split('/')[1])) for (const [l2, n] of Object.entries(h)) if (first(n)) list.push([`${l0}/${l1}/${l2}`, first(n)]);
    if (list.length > 90 && !group) { const count = {}; for (const [k] of list) count[k.split('/')[0]] = (count[k.split('/')[0]] || 0) + 1; a.line(`${set} has ${list.length} pieces in the groups ${Object.entries(count).map(([k, n]) => `${k} (${n})`).join(', ')}. Give group to see one; the first 90 are shown.`); }
  }
  if (!list.length) wrong('There is nothing in that set.');
  const some = list.slice(0, 90), cells = await Promise.all(some.map(async ([k, n]) => ({ canvas: await pictureOf(n, 'Map'), label: `${k} ${n._w}x${n._h}` })));
  a.line(`${kind.replace('_', ' ')} ${set}${list.length > 90 ? `: 90 of ${list.length} pieces` : `: ${list.length} pieces`}.${kind === 'tile_set' ? ' bsc fills (90 by 60), enH0 is the top edge you walk on, enH1 the bottom, enV0 left, enV1 right, edU and edD corners, sl... slopes. edit_map’s build_ground puts them together for you.' : ''}`).show(fit(sheet(cells, { cell: some.length > 40 ? 110 : 150, cap: 1 })));
}
void canvasOf; void text; void itemOf; void sheet;
