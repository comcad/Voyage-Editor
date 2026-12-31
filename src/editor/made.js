/**
 * Classes and skills of your own: how they are numbered, what a skill can do, and what publishing makes of them. Used by
 * the editor's server as it writes the customs folder, and by the page.
 *
 *   A class (kind "job") is numbered by its 1st job: T x 1000 + the kind it fights as x 100, T from 4 to 9 (4100 a
 *   warrior's, 4400 a thief's). Its other jobs are that number + 10 for each branch + 0, 1, 2 for the 2nd, 3rd and 4th.
 *     tree: { info: { icon }, jobs: { <what is added to the class's number>: { name, level, quests: { 0: a quest's
 *             number, ... } } } }      (the questline that makes you that job, in order)
 *   A skill (kind "skill") is numbered 1 to 499. It is put in the book of each job it is given to, where its number is the
 *   job's x 10000 + 8000 (500 for a passive) + its own: a range the game's own skills leave free.
 *     tree: { info: { jobs: { 0: a job's number, ... }, needs: { 0: { skill, level } } }, own: what it does (see
 *             TYPES), action, icon..., level: { 1: {...}, ... }, and its pictures: effect, effect0, ball, hit, affected, each its frames }
 *   One of the game's own skills (kind "gskill", by its number) is its part of its job's book as the game keeps it, with
 *   its name and what each level says as its words; own.sound, if it is there, is what it sounds like instead. One of the
 *   game's own jobs (kind "gjob") is { info: { icon }, level, quests }, its name and its skill page's name: the quests are
 *   another way to become it, beside the game's own NPCs.
 */
export const CLASS_KINDS = { 1: 'Warrior', 2: 'Magician', 3: 'Bowman', 4: 'Thief', 5: 'Pirate' };
export const isMadeJob = (n) => Number.isInteger(n) && n >= 4100 && n <= 9599 && Math.floor(n / 100) % 10 >= 1 && Math.floor(n / 100) % 10 <= 5;
export const classOf = (job) => Math.floor(job / 100) * 100;
export const kindOf = (job) => Math.floor(job / 100) % 10;
/** The numbers classes that fight as `kind` can have. */
export const classNumbers = (kind) => [4, 5, 6, 7, 8, 9].map((t) => t * 1000 + kind * 100);
export const MOST_SKILLS = 499, MOST_LEVELS = 30;
/** Which job of its class one is, from what is added to the class's number: 1 to 4, and its branch (0: before any). */
export const tierOf = (off) => (Number(off) === 0 ? 1 : (Number(off) % 10) + 2);
export const branchOf = (off) => Math.floor(Number(off) / 10);
export const TIER = { 1: '1st job', 2: '2nd job', 3: '3rd job', 4: '4th job' };
/** What is added for the job before one; null for the 1st job, which a Beginner becomes. */
export const beforeOf = (off) => (Number(off) === 0 ? null : Number(off) % 10 === 0 ? 0 : Number(off) - 1);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const listed = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b).map((k) => o[k]);
export const numbered = (list) => Object.fromEntries(list.map((v, i) => [String(i), v]));
const whole = (v, d = 0) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : d; };
/** A class's jobs in order: [{ off, id, name, level, quests, tier, branch, from (the job before it, by number) }]. */
export function jobsOf(id, tree) {
  return Object.entries(isObj(tree?.jobs) ? tree.jobs : {}).filter(([k, j]) => /^(0|[1-9][012])$/.test(k) && isObj(j)).sort(([a], [b]) => a - b).map(([k, j]) => {
    const off = Number(k), before = beforeOf(off);
    return { off, id: id + off, name: String(j.name || ''), level: whole(j.level), quests: listed(j.quests).map((q) => whole(q)).filter((q) => q > 0), tier: tierOf(off), branch: branchOf(off), from: before === null ? 0 : id + before };
  });
}

