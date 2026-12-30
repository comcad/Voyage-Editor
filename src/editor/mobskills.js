/**
 * Monsters' skills: what one can do, how it is numbered, and what publishing makes of it. Used by the editor's server as
 * it writes the customs folder, and by the page.
 *
 *   The game keeps every skill a monster can use in one file, Skill/MobSkill.img: by what it does (120 is Seal), then by
 *   level. A monster names both, and the game server and the game look it up there. Here one skill (kind "mobskill") is
 *   one of those levels, and its number says both: what it does x 1000 + its level (120003 is the game's third Seal).
 *   The game's own have the low levels; those of yours have 177 to 255, which it leaves free (and more than 255 can't be
 *   sent to players).
 *     tree: as the file has it: { mpCon, interval, time, hp, prop, x, y, lt, rb, count, limit, summonEffect, 0: a monster
 *             it calls, 1: ..., and its pictures: effect, affected, mob, tile }, and also: { 0: { skill, level }, ... },
 *             other skills it does with it, each by its own chance and reach
 *     words: { name, desc }: only for the editor, as players never see a monster skill's name
 */
export const MOBSKILL_FILE = 'Skill/MobSkill.img';
export const OWN_LEVELS = [177, 255], MOST_SUMMONS = 20, MOST_ALSO = 5;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const numbers = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);

/** What a skill's number says: { type (what it does), level }. */
export const partsOfSkill = (id) => ({ type: Math.floor(id / 1000), level: id % 1000 });
export const skillId = (type, level) => Number(type) * 1000 + Number(level);
/** Whether a number is one of those kept for skills of yours. */
export const isOwnSkill = (id) => EFFECTS[Math.floor(id / 1000)] !== undefined && id % 1000 >= OWN_LEVELS[0] && id % 1000 <= OWN_LEVELS[1];
/** Whether a number can be a monster skill's at all. */
export const isSkillId = (id) => Number.isInteger(id) && EFFECTS[Math.floor(id / 1000)] !== undefined && id % 1000 >= 1 && id % 1000 <= 255;
/** The numbers skills of yours that do `type` can have. */
export const ownSkillNumbers = (type) => Array.from({ length: OWN_LEVELS[1] - OWN_LEVELS[0] + 1 }, (_, i) => skillId(type, OWN_LEVELS[0] + i));

export const GROUPS = { curse: 'Curses players', self: 'Makes itself stronger', near: 'Helps the monsters around it', guard: 'Protects itself', call: 'Calls other monsters', flat: 'Changes its own stats (Monster Carnival)' };
const PERCENT = 'In percent of what it is without the skill: 150 is half as much again.';
const TAKES = 'In percent of the damage it would take: 70 is 30% less.';
/**
 * What a skill can do, by its number: name, group, hint; values: its own ones ({ key: [label, title, least, most] });
 * looks: the pictures the game shows; start: what a new one has; box: it needs a reach; idle: the game server does
 * nothing with it, so none can be made. aims: who it is for ('self', 'mobs', 'players', 'ground', 'call').
 */
