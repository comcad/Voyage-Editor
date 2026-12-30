/** NPCs and what they do: how they look, what they say, what they sell, and their quests. */
import { compileDialogue, CHECKS } from '../../src/editor/dialogue-script.js';
import { api, str, int, num, bool, one, arr, obj, ref, wrong, isObj, idOf, itemOf, jobOf, open, save, called, nameOf, numberFor, newNumber, slug, stateOf, RESTART } from '../kit.mjs';
import { SOURCE, framesOf, sizeTo, within, keep, recoloured, RECOLOUR } from '../pics.mjs';
import { character, characterFrame, poseFrames, strip, canvasOf, pictureOf } from '../draw.mjs';
import { publish, lookId, problemsOf } from './general.mjs';
import { placeLife, PLACE } from './maps.mjs';

// ---------------------------------------------------------------- how someone looks
export const PERSON = obj({
  hair: str('Which hair: its number or name, its colour in it ("Black Toben Hair")'), face: str('Which face: its number or name'), skin: str('light, tan, dark, pale, blue, green, white, pink, one of the person’s own, or its number'), equips: arr(str(), 'What is worn, by number or name: a cap, an overall or a top and a bottom, shoes, a cape, a weapon...'),
  gender: one(['male', 'female']), pose: str('How they stand: "stand1" when left out (or "sit", "alert"...)'),
}, [], 'Somebody put together from the game’s own character parts, as a player is: they fit in with the game, and breathe and blink');
export const LOOK = obj({
  character: PERSON, picture: SOURCE, frames: arr(SOURCE, 'Several pictures, one after another, as its standing animation', { maxItems: 40 }), like: ref('An NPC of the game’s to look like'), recolour: RECOLOUR,
  height: int('How tall a picture is made, in pixels: a grown-up is about 70, a child 50 (70 when left out for a picture taller than that)', { minimum: 8, maximum: 600 }), delay: int('How long each frame shows, in ms', { minimum: 20, maximum: 60000 }), breathe: bool('One picture breathes a little (true when left out)'),
}, [], 'How it looks: one of character, picture, frames or like', { plain: () => 'like' });
const SKIN = { light: 0, tan: 1, dark: 2, pale: 3, blue: 4, green: 5, white: 9, pink: 10 };

/** One row of pixels less, taken out below the middle: whoever it is breathes in, their feet where they were. */
function squashed(c) {
  const o = canvasOf(c.width, c.height), g = o.getContext('2d'), y = Math.round(c.height * 0.62);
  g.drawImage(c, 0, 0, c.width, y, 0, 1, c.width, y); g.drawImage(c, 0, y + 1, c.width, c.height - y - 1, 0, y + 1, c.width, c.height - y - 1);
  return o;
}
/** A look as poses of an NPC: { stand: { 0: node, ... } }, its pictures kept; `kind` says whose pictures they are. */
export async function lookPoses(look, kind, name, a) {
  const has = ['character', 'picture', 'frames', 'like'].filter((k) => look[k]);
  if (has.length !== 1) wrong('look needs one of character, picture, frames and like.');
  const folder = slug(name, 30).replace(/_/g, ' '), base = slug(name, 24), node = async (c, origin, delay, n) => ({ origin: origin.map(Math.round), z: 0, delay, ...(await keep(c, kind, `${base}_${n}`, { folder })).node });
  if (look.like) {
    const n = await idOf('npc', look.like, a), rec = await open('npc', n);
    let t = structuredClone(rec.tree);
    if (t.info?.link) t = structuredClone((await open('npc', Number(t.info.link))).tree);
    delete t.info;
    if (look.recolour) { const seen = new Map(); await eachPicture(t, 'npc', async (x) => { if (!seen.has(x._canvas)) seen.set(x._canvas, (await keep(recoloured(await pictureOf(x, 'Npc'), look.recolour), kind, `${base}_${seen.size}`, { folder })).node._canvas); x._canvas = seen.get(x._canvas); }); }
    return t;
  }
  if (look.character) {
    const p = look.character, skin = p.skin === undefined ? 0 : SKIN[p.skin.toLowerCase()] ?? (await api('/player')).skin.find((s) => s.name.toLowerCase() === p.skin.toLowerCase())?.id ?? Number(p.skin), gender = p.gender === 'female' ? 1 : 0;
    if (!Number.isInteger(skin)) wrong(`There is no skin “${p.skin}”. There is: ${Object.keys(SKIN).join(', ')}, and the person’s own.`);
    const equips = [];
    for (const e of p.equips || []) equips.push(await idOf('equip', e, a));
    const c = await character({ skin, gender, hair: p.hair ? await lookId('hair', p.hair, a) : gender ? 31000 : 30030, face: p.face ? await lookId('face', p.face, a) : gender ? 21000 : 20000, equips }), pose = p.pose || c.standAction(), n = c.frameCount(pose), order = n >= 3 && /^(stand|alert)/.test(pose) ? [0, 1, 2, 1] : Array.from({ length: n }, (_, i) => i);
    const made = new Map(), stand = {};
    const shot = async (i, expr) => { const k = `${i}${expr ? expr.name : ''}`; if (!made.has(k)) { const f = await characterFrame(c, pose, i, expr); if (look.recolour) f.canvas = recoloured(f.canvas, look.recolour); made.set(k, { f, x: (await keep(f.canvas, kind, `${base}_${made.size}`, { folder })).node }); } const { f, x } = made.get(k); return { origin: f.origin.map(Math.round), z: 0, delay: look.delay || f.delay, ...x }; };
    // three rounds of standing, a blink in the last
    for (let r = 0; r < (c.face?.blink ? 3 : 1); r++) for (const i of order) stand[Object.keys(stand).length] = await shot(i);
    if (c.face?.blink) { const last = Object.keys(stand).length - 1; stand[last].delay = Math.max(60, stand[last].delay - 180); stand[last + 1] = { ...(await shot(order[order.length - 1], { name: 'blink', frame: 0 })), delay: 180 }; }
    return { stand };
  }
  const list = [];
  for (const s of look.frames || [look.picture]) list.push(...await framesOf(s, { kind, answer: a }));
  const own = look.picture && !look.frames && list.length === 1, tall = Math.max(...list.map((f) => f.canvas.height)), sized = own && (look.picture.width || look.picture.height), h = look.height || (sized ? tall : Math.min(tall, 70)), k = h / tall, stand = {};
  for (const [i, f] of list.slice(0, 40).entries()) {
    let c = k === 1 ? f.canvas : sizeTo(f.canvas, f.canvas.width * k, f.canvas.height * k);
    if (look.recolour) c = recoloured(c, look.recolour);
    stand[i] = await node(c, [c.width / 2, c.height], look.delay || f.delay || (list.length > 1 ? 150 : 1200), i);
    if (own && look.breathe !== false && c.height >= 30) stand[1] = await node(squashed(c), [c.width / 2, c.height], look.delay || 900, 1);
  }
  return { stand };
}
/** Does something with every picture of a tree that isn't a link. */
export async function eachPicture(t, kind, fn, at = []) { for (const [k, v] of Object.entries(t || {})) { if (!isObj(v)) continue; if (typeof v._canvas === 'string') await fn(v, [...at, k]); await eachPicture(v, kind, fn, [...at, k]); } }

