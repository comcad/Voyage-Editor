/** What monsters can do: skills of the person's own, and the game's own, changed. */
import { ARRIVALS, EFFECTS, LOOKS, MOST_ALSO, MOST_SUMMONS, WHEN, alsoOf, calledBy, canMake, castPoses, describeMobSkill, giveSkill, isOwnSkill, mobSkillLooks, newMobSkill, partsOfSkill, retypeMobSkill, setAlso, setCalled, skillId, skillTypes, skillsOf } from '../../src/editor/mobskills.js';
import { atPath } from '../../src/editor/made.js';
import { api, str, int, num, bool, one, arr, obj, ref, wrong, isObj, idOf, open, save, called, nameOf, slug, RESTART } from '../kit.mjs';
import { RECOLOUR, keep, recoloured } from '../pics.mjs';
import { ANIMATION, animation, kept } from './art.mjs';
import { pictureOf, strip } from '../draw.mjs';
import { publish, problemsOf } from './general.mjs';

const word = (s) => s.toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
/** What a skill can do, by a word for it: "seal" is 120. */
export const DOES = Object.fromEntries(skillTypes().map((t) => [word(EFFECTS[t].name), t]));
const says = (t) => { const v = Object.entries(EFFECTS[t].values).filter(([, f]) => f).map(([k, f]) => `${k} ${f[0].toLowerCase()}`); return `${word(EFFECTS[t].name)}: ${EFFECTS[t].hint}${v.length ? ` (${v.join(', ')})` : ''}`; };
/** A monster's skill as the tools take it: by its number or name, or by what it does and its level. Gives its number. */
export async function mobSkillOf(s, a) {
  if (s.id !== undefined) return /^\d{6}$/.test(String(s.id)) ? Number(s.id) : idOf('mobskill', s.id, a);
  if (s.skill === undefined || s.level === undefined) wrong('Say which skill: id (its number, as 120003, or its name), or skill and level.');
  return skillId(s.skill, s.level);
}
/** What a skill looks like, a strip for each of its pictures. */
export async function showMobSkill(rec, a) {
  for (const l of mobSkillLooks(rec.tree)) {
    const list = [];
    for (const f of Object.entries(atPath(rec.tree, l.path)).filter(([k, v]) => /^\d+$/.test(k) && v?._canvas).slice(0, 8).map(([, v]) => v)) { const c = await pictureOf(f, 'Skill'); if (c) list.push({ canvas: c, origin: f.origin || [0, 0], delay: f.delay || 100 }); }
    if (list.length) a.show(strip(list), `${l.path} (${l.name.toLowerCase()}):`);
  }
}