const T = (name, group, aims, hint, values, start, more = {}) => ({ name, group, aims, hint, values, start, looks: { players: ['effect', 'affected'], self: ['effect', 'mob'], mobs: ['effect', 'mob'], ground: ['effect', 'tile'], call: ['effect'] }[aims], ...more });
const TIME = ['Lasts (seconds)', 'How long it goes on for.', 1, 3600], AROUND = { lt: [-300, -200], rb: [300, 200] };
const X = (label, title, lo, hi) => [label, title, lo, hi];
const curse = (name, hint, values = {}, start = {}, more = {}) => T(name, 'curse', 'players', hint, { time: TIME, ...values }, { mpCon: 5, interval: 20, hp: 100, prop: 80, time: 10, lt: [-300, -150], rb: [300, 100], ...start }, { box: true, ...more });
/** Where Seduce has a player go. */
const WAYS = { 1: 'walk left', 2: 'jump along to the right', 3: 'jump on the spot', 4: 'drop down through floors', 6: 'jump along to the left' };
export const EFFECTS = {
  120: curse('Seal', 'Players it reaches can’t use skills.'),
  121: curse('Darkness', 'Players it reaches miss more.'),
  122: curse('Weakness', 'Players it reaches can’t jump.'),
  123: curse('Stun', 'Players it reaches can’t move or do anything.', {}, { time: 3 }),
  124: curse('Curse', 'Players it reaches get less EXP.', {}, { time: 30 }),
  125: curse('Poison', 'Players it reaches lose HP again and again.', { x: X('HP lost each time', 'How much HP each bite takes.', 1, 30000) }, { x: 50 }),
  126: curse('Slow', 'Players it reaches walk slower.', { x: X('Speed left (%)', 'In percent of their own: 50 is half as fast.', 1, 100) }, { x: 50 }),
  127: curse('Dispel', 'Takes away the buffs of players it reaches.', { time: undefined }, { time: undefined }),
  128: curse('Seduce', 'Players it reaches walk where it wants.', { x: ['Which way', 'Where a seduced player goes.', 1, 7, WAYS], count: X('How many players', 'At most this many of those it reaches.', 1, 30) }, { x: 1, count: 2, time: 5 }),
  132: curse('Reversed keys', 'Left and right change places for players it reaches.', {}, { x: 1 }),
  133: curse('Undead', 'Potions and Heal give players it reaches half as much HP.', {}, { x: 50 }),
  129: curse('Banish', 'Sends players it reaches to another map: the one the monster’s own ban setting names.', { time: undefined }, { time: undefined }),
  131: T('Poison cloud', 'curse', 'ground', 'Leaves a cloud on the ground that hurts who stands in it, once a second.', { x: X('HP lost each second', 'What a player loses for every second they stand in it.', 1, 30000), time: TIME }, { mpCon: 5, interval: 60, hp: 100, prop: 80, x: 100, time: 10, lt: [-150, -160], rb: [150, 40] }, { box: true }),
  100: T('Attack up', 'self', 'self', 'Its attacks hurt more for a while.', { x: X('Attack (%)', PERCENT, 101, 1000), time: TIME }, { mpCon: 5, interval: 40, hp: 100, prop: 100, x: 130, time: 30 }),
  101: T('Magic attack up', 'self', 'self', 'Its magic hurts more for a while.', { x: X('Magic attack (%)', PERCENT, 101, 1000), time: TIME }, { mpCon: 5, interval: 40, hp: 100, prop: 100, x: 130, time: 30 }),
  102: T('Defense up', 'self', 'self', 'Weapons hurt it less for a while.', { x: X('Damage it takes (%)', TAKES, 1, 99), time: TIME }, { mpCon: 5, interval: 40, hp: 100, prop: 100, x: 70, time: 30 }),
  103: T('Magic defense up', 'self', 'self', 'Magic hurts it less for a while.', { x: X('Damage it takes (%)', TAKES, 1, 99), time: TIME }, { mpCon: 5, interval: 40, hp: 100, prop: 100, x: 70, time: 30 }),
  110: T('Attack up, all around', 'near', 'mobs', 'Its attacks and those of the monsters around it hurt more for a while.', { x: X('Attack (%)', PERCENT, 101, 1000), time: TIME }, { mpCon: 5, interval: 30, hp: 100, prop: 100, x: 130, time: 30, ...AROUND }, { box: true }),
  111: T('Magic attack up, all around', 'near', 'mobs', 'Its magic and that of the monsters around it hurts more for a while.', { x: X('Magic attack (%)', PERCENT, 101, 1000), time: TIME }, { mpCon: 5, interval: 30, hp: 100, prop: 100, x: 130, time: 30, ...AROUND }, { box: true }),
  112: T('Defense up, all around', 'near', 'mobs', 'Weapons hurt it and the monsters around it less for a while.', { x: X('Damage they take (%)', TAKES, 1, 99), time: TIME }, { mpCon: 5, interval: 30, hp: 100, prop: 100, x: 70, time: 30, ...AROUND }, { box: true }),
  113: T('Magic defense up, all around', 'near', 'mobs', 'Magic hurts it and the monsters around it less for a while.', { x: X('Damage they take (%)', TAKES, 1, 99), time: TIME }, { mpCon: 5, interval: 30, hp: 100, prop: 100, x: 70, time: 30, ...AROUND }, { box: true }),
  114: T('Heal', 'near', 'mobs', 'Gives itself and the monsters around it HP back.', { x: X('HP it gives', 'About this much: each time from just under it to twice as much.', 1, 2000000000), y: X('MP it gives', 'As much for each of them.', 0, 2000000000) }, { mpCon: 10, interval: 20, hp: 70, prop: 100, x: 1000, y: 100, lt: [-400, -350], rb: [400, 250] }, { box: true, looks: ['effect'] }),
  115: T('Haste', 'near', 'mobs', 'The game server does nothing with this one.', {}, {}, { idle: true }),
  134: curse('No potions', 'The game server does nothing with this one.', {}, {}, { idle: true }), 135: curse('No motions', 'The game server does nothing with this one.', {}, {}, { idle: true }), 136: curse('Fear', 'The game server does nothing with this one.', {}, {}, { idle: true }),
  140: T('Weapons do nothing', 'guard', 'self', 'Weapon attacks don’t hurt it for a while.', { time: TIME }, { mpCon: 5, interval: 60, hp: 50, prop: 100, x: 1, time: 10 }),
  141: T('Magic does nothing', 'guard', 'self', 'Magic doesn’t hurt it for a while.', { time: TIME }, { mpCon: 5, interval: 60, hp: 50, prop: 100, x: 1, time: 10 }),
  142: T('Hard skin', 'guard', 'self', 'The game server does nothing with this one.', {}, {}, { idle: true }),
  143: T('Weapon damage comes back', 'guard', 'self', 'Weapon attacks hurt who does them instead of it.', { x: X('Damage they get', 'How much each blow costs the player.', 1, 99999), time: TIME }, { mpCon: 5, interval: 60, hp: 50, prop: 100, x: 1000, y: 1000, time: 10 }),
  144: T('Magic damage comes back', 'guard', 'self', 'Magic attacks hurt who does them instead of it.', { x: X('Damage they get', 'How much each blow costs the player.', 1, 99999), time: TIME }, { mpCon: 5, interval: 60, hp: 50, prop: 100, x: 1000, y: 1000, time: 10 }),
  145: T('All damage comes back', 'guard', 'self', 'Every attack hurts who does it instead of it.', { x: X('Damage they get', 'How much each blow costs the player.', 1, 99999), time: TIME }, { mpCon: 5, interval: 60, hp: 50, prop: 100, x: 1000, y: 1000, time: 10 }),
  ...Object.fromEntries([[150, 'Weapon attack'], [151, 'Magic attack'], [152, 'Weapon defense'], [153, 'Magic defense'], [154, 'Accuracy'], [155, 'Avoidability'], [156, 'Speed']].map(([k, n]) => [k, T(`${n}, added`, 'flat', 'self', `Adds to its ${n.toLowerCase()} for a while, as the guardians of Monster Carnival do.`, { x: X('Added', 'This many points.', 1, 30000), time: TIME }, { mpCon: 5, interval: 60, hp: 100, prop: 100, x: 40, time: 60 })])),
  157: T('Its skills sealed', 'flat', 'self', 'It can’t use its skills for a while: the game puts this on monsters itself.', {}, {}, { idle: true }),
  200: T('Call monsters', 'call', 'call', 'Other monsters appear around it.', { limit: X('Most at once', 'No more are called while this many of them are still there.', 1, 60) }, { interval: 45, hp: 70, prop: 100, limit: 3, summonEffect: 1 }),
};
/** The values any of them has: when it is used. */
export const WHEN = {
  interval: ['Again after (seconds)', 'How long until the monster can use it again.', 1, 3600], mpCon: ['MP it takes', 'A monster without that much MP doesn’t use it.', 0, 100000],
  hp: ['From this HP down (%)', 'Only once the monster has this much of its HP left, or less. 100: always.', 1, 100], prop: ['Works (%)', 'How often it does something when it is used.', 1, 100],
};
/** The ways monsters it calls can appear (Effect/Summon.img), from 0 (no effect). */
export const ARRIVALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 25, 26, 27, 28, 29];
export const LOOKS = {
  effect: ['On the monster, as it is used', 'Plays once over the monster. Its point is at the monster’s feet. Draw it facing left: it is mirrored when the monster faces right.'],
  mob: ['On the monster, while it lasts', 'Loops over the head of every monster that has it. Its point is just above the head.'],
  affected: ['On a cursed player, while it lasts', 'Loops over every player that has it. Its point is at their feet, or above their head (see below).'],
  tile: ['The cloud', 'Loops all over the ground it covers. One picture is about 70 pixels wide: many are laid over each other.'],
};
export const canMake = (type) => !!EFFECTS[type] && !EFFECTS[type].idle;
export const skillTypes = () => Object.keys(EFFECTS).map(Number).filter(canMake);
/** What the game's own ones are called here: the game has no names for them. */
export const gameSkillName = (id) => { const { type, level } = partsOfSkill(id); return EFFECTS[type] ? `${EFFECTS[type].name} ${level}` : ''; };
/** Whether a monster's blow can give it to who is hit. */
export const isCurse = (type) => EFFECTS[type]?.aims === 'players' && !EFFECTS[type].idle;