/** The game's own jobs a skill can be given to. */
export const GAME_JOBS = [
  ['Beginners', { 0: 'Beginner', 1000: 'Noblesse', 2000: 'Legend' }],
  ['Warriors', { 100: 'Warrior', 110: 'Fighter', 111: 'Crusader', 112: 'Hero', 120: 'Page', 121: 'White Knight', 122: 'Paladin', 130: 'Spearman', 131: 'Dragon Knight', 132: 'Dark Knight' }],
  ['Magicians', { 200: 'Magician', 210: 'Wizard (Fire, Poison)', 211: 'Mage (Fire, Poison)', 212: 'Arch Mage (Fire, Poison)', 220: 'Wizard (Ice, Lightning)', 221: 'Mage (Ice, Lightning)', 222: 'Arch Mage (Ice, Lightning)', 230: 'Cleric', 231: 'Priest', 232: 'Bishop' }],
  ['Bowmen', { 300: 'Bowman', 310: 'Hunter', 311: 'Ranger', 312: 'Bowmaster', 320: 'Crossbowman', 321: 'Sniper', 322: 'Marksman' }],
  ['Thieves', { 400: 'Thief', 410: 'Assassin', 411: 'Hermit', 412: 'Night Lord', 420: 'Bandit', 421: 'Chief Bandit', 422: 'Shadower' }],
  ['Pirates', { 500: 'Pirate', 510: 'Brawler', 511: 'Marauder', 512: 'Buccaneer', 520: 'Gunslinger', 521: 'Outlaw', 522: 'Corsair' }],
  ['Cygnus Knights', { 1100: 'Dawn Warrior (1st)', 1110: 'Dawn Warrior (2nd)', 1111: 'Dawn Warrior (3rd)', 1200: 'Blaze Wizard (1st)', 1210: 'Blaze Wizard (2nd)', 1211: 'Blaze Wizard (3rd)', 1300: 'Wind Archer (1st)', 1310: 'Wind Archer (2nd)', 1311: 'Wind Archer (3rd)',
    1400: 'Night Walker (1st)', 1410: 'Night Walker (2nd)', 1411: 'Night Walker (3rd)', 1500: 'Thunder Breaker (1st)', 1510: 'Thunder Breaker (2nd)', 1511: 'Thunder Breaker (3rd)' }],
  ['Aran', { 2100: 'Aran (1st)', 2110: 'Aran (2nd)', 2111: 'Aran (3rd)', 2112: 'Aran (4th)' }],
];
const GAME_NAMES = Object.assign({}, ...GAME_JOBS.map(([, jobs]) => jobs));
export const gameJobName = (id) => GAME_NAMES[id] || null;
/** How long a skill can hold its character still for (tree.poseTime, in ms). */
export const POSE_MS = [100, 10000];
/** How soon the same skill can be cast again (tree.castAgain, in ms from its cast). */
export const CAST_MS = [100, 60000];
export const canCastAgain = (type) => type !== 'passive' && type !== 'jump';
/** When a skill can hit at the latest (tree.hitTime, in ms from its cast). */
export const HIT_MS = 10000;
/** When its character can move again before the motion is over (tree.moveAfter); without one, not until it is. */
export const MOVE_AFTER = { cast: 'as soon as it is cast', hit: 'once it hits' };
export const GAME_JOB_IDS = Object.keys(GAME_NAMES).map(Number);
/** The job before one of the game's; null for a beginner. */
export const beforeGame = (id) => (id % 1000 === 0 ? null : id % 100 === 0 ? id - (id % 1000) : id % 10 === 0 ? id - (id % 100) : id - 1);
export const gameTier = (id) => (id % 1000 === 0 ? 0 : id % 100 === 0 ? 1 : (id % 10) + 2);
/** The level the game's own NPCs make one at. */
export const gameLevel = (id) => [0, Math.floor(id / 100) === 2 ? 8 : 10, 30, 70, 120][gameTier(id)];
/** The questlines of the published (or drafted) classes and game jobs: [{ kind, owner, id, name, tier, from, level, quests }]. */
export function linesOf(classes, gameJobs) {
  const out = [];
  for (const [id, c] of classes) for (const j of jobsOf(id, c.tree)) out.push({ kind: 'job', owner: id, ownerName: c.words?.name || `Class ${id}`, id: j.id, name: j.name || TIER[j.tier], tier: j.tier, from: j.from, level: j.level, quests: j.quests });
  for (const [id, g] of gameJobs) if (beforeGame(id) !== null) out.push({ kind: 'gjob', owner: id, ownerName: g.words?.name || gameJobName(id), id, name: g.words?.name || gameJobName(id), tier: gameTier(id), from: beforeGame(id), level: whole(g.tree?.level, gameLevel(id)), quests: gameQuests(g.tree) });
  return out;
}
export const gameQuests = (tree) => listed(tree?.quests).map((q) => whole(q)).filter((q) => q > 0);

// ---------------------------------------------------------------- the game's own skills
export const MOST_GAME_LEVELS = 40;   // (the game's longest has that many)
export const gameBook = (id) => Math.floor(id / 10000);
const GROUPS = { effect: 'On you, as it is cast', ball: 'What flies', hit: 'On each monster it hits', affected: 'On everyone it reaches', prepare: 'Getting ready', keydown: 'While it is held', keydownend: 'Letting go', finish: 'At its end', special: 'Something special',
  summon: 'What it summons', tile: 'On the ground', screen: 'Over the whole screen', mob: 'On a monster, while it lasts', state: 'On you, while it lasts', repeat: 'Again and again', afterimage: 'The weapon’s trail', CharLevel: 'From a level of yours', effect_ship: 'On you, aboard a ship', cDoor: 'The door', mDoor: 'The door in town' };