// ---------------------------------------------------------------- what someone says
export const STEPS = arr({ type: 'object', additionalProperties: true, plain: () => 'say' }, `What happens, step by step. Each step is one of (a plain text is a line):
{"say": "text"} a line; {"ask": "text", "yes": [steps], "no": [steps]} a yes or no question; {"menu": "text", "options": [{"text": "...", "then": [steps]}]} a list to pick from;
{"if": {"level": 10} or {"job": "Ninja"} or {"has_item": "Red Potion", "count": 3} or {"mesos": 500} or {"quest_started": 30001} or {"quest_done": 30001} or {"gender": "female"} or {"room_for": "Red Potion"}, "then": [steps], "else": [steps]};
{"give": {"item": "Red Potion", "count": 5}} or {"give": {"mesos": 1000}} or {"exp": 50} or {"fame": 1}; {"take": {"item": "Snail Shell", "count": 10} or {"mesos": 500}, "else": [steps when they don’t have it]} (room and what they have are checked for you);
{"warp": {"map": "Henesys", "portal": "optional"}}; {"start_quest": 30001}; {"complete_quest": 30001}; {"open_shop": true}; {"goto": "name of a step"}; {"end": true}.
Any step can have "name": "..." for goto. After a branch that doesn’t end, the talk goes on with the step after it. In text: #b blue, #r red, #k black, #e bold, #n not, #h # the player’s name, #t2000000# an item’s name, #i2000000# its picture, #p9010000# an NPC, #o100100# a monster, #m100000000# a map, \\n a new line. A window holds about 7 short lines.`);
const int0 = (v, what) => { const n = Math.trunc(Number(v)); if (!Number.isFinite(n)) wrong(`${what} has to be a number, not ${JSON.stringify(v)}.`); return n; };
const oneOf = (o, keys) => keys.find((k) => o[k] !== undefined);