export default [
  {
    name: 'make_monster_skill', title: 'Make a monster skill', idempotent: false,
    description: `Makes something monsters can do, or changes one (give its id; one of the game's own changes for every monster that has it): curse players, make itself or those around it stronger, heal, guard itself, call other monsters, leave a cloud that hurts. Give it to monsters in the same call (monsters), or later with make_monster's skills. does: ${skillTypes().map(says).join(' ')} One skill can do others with it (also). Without looks a new one has the game's pictures for what it does.`,
    input: obj({
      id: ref('The skill to change. Left out: a new one'), name: str('What it is called: only the person sees it'), note: str('What it is for, for the person'), does: one(Object.keys(DOES), 'What it does'), like: ref('A monster skill it starts as a copy of'),
      values: obj({ x: num('What x is depends on what it does: see there'), y: num(), time: int('How many seconds it lasts', { minimum: 1 }), count: int('Seduce: how many players at most', { minimum: 1 }) }, [], 'How strong it is'),
      every: int('Seconds before it can be used again', { minimum: 0 }), mp: int('MP it takes', { minimum: 0 }), below_hp: int('Only once the monster has this much of its HP or less, in percent (100: always)', { minimum: 1, maximum: 100 }), chance: int('How often it works, in percent', { minimum: 1, maximum: 100 }),
      reach: obj({ left: int('Pixels to its left'), right: int('Pixels to its right'), up: int('Pixels above its feet'), down: int('Pixels below its feet') }, [], 'How far it reaches, from the monster’s feet'),
      calls: arr(ref('A monster'), `For call_monsters: who it calls, up to ${MOST_SUMMONS}; the same one twice for two`), most: int('For call_monsters: how many of them there can be at once', { minimum: 1 }), arrive: one(ARRIVALS.map(String), 'For call_monsters: how they appear, the game’s way of this number (0: at once)'),
      also: arr(ref('A monster skill'), `Other skills it does at the same moment, up to ${MOST_ALSO} (an empty list: none)`),
      looks: obj({ effect: ANIMATION, mob: ANIMATION, affected: ANIMATION, tile: ANIMATION, more_tiles: arr(ANIMATION, 'More kinds of cloud, mixed with it') }, [], `Its animations. ${Object.entries(LOOKS).map(([k, [n, hint]]) => `${k}: ${n.toLowerCase()}. ${hint}`).join(' ')}`), on_head: bool('affected is at the player’s head, not at the feet'), recolour: RECOLOUR,
      monsters: arr(ref('A monster'), 'Who gets it. One of the game’s own is changed for everybody: a copy of it is safer'), publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      const was = x.id === undefined ? null : await mobSkillOf({ id: x.id }, a), fresh = was === null;
      let rec = fresh ? null : await open('mobskill', was);
      const from = x.like === undefined ? null : await open('mobskill', await mobSkillOf({ id: x.like }, a));
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        const type = x.does ? DOES[x.does] : from ? partsOfSkill(from.id).type : wrong('Say what it does (does), or what it is a copy of (like).');
        if (!canMake(type)) wrong(`The game server does nothing with what ${nameOf('mobskill', from)} does, so there is no making one.`);
        const start = newMobSkill(type), tree = from ? structuredClone(from.tree) : { ...start, ...await api(`/mob-skill-looks/${type}`) };
        if (from) { delete tree._order; if (partsOfSkill(from.id).type !== type) retypeMobSkill(tree, type); for (const [k, v] of Object.entries(start)) tree[k] ??= v; }
        rec = { id: (await api(`/free/mobskill?from=${type}`)).id, kind: 'mobskill', tree, words: { name: x.name, desc: x.note || '' } };
      } else {
        if (x.like !== undefined) wrong('like is for a new one.');
        if (x.does && DOES[x.does] !== partsOfSkill(was).type) wrong(`What one does is in its number (${was} does ${EFFECTS[partsOfSkill(was).type].name.toLowerCase()}), so that stays. Make a new one, and give that to the monsters.`);
      }
      const t = rec.tree, { type } = partsOfSkill(rec.id), e = EFFECTS[type], own = isOwnSkill(rec.id), name = x.name || nameOf('mobskill', rec) || `Monster skill ${rec.id}`, folder = slug(name, 30).replace(/_/g, ' ');
      if (!fresh && own) { if (x.name) rec.words = { ...rec.words, name: x.name }; if (x.note !== undefined) rec.words = { ...rec.words, desc: x.note }; }
      const set = (k, v, f) => { if (v < f[2] || v > f[3]) wrong(`${f[0]} (${k}) goes from ${f[2]} to ${f[3]}.`); t[k] = Math.round(v); };
      for (const [k, v] of Object.entries(x.values || {})) { const f = e.values[k]; if (!f) wrong(`${e.name} has no ${k}. It has: ${Object.keys(e.values).filter((q) => e.values[q]).join(', ') || 'no values of its own'}.`); set(k, v, f); }
      for (const [k, v] of [['interval', x.every], ['mpCon', x.mp], ['hp', x.below_hp], ['prop', x.chance]]) if (v !== undefined) set(k, v, WHEN[k]);
      if (x.reach) { if (!e.box) wrong(`${e.name} is for the monster itself: it reaches nobody.`); const lt = t.lt || [-300, -150], rb = t.rb || [300, 100]; t.lt = [x.reach.left === undefined ? lt[0] : -Math.abs(x.reach.left), x.reach.up === undefined ? lt[1] : -Math.abs(x.reach.up)]; t.rb = [x.reach.right === undefined ? rb[0] : Math.abs(x.reach.right), x.reach.down === undefined ? rb[1] : Math.abs(x.reach.down)]; }
      if (x.calls || x.most !== undefined || x.arrive !== undefined) {
        if (type !== DOES.call_monsters) wrong('calls, most and arrive are for call_monsters. For a skill that does both, make one that calls and name it in also.');
        if (x.calls) { if (x.calls.length > MOST_SUMMONS) wrong(`It calls ${MOST_SUMMONS} at most.`); const l = []; for (const m of x.calls) l.push(await idOf('mob', m, a)); setCalled(t, l); }
        if (x.most !== undefined) set('limit', x.most, e.values.limit); if (x.arrive !== undefined) t.summonEffect = Number(x.arrive);
      }
      if (x.also) { if (x.also.length > MOST_ALSO) wrong(`It does ${MOST_ALSO} others with it at most.`); const l = []; for (const s of x.also) { const n = await mobSkillOf({ id: s }, a); if (n === rec.id) wrong('It can’t do itself as well.'); await open('mobskill', n); if (!canMake(partsOfSkill(n).type)) wrong(`Skill ${n} is one the game server does nothing with.`); const p = partsOfSkill(n); l.push({ skill: p.type, level: p.level }); } setAlso(t, l); }
      // how it looks
      if (x.recolour) { const seen = new Map(); for (const l of mobSkillLooks(t)) for (const f of Object.values(atPath(t, l.path))) if (isObj(f) && f._canvas) { if (!seen.has(f._canvas)) { const c = await pictureOf(f, 'Skill'); seen.set(f._canvas, c ? (await keep(recoloured(c, x.recolour), 'mobskill', `${slug(name, 22)}_c${seen.size}`, { folder })).node : {}); } Object.assign(f, seen.get(f._canvas)); } }
      for (const [k, an] of Object.entries(x.looks || {})) {
        const slot = k === 'more_tiles' ? 'tile' : k;
        if (!e.looks.includes(slot)) wrong(`${e.name} shows no ${slot}. It has: ${e.looks.join(', ')}.`);
        if (k === 'more_tiles') continue;
        const list = await kept(await animation(an, k === 'affected' && x.on_head ? 'feet' : k, 'mobskill', a), 'mobskill', `${slug(name, 22)}_${k}`, folder);
        if (k === 'tile') t.tile = { 0: list }; else t[k] = { ...Object.fromEntries(Object.entries(t[k] || {}).filter(([q]) => !/^\d+$/.test(q) && !['_order', 'icon'].includes(q))), ...list };
      }
      for (const [i, an] of (x.looks?.more_tiles || []).entries()) { const n = Object.keys(t.tile || {}).filter((q) => /^\d+$/.test(q)).length; t.tile = { ...t.tile, [n]: await kept(await animation(an, 'tile', 'mobskill', a), 'mobskill', `${slug(name, 20)}_tile${n}_${i}`, folder) }; }
      if (x.on_head !== undefined && t.affected) t.affected.pos = x.on_head ? 1 : 0;
      await save(rec);
      const say = called('mobskill', rec.id, name), names = new Map();
      for (const m of new Set(calledBy(t))) names.set(m, nameOf('mob', await open('mob', m).catch(() => ({ words: {} }))) || `monster ${m}`);
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft. ${describeMobSkill(rec.id, t, (n) => names.get(n) || `monster ${n}`)}.${alsoOf(t).length ? ` With it: ${alsoOf(t).map((s) => skillId(s.skill, s.level)).join(', ')}.` : ''}`);
      if (type === 129) a.note('Where banished players go is the monster’s: info { "ban": { "banMsg": "...", "banMap": { "0": { "field": 100000000, "portal": "sp" } } } } in make_monster.');
      // who has it
      const given = [];
      for (const m of x.monsters || []) {
        const n = await idOf('mob', m, a), mob = await open('mob', n), p = partsOfSkill(rec.id), mine = nameOf('mob', mob);
        if (mob.tree.info?.link && !castPoses(mob.tree).length) wrong(`${mine || n} has its looks from monster ${mob.tree.info.link} (info/link), so it has no pose for a skill of its own. Make a copy with make_monster (like) and give it to that.`);
        if (skillsOf(mob.tree).some(({ s }) => Number(s.skill) === p.type && Number(s.level) === p.level)) { given.push(n); a.line(`${called('mob', n, mine)} has it already.`); continue; }
        const pose = giveSkill(mob, rec.id);
        await save(mob); given.push(n);
        a.did(`gave ${say} to ${called('mob', n, mine)}`).line(`${called('mob', n, mine)} has it now, in the pose skill${skillsOf(mob.tree).at(-1).s.action}${pose ? ' (it had none, so it got a copy of another: poses in make_monster gives it one of its own)' : ''}.`);
        if (mob.state?.assets) a.note(`${mine} is one of the game’s own: every one of them does it once it is published.`);
      }
      await showMobSkill(rec, a);
      for (const b of await problemsOf('mobskill', rec)) a.note(b);
      if (!given.length && fresh) a.note('No monster has it yet: monsters here, or skills in make_monster.');
      if (x.publish) { const p = await publish('mobskill', rec.id, a); for (const n of given) p.push(...await publish('mob', n, a)); if (p.length) a.line(`Published: ${[...new Set(p)].join(', ')}. ${RESTART}`); }
    },
  },
];