/** The animations of one: [{ path, name }]. A cloud has several (tile/0, tile/1...). */
export function mobSkillLooks(tree) {
  const out = [];
  for (const [k, [name]] of Object.entries(LOOKS)) {
    const g = tree?.[k];
    if (!isObj(g)) continue;
    if (numbers(g).some((f) => isPic(g[f]))) out.push({ path: k, name });
    else for (const s of numbers(g)) if (numbers(g[s]).some((f) => isPic(g[s][f]))) out.push({ path: `${k}/${s}`, name: numbers(g).length > 1 ? `${name}, ${Number(s) + 1}` : name });
  }
  return out;
}
/** Where a kind of pictures is kept: a cloud's in its first of several. */
export const lookPath = (tree, k) => mobSkillLooks(tree).find((l) => l.path.split('/')[0] === k)?.path || (k === 'tile' ? 'tile/0' : k);
/** The monsters it calls, by number, in order. */
export const calledBy = (tree) => numbers(tree).map((k) => num(tree[k])).filter((n) => n > 0);
export function setCalled(tree, list) { for (const k of numbers(tree)) delete tree[k]; list.slice(0, MOST_SUMMONS).forEach((n, i) => { tree[i] = n; }); if (Array.isArray(tree._order)) delete tree._order; }
/** The other skills it does with it: [{ skill, level }]. */
export const alsoOf = (tree) => numbers(tree?.also).map((k) => tree.also[k]).filter((a) => isObj(a) && num(a.skill) > 0);
export function setAlso(tree, list) { if (list.length) tree.also = Object.fromEntries(list.map((a, i) => [String(i), { skill: num(a.skill), level: num(a.level) }])); else delete tree.also; }