/** The dialogue graph of a list of steps, with the tests a gift or a price needs put in. */
export async function dialogueOf(steps, a) {
  const nodes = [], wires = [], named = new Map(), later = [];
  let count = 0;
  const put = (type, data) => { const id = `n${++count}`; nodes.push({ id, type, x: 0, y: 0, data }); return id; };
  const wire = (from, out, to) => { if (!to) return; if (typeof to === 'object') later.push([from, out, to.goto]); else wires.push({ from: [from, out], to: [to, 'in'] }); };
  const list = (v, where) => { if (v === undefined || v === null) return []; if (typeof v === 'string') return [{ say: v }]; if (isObj(v)) return [v]; if (!Array.isArray(v)) wrong(`${where} is a list of steps.`); return v.map((x) => (typeof x === 'string' ? { say: x } : x)); };
  const KNOWN = new Set(['say', 'ask', 'yes', 'no', 'menu', 'options', 'if', 'then', 'else', 'give', 'take', 'warp', 'start_quest', 'complete_quest', 'open_shop', 'goto', 'end', 'name']);
  async function test(c) {
    if (!isObj(c)) wrong('"if" is { level: 10 } or another test.');
    if (c.level !== undefined) return { what: 'level', n: int0(c.level, 'level') };
    if (c.job !== undefined) return { what: 'job', n: await jobOf(c.job) };
    if (c.has_item !== undefined) return { what: 'item', id: (await itemOf(c.has_item, a)).id, n: int0(c.count ?? 1, 'count') };
    if (c.room_for !== undefined) return { what: 'canHold', id: (await itemOf(c.room_for, a)).id, n: int0(c.count ?? 1, 'count') };
    if (c.mesos !== undefined) return { what: 'meso', n: int0(c.mesos, 'mesos') };
    if (c.quest_started !== undefined) return { what: 'questStarted', id: await idOf('quest', c.quest_started, a) };
    if (c.quest_done !== undefined) return { what: 'questDone', id: await idOf('quest', c.quest_done, a) };
    if (c.gender !== undefined) return { what: 'gender', n: /^f|^1$/i.test(String(c.gender)) ? 1 : 0 };
    return wrong(`"if" can test level, job, has_item, room_for, mesos, quest_started, quest_done and gender, not ${Object.keys(c).join(', ')}.`);
  }
  /** Puts steps in from the last to the first, each going on to the one after; gives where they begin. */
  async function run(steps, next, where) {
    let on = next;
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = typeof steps[i] === 'string' ? { say: steps[i] } : steps[i], at = `${where}[${i}]`;
      if (!isObj(s)) wrong(`${at} is not a step.`);
      const odd = Object.keys(s).find((k) => !KNOWN.has(k));
      if (odd) wrong(`${at} has “${odd}”, which no step has. A step has one of say, ask, menu, if, give, take, warp, start_quest, complete_quest, open_shop, goto, end.`);
      const k = oneOf(s, ['say', 'ask', 'menu', 'if', 'give', 'take', 'warp', 'start_quest', 'complete_quest', 'open_shop', 'goto', 'end']);
      let id = null;
      if (!k) wrong(`${at} does nothing: give it one of say, ask, menu, if, give, take, warp, start_quest, complete_quest, open_shop, goto, end.`);
      if (k === 'say') { id = put('say', { text: String(s.say) }); wire(id, 'next', on); }
      else if (k === 'ask') { id = put('ask', { text: String(s.ask) }); wire(id, 'yes', await run(list(s.yes, `${at}.yes`), on, `${at}.yes`)); wire(id, 'no', await run(list(s.no, `${at}.no`), s.no === undefined ? null : on, `${at}.no`)); }
      else if (k === 'menu') { const o = s.options; if (!Array.isArray(o) || !o.length) wrong(`${at} needs options: [{ text, then }].`); id = put('choice', { text: String(s.menu), options: o.map((x) => String(isObj(x) ? x.text ?? x.label ?? '' : x)) }); for (const [j, x] of o.entries()) wire(id, `o${j}`, await run(list(isObj(x) ? x.then : [], `${at}.options[${j}].then`), on, `${at}.options[${j}].then`)); }
      else if (k === 'if') { id = put('check', await test(s.if)); wire(id, 'yes', await run(list(s.then, `${at}.then`), on, `${at}.then`)); wire(id, 'no', await run(list(s.else, `${at}.else`), on, `${at}.else`)); }
      else if (k === 'give' || k === 'take') {
        const g = isObj(s[k]) ? s[k] : { item: s[k] }, sign = k === 'give' ? 1 : -1, bits = [];
        if (g.item !== undefined) { const it = (await itemOf(g.item, a)).id, n = Math.abs(int0(g.count ?? 1, 'count')); bits.push([{ what: k === 'give' ? 'canHold' : 'item', id: it, n }, { what: 'item', id: it, n: n * sign }]); }
        for (const x of Array.isArray(g.items) ? g.items : []) { const it = (await itemOf(isObj(x) ? x.item : x, a)).id, n = Math.abs(int0(x.count ?? 1, 'count')); bits.push([{ what: k === 'give' ? 'canHold' : 'item', id: it, n }, { what: 'item', id: it, n: n * sign }]); }
        const mesos = g.mesos ?? g.meso;
        if (mesos !== undefined) { const n = Math.abs(int0(mesos, 'mesos')); bits.push([k === 'take' ? { what: 'meso', n } : null, { what: 'meso', n: n * sign }]); }
        for (const w of ['exp', 'fame']) if (g[w] !== undefined) bits.push([null, { what: w, n: Math.abs(int0(g[w], w)) * (w === 'fame' ? sign : 1) }]);
        if (!bits.length) wrong(`${at}: ${k} needs item, mesos, exp or fame.`);
        const no = bits.some(([t]) => t) ? await run(s.else === undefined ? [{ say: k === 'give' ? 'You have no room for it. Make some room and come back.' : 'You don’t have what I need.' }] : list(s.else, `${at}.else`), null, `${at}.else`) : null;
        for (const [, d] of bits.slice().reverse()) { const n = put('act', d); wire(n, 'next', on); on = n; }
        for (const [t] of bits.slice().reverse()) if (t) { const n = put('check', t); wire(n, 'yes', on); wire(n, 'no', no); on = n; }
        id = on;
      } else if (k === 'warp') { const w = isObj(s.warp) ? s.warp : { map: s.warp }; id = put('act', { what: 'warp', id: await idOf('map', w.map, a), n: 0, portal: String(w.portal ?? '') }); wire(id, 'next', on); }
      else if (k === 'start_quest' || k === 'complete_quest') { id = put('act', { what: k === 'start_quest' ? 'startQuest' : 'completeQuest', id: await idOf('quest', s[k], a), n: 0 }); wire(id, 'next', on); }
      else if (k === 'open_shop') id = put('act', { what: 'shop' });
      else if (k === 'goto') id = { goto: String(s.goto) };
      else if (k === 'end') id = put('end', {});
      if (s.name !== undefined) { if (named.has(String(s.name))) wrong(`Two steps are named “${s.name}”.`); named.set(String(s.name), id); }
      on = id;
    }
    return on;
  }
  const first = await run(steps, null, 'steps');
  nodes.unshift({ id: 'start', type: 'start', x: 0, y: 0, data: {} });
  wire('start', 'next', first);
  for (const [from, out, name] of later) { let to = named.get(name); for (let i = 0; to && typeof to === 'object' && i < 20; i++) to = named.get(to.goto); if (!to || typeof to === 'object') wrong(`goto names “${name}”, but no step is named so. Named: ${[...named.keys()].join(', ') || 'none'}.`); wires.push({ from: [from, out], to: [to, 'in'] }); }
  // laid out for the person's board: each step a column on from the one that leads to it
  const by = new Map(nodes.map((n) => [n.id, n])), col = new Map([['start', 0]]), rows = {}, queue = ['start'];
  while (queue.length) { const id = queue.shift(), n = by.get(id), c = col.get(id); n.x = c * 290; n.y = (rows[c] = (rows[c] ?? -1) + 1) * 170; for (const w of wires) if (w.from[0] === id && !col.has(w.to[0])) { col.set(w.to[0], c + 1); queue.push(w.to[0]); } }
  return { nodes: nodes.filter((n) => col.has(n.id)), wires: wires.filter((w) => col.has(w.from[0])) };
}
/** A dialogue as steps an AI can read again. */
export function told(d) {
  const nodes = new Map((d?.nodes || []).map((n) => [String(n.id), n])), to = (id, out) => (d.wires || []).find((w) => String(w.from[0]) === String(id) && w.from[1] === out)?.to[0];
  const out = [], seen = new Set(), label = new Map(), go = (id, depth) => {
    const pad = '  '.repeat(depth);
    while (id !== undefined) {
      const n = nodes.get(String(id));
      if (!n) return;
      if (seen.has(n.id)) { out.push(`${pad}-> goes on at ${label.get(n.id)}`); return; }
      seen.add(n.id); label.set(n.id, `(${label.size})`);
      const x = n.data || {}, at = label.get(n.id);
      if (n.type === 'say') out.push(`${pad}${at} says: ${x.text}`);
      if (n.type === 'ask') { out.push(`${pad}${at} asks: ${x.text}`, `${pad}  yes:`); go(to(n.id, 'yes'), depth + 2); out.push(`${pad}  no:`); go(to(n.id, 'no'), depth + 2); return; }
      if (n.type === 'choice') { out.push(`${pad}${at} offers: ${x.text}`); (x.options || []).forEach((o, i) => { out.push(`${pad}  “${o}”:`); go(to(n.id, `o${i}`), depth + 2); }); return; }
      if (n.type === 'check') { out.push(`${pad}${at} if ${CHECKS[x.what]?.label || x.what} ${x.id || ''} ${x.n ?? ''}`.trimEnd()); go(to(n.id, 'yes'), depth + 2); out.push(`${pad}  else:`); go(to(n.id, 'no'), depth + 2); return; }
      if (n.type === 'act') out.push(`${pad}${at} does: ${x.what} ${x.id || ''} ${x.n || ''}`.trimEnd());
      if (n.type === 'end') { out.push(`${pad}${at} ends`); return; }
      id = to(n.id, 'next');
    }
  };
  go('start', 0);
  return out;
}