const isPicture = (v) => isObj(v) && typeof v._canvas === 'string';
/** The animations of one of the game's skills: [{ path ("hit/0"), name }]. */
export function gameLooks(tree) {
  const out = [], skip = new Set(['icon', 'iconMouseOver', 'iconDisabled', 'level', 'action', 'info', 'req', 'own']);
  const walk = (o, path, depth) => {
    if (Object.keys(o).some((k) => /^\d+$/.test(k) && isPicture(o[k]))) { const [top, ...rest] = path, m = /^([A-Za-z_]+?)(\d*)$/.exec(top); out.push({ path: path.join('/'), name: `${GROUPS[top] || GROUPS[m?.[1]] || top}${!GROUPS[top] && m?.[2] ? `, layer ${Number(m[2]) + (m[1] === 'effect' ? 2 : 1)}` : ''}${rest.length && !(rest.length === 1 && rest[0] === '0') ? `: ${rest.join(' ')}` : ''}` }); return; }
    if (depth < 4) for (const [k, v] of Object.entries(o)) if (isObj(v) && !isPicture(v) && !k.startsWith('_')) walk(v, [...path, k], depth + 1);
  };
  for (const [k, v] of Object.entries(isObj(tree) ? tree : {})) if (isObj(v) && !isPicture(v) && !skip.has(k) && !k.startsWith('_')) walk(v, [k], 1);
  return out;
}
export const atPath = (tree, path) => path.split('/').reduce((o, k) => (isObj(o) ? o[k] : undefined), tree);
export function putAt(tree, path, value) { const keys = path.split('/'), last = keys.pop(), o = keys.reduce((n, k) => (n[k] ??= {}), tree); if (value === undefined) delete o[last]; else o[last] = value; }
/** What is wrong with one of the game's skills as it is now, `was` as the game has it. */
export function gameSkillProblems(rec, was = 0) {
  const n = topOf(rec.tree), out = [];
  if (!rec.words?.name?.trim()) out.push('It has no name.');
  if (!n) out.push('It has no levels.');
  if (n < was) out.push(`The game has ${was} levels of it and this has ${n}: someone who has learned more keeps the highest there is.`);
  if (rec.tree.poseTime !== undefined && !(rec.tree.poseTime >= POSE_MS[0] && rec.tree.poseTime <= POSE_MS[1])) out.push(`The character stands still for ${POSE_MS[0]} to ${POSE_MS[1]} ms.`);
  if (rec.tree.castAgain !== undefined && !(rec.tree.castAgain >= CAST_MS[0] && rec.tree.castAgain <= CAST_MS[1])) out.push(`It can be cast again after ${CAST_MS[0]} to ${CAST_MS[1]} ms.`);
  if (rec.tree.hitTime !== undefined && !(rec.tree.hitTime >= 0 && rec.tree.hitTime <= HIT_MS)) out.push(`It hits 0 to ${HIT_MS} ms after it is cast.`);
  if (rec.tree.moveAfter !== undefined && !MOVE_AFTER[rec.tree.moveAfter]) out.push('moveAfter is "cast" or "hit".');
  if (n > MOST_GAME_LEVELS) out.push(`A skill has ${MOST_GAME_LEVELS} levels at most.`);
  for (let i = 1; i <= n; i++) if (rec.tree.level[i].mobCount > 15 || rec.tree.level[i].attackCount > 15) { out.push('It can have 15 targets and 15 hits at most.'); break; }
  return out;
}
/** Puts the changes to the game's own skills and jobs into the files they are in: base(rel) with them, and which files those are. */
function withGame(base, gameSkills, gameJobs) {
  const books = new Map(), strings = {}, sounds = {}, need = (job) => { if (!books.has(job)) books.set(job, structuredClone(base(bookFile(job)) || { info: {}, skill: {} })); return books.get(job); };
  for (const [id, rec] of gameSkills) {
    const b = need(gameBook(id)), at = pad(id, 7), { own, ...node } = structuredClone(rec.tree), n = topOf(rec.tree);
    for (let i = 1; i <= n; i++) if ('hs' in node.level[i] || i > 1) node.level[i].hs = `h${i}`;
    b.skill = isObj(b.skill) ? b.skill : {};
    if (Array.isArray(b.skill._order) && !(at in b.skill)) b.skill._order.push(at);
    b.skill[at] = node;
    strings[at] = Object.fromEntries(Object.entries(rec.words || {}).filter(([k, v]) => v !== '' && !(/^h\d+$/.test(k) && Number(k.slice(1)) > n)));
    for (const [k, name] of [['use', 'Use'], ['hit', 'Hit']]) if (own?.sound?.[k]) (sounds[at] ??= {})[name] = own.sound[k];
  }
  for (const [id, rec] of gameJobs) {
    if (isObj(rec.tree?.info?.icon)) { const b = need(id); b.info = { ...(isObj(b.info) ? b.info : {}), icon: rec.tree.info.icon }; }
    if (rec.words?.bookName) strings[pad(id, 3)] = { bookName: rec.words.bookName };
  }
  const own = new Map([...books].map(([job, tree]) => [bookFile(job), tree]));
  if (Object.keys(strings).length) { const s = base('String/Skill.img') || {}; own.set('String/Skill.img', { ...s, ...Object.fromEntries(Object.entries(strings).map(([k, v]) => [k, k.length < 5 ? { ...s[k], ...v } : v])) }); }
  if (Object.keys(sounds).length) {
    const s = structuredClone(base('Sound/Skill.img') || {});
    for (const [at, list] of Object.entries(sounds)) for (const [name, v] of Object.entries(list)) {
      const m = /^Skill\/(\d+)\/(\w+)$/.exec(v), track = /^BgmCustom\/(.+)$/.exec(v), from = m ? (base('Sound/Skill.img') || {})[m[1]]?.[m[2]] : track ? { _sound: `BgmCustom.img/${track[1]}.mp3` } : null;
      if (from) (s[at] ??= {})[name] = structuredClone(from);
    }
    own.set('Sound/Skill.img', s);
  }
  return { base: (rel) => own.get(rel) || base(rel), files: own };
}
export const isJob = (id) => id in GAME_NAMES || (isMadeJob(id) && /^(0|[1-9][012])$/.test(String(id % 100)));
/** Whether someone of `job` has the book of `book` too: their own jobs so far, and their beginner's. */
export function hasBook(job, book) {
  if (book % 1000 === 0) return (isMadeJob(job) ? 0 : Math.floor(job / 1000) * 1000) === book;
  if (Math.floor(book / 100) !== Math.floor(job / 100)) return false;
  return book % 100 === 0 || (Math.floor(book / 10) === Math.floor(job / 10) && book % 10 <= job % 10);
}

