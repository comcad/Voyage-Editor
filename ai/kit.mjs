/**
 * What the AI's tools share: how one is described and its arguments read, what it answers, and finding things by number
 * or name.
 */
import { isClothes, isTool } from '../src/editor/petwear.js';
import { isThrowable, thrownKind } from '../src/editor/throwables.js';
import { api } from '../src/editor/api.js';
import { refs, isObj } from '../src/editor/refs.js';
import { gameJobName, GAME_JOBS, jobsOf } from '../src/editor/made.js';
export { api, isObj };

/** Something the AI got wrong, or that can't be done: told to it in these words. */
export class Wrong extends Error {}
export const wrong = (message) => { throw new Wrong(message); };

// ---------------------------------------------------------------- describing arguments
const t = (type) => (description, more = {}) => ({ type, ...(description ? { description } : {}), ...more });
export const str = t('string'), int = t('integer'), num = t('number'), bool = t('boolean');
export const one = (of, description) => ({ type: 'string', enum: of, ...(description ? { description } : {}) });
export const arr = (items, description, more = {}) => ({ type: 'array', items, ...(description ? { description } : {}), ...more });
export const obj = (properties, required = [], description = undefined, more = {}) => ({ type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false, ...(description ? { description } : {}), ...more });
/** A number, or a name to find it by ("Red Potion"). */
export const ref = (what) => ({ type: 'string', description: `${what}: its number, or its name` });
/** Whatever value (JSON). */
export const any = (description) => ({ description });
export const point = (description) => ({ type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description });

/** Arguments made what the description says where they nearly are ("5" for 5, JSON sent as text); throws where they can't be. */
export function read(schema, v, at = '') {
  const where = at || 'The arguments';
  if (!schema || !schema.type) return v;
  if (v === null && !at) v = {};
  if ((schema.type === 'object' || schema.type === 'array') && typeof v === 'string' && /^\s*[[{]/.test(v)) { try { v = JSON.parse(v); } catch { wrong(`${where} is not JSON that can be read.`); } }
  if (schema.type === 'array' && !Array.isArray(v)) v = [v];
  if (schema.type === 'object') {
    if (schema.plain && typeof v === 'string') v = { [schema.plain(v)]: v };
    if (!isObj(v)) wrong(`${where} has to be { ... }.`);
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (x === undefined || (x === null && !schema.nulls)) continue;
      const s = schema.properties?.[k];
      if (!s) { if (schema.additionalProperties === false) wrong(`${where} ${at ? 'has' : 'have'} no “${k}”. There is: ${Object.keys(schema.properties).join(', ')}.`); out[k] = isObj(schema.additionalProperties) ? read(schema.additionalProperties, x, at ? `${at}.${k}` : k) : x; continue; }
      out[k] = read(s, x, at ? `${at}.${k}` : k);
    }
    for (const k of schema.required || []) if (out[k] === undefined) wrong(`${at ? `${at} needs` : 'It needs'} “${k}”${schema.properties[k].description ? ` (${schema.properties[k].description.split('. ')[0]})` : ''}.`);
    return out;
  }
  if (schema.type === 'array') {
    if (schema.maxItems && v.length > schema.maxItems) wrong(`${where} can have ${schema.maxItems} at most.`);
    if (schema.minItems && v.length < schema.minItems) wrong(`${where} needs ${schema.minItems}.`);
    return v.map((x, i) => read(schema.items, x, `${at}[${i}]`));
  }
  if (schema.type === 'string') {
    if (typeof v === 'number' || typeof v === 'boolean') v = String(v);
    if (typeof v !== 'string') wrong(`${where} has to be text.`);
    if (schema.enum && !schema.enum.includes(v)) { const near = schema.enum.find((e) => e.toLowerCase() === v.trim().toLowerCase().replace(/[\s-]+/g, '_')); if (near) return near; wrong(`${where} is one of: ${schema.enum.join(', ')}.`); }
    return v;
  }
  if (schema.type === 'boolean') { if (v === 'true' || v === 1) return true; if (v === 'false' || v === 0) return false; if (typeof v !== 'boolean') wrong(`${where} is true or false.`); return v; }
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) wrong(`${where} has to be a number.`);
  if (schema.minimum !== undefined && n < schema.minimum) wrong(`${where} is ${schema.minimum} at least.`);
  if (schema.maximum !== undefined && n > schema.maximum) wrong(`${where} is ${schema.maximum} at most.`);
  return schema.type === 'integer' ? Math.round(n) : n;
}