const clone = (v) => JSON.parse(JSON.stringify(v));   // (leaves out what is undefined)
export const newMobSkill = (type) => clone(EFFECTS[type].start);
/** A skill that does something else from now on: what it doesn't need goes, what it lacks is as a new one has it. */
export function retypeMobSkill(tree, type) {
  const e = EFFECTS[type], start = newMobSkill(type), keep = new Set([...Object.keys(WHEN), 'also', ...e.looks]);
  for (const k of Object.keys(tree)) if (!keep.has(k) && !(k in start && ['time', 'lt', 'rb'].includes(k))) delete tree[k];
  for (const [k, v] of Object.entries(start)) if (!(k in tree)) tree[k] = v;
  return tree;
}
/** What one does, in a line. */
export function describeMobSkill(id, tree, nameOf = (n) => `monster ${n}`) {
  const { type } = partsOfSkill(id), e = EFFECTS[type], out = [];
  if (!e) return '';
  for (const [k, f] of Object.entries(e.values)) if (f?.[4]) out.push(f[4][tree[k]] || `way ${tree[k]}`); else if (f && tree[k] !== undefined) out.push(`${f[0].replace(/ \((seconds|%)\)$/, '').toLowerCase()} ${tree[k]}${/\(seconds\)/.test(f[0]) ? ' s' : /\(%\)/.test(f[0]) ? '%' : ''}`);
  const calls = calledBy(tree), also = alsoOf(tree);
  if (type === 200) out.unshift(calls.length ? `calls ${calls.slice(0, 4).map(nameOf).join(', ')}${calls.length > 4 ? ` and ${calls.length - 4} more` : ''}` : 'calls nobody yet');
  if (num(tree.prop, 100) < 100) out.push(`works ${num(tree.prop)}% of the time`);
  if (tree.interval) out.push(`every ${tree.interval} s at most`);
  if (num(tree.hp, 100) < 100) out.push(`from ${tree.hp}% HP down`);
  if (also.length) out.push(`and ${also.length} other${also.length > 1 ? 's' : ''} with it`);
  return `${e.name}: ${out.join(', ')}`;
}
/** What is wrong with one ({ id, words, tree }): stop, what keeps it from working; note, what is worth knowing. */
export function mobSkillProblems(rec) {
  const { type } = partsOfSkill(rec.id), e = EFFECTS[type], t = isObj(rec.tree) ? rec.tree : {}, stop = [], note = [], mine = isOwnSkill(rec.id);
  // (what the game's own lack is as the game has it: only worth knowing)
  const lacks = mine ? stop : note;
  if (!e) return { stop: [`There is nothing a monster can do with the number ${type}.`], note };
  if (e.idle) lacks.push(`${e.name}: the game server does nothing with it.`);
  if (mine && !String(rec.words?.name || '').trim()) stop.push('It has no name.');
  for (const [k, f] of Object.entries({ ...WHEN, ...e.values })) {
    if (!f) continue;
    if (t[k] === undefined) { if (k in e.values || k === 'interval') lacks.push(`${f[0]} isn’t set.`); continue; }
    const v = Number(t[k]);
    if (!Number.isFinite(v)) stop.push(`${f[0]} has to be a number.`); else if (mine && (v < f[2] || v > f[3])) stop.push(`${f[0]} goes from ${f[2]} to ${f[3]}.`);
  }
  const box = [t.lt, t.rb].every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(Number(n))));
  if (e.box && !box) lacks.push(e.aims === 'mobs' ? 'It has no reach, so it only works on the monster itself.' : 'It has no reach.');
  else if (box && !(t.lt[0] < t.rb[0] && t.lt[1] < t.rb[1])) stop.push('Its reach is inside out: it needs some width and some height.');
  if (type === 200 && !calledBy(t).length) lacks.push('It calls nobody yet: add a monster.');
  if (alsoOf(t).some((a) => skillId(a.skill, a.level) === rec.id)) stop.push('It can’t do itself as well.');
  if (alsoOf(t).length > MOST_ALSO) stop.push(`It can do ${MOST_ALSO} others with it at most.`);
  if (type === 129) note.push('A monster that uses it needs a ban setting, which says where players are sent.');
  if (mine) for (const k of e.looks) if (!mobSkillLooks(t).some((l) => l.path.split('/')[0] === k)) note.push(`${LOOKS[k][0]}: it has no picture for that, so nothing is seen there.`);
  return { stop, note };
}
/** What is wrong with how one is written, by hand or by an app; null when nothing is. */
export function mobSkillShape(tree) {
  if (!isObj(tree)) return 'It has to be one { ... } with everything in it.';
  for (const k of [...Object.keys(WHEN), 'x', 'y', 'time', 'count', 'limit', 'summonEffect', 'targetMobType', 'elemAttr']) if (tree[k] !== undefined && typeof tree[k] !== 'number' && k !== 'elemAttr') return `${k} has to be a number.`;
  for (const k of ['lt', 'rb']) if (tree[k] !== undefined && !(Array.isArray(tree[k]) && tree[k].length === 2 && tree[k].every((n) => typeof n === 'number'))) return `${k} has to be [across, down], in pixels from the monster’s feet.`;
  for (const k of numbers(tree)) if (typeof tree[k] !== 'number') return `${k}: a monster it calls is a monster’s number.`;
  if (tree.also !== undefined && !(isObj(tree.also) && numbers(tree.also).every((k) => isObj(tree.also[k]) && Number.isInteger(tree.also[k].skill) && Number.isInteger(tree.also[k].level)))) return 'also has to be { 0: { skill: 120, level: 3 }, ... }: other skills, by what they do and their level.';
  for (const k of Object.keys(LOOKS)) if (tree[k] !== undefined && !isObj(tree[k])) return `${k} has to be { 0: a picture, 1: ... }.`;
  return null;
}
/** The game's file with the published skills in it. `skills`: number -> { tree }. */
export function withMobSkills(base, skills) {
  const out = { ...(isObj(base) ? base : {}) };
  for (const [id, { tree }] of skills) {
    const { type, level } = partsOfSkill(id), was = isObj(out[type]) ? out[type] : {}, node = clone(tree);
    out[type] = { ...was, level: { ...(isObj(was.level) ? was.level : {}), [level]: node } };
    if (Array.isArray(was.level?._order) && !was.level._order.map(String).includes(String(level))) out[type].level._order = [...was.level._order, String(level)];
  }
  return out;
}