// ---------------------------------------------------------------- what a skill can do
/** The kinds of skill. shapes: how an attack picks what it hits; looks: the pictures it can have; box: it needs a reach. */
export const TYPES = {
  attack: { name: 'Close attack', hint: 'Hits what is in front of you with the weapon in hand.', looks: ['effect', 'effect0', 'hit'], action: 'swingO1',
    shapes: { '': ['In front of you', 'Everything within its reach, the nearest first.'], rush: ['Charge', 'You dash through its reach, pushing what you hit along.'] } },
  shot: { name: 'Shot', hint: 'Something flies out: an arrow, a star, a bullet or a picture of yours.', looks: ['effect', 'effect0', 'ball', 'hit'], action: 'shoot1',
    shapes: { '': ['One target', 'It flies to the nearest monster.'], pierce: ['Through them all', 'It flies on through everything in a line.'], blast: ['Bursts', 'It bursts on the first one, hitting those around it.'], rain: ['Rains down', 'It falls on everything around you, with nothing flying.'] } },
  magic: { name: 'Magic attack', hint: 'Damage from magic attack and INT instead of the weapon.', looks: ['effect', 'effect0', 'ball', 'hit'], action: 'magic1',
    shapes: { '': ['One target', 'It goes to the nearest monster (or a few, by its targets).'], area: ['All around', 'Everything within its reach at once.'], sweep: ['A wave', 'It rolls out over its reach, hitting the near ones first.'] } },
  buff: { name: 'Buff', hint: 'Makes you, or your party, stronger for a while.', looks: ['effect', 'effect0', 'affected'], action: 'alert2' },
  heal: { name: 'Heal', hint: 'Gives HP back to you and your party around you.', looks: ['effect', 'effect0', 'affected'], action: 'alert2' },
  passive: { name: 'Passive', hint: 'Always on once learned: more damage, HP, speed...', looks: [] },
  teleport: { name: 'Teleport', hint: 'Moves you a way along at once, as a magician’s Teleport.', looks: ['effect'] },
  jump: { name: 'Flash jump', hint: 'A second jump in the air, as a thief’s Flash Jump.', looks: ['effect'] },
};
export const LOOKS = {
  effect: ['On you, as it is cast', 'Its point is at your feet. Draw it facing left: it is mirrored when you face right.'], effect0: ['A second layer, as it is cast', 'Plays together with the first, on top of it.'],
  ball: ['What flies', 'Its point is its middle. Draw it flying left: it is turned the way it goes.'], hit: ['On each monster it hits', 'Its point is where the blow lands.'],
  affected: ['On everyone it reaches', 'Plays on you and on each party member it reaches, from their feet.'],
};
export const WEAPONS = { 30: 'One-handed sword', 31: 'One-handed axe', 32: 'One-handed blunt', 33: 'Dagger', 37: 'Wand', 38: 'Staff', 40: 'Two-handed sword', 41: 'Two-handed axe', 42: 'Two-handed blunt', 43: 'Spear', 44: 'Polearm', 45: 'Bow', 46: 'Crossbow', 47: 'Claw', 48: 'Knuckle', 49: 'Gun' };
const SHOOTERS = '45,46,47,49';
/** What an attack can use up, whatever the weapon (own.uses: "star,arrow"): its name, one of it, and how its items' numbers start. */
export const AMMO = { star: ['Throwing stars', 'throwing star', ['207']], bullet: ['Bullets', 'bullet', ['233']], arrow: ['Arrows', 'arrow', ['206']] };
export const ammoKinds = (own) => String(own?.uses || '').split(',').filter((k) => AMMO[k]);
/** The items it can use up when it isn't any of the kind. */
export const namedAmmo = (own) => listed(own?.ammo).map((n) => whole(n)).filter((n) => n > 0);
export const isAmmo = (id, kinds = Object.keys(AMMO)) => kinds.some((k) => AMMO[k][2].some((p) => String(id).length === 7 && String(id).startsWith(p)));
export const STATUSES = { '': 'Nothing', stun: 'Stuns them', freeze: 'Freezes them', poison: 'Poisons them', slow: 'Slows them', seal: 'Seals their skills' };
export const ELEMENTS = { '': 'None', f: 'Fire', i: 'Ice', l: 'Lightning', s: 'Poison', h: 'Holy' };
export const ACTIONS = { swingO1: 'Swing', swingO2: 'Swing 2', swingO3: 'Swing 3', swingT1: 'Two-handed swing', swingT3: 'Two-handed swing, over the head', swingP1: 'Polearm swing', stabO1: 'Stab', stabT1: 'Two-handed stab', brandish1: 'Brandish', savage: 'Savage flurry', assaulter: 'Assault', rush: 'Rush', rush2: 'Rush, shield first', burster1: 'Spear burst', burster2: 'Polearm burst',
  shoot1: 'Shoot a bow', shoot2: 'Shoot a crossbow', avenger: 'Big throw', ninjastorm: 'Ninja storm', handgun: 'Shoot a gun', doublefire: 'Shoot a gun twice', straight: 'Punch', somersault: 'Somersault kick', dragonstrike: 'Ground slam',
  magic1: 'Cast', magic2: 'Cast 2', magic3: 'Cast 3', magic5: 'Cast 5', meteor: 'Big cast', blizzard: 'Big cast 2', genesis: 'Big cast 3', chainlightning: 'Cast forward', sanctuary: 'Hammer from above', alert2: 'Raise a hand', alert3: 'Raise both hands', holyshield: 'Pray', resurrection: 'Pray 2', recovery: 'Gather strength', wave: 'Push forward' };