// ---------------------------------------------------------------- shops
const SHOP = {
  sells: arr(obj({ item: ref('What it sells'), price: int('In mesos (the item’s own price when left out)', { minimum: 0 }), max: int('The most at once (100; 1 for equips)', { minimum: 1, maximum: 1000 }) }, ['item'], undefined, { plain: () => 'item' }), 'What players can buy'),
  buys: arr(obj({ item: ref('What it buys'), price: int('What it pays', { minimum: 0 }) }, ['item'], undefined, { plain: () => 'item' }), 'What players can sell to it'),
};
async function shopOf(x, was, a) {
  const row = async (r, sell) => { const { kind, id } = await itemOf(r.item, a); let price = r.price; if (price === undefined) { price = Number((await open(kind, id)).tree.info?.price) || 0; if (!price) { price = 1; a.note(`Item ${id} has no price of its own: it was put at 1 meso.`); } } return sell ? { item: id, price, max: r.max || (kind === 'equip' ? 1 : 100), off: false } : { item: id, price, off: false }; };
  const shop = { sells: [], buys: [], wish: false, closed: false, ...(was || {}) }, put = (list, some) => { for (const r of some) { const i = list.findIndex((y) => y.item === r.item); if (i >= 0) list[i] = r; else list.push(r); } return list; };
  for (const [k, sell] of [['sells', true], ['buys', false]]) if (x[k]) { const rows = []; for (const r of x[k]) rows.push(await row(r, sell)); shop[k] = x.add ? put(structuredClone(shop[k] || []), rows) : rows; }
  return shop;
}

