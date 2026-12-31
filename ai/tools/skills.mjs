/** Classes and skills. */
import { iconsFrom, letterIcon } from '../../src/editor/effects.js';
import { CLASS_KINDS, TYPES, STATUSES, ELEMENTS, ACTIONS, FIELDS, WEAPONS, AMMO, MOVE_AFTER, MOST_LEVELS, newSkill, spread, endsOf, topOf, fieldsFor, canReach, needsReach, reachFor, describe, numbered } from '../../src/editor/made.js';
import { api, str, int, num, bool, one, arr, obj, ref, wrong, isObj, idOf, jobOf, open, save, called, nameOf, numberFor, find, slug, jobLines, RESTART } from '../kit.mjs';
import { GAME_WEARERS, NOBODY } from '../../src/editor/wearrule.js';
import { SOURCE, RECOLOUR, make, keep, recoloured } from '../pics.mjs';
import { ANIMATION, animation, kept } from './art.mjs';
import { pictureOf, strip } from '../draw.mjs';
import { publish, problemsOf } from './general.mjs';

const HUES = [210, 0, 130, 280, 35, 175, 320, 95], LEVELS = [10, 30, 70, 120], folderOf = (n) => slug(n, 30).replace(/_/g, ' ');
async function icons(canvas, kind, name, origin, w = 32, h = 32) { const out = {}; for (const [k, c] of Object.entries(iconsFrom(canvas, w, h))) if (kind === 'skill' || k === 'icon') out[k] = { origin: [...origin], z: 0, ...(await keep(c, kind, `${slug(name, 22)}_${k}`, { folder: folderOf(name) })).node }; return out; }
/** One of the game's skills by number or name, with its looks. */
async function gameSkill(v, a) { const s = String(v).trim(); let id = /^\d+$/.test(s) ? Number(s) : null; if (id === null) { const l = await api(`/game-skills?q=${encodeURIComponent(s)}`), hit = l.find((x) => x.name.toLowerCase() === s.toLowerCase()) || (l.length === 1 ? l[0] : null); if (!hit) wrong(l.length ? `No skill of the game’s is called “${s}” exactly: ${l.slice(0, 15).map((x) => `${x.id} ${x.name} (${x.book})`).join(', ')}.` : `The game has no skill called “${s}”.`); if (l.filter((x) => x.name.toLowerCase() === s.toLowerCase()).length > 1) a.note(`Several of the game’s skills are called “${s}”; ${hit.id} was taken.`); id = hit.id; } return { id, ...(await api(`/game-skills/${id}`)) }; }
const PAIR = { type: 'array', items: { type: 'number' }, minItems: 1, maxItems: 2, description: '[at level 1, at the highest level], or one number for all' };
const VALUES = obj(Object.fromEntries(Object.entries(FIELDS).map(([k, [n, types, hint]]) => [k, { ...PAIR, description: `${n}${hint ? `: ${hint}` : ''} (${types.join(', ')})` }])), [], 'What it has at each level: each value goes evenly from the first number to the second. Each kind has values of its own (in brackets)');
const LOOK_AT = ['effect', 'effect0', 'ball', 'hit', 'affected'];