/**
 * What a level can hold: [name, the types that can have it, hint]. A value goes evenly from what it is at level 1 to
 * what it is at the highest.
 */
const HITS = ['attack', 'shot', 'magic'], ACTIVE = [...HITS, 'buff', 'heal', 'teleport', 'jump'], GIVES = ['buff', 'passive'];
export const FIELDS = {
  damage: ['Damage (%)', ['attack', 'shot'], 'Of a normal hit, for each line.'],
  mad: ['Magic power', ['magic'], 'As the game’s own: Magic Claw goes to 40, Blizzard to 570.'],
  attackCount: ['Hits on each', HITS, 'How many lines of damage each target takes.'],
  mobCount: ['Targets', HITS, 'How many monsters it can hit at once.'],
  mastery: ['Mastery', ['magic', 'passive'], '1 to 10 and up: how even your damage is. 10 is 60%.'],
  prop: ['Chance (%)', HITS, 'How often what it does to them works.'],
  slow: ['Slower by', HITS, 'How much speed it takes (for one that slows).'],
  time: ['Lasts (seconds)', [...HITS, 'buff'], 'How long the buff, or what it does to them, lasts.'],
  hp: ['HP healed (%)', ['heal'], 'Of the most HP of each one healed.'],
  range: ['How far', ['attack', 'shot', 'teleport'], 'In pixels.'],
  mpCon: ['MP it costs', ACTIVE], hpCon: ['HP it costs', ACTIVE], cooltime: ['Cooldown (seconds)', ACTIVE, 'Before it can be used again.'],
  pad: ['Weapon attack', GIVES], pdd: ['Weapon defense', GIVES], mdd: ['Magic defense', GIVES], acc: ['Accuracy', GIVES], eva: ['Avoidability', GIVES], speed: ['Speed', GIVES], jump: ['Jump', GIVES],
  booster: ['Attack speed', ['buff'], '-2 as the game’s Boosters: lower is faster.'], allStat: ['All stats (%)', ['buff'], 'As Maple Warrior.'],
  maxHp: ['Max HP (%)', GIVES], maxMp: ['Max MP (%)', GIVES], critRate: ['Critical chance (%)', GIVES], critDamage: ['Critical damage (%)', GIVES, 'What a critical hit adds.'],
  stance: ['Stance (%)', ['buff'], 'How often a hit doesn’t push you back.'], magicGuard: ['Damage taken from MP (%)', ['buff']], powerGuard: ['Damage sent back (%)', ['buff']], invincible: ['Less damage taken (%)', ['buff']],
  expUp: ['More EXP (%)', ['buff'], 'As Holy Symbol: all of it with others in the party, a fifth of it alone.'], mesoUp: ['Mesos (%)', ['buff'], '150: one and a half times as many.'], soulArrow: ['Arrows don’t run out (1: yes)', ['buff']],
};
/** (magic attack is a buff's and a passive's `mad`, an attack's power is the same key) */
export const fieldName = (type, k) => (k === 'mad' && type !== 'magic' ? 'Magic attack' : FIELDS[k]?.[0] || k);
export const fieldsFor = (type) => Object.keys(FIELDS).filter((k) => FIELDS[k][1].includes(type) || (k === 'mad' && GIVES.includes(type)));
/** Whether a type (and shape) reaches over a box, and whether it can't do without one. */
export const canReach = (type) => [...HITS, 'buff', 'heal'].includes(type);
export const needsReach = (type, shape) => type === 'heal' || ['rush', 'blast', 'rain', 'area', 'sweep'].includes(shape);