/** An action's words, against what is said of it (as THINGS_ON in tools/maps.mjs tells them): one it doesn't know is refused, not passed over. */
export function knownWords(x, told, more = []) {
  const have = new Set([...told.match(/[a-z_][a-z0-9_]*/gi), 'do', ...more]), odd = Object.keys(x).filter((k) => !have.has(k));
  if (odd.length) wrong(`It has no “${odd.join('”, “')}”. It takes ${told}.`);
}

// ---------------------------------------------------------------- what a tool answers
/** One call's answer as it is put together. */
export class Answer {
  constructor(may, base) { this.may = may; this.base = base; this.lines = []; this.pictures = []; this.notes = []; this.says = ''; }
  line(...l) { this.lines.push(...l.filter((x) => x !== null && x !== undefined && x !== false)); return this; }
  /** Something it should know that it didn't ask for. */
  note(n) { if (n && !this.notes.includes(n)) this.notes.push(n); return this; }
  /** A canvas for the AI to see, made smaller when it is very large. */
  show(canvas, about = '') { this.pictures.push([canvas, about]); return this; }
  did(says) { this.says = says; return this; }
  content() {
    const text = [...this.lines, ...(this.notes.length ? ['', ...this.notes.map((n) => `Note: ${n}`)] : [])].join('\n').trim(), out = [{ type: 'text', text: text || 'Done.' }];
    for (const [c, about] of this.pictures) { if (about) out.push({ type: 'text', text: about }); out.push({ type: 'image', data: c.toBuffer('image/png').toString('base64'), mimeType: 'image/png' }); }
    return out;
  }
}

// ---------------------------------------------------------------- the kinds of things
export const KIND_WORDS = { worldmap: 'page of the world map', emote: 'changed expression of the game', hits: 'changed hit numbers of the game', locale: 'language', map: 'map', npc: 'NPC', mob: 'monster', mobskill: 'monster skill', reactor: 'reactor', item: 'item', equip: 'equip', pet: 'pet', quest: 'quest', job: 'class', skill: 'skill', gjob: 'game job', gskill: 'game skill', ui: 'UI look', login: 'login screen', cash: 'Cash Shop entry', hair: 'hair', face: 'face', skin: 'skin colour', salon: 'beauty parlour' };
export const THINGS = Object.keys(KIND_WORDS);
export const DIRS = { map: 'maps', npc: 'npcs', equip: 'equips', item: 'items', pet: 'pets', mob: 'mobs', mobskill: 'mobskills', reactor: 'reactors', job: 'jobs', skill: 'skills', ui: 'ui', login: 'ui', gskill: 'skills', gjob: 'jobs', worldmap: 'maps', cash: 'cash', hair: 'hairs', face: 'faces', skin: 'skins' };
/** Which pictures a kind is drawn with. */
export const PICS = { map: 'map', worldmap: 'map', npc: 'npc', equip: 'equip', item: 'item', pet: 'pet', mob: 'mob', mobskill: 'mobskill', reactor: 'reactor', job: 'job', skill: 'skill', gjob: 'job', gskill: 'skill', ui: 'ui', login: 'ui', hair: 'hair', face: 'face', skin: 'skin' };
const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const full = (k, r) => (k === 'map' ? [r.sub, r.name].filter(Boolean).join(': ') : r.name);

export const find = (kind, q) => api(`/c/${kind}?q=${encodeURIComponent(q)}`);
/**
 * A thing's number from its number or its name. A name that is several things' is the one of yours, else the lowest
 * number, and the answer says which it took.
 */