export default [
  {
    name: 'make_skill', title: 'Make a skill', idempotent: false,
    description: 'Makes a skill for any job, the person’s own or the game’s, or changes one of the person’s (give its id): what it does, its levels, icon, animations and sound. The quickest way to one that looks good is looks_like, a skill of the game’s, in other colours (recolour); or give each animation yourself: a picture with a motion, a sheet, a GIF. To change one of the game’s own skills use edit with kind gskill.',
    input: obj({
      id: int('The skill to change. Left out: a new one', { minimum: 1, maximum: 499 }), name: str('Its name'), description: str('What it says it does'), jobs: arr(str(), 'Who has it: jobs by number or name'), kind: one(Object.keys(TYPES), Object.entries(TYPES).map(([k, t]) => `${k}: ${t.hint}`).join(' ')), shape: str(`How it hits: ${Object.entries(TYPES).filter(([, t]) => t.shapes).map(([k, t]) => `for ${k}, ${Object.entries(t.shapes).filter(([s]) => s).map(([s, [n]]) => `${s} (${n.toLowerCase()})`).join(', ')}`).join('; ')}; left out: the plain kind`),
      levels: int('How many levels (20)', { minimum: 1, maximum: MOST_LEVELS }), values: VALUES, reach: obj({ front: PAIR, back: PAIR, up: PAIR, down: PAIR }, [], 'How far it reaches from the feet, in pixels, for one that hits an area'),
      status: one(Object.keys(STATUSES).filter(Boolean), 'What it does to monsters (how often: values.prop; how long: values.time)'), element: one(['fire', 'ice', 'lightning', 'poison', 'holy', 'none']), pose: one(Object.keys(ACTIONS), 'How the character moves'), weapons: arr(str(), `Only with these weapons (any when left out): ${Object.values(WEAPONS).map((w) => w.toLowerCase()).join(', ')}`),
      uses: arr(one(Object.keys(AMMO)), 'It uses these up, whatever the weapon'), takes: int('How many of them each time', { minimum: 1 }), throws: bool('What it uses up is seen flying'), needs: arr(obj({ skill: ref('Which skill of the person’s'), level: int(undefined, { minimum: 1 }) }, ['skill', 'level']), 'Skills to learn first'),
      icon: SOURCE, looks_like: ref('A skill of the game’s it looks and sounds like'), recolour: RECOLOUR, looks: obj({ effect: ANIMATION, effect0: ANIMATION, ball: ANIMATION, hit: ANIMATION, affected: ANIMATION }, [], 'Its animations, drawn facing left: effect on whoever casts it, effect0 a second layer, ball what flies, hit on each monster, affected on everyone a buff reaches'),
      sound: obj({ use: str('"Skill/1121008/Use", or "BgmCustom/name"'), hit: str() }), hold_ms: int('How long the character stands still'), hit_ms: int('When it hits, from the cast'), again_ms: int('How soon it can be cast again'), move_after: one(Object.keys(MOVE_AFTER), 'The character can move before the motion is over'), publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('skill', x.id).catch(() => null);
      const fresh = !rec, jobs = [];
      for (const j of x.jobs || []) jobs.push(await jobOf(j));
      if (fresh) { if (!x.name) wrong('Give it a name.'); if (!jobs.length) wrong('Say who has it: jobs.'); rec = { id: await numberFor('skill', x.id), kind: 'skill', tree: newSkill(x.kind || 'attack', jobs), words: { name: x.name, desc: x.description || '' } }; }
      const t = rec.tree, own = (t.own ??= {}), name = x.name || nameOf('skill', rec), folder = folderOf(name);
      if (!fresh && x.kind && x.kind !== own.type) { const n = newSkill(x.kind, []); t.own = { ...n.own, ...(own.sound ? { sound: own.sound } : {}) }; t.level = n.level; if (n.action) t.action = n.action; else delete t.action; }
      const o = t.own, type = o.type;
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.description !== undefined) rec.words = { ...rec.words, desc: x.description };
      if (x.jobs) (t.info ??= {}).jobs = numbered(jobs);
      if (x.needs) { const l = []; for (const n of x.needs) l.push({ skill: await idOf('skill', n.skill, a), level: n.level }); (t.info ??= {}).needs = numbered(l); }
      if (x.shape !== undefined) { if (x.shape && !TYPES[type].shapes?.[x.shape]) wrong(`The kind ${type} has no shape ${x.shape}. It has: ${Object.keys(TYPES[type].shapes || {}).filter(Boolean).join(', ') || 'none'}.`); if (x.shape) o.shape = x.shape; else delete o.shape; }
      // its levels
      const n = x.levels || topOf(t) || 20, ends = endsOf(t), can = fieldsFor(type), two = (v) => (v.length < 2 ? [v[0], v[0]] : v);
      // (a buff that says what it raises raises nothing else)
      if (fresh && ['buff', 'passive'].includes(type) && Object.keys(x.values || {}).some((k) => !['mpCon', 'time', 'cooltime', 'hpCon', 'moneyCon'].includes(k))) for (const k of Object.keys(ends)) if (!['mpCon', 'time', 'lt', 'rb'].includes(k)) delete ends[k];
      for (const [k, v] of Object.entries(x.values || {})) { if (!can.includes(k)) wrong(`The kind ${type} has no ${k}. It has: ${can.join(', ')}.`); ends[k] = two(v); }
      if (needsReach(type, o.shape || '') && !ends.lt) Object.assign(ends, reachFor(type));
      if (x.reach) { if (!canReach(type)) wrong(`The kind ${type} reaches nothing.`); const was = ends.lt ? ends : { ...ends, ...reachFor(type) }, r = (v, d) => (v ? two(v) : d), f = r(x.reach.front, was.lt.map((p) => -p[0])), u = r(x.reach.up, was.lt.map((p) => -p[1])), b = r(x.reach.back, was.rb.map((p) => p[0])), w = r(x.reach.down, was.rb.map((p) => p[1])); ends.lt = [0, 1].map((i) => [-f[i], -u[i]]); ends.rb = [0, 1].map((i) => [b[i], w[i]]); }
      t.level = spread(ends, n);
      if (x.status) { o.status = x.status; for (let i = 1; i <= n; i++) { t.level[i].time ??= 3; t.level[i].prop ??= 60; } }
      if (x.element) { const e = Object.keys(ELEMENTS).find((k) => ELEMENTS[k].toLowerCase() === x.element); if (e) t.elemAttr = e; else delete t.elemAttr; }
      if (x.pose) t.action = { 0: x.pose };
      if (x.weapons) { const l = x.weapons.map((w) => (WEAPONS[w] ? w : Object.keys(WEAPONS).find((k) => WEAPONS[k].toLowerCase() === w.toLowerCase())) || wrong(`There is no weapon “${w}”. There is: ${Object.values(WEAPONS).join(', ')}.`)); if (l.length) o.weapon = l.join(','); else delete o.weapon; }
      if (x.uses) { if (x.uses.length) { o.uses = x.uses.join(','); delete o.noAmmo; } else delete o.uses; }
      if (x.takes) o.takes = x.takes; if (x.throws !== undefined) { if (x.throws) o.throws = 1; else delete o.throws; }
      for (const [k, v] of [['poseTime', x.hold_ms], ['hitTime', x.hit_ms], ['castAgain', x.again_ms], ['moveAfter', x.move_after]]) if (v !== undefined) t[k] = v;
      // how it looks and sounds
      let iconFrom = null;
      if (x.looks_like) {
        const g = await gameSkill(x.looks_like, a), seen = new Map(), tint = async (v) => { for (const q of Object.values(v)) if (isObj(q)) { if (q._canvas) { if (!seen.has(q._canvas)) { const c = await pictureOf(q, 'Skill'); seen.set(q._canvas, c ? (await keep(recoloured(c, x.recolour), 'skill', `${slug(name, 24)}_g${seen.size}`, { folder })).node._canvas : q._canvas); } q._canvas = seen.get(q._canvas); } else await tint(q); } };
        for (const k of TYPES[type].looks) { if (g.looks[k]) { t[k] = structuredClone(g.looks[k]); if (x.recolour) await tint({ [k]: t[k] }); } else delete t[k]; }
        if (g.sounds.length) o.sound = Object.fromEntries(g.sounds.map((s) => [s.toLowerCase(), `Skill/${String(g.id).padStart(7, '0')}/${s}`]));
        if (g.looks.action && !x.pose && TYPES[type].action) t.action = g.looks.action;
        if (g.looks.icon) { iconFrom = await pictureOf(g.looks.icon, 'Skill'); if (iconFrom && x.recolour) iconFrom = recoloured(iconFrom, x.recolour); }
        a.line(`It looks like ${g.name} (${g.id}): ${TYPES[type].looks.filter((k) => t[k]).join(', ') || 'nothing of it fits this kind'}.`);
      } else if (x.recolour) wrong('recolour goes with looks_like. For the skill as it is, use set_picture.');
      for (const [k, an] of Object.entries(x.looks || {})) { if (!TYPES[type].looks.includes(k)) wrong(`The kind ${type} has no ${k}. It has: ${TYPES[type].looks.join(', ') || 'none'}.`); t[k] = await kept(await animation(an, k, 'skill', a), 'skill', `${slug(name, 22)}_${k}`, folder); }
      if (x.sound) o.sound = { ...o.sound, ...x.sound };
      if (x.icon || fresh) Object.assign(t, await icons(x.icon ? await make(x.icon, { kind: 'skill', answer: a }) : iconFrom || letterIcon(name, HUES[rec.id % HUES.length]), 'skill', name, [0, 32]));
      await save(rec);
      const say = called('skill', rec.id, name), icon = await pictureOf(t.icon, 'Skill');
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft, for ${Object.values(t.info.jobs).join(', ')}.`, `Level 1: ${describe(t, 1)}`, `Level ${topOf(t)}: ${describe(t, topOf(t))}`);
      if (icon) a.show(strip([{ canvas: icon, origin: [0, 0] }], { ground: false }), 'Its icon:');
      for (const k of LOOK_AT) if (t[k]) { const l = []; for (const f of Object.values(t[k]).filter((v) => v?._canvas).slice(0, 8)) { const c = await pictureOf(f, 'Skill'); if (c) l.push({ canvas: c, origin: f.origin || [0, 0] }); } if (l.length) a.show(strip(l), `${k}:`); }
      for (const b of await problemsOf('skill', rec)) a.note(b);
      if (x.publish) { const p = await publish('skill', rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'make_class', title: 'Make a class', idempotent: false,
    description: 'Makes a class with its jobs from the 1st to the 4th, or changes one (give its id): names, levels, icon, more branches, and the questline that makes a player each job (quests made with make_quests, in order: finishing the last one makes them the job). What it fights as can’t be changed later. Give it skills with make_skill, by its jobs’ names. Without a questline nobody can become it.',
    input: obj({
      id: int('The class to change, by its number'), name: str('What the class is called'), description: str(), fights_as: one(Object.values(CLASS_KINDS).map((k) => k.toLowerCase()), 'Its HP and MP, its stat, and the gear it can wear'), icon: SOURCE,
      wears: arr(one(['beginner', 'warrior', 'magician', 'bowman', 'thief', 'pirate']), 'Whose equips it can wear, besides those for everyone (left out: beginners’ and those of what it fights as)'),
      jobs: arr(obj({ tier: int('1 to 4', { minimum: 1, maximum: 4 }), branch: int('Which branch (1), for tiers 2 to 4', { minimum: 1, maximum: 9 }), name: str(), level: int('The level it takes (10, 30, 70, 120; a magician’s 1st 8)', { minimum: 1, maximum: 250 }), quests: arr(str(), 'Its questline, in order: quests by number or name'), remove: bool('Take this job out') }, ['tier']), 'Its jobs. A new class has all four of one branch, named after it, unless said otherwise'), publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('job', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh) {
        if (!x.name || !x.fights_as) wrong('Give it a name, and what it fights as.');
        const kind = Number(Object.keys(CLASS_KINDS).find((k) => CLASS_KINDS[k].toLowerCase() === x.fights_as)), id = (await api(`/free/job?from=${kind}`)).id;
        rec = { id, kind: 'job', tree: { info: {}, jobs: Object.fromEntries([0, 10, 11, 12].map((o, i) => [o, { name: i ? `${x.name} ${['', 'II', 'III', 'IV'][i]}` : x.name, level: i === 0 && kind === 2 ? 8 : LEVELS[i], quests: {} }])) }, words: { name: x.name, desc: x.description || '' } };
      } else if (x.fights_as) a.note('What a class fights as is part of its number and can’t be changed.');
      const t = rec.tree;
      if (x.wears) t.wears = x.wears.reduce((n, w) => n | Number(Object.keys(GAME_WEARERS).find((b) => GAME_WEARERS[b].toLowerCase() === w)), 0) || NOBODY;
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.description !== undefined) rec.words = { ...rec.words, desc: x.description };
      for (const j of x.jobs || []) { const off = j.tier === 1 ? 0 : (j.branch || 1) * 10 + j.tier - 2; if (j.remove) { delete t.jobs[off]; continue; } const w = (t.jobs[off] ??= { name: `${nameOf('job', rec)} ${['', 'I', 'II', 'III', 'IV'][j.tier]}`, level: LEVELS[j.tier - 1], quests: {} }); if (j.name) w.name = j.name; if (j.level) w.level = j.level; if (j.quests) { const l = []; for (const q of j.quests) l.push(await idOf('quest', q, a)); w.quests = numbered(l); } }
      if (x.icon || fresh) t.info = { ...t.info, ...(await icons(x.icon ? await make(x.icon, { kind: 'job', answer: a }) : letterIcon(nameOf('job', rec), HUES[(rec.id / 100) % HUES.length]), 'job', nameOf('job', rec), [-4, 30], 26, 30)) };
      await save(rec);
      const say = called('job', rec.id, nameOf('job', rec)), has = (await find('skill', '')).length;
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft. Its jobs:`, ...jobLines(rec.id, t));
      if (!has) a.note('It has no skills yet: make_skill, with its jobs’ names.');
      const bad = await problemsOf('job', rec);
      for (const b of bad) a.note(b);
      if (bad.some((b) => /has no quests/.test(b))) a.note('Make the quests with make_quests, then give them to the jobs here (jobs, quests).');
      if (x.publish) { const p = await publish('job', rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
];
void num;