/** What each type starts with: [at level 1, at level 20]. */
const START = {
  attack: { mpCon: [8, 20], damage: [120, 260], attackCount: [1, 2], mobCount: [2, 4], lt: [[-120, -80], [-150, -90]], rb: [[-5, 5], [-5, 5]] },
  shot: { mpCon: [8, 20], range: [300, 400], damage: [110, 220], attackCount: [1, 2], mobCount: [1, 1] },
  magic: { mpCon: [12, 30], mad: [20, 100], mastery: [1, 10], attackCount: [1, 1], mobCount: [1, 1] },
  buff: { mpCon: [10, 30], time: [30, 180], pad: [2, 15] },
  heal: { mpCon: [15, 35], hp: [10, 40], lt: [[-250, -150], [-300, -200]], rb: [[250, 150], [300, 200]] },
  passive: { pad: [1, 15] },
  teleport: { mpCon: [60, 13], range: [130, 150] },
  jump: { mpCon: [60, 13] },
};
const REACH = { attack: START.attack, shot: { lt: [[-150, -100], [-200, -100]], rb: [[150, 100], [200, 100]] }, magic: { lt: [[-150, -80], [-200, -110]], rb: [[150, 60], [200, 80]] }, buff: START.heal, heal: START.heal };
export const reachFor = (type) => structuredClone({ lt: REACH[type].lt, rb: REACH[type].rb });
/** Levels 1 to `n`, each value going evenly between its two ends ({ damage: [120, 260], lt: [[..], [..]] }). */
export function spread(ends, n) {
  const out = {}, at = (a, b, i) => (n < 2 ? b : Math.round(a + ((b - a) * (i - 1)) / (n - 1)));
  for (let i = 1; i <= n; i++) out[i] = Object.fromEntries(Object.entries(ends).map(([k, [a, b]]) => [k, Array.isArray(a) ? a.map((v, j) => at(v, b[j], i)) : at(a, b, i)]));
  return out;
}
/** A skill's highest level. */
export const topOf = (tree) => { let n = 0; while (isObj(tree?.level?.[n + 1])) n++; return n; };
/** The two ends of each value of a skill's levels. */
export function endsOf(tree) {
  const n = topOf(tree), a = tree.level?.[1] || {}, b = tree.level?.[n] || {}, out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'hs') out[k] = [a[k] ?? b[k], b[k] ?? a[k]];
  return out;
}
/** A new skill's tree. */
export function newSkill(type, jobs = []) {
  const tree = { info: { jobs: numbered(jobs) }, own: { type }, level: spread(START[type], 20) };
  if (type === 'shot') Object.assign(tree.own, { noAmmo: 1 });
  if (TYPES[type].action) tree.action = { 0: type === 'shot' ? 'swingO3' : TYPES[type].action };
  return tree;
}
/** Makes a skill another type: what only the old one had goes, what the new one needs comes. */
export function retype(tree, type) {
  const n = topOf(tree) || 20, was = endsOf(tree), can = new Set([...fieldsFor(type), ...(canReach(type) ? ['lt', 'rb'] : [])]), ends = Object.fromEntries(Object.entries(was).filter(([k]) => can.has(k)));
  for (const [k, v] of Object.entries(START[type])) if (!(k in ends) && (['damage', 'mad', 'hp', 'time', 'range', 'mpCon', 'attackCount', 'mobCount'].includes(k) || !Object.keys(ends).length || needsReach(type, ''))) ends[k] = v;
  tree.level = spread(ends, n);
  tree.own = { type, ...(type === 'shot' ? { noAmmo: 1 } : {}), ...(tree.own?.sound ? { sound: tree.own.sound } : {}) };
  if (TYPES[type].action) tree.action = { 0: type === 'shot' ? 'swingO3' : TYPES[type].action }; else delete tree.action;
  if (!HITS.includes(type)) delete tree.elemAttr;
}

/** A level in words, as the skill window shows it. */
export function describe(tree, lv) {
  const ld = tree.level?.[lv] || {}, own = tree.own || {}, out = [], n = (k) => Number(ld[k]) || 0;
  if (n('mpCon')) out.push(`MP -${n('mpCon')}`);
  if (n('hpCon')) out.push(`HP -${n('hpCon')}`);
  if (own.type === 'attack' || own.type === 'shot') out.push(`Damage ${n('damage')}%${n('attackCount') > 1 ? ` x ${n('attackCount')}` : ''}`);
  if (own.type === 'magic') out.push(`Magic power ${n('mad')}${n('attackCount') > 1 ? ` x ${n('attackCount')}` : ''}`);
  if (HITS.includes(own.type) && ammoKinds(own).length) { const many = Math.max(1, whole(own.takes, 1)); out.push(`uses ${many} ${ammoKinds(own).map((k) => AMMO[k][1] + (many > 1 ? 's' : '')).join(' or ')}`); }
  if (HITS.includes(own.type) && n('mobCount') > 1) out.push(`up to ${n('mobCount')} enemies`);
  if (HITS.includes(own.type) && own.status) out.push(`${n('prop') || 100}% chance to ${{ stun: 'stun', freeze: 'freeze', poison: 'poison', slow: 'slow', seal: 'seal' }[own.status]} for ${n('time') || 1} sec`);
  if (own.type === 'heal') out.push(`Recovers ${n('hp')}% HP`);
  if (own.type === 'teleport') out.push(`Distance ${n('range')}`);
  if (GIVES.includes(own.type)) {
    for (const k of fieldsFor(own.type)) {
      if (!n(k) || ['mpCon', 'hpCon', 'time', 'cooltime'].includes(k)) continue;
      const name = fieldName(own.type, k).replace(/ \(.*\)$/, ''), pct = /\(%\)/.test(fieldName(own.type, k));
      out.push(k === 'soulArrow' ? 'Arrows don\'t run out' : k === 'booster' ? 'Faster attacks' : k === 'mastery' ? `Mastery ${n(k) * 5 + 10}%` : `${name} ${n(k) > 0 && k !== 'mesoUp' ? '+' : ''}${n(k)}${pct ? '%' : ''}`);
    }
    if (n('time')) out.push(`for ${n('time')} sec`);
  }
  if (n('cooltime')) out.push(`cooldown ${n('cooltime')} sec`);
  return out.length ? `${out.join(', ')}.` : '';
}