export async function idOf(kind, v, answer = null) {
  const s = String(v ?? '').trim();
  if (/^\d{1,9}$/.test(s)) return Number(s);
  if (!s) wrong(`Say which ${KIND_WORDS[kind]}.`);
  let rows = await find(kind, s);
  if (!rows.length && kind === 'map') rows = await find(kind, s.split(/[:,]/).pop().trim());
  const want = clean(s), exact = rows.filter((r) => clean(r.name) === want || clean(full(kind, r)) === want || (kind === 'map' && clean(`${r.sub} ${r.name}`) === want));
  const some = exact.length ? exact : rows.length === 1 ? rows : [];
  if (!some.length) wrong(rows.length ? `No ${KIND_WORDS[kind]} is called “${s}” exactly. Near it: ${rows.slice(0, 12).map((r) => `${r.id} ${full(kind, r)}`).join('; ')}. Give the number.` : `There is no ${KIND_WORDS[kind]} called “${s}”.`);
  const own = some.filter((r) => r.draft || r.live), pick = own.length ? own[own.length - 1] : some.slice().sort((a, b) => a.id - b.id)[0];
  if (some.length > 1) answer?.note(`“${s}” is ${some.length} ${KIND_WORDS[kind]}s; ${pick.id} was taken (others: ${some.filter((r) => r !== pick).slice(0, 5).map((r) => r.id).join(', ')}).`);
  return pick.id;
}
/** An item, an equip or a pet, whichever has that number or name: { kind, id }. */
export async function itemOf(v, answer = null) {
  const s = String(v ?? '').trim();
  if (/^\d+$/.test(s)) { const id = Number(s); return { kind: id >= 1000000 && id < 2000000 ? 'equip' : id >= 5000000 && id < 5001000 ? 'pet' : 'item', id }; }
  const [items, equips, pets] = await Promise.all([find('item', s), find('equip', s), find('pet', s)]), want = clean(s);
  if (!items.some((r) => clean(r.name) === want) && !equips.some((r) => clean(r.name) === want) && pets.some((r) => clean(r.name) === want)) return { kind: 'pet', id: await idOf('pet', s, answer) };
  const kind = items.some((r) => clean(r.name) === want) ? 'item' : equips.some((r) => clean(r.name) === want) ? 'equip' : items.length ? 'item' : 'equip';
  return { kind, id: await idOf(kind, s, answer) };
}
/** A job's number from its number or name, yours or the game's. */
export async function jobOf(v) {
  const s = String(v ?? '').trim();
  if (/^\d{1,4}$/.test(s)) return Number(s);
  const want = clean(s), made = await api('/made');
  for (const c of made.classes || []) for (const j of c.jobs) if (clean(j.name) === want) return j.id;
  for (const [, jobs] of GAME_JOBS) for (const [id, name] of Object.entries(jobs)) if (clean(name) === want) return Number(id);
  const near = [...(made.classes || []).flatMap((c) => c.jobs.map((j) => `${j.id} ${j.name}`)), ...GAME_JOBS.flatMap(([, l]) => Object.entries(l).map(([id, n]) => `${id} ${n}`))];
  return wrong(`There is no job called “${s}”. The jobs: ${near.join(', ')}.`);
}
export const jobName = (id) => gameJobName(id) || `job ${id}`;

export const nameOf = (kind, rec) => (kind === 'map' ? [rec.words?.streetName, rec.words?.mapName].filter(Boolean).join(': ') : kind === 'quest' ? rec.tree?.QuestInfo?.name : kind === 'cash' ? rec.called : rec.words?.name) || '';
export const called = (kind, id, name) => `${KIND_WORDS[kind]} ${id}${name ? ` “${name}”` : ''}`;
/** A record; words of its own when there is none. */
export const open = (kind, id) => api(`/c/${kind}/${id}`).then((r) => ({ ...r, kind }), (e) => wrong(e.message));
export const stateOf = (kind, id) => api(`/c/${kind}/${id}/state`);
export const bodyOf = (r) => ({ tree: r.tree, words: r.words, folder: r.folder, layout: r.layout, dialogue: r.dialogue, drops: r.kind === 'mob' ? r.drops : undefined, shop: r.kind === 'npc' ? r.shop : undefined, pet: r.kind === 'pet' ? r.pet : undefined, sounds: r.sounds, does: r.does });
export async function save(r) { r.state = await api(`/c/${r.kind}/${r.id}`, { method: 'PUT', body: bodyOf(r) }); return r; }