// ---------------------------------------------------------------- on a monster
/** The skills a monster has: [{ key, s }], s as the monster keeps it: { skill, level, action (the pose), effectAfter }. */
export const skillsOf = (t) => numbers(t.info?.skill).map((k) => ({ key: k, s: t.info.skill[k] })).filter(({ s }) => isObj(s));
export const close = (list) => Object.fromEntries(list.map((s, i) => [String(i), s]));
/** The poses a monster can take as it uses one: skill1, skill2... */
export const castPoses = (t) => Object.keys(t).filter((k) => /^skill\d+$/.test(k) && numbers(t[k]).length).map((k) => Number(k.slice(5))).sort((a, b) => a - b);
/** Makes a pose for using a skill when a monster has none: a copy of its attack or its standing. Whether it did. */
export function giveCastPose(t, ownFrames) {
  if (castPoses(t).length || t.info?.link !== undefined) return false;
  const from = ['attack1', 'stand', 'fly'].find((p) => numbers(t[p]).length);
  if (!from) return false;
  t.skill1 = ownFrames ? ownFrames(t, from) : structuredClone(Object.fromEntries(numbers(t[from]).map((k) => [k, t[from][k]])));
  return true;
}
/** Gives a monster a skill (`rec`: its record, changed), in a pose it has or gets. Whether it got a pose. */
export function giveSkill(rec, id, ownFrames) {
  const t = rec.tree, info = (t.info ??= {}), { type, level } = partsOfSkill(id), used = new Set(skillsOf(t).map(({ s }) => Number(s.action) || 1));
  const made = giveCastPose(t, ownFrames), poses = castPoses(t), action = poses.find((p) => !used.has(p)) || poses[0] || 1;
  info.skill = close([...skillsOf(t).map(({ s }) => s), { skill: type, action, level, effectAfter: 0 }]);
  if (!(Number(info.maxMP) > 0)) info.maxMP = 100;   // (one without MP uses none)
  return made;
}