// ---------------------------------------------------------------- what publishing makes
export const isPassive = (tree) => tree?.own?.type === 'passive';
/** The number a skill has in a job's book. */
export const skillAt = (id, tree, job) => job * 10000 + (isPassive(tree) ? 500 : 8000) + id;
const pad = (n, d) => String(n).padStart(d, '0');
export const bookFile = (job) => `Skill/${pad(job, 3)}.img`;
export const skillJobs = (tree) => [...new Set(listed(tree?.info?.jobs).map((j) => whole(j, -1)).filter(isJob))];
/** The number a skill that is needed has for someone who has `job`'s book; null when they can't have it. */
function neededAt(needed, id, job) {
  const at = needed && skillJobs(needed.tree).filter((j) => hasBook(job, j)).sort((a, b) => b - a)[0];
  return at === undefined || !needed ? null : skillAt(id, needed.tree, at);
}
/** What the number of a skill of yours in a job's book says: { job, skill (its own number), at (what is added) }; null for one of the game's. */
export function madeSkillOf(n) {
  const job = Math.floor(n / 10000), rest = n % 10000, at = rest > 8000 && rest <= 8000 + MOST_SKILLS ? 8000 : rest > 500 && rest <= 500 + MOST_SKILLS && isMadeJob(job) ? 500 : 0;
  return at && isJob(job) ? { job, skill: rest - at, at } : null;
}
/** A skill as a job's book keeps it. `all`: every published skill (number -> { tree, words }), for the ones it needs. */
export function skillNode(id, rec, job, all) {
  const { info, hit, level, own, ...rest } = structuredClone(rec.tree), out = { ...rest };
  if (own?.type === 'passive' || !(out.poseTime > 0)) delete out.poseTime;
  if (own?.type === 'passive' || !MOVE_AFTER[out.moveAfter]) delete out.moveAfter;
  if (!canCastAgain(own?.type) || !(out.castAgain > 0)) delete out.castAgain;
  if (!HITS.includes(own?.type) || !(out.hitTime >= 0)) delete out.hitTime;
  const weapon = own?.type === 'shot' && !own.noAmmo && !own.uses && !own.weapon ? SHOOTERS : own?.weapon;
  out.own = Object.fromEntries(Object.entries({ ...own, weapon }).filter(([, v]) => v !== undefined && v !== '' && v !== 0));
  if (!HITS.includes(own?.type) || !ammoKinds(own).length) for (const k of ['uses', 'ammo', 'takes', 'throws']) delete out.own[k];
  else { delete out.own.noAmmo; if (namedAmmo(own).length) out.own.ammo = numbered(namedAmmo(own)); else delete out.own.ammo; }
  if (isObj(hit) && Object.keys(hit).length) out.hit = { 0: hit };
  out.level = {};
  for (let i = 1; i <= Math.min(MOST_LEVELS, topOf(rec.tree)); i++) {
    const ld = Object.fromEntries(Object.entries(level[i]).filter(([k, v]) => v !== 0 && k !== 'hs'));
    if (own?.type === 'shot') ld.bulletCount = Math.max(1, whole(ld.attackCount, 1));   // (a shot takes an arrow for each line)
    out.level[i] = { hs: `h${i}`, ...ld };
  }
  for (const k of ['effect', 'effect0', 'ball', 'affected', 'action']) if (isObj(out[k]) && !Object.keys(out[k]).length) delete out[k];
  if (out.effect0 && !out.effect) { out.effect = out.effect0; delete out.effect0; }
  const req = {};
  for (const n of listed(info?.needs)) { const at = neededAt(all.get(whole(n?.skill)), whole(n?.skill), job); if (at !== null && whole(n.level) > 0) req[at] = whole(n.level); }
  if (Object.keys(req).length) out.req = req;
  return out;
}
export function skillWords(rec) {
  const n = Math.min(MOST_LEVELS, topOf(rec.tree)), out = { name: rec.words?.name || '', desc: `[Master Level : ${n}]\\n${rec.words?.desc || ''}` };
  for (let i = 1; i <= n; i++) out[`h${i}`] = describe(rec.tree, i);
  return out;
}
/**
 * Every file the published classes and skills make: path (no .json) -> tree. `base(rel)` gives the assets' file to build
 * on; `classes` and `skills` are number -> { tree, words }. The game's own skills in a book stay as they are.
 */