/** The first number of a kind that nothing has: from `from` up to `to`, `step` apart. */
export async function freeNumber(kind, from, to, step = 1) {
  if (['quest', 'job', 'skill', 'ui', 'login', 'pet', 'hair', 'face', 'skin'].includes(kind) && from === undefined) return (await api(`/free/${kind}`)).id;
  for (let n = from; n <= to; n += step * 200) {
    const some = Array.from({ length: 200 }, (_, i) => n + i * step).filter((x) => x <= to), here = await api('/here', { method: 'POST', body: { keys: some.map((x) => `${kind}:${x}`) } });
    const id = some.find((x) => !here[`${kind}:${x}`].here);
    if (id !== undefined) return id;
  }
  return wrong(`There is no free number left for another ${KIND_WORDS[kind]} of that kind.`);
}
/** Where new ones of yours are numbered from, when nobody says. */
export const newNumber = (kind, like = 0) => {
  if (kind === 'npc') return freeNumber('npc', 9800000, 9899999);
  if (kind === 'mob') return freeNumber('mob', 9800000, 9899999);
  if (kind === 'mobskill') return api(`/free/mobskill?from=${Math.floor(like / 1000)}`).then((r) => r.id);
  if (kind === 'reactor') return freeNumber('reactor', 9990000, 9999999);
  if (kind === 'map') return freeNumber('map', 985000000, 989999900, 100);
  if (kind === 'equip' && isTool(like)) return api('/free/tool').then((r) => r.id);
  if (kind === 'equip' && isClothes(like)) return api('/free/wear').then((r) => r.id);   // (what pets wear has few numbers the game takes)
  // (what a scroll goes on is in its number: 20430xx is one-handed swords)
  if (kind === 'item' && Math.floor(like / 10000) === 204) { const p = Math.floor(like / 100) * 100; return freeNumber('item', p + 20, p + 99).catch(() => wrong(`There is no free number left for another scroll like ${like}: give an id.`)); }
  if (kind === 'item' && isThrowable(like)) return api(`/free/${thrownKind(like)}`).then((r) => r.id);   // (its number says what throws it)
  if (kind === 'equip' || kind === 'item') { const p = Math.floor(like / 10000) * 10000; return freeNumber(kind, p + 9000, p + 9998).catch(() => freeNumber(kind, p + 1, p + 9999)); }
  return freeNumber(kind);
};
/** The number to make a new one with: the one asked for, when nothing has it, else a free one. */
export async function numberFor(kind, asked, like = 0) {
  if (asked === undefined) return newNumber(kind, like);
  const s = await stateOf(kind, asked).catch((e) => wrong(e.message));
  if (s.assets || s.draft || s.live) wrong(`There is a ${KIND_WORDS[kind]} ${asked} already. Leave the number out for a free one.`);
  return asked;
}

/** Things a record names that aren't here, in words. */
export async function missing(kind, rec, only = '') {
  const list = refs(kind, rec).filter((r) => !r.soft && r.key?.startsWith(only)), keys = [...new Set(list.map((r) => (r.kind === 'picture' && /^maps\/background \d+$/.test(r.id) ? null : r.key)).filter(Boolean))];
  if (!keys.length) return [];
  const here = {};
  for (let i = 0; i < keys.length; i += 5000) Object.assign(here, await api('/here', { method: 'POST', body: { keys: keys.slice(i, i + 5000) } }));
  return keys.filter((k) => !here[k]?.here).map((k) => { const [what, ...id] = k.split(':'); return `It names ${KIND_WORDS[what] || { bgm: 'music', obj: 'object set', tile: 'tile set', back: 'background set' }[what] || what} ${id.join(':')}, which isn’t here.`; });
}
/** What it names that is only a draft: players wouldn't have it. */
export async function draftsNamed(kind, rec) {
  const keys = [...new Set(refs(kind, rec).filter((r) => !r.soft && THINGS.includes(r.kind)).map((r) => r.key))];
  if (!keys.length) return [];
  const here = await api('/here', { method: 'POST', body: { keys } }), own = keys.filter((k) => here[k]?.here === 'own'), out = [];
  for (const k of own) { const [what, id] = k.split(':'), s = await stateOf(what, id); if (!s.live && !s.assets) out.push({ kind: what, id: Number(id), name: here[k].name }); }
  return out;
}
/** A made class's jobs, by number, as text. */
export const jobLines = (id, tree) => jobsOf(id, tree).map((j) => `  ${j.id} ${j.name} (level ${j.level}${j.from ? `, after ${j.from}` : ''})${j.quests.length ? `, questline ${j.quests.join(', ')}` : ''}`);
export const slug = (s, most = 30) => String(s || '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, most) || 'picture';
export const RESTART = 'Players get it once Voyage-Server and Voyage-Client have been restarted (you can’t do that: tell the person).';
/** When players have what was changed, by its kinds: the shop is read each time somebody opens it. */
export const whenLive = (...kinds) => (kinds.every((k) => k === 'cash') ? SHOP_NEXT : kinds.every((k) => k === 'locale') ? 'Players get it the next time they open or reload the game: nothing has to be restarted.' : RESTART);
export const SHOP_NEXT = 'Players see it the next time they open the Cash Shop; nothing has to be restarted for it.';