// ---------------------------------------------------------------- quests
const COUNTED = (what) => obj({ item: ref(what), count: int('How many (1 when left out)', { minimum: 1, maximum: 32767 }) }, ['item'], undefined, { plain: () => 'item' });
const QUEST = obj({
  id: int('To change one of the person’s: its number. Left out: a new one', { minimum: 1, maximum: 32767 }), name: str('What it is called'), giver: ref('Who gives it, when not the npc'), receiver: ref('Who it is handed in to, when not its giver'),
  level: int('The lowest level', { minimum: 1, maximum: 250 }), max_level: int('The highest level', { minimum: 1, maximum: 250 }), jobs: arr(str(), 'Only for these jobs, by number or name'), after: arr(str(), 'Quests that have to be done first (in a chain the one before is there by itself)'),
  hunt: arr(obj({ monster: ref('Which monster'), count: int('How many', { minimum: 1, maximum: 9999 }) }, ['monster', 'count']), 'Monsters to defeat'),
  bring: arr(obj({ item: ref('Which item'), count: int('How many (1 when left out)', { minimum: 1, maximum: 9999 }), keep: bool('They keep it: it is only shown, not taken'), dropped_by: ref('A monster of the person’s own that is made to drop it, only for those on this quest'), chance: num('How often, in percent (50)', { minimum: 0.0001, maximum: 100 }) }, ['item'], undefined, { plain: () => 'item' }), 'Items to bring, taken as it is handed in'),
  talk_to_finish: bool('Nothing to do but go and talk to the receiver'),
  offer: arr(str(), 'What is said when it is offered, window by window; the last one asks yes or no'), accept: arr(str(), 'What is said when they accept'), decline: arr(str(), 'When they refuse'), not_yet: arr(str(), 'When they come back too soon'), done: arr(str(), 'When they hand it in'),
  log: obj({ before: str(), during: str(), after: str() }, [], 'What the quest log says. What is counted is added to during by itself'), give_first: arr(COUNTED('What they get as it starts'), 'Items they get as it starts, to deliver or use'),
  reward: obj({ exp: int(), mesos: int(), fame: int(), items: arr(obj({ item: ref('Which item'), count: int('How many (1)', { minimum: 1, maximum: 9999 }), how: one(['always', 'choice', 'random'], 'always; one they choose out of all marked choice; or one of all marked random') }, ['item'], undefined, { plain: () => 'item' })) }, [], 'What they get'),
  repeat_after: int('It can be done again after so many minutes (once only when left out)', { minimum: 1 }), time_limit: int('Seconds to finish it in', { minimum: 1 }), area: int('Which page of the quest log: 10 Job, 20 Maple Island, 30 Victoria Island, 33 Elnath and Aquaroad, 37 Ludus Lake, 41 Leafre, 44 Mu Lung and Nihal, 46 Temple of Time, 47 Party, 50 Event (30 when left out)'),
}, [], 'One quest. A new one needs a name');
const lines = (l) => Object.fromEntries((l || []).map((s, i) => [String(i), s]));
/** Makes quests of what was asked for, each after the one before when they are a chain. Gives their numbers. */
async function makeQuests({ npc, quests, chain = quests.length > 1 }, a) {
  const main = npc === undefined ? null : await idOf('npc', npc, a), out = [];
  let before = null;
  const plan = [];
  for (const q of quests) {   // everything is looked up first, so that nothing is saved when something isn't there
    const rec = q.id !== undefined ? await open('quest', q.id).then((r) => (r.state.draft || r.state.live || r.state.assets ? r : null), () => null) : null;
    q.name ||= rec?.tree.QuestInfo?.name || wrong(`A new quest needs a name (quests[${quests.indexOf(q)}]).`);
    const giver = q.giver ? await idOf('npc', q.giver, a) : Number(rec?.tree.Check?.[0]?.npc) || main || wrong(`Who gives “${q.name}”? Give npc, or its giver.`), receiver = q.receiver ? await idOf('npc', q.receiver, a) : Number(!q.giver && rec?.tree.Check?.[1]?.npc) || giver;
    const p = { q, rec, giver, receiver, hunt: [], bring: [], first: [], items: [], jobs: [], after: [] };
    for (const m of q.hunt || []) p.hunt.push({ id: await idOf('mob', m.monster, a), count: m.count });
    for (const b of q.bring || []) p.bring.push({ ...b, id: (await itemOf(b.item, a)).id, count: b.count || 1, mob: b.dropped_by ? await idOf('mob', b.dropped_by, a) : null });
    for (const b of q.give_first || []) p.first.push({ id: (await itemOf(b.item, a)).id, count: b.count || 1 });
    for (const b of q.reward?.items || []) p.items.push({ id: (await itemOf(b.item, a)).id, count: b.count || 1, ...(b.how === 'choice' ? { prop: -1 } : b.how === 'random' ? { prop: 1 } : {}) });
    for (const j of q.jobs || []) p.jobs.push(await jobOf(j));
    for (const x of q.after || []) p.after.push(await idOf('quest', x, a));
    for (const m of p.bring) if (m.mob) { const r = await open('mob', m.mob); if (r.drops === null || r.drops === undefined) { m.mob = null; a.note(`${called('mob', r.id, nameOf('mob', r))} is the game’s: giving it a drop list here would take the place of all it drops now, so “${q.name}”’s item was not put on it. Make a copy of it to drop the item (make_monster, like), or set its whole list with make_monster.`); } }
    plan.push(p);
  }
  const group = chain && quests.length > 1 ? `${quests[0].name}` : null;
  for (const p of plan) {
    const { q, rec } = p, id = rec ? rec.id : q.id !== undefined ? await numberFor('quest', q.id) : await newNumber('quest'), t = rec?.tree || { QuestInfo: {}, Check: { 0: {}, 1: {} }, Act: { 0: {}, 1: {} }, Say: { 0: {}, 1: {} } };
    for (const k of ['Check', 'Act', 'Say']) { t[k] ??= {}; t[k][0] ??= {}; t[k][1] ??= {}; }
    const [c0, c1] = [t.Check[0], t.Check[1]], [a0, a1] = [t.Act[0], t.Act[1]], [s0, s1] = [t.Say[0], t.Say[1]], info = (t.QuestInfo ??= {}), num2 = (l) => Object.fromEntries(l.map((x, i) => [String(i), x]));
    info.name = q.name; info.area = q.area ?? info.area ?? 30;
    if (group) { info.parent = group; info.order = plan.indexOf(p) + 1; }
    c0.npc = p.giver; c1.npc = p.receiver;
    if (q.level !== undefined || !rec) c0.lvmin = q.level ?? 1;
    if (q.max_level !== undefined) c0.lvmax = q.max_level;
    if (q.jobs) c0.job = num2(p.jobs);
    const need = [...p.after, ...(chain && before ? [before] : [])];
    if (need.length) c0.quest = num2([...new Set(need)].map((x) => ({ id: x, state: 2 })));
    if (q.repeat_after) c0.interval = q.repeat_after;
    if (q.time_limit) info.timeLimit = q.time_limit;
    if (q.hunt) { if (p.hunt.length) c1.mob = num2(p.hunt); else delete c1.mob; }
    if (q.bring) { if (p.bring.length) c1.item = num2(p.bring.map((b) => ({ id: b.id, count: b.count }))); else delete c1.item; }
    if (q.give_first) { if (p.first.length) a0.item = num2(p.first); else delete a0.item; }
    if (q.reward || !rec) { const r = q.reward || {}; for (const [k, v] of [['exp', r.exp], ['money', r.mesos], ['pop', r.fame]]) if (v) a1[k] = v; else if (q.reward) delete a1[k]; }
    if (q.bring || q.reward?.items || !rec) {
      const was = rec ? Object.values(rec.tree.Act[1].item || {}).filter(isObj) : [], take = q.bring ? p.bring.filter((b) => !b.keep).map((b) => ({ id: b.id, count: -b.count })) : was.filter((x) => x.count < 0), give = q.reward?.items ? p.items : was.filter((x) => x.count > 0);
      if (take.length || give.length) a1.item = num2([...take, ...give]); else delete a1.item;
    }
    const again = (o, l) => { for (const k of Object.keys(o)) if (/^\d+$/.test(k)) delete o[k]; Object.assign(o, lines(l)); };
    if (q.offer || !rec) again(s0, q.offer?.length ? q.offer : [`Could you help me with something? It is about #b${q.name}#k.`]);
    if (q.accept || !rec) s0.yes = lines(q.accept?.length ? q.accept : ['Thank you! Come and see me when it is done.']);
    if (q.decline || !rec) s0.no = lines(q.decline?.length ? q.decline : ['Another time, then.']);
    if (q.done || !rec) again(s1, q.done?.length ? q.done : ['You did it! Thank you.']);
    if (q.not_yet || q.hunt || q.bring || !rec) { const say = lines(q.not_yet?.length ? q.not_yet : [s1.stop?.mob?.[0] || s1.stop?.item?.[0] || 'You aren’t done yet. Come back when you are.']), stop = {}; if (c1.mob) stop.mob = say; if (c1.item) stop.item = say; if (Object.keys(stop).length) s1.stop = stop; }
    const mobs = Object.values(c1.mob || {}).filter(isObj), items = Object.values(c1.item || {}).filter(isObj), counts = [...mobs.map((m, i) => `#o${m.id}# #a${id}${i + 1}#`), ...items.map((b) => `#t${b.id}# #c${b.id}#/${b.count}`)].join('\n');
    if (q.log?.before || !info[0]) info[0] = q.log?.before || `#p${p.giver}# is looking for help.`;
    if (q.log?.during || q.hunt || q.bring || !info[1]) { const text = q.log?.during || (rec && String(info[1] || '').split('\n\n')[0]) || (mobs.length || items.length ? `#p${p.giver}# asked me for help${p.receiver !== p.giver ? `, and to go to #p${p.receiver}# after` : ''}.` : `Go and talk to #p${p.receiver}#.`); info[1] = counts && !text.includes(`#a${id}`) && !/#c\d+#/.test(text) ? `${text}\n\n${counts}` : text; }
    if (q.log?.after || !info[2]) info[2] = q.log?.after || `I helped #p${p.receiver}#.`;
    if (!mobs.length && !items.length && !q.talk_to_finish && p.giver === p.receiver && !rec) a.note(`“${q.name}” asks for nothing: it can be handed in at once. Give it hunt or bring, or another receiver.`);
    await save({ id, kind: 'quest', tree: t, words: rec?.words || {}, folder: rec?.folder, layout: rec?.layout });
    for (const b of p.bring) if (b.mob) { const m = await open('mob', b.mob); m.drops = [...(m.drops || []).filter((d) => !(d.item === b.id && d.quest === id)), { item: b.id, chance: Math.round((b.chance ?? 50) * 10000), min: 1, max: 1, quest: id }]; await save(m); a.line(`${called('mob', b.mob, nameOf('mob', m))} drops item ${b.id} for those on quest ${id} (${b.chance ?? 50}%).`); }
    if (chain && before && p.giver === plan[plan.indexOf(p) - 1].receiver) { const prev = await open('quest', before); (prev.tree.Act[1] ??= {}).nextQuest = id; await save(prev); }
    before = id; out.push({ id, name: q.name, giver: p.giver });
  }
  return out;
}

export default [
  {
    name: 'make_npc', title: 'Make an NPC', idempotent: false,
    description: 'Makes an NPC, or changes one (give its id): name, look, dialogue, shop, and where it stands. The look can be a character put together from the game’s hair, faces and equips (the quickest way to someone who fits in: use search and view to pick them), a picture (yours, drawn, or from the web), several pictures as an animation, or one of the game’s NPCs in other colours. It answers with a picture of it. For quests use make_quests with its number afterwards.',
    input: obj({ id: int('The NPC to change. Left out: a new one'), name: str('Its name'), title: str('The small line under its name ("Weapon Seller")'), look: LOOK, dialogue: STEPS, shop: obj({ ...SHOP }, [], 'What it sells and buys. With a dialogue too, one of its steps has to be open_shop'), place: PLACE, publish: bool('Put it in the game too') }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('npc', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh && !x.name) wrong('Give it a name.');
      if (fresh && !x.look) wrong('Give it a look: character, picture, frames or like.');
      const poses = x.look ? await lookPoses(x.look, 'npc', x.name || nameOf('npc', rec), a) : null, dialogue = x.dialogue ? await dialogueOf(x.dialogue, a) : null, shop = x.shop ? await shopOf(x.shop, null, a) : null;
      if (fresh) rec = { id: await numberFor('npc', x.id), kind: 'npc', tree: { info: {} }, words: { name: x.name, func: '' }, shop: null };
      if (poses) { const { link, ...info } = rec.tree.info || {}; void link; rec.tree = { info, ...poses }; }
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.title !== undefined) rec.words = { ...rec.words, func: x.title };
      if (dialogue) rec.dialogue = dialogue;
      if (shop) rec.shop = shop;
      await save(rec);
      const say = called('npc', rec.id, nameOf('npc', rec));
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft.`);
      if (dialogue) a.line('What it says:', ...told(dialogue).map((l) => `  ${l}`));
      if (x.place) a.line(await placeLife('n', rec.id, x.place, a));
      const f = await poseFrames('npc', rec.tree);
      a.show(strip(f.list.filter((y, i, l) => l.findIndex((z) => z.canvas.width === y.canvas.width && z.canvas.toDataURL() === y.canvas.toDataURL()) === i), { most: 5 }), 'How it looks:');
      for (const b of await problemsOf('npc', rec)) a.note(b);
      if (x.publish) { const p = await publish('npc', rec.id, a); if (x.place?.map && a.may.publish) p.push(...await publish('map', await idOf('map', x.place.map), a)); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'set_dialogue', title: 'Write a dialogue', idempotent: true,
    description: 'What an NPC of the person’s says when someone talks to it and has no quest to start or finish there: lines, questions, menus, tests, gifts, prices, warps, its shop. Takes the place of the whole dialogue it had; the steps are drawn on the person’s Dialogue board, where they can change them. An NPC of the game’s has a script of the server’s own, which this would take the place of.',
    input: obj({ npc: ref('Whose dialogue'), steps: STEPS, publish: bool('Put it in the game too') }, ['npc', 'steps']),
    async run({ npc, steps, publish: pub }, a) {
      const n = await idOf('npc', npc, a), rec = await open('npc', n), d = await dialogueOf(steps, a), c = compileDialogue(d, n);
      rec.dialogue = d;
      await save(rec);
      if (rec.state?.assets) a.note(`${called('npc', n, nameOf('npc', rec))} is one of the game’s: once published, this dialogue takes the place of what it does now.`);
      a.did(`wrote the dialogue of ${called('npc', n, nameOf('npc', rec))}`).line(`${called('npc', n, nameOf('npc', rec))} says now:`, ...told(d).map((l) => `  ${l}`));
      for (const p of c.problems) a.note(p);
      if (pub) { const p = await publish('npc', n, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'set_shop', title: 'Fill a shop', idempotent: true,
    description: 'What an NPC sells and buys. add: true puts these with what it has (or changes their price); without it the lists given take the place of the old ones. Without a dialogue, talking to the NPC opens the shop; with one, a step has to be open_shop. close: true takes the shop away.',
    input: obj({ npc: ref('Whose shop'), ...SHOP, add: bool('Add to the shop it has'), close: bool('Take the shop away'), publish: bool('Put it in the game too') }, ['npc']),
    async run(x, a) {
      const n = await idOf('npc', x.npc, a), rec = await open('npc', n), name = called('npc', n, nameOf('npc', rec));
      const games = !rec.shop && (await stateOf('npc', n)).assets;   // (what one of the game's sells is on the game server and can't be read here)
      if (games && x.add) wrong(`${name} is one of the game’s. If it has a shop, what it sells is on the game server and can’t be read from here, so adding to it would lose the rest. Without add, the lists given are all it sells from then on. Or give an NPC of the person’s own this shop.`);
      rec.shop = x.close ? null : await shopOf(x, rec.shop, a);
      if (games && !x.close) a.note(`${name} is one of the game’s: once this is published, it sells only this, whatever it sold before.`);
      await save(rec);
      a.did(`${x.close ? 'took away' : 'filled'} the shop of ${name}`).line(x.close ? `${name} has no shop now.` : `${name} sells ${rec.shop.sells.map((r) => `${r.item} at ${r.price}`).join(', ') || 'nothing'}${rec.shop.buys.length ? `, and buys ${rec.shop.buys.map((r) => `${r.item} at ${r.price}`).join(', ')}` : ''}.`);
      for (const b of await problemsOf('npc', rec)) if (/shop/.test(b)) a.note(b);
      if (x.publish) { const p = await publish('npc', n, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'make_quests', title: 'Make quests', idempotent: false,
    description: 'Makes one quest or a whole questline, or changes quests (give their ids): who gives it, what to hunt, bring or whom to see, what is said, the quest log, rewards. In a chain (the default for several) each opens when the one before is done. What isn’t given is filled in sensibly. Items and monsters of the person’s own have to be made first (make_item, make_monster).',
    input: obj({ npc: ref('Who gives them and takes them back, unless a quest says otherwise'), quests: arr(QUEST, 'The quests, in order', { minItems: 1, maxItems: 40 }), chain: bool('Each needs the one before (true when left out, for several)'), publish: bool('Put them in the game too') }, ['quests']),
    async run(x, a) {
      const list = await makeQuests(x, a), out = [];
      a.did(`${x.quests.some((q) => q.id === undefined) ? 'made' : 'changed'} ${list.length === 1 ? called('quest', list[0].id, list[0].name) : `${list.length} quests: ${list.map((q) => q.name).join(', ')}`}`).line(...list.map((q) => `Quest ${q.id} “${q.name}”, from NPC ${q.giver}: a draft.`));
      for (const q of list) for (const b of await problemsOf('quest', await open('quest', q.id))) a.note(`Quest ${q.id}: ${b}`);
      if (x.publish) { for (const q of list) out.push(...await publish('quest', q.id, a)); if (out.length) a.line(`Published: ${out.join(', ')}. ${RESTART}`); }
    },
  },
];
void api; void within;