export function madeFiles(classes, skills, base0, gameSkills = new Map(), gameJobs = new Map()) {
  const { base, files } = withGame(base0, gameSkills, gameJobs);
  const out = new Map(files), books = new Map(), strings = {}, jobs = {};
  const book = (job) => { if (!books.has(job)) books.set(job, isMadeJob(job) ? { info: {}, skill: {} } : structuredClone(base(bookFile(job)) || { info: {}, skill: {} })); return books.get(job); };
  for (const [id, c] of classes) {
    for (const j of jobsOf(id, c.tree)) {
      jobs[j.id] = { name: j.name || c.words?.name || `Job ${j.id}`, class: c.words?.name || '', from: j.from, level: j.level, quest: j.quests[j.quests.length - 1] || 0 };
      if (j.off === 0 && Number(c.tree.wears)) jobs[j.id].wears = Number(c.tree.wears);   // (which of the game's equips it can wear, when not the usual: wearers.js)
      if (isObj(c.tree.info?.icon)) book(j.id).info.icon = c.tree.info.icon; else book(j.id);
      strings[pad(j.id, 3)] = { bookName: jobs[j.id].name };
    }
  }
  for (const [id, rec] of [...skills].sort(([a], [b]) => a - b)) {
    if (!topOf(rec.tree)) continue;
    for (const job of skillJobs(rec.tree)) {
      if (isMadeJob(job) && !(job in jobs)) continue;   // (its class isn't published)
      const b = book(job), at = pad(skillAt(id, rec.tree, job), 7);
      b.skill = isObj(b.skill) ? b.skill : {};
      b.skill[at] = skillNode(id, rec, job, skills);
      if (Array.isArray(b.skill._order)) b.skill._order.push(at);
      strings[at] = skillWords(rec);
    }
  }
  for (const [id, rec] of gameJobs) { const name = rec.words?.name || gameJobName(id), quests = gameQuests(rec.tree), from = beforeGame(id); if (name !== gameJobName(id) || quests.length) jobs[id] = { name, class: '', from: from ?? 0, level: whole(rec.tree?.level, gameLevel(id)), quest: from === null ? 0 : quests[quests.length - 1] || 0 }; }
  for (const [job, tree] of books) out.set(bookFile(job), tree);
  if (Object.keys(jobs).length) out.set('Etc/CustomJobs.img', jobs);
  if (Object.keys(strings).length) out.set('String/Skill.img', { ...(base('String/Skill.img') || {}), ...strings });
  return out;
}
/**
 * What a questline asks of who starts each of its quests, put into the quests' Check: the job before, the job's level,
 * and the quest before it done.
 */
export function lineChecks(classes, check, gameJobs = new Map()) {
  for (const j of linesOf(classes, gameJobs)) j.quests.forEach((q, i) => {
    const c0 = check[q]?.[0];
    if (!isObj(check[q])) return;
    const start = isObj(c0) ? c0 : (check[q][0] = {}), before = j.quests[i - 1];
    start.job = { 0: j.from };
    start.lvmin = Math.max(whole(start.lvmin), j.level);
    if (before && !listed(start.quest).some((x) => whole(x?.id) === before)) start.quest = numbered([...listed(start.quest), { id: before, state: 2 }]);
  });
  return check;
}

// ---------------------------------------------------------------- what is wrong with one
/** What keeps a class from working, in words. `quests`: what is known of its quests (number -> { name, gives, takes, here }). */
export function classProblems(rec, quests = new Map()) {
  const out = [], jobs = jobsOf(rec.id, rec.tree), name = (j) => j.name || TIER[j.tier];
  if (!rec.words?.name?.trim()) out.push('The class has no name.');
  if (!jobs.some((j) => j.off === 0)) out.push('It has no 1st job.');
  for (const j of jobs) {
    if (!j.name.trim()) out.push(`Its ${TIER[j.tier]} has no name.`);
    const before = jobs.find((x) => x.id === j.from);
    if (j.off !== 0 && !before) out.push(`${name(j)} has no job before it.`);
    if (before && j.level <= before.level) out.push(`${name(j)} is at level ${j.level}, but the job before it is at ${before.level}.`);
    if (!j.quests.length) out.push(`${name(j)} has no quests, so nobody can become one.`);
    for (const q of j.quests) {
      const k = quests.get(q);
      if (!k) continue;
      if (!k.here) out.push(`Quest ${q}, for ${name(j)}, isn’t here.`);
      else { if (!k.gives) out.push(`${k.name || `Quest ${q}`} has no NPC giving it.`); if (!k.takes) out.push(`${k.name || `Quest ${q}`} has no NPC to hand it in to.`); }
    }
  }
  return out;
}
export function skillProblems(rec) {
  const { tree } = rec, own = tree.own || {}, out = [], top = topOf(tree), at = tree.level?.[top] || {}, shape = own.shape || '';
  if (!rec.words?.name?.trim()) out.push('It has no name.');
  if (!TYPES[own.type]) out.push('It has no type.');
  if (!skillJobs(tree).length) out.push('No job has it yet.');
  if (!top) out.push('It has no levels.');
  if (top > MOST_LEVELS) out.push(`A skill has ${MOST_LEVELS} levels at most.`);
  if (['attack', 'shot'].includes(own.type) && !(at.damage > 0)) out.push('It does no damage.');
  if (own.type === 'magic' && !(at.mad > 0)) out.push('It has no magic power.');
  if (own.type === 'buff' && !(at.time > 0)) out.push('It lasts no time.');
  if (own.type === 'heal' && !(at.hp > 0)) out.push('It heals nothing.');
  if (needsReach(own.type, shape) && !(at.lt && at.rb)) out.push('It needs a reach (on Levels).');
  if (own.uses !== undefined && !ammoKinds(own).length) out.push('It uses something up, but nothing is ticked.');
  if (namedAmmo(own).some((n) => !isAmmo(n, ammoKinds(own)))) out.push('It uses up an item that isn’t of a kind that is ticked.');
  if (own.status && !(at.time > 0)) out.push('What it does to monsters lasts no time: give it Lasts (on Levels).');
  if (HITS.includes(own.type) && (at.mobCount > 15 || at.attackCount > 15)) out.push('It can have 15 targets and 15 hits at most.');
  return out;
}
