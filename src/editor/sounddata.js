/**
 * The sounds of monsters and reactors, as data: which there are, what one of yours is (`sounds` of a record), and the
 * files publishing makes of them. Used by the page (sounds.js), by the server (reactorstore.mjs) and by the AI's tools.
 *
 *   rec.sounds   { <sound>: where it comes from }, or null: all as the game has them
 *                Mob/0100100/Damage, Reactor/2000/0/Hit, Skill/1001004/Use   one of the game's
 *                BgmCustom/<name>                                            an MP3 brought in (as music is)
 *                ''                                                          silence
 *                a sound that isn't in it is the game's own (a new monster has none)
 *
 * The game keeps them in Sound/Mob.img, by the monster's own number in seven digits (never that of the one it takes its
 * looks from), and Sound/Reactor.img, by the reactor's own number as it is and the state a hit makes it leave.
 */
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const SOUND_FILE = { mob: 'Sound/Mob.img', reactor: 'Sound/Reactor.img' };
/** The sound a script plays for everybody on a map is one of this file's: what a reactor does when it breaks (reactordata.js). */
export const FIELD_SOUNDS = 'Sound/Field.img';
export const hasSounds = (k) => k in SOUND_FILE;
const NAME = { mob: /^(?:Damage|Die|Regen|Attack(?:[1-8]|F)|Skill(?:[1-9]|1[0-6]|F)|CharDam(?:1|2|F))$/, reactor: /^\d{1,3}$/ };
const FROM = /^(?:Mob\/\d{7}\/[A-Za-z0-9]{1,20}|Reactor\/\d{1,7}\/\d{1,3}\/Hit|Skill\/\d{7,8}\/[A-Za-z0-9]{1,20}|BgmCustom\/[A-Za-z0-9][A-Za-z0-9_-]{0,39})$/;
export const isSound = (v) => v === '' || (typeof v === 'string' && FROM.test(v));
export const isSoundName = (k, name) => hasSounds(k) && NAME[k].test(name);

/** Sounds as sent, made safe; null: they are the game's. */
export function cleanSounds(k, v) {
  if (!hasSounds(k) || !isObj(v)) return null;
  const out = Object.fromEntries(Object.entries(v).filter(([name, from]) => isSoundName(k, name) && isSound(from)));
  return Object.keys(out).length ? out : null;
}

/** Where a kind keeps the sound `name` of number `id`: the keys down from the file's top. */
export const soundPath = (k, id, name) => (k === 'mob' ? [String(id).padStart(7, '0'), name] : [String(Number(id)), name, 'Hit']);
export const soundRef = (k, id, name) => `${k === 'mob' ? 'Mob' : 'Reactor'}/${soundPath(k, id, name).join('/')}`;
const nameOfMove = (n, last) => (Number(n) >= last ? 'F' : String(n));
const WORDS = { Damage: 'Hit', Die: 'Dying', Regen: 'Appearing' };
/** What a sound is, in words. */
export function soundWords(k, name) {
  if (k === 'reactor') return `A hit in state ${name}`;
  const m = /^(Attack|Skill|CharDam)(.+)$/.exec(name);
  if (!m) return WORDS[name] || name;
  const n = m[2] === 'F' ? (m[1] === 'Skill' ? 17 : 9) : m[2];
  return m[1] === 'Attack' ? `Attack ${n}` : m[1] === 'Skill' ? `Skill ${n}` : `Attack ${n} landing on a player`;
}
/**
 * The sounds one can have, in order: a monster's hit, dying and appearing, one for each attack and skill it has a pose
 * for, and an attack landing on a player (the game plays that for attacks 1, 2 and 9 only); a reactor's for each state
 * a hit can move on. `has`: names it has already, listed whatever its poses.
 */
export function soundsFor(k, tree, has = []) {
  const keys = Object.keys(tree || {}), out = new Set();
  if (k === 'reactor') for (const s of keys) { if (/^\d+$/.test(s) && Object.keys(tree[s]?.event || {}).some((e) => /^\d+$/.test(e))) out.add(s); }
  else {
    for (const n of ['Damage', 'Die', 'Regen']) out.add(n);
    const of = (word) => keys.map((x) => new RegExp(`^${word}(\\d+)$`).exec(x)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
    for (const n of of('attack')) if (n < 10) { out.add(`Attack${nameOfMove(n, 9)}`); if (n < 3 || n === 9) out.add(`CharDam${nameOfMove(n, 9)}`); }
    for (const n of of('skill')) if (n < 18) out.add(`Skill${nameOfMove(n, 17)}`);
  }
  for (const n of has) if (isSoundName(k, n)) out.add(n);
  return [...out].map((name) => ({ name, label: soundWords(k, name) }));
}

// ---------------------------------------------------------------- the game's files
/** What is at `path` in a Sound file, links followed: { node ({ _sound, _ms }), through (every place passed on the way) }. */
export function soundAt(root, path) {
  const through = [];
  let at = [], node = root;
  for (const key of path) {
    node = node?.[key]; at.push(key); through.push(at.join('/'));
    for (let hops = 0; typeof node?._uol === 'string' && hops < 6; hops++) {
      at = at.slice(0, -1);
      for (const seg of node._uol.split('/')) { if (seg === '..') at.pop(); else if (seg && seg !== '.') at.push(seg); }
      node = at.reduce((n, x) => n?.[x], root); through.push(at.join('/'));
    }
  }
  return { node: typeof node?._sound === 'string' ? node : null, through };
}
/** The file a sound is, as { _sound, _ms }; null when it isn't there. `base(rel)` gives a file of the game's, `tracks` the MP3s brought in ([{ name, ms }]). */
export function soundNode(ref, base, tracks = []) {
  if (!ref || !isSound(ref)) return null;
  const [set, ...path] = ref.split('/');
  if (set === 'BgmCustom') { const t = tracks.find((x) => x.name === path[0]); return t ? { _sound: `BgmCustom.img/${t.name}.mp3`, _ms: t.ms } : null; }
  const { node } = soundAt(base(`Sound/${set}.img`), path);
  return node ? { _sound: node._sound, ...(node._ms ? { _ms: node._ms } : {}) } : null;
}
/** The game's own sounds of one: { name: where it comes from }. */
export function gameSounds(k, id, base) {
  const root = base(SOUND_FILE[k]), own = root?.[soundPath(k, id, '')[0]];
  return Object.fromEntries(Object.keys(isObj(own) ? own : {}).filter((n) => isSoundName(k, n) && soundAt(root, soundPath(k, id, n)).node).map((n) => [n, soundRef(k, id, n)]));
}
/** What a copy of one sounds like: the same, each by where it comes from. */
export function soundsOfCopy(k, rec, game) {
  const out = { ...game, ...(isObj(rec.sounds) ? rec.sounds : {}) };
  for (const [n, v] of Object.entries(out)) if (!v) delete out[n];
  return Object.keys(out).length ? out : null;
}

/**
 * The files of Sound with the sounds of these in them: Map(file -> tree). things: [{ k, id, sounds }]. Other
 * monsters whose sound is a link to one that changes keep hearing what they did: the link is put through first.
 */
export function soundFiles(things, base, tracks) {
  const out = new Map();
  for (const k of Object.keys(SOUND_FILE)) {
    const mine = things.filter((t) => t.k === k && t.sounds);
    if (!mine.length) continue;
    const was = base(SOUND_FILE[k]) || {}, tree = structuredClone(was), puts = mine.flatMap((t) => Object.entries(t.sounds).map(([name, from]) => ({ path: soundPath(k, t.id, name), from }))), moved = new Set(puts.map((p) => p.path.join('/')));
    const keep = (node, at, chain) => {
      for (const [key, v] of Object.entries(node)) {
        if (!isObj(v)) continue;
        const here = [...at, key];
        if (typeof v._uol !== 'string') { keep(v, here, [...chain, v]); continue; }
        const { node: is, through } = soundAt(was, here);
        if (is && !moved.has(here.join('/')) && through.some((p) => moved.has(p))) node[key] = structuredClone(is);
      }
    };
    keep(tree, [], []);
    for (const { path, from } of puts) {
      const top = path[0], node = from ? soundNode(from, base, tracks) : null;
      if (from && !node) continue;   // (what it was made of is gone: as the game has it)
      if (Array.isArray(tree._order) && !(top in tree)) tree._order.push(top);
      let o = tree;
      for (const key of path.slice(0, -1)) o = isObj(o[key]) ? o[key] : (o[key] = {});
      if (node) o[path[path.length - 1]] = node; else delete o[path[path.length - 1]];
    }
    out.set(SOUND_FILE[k], tree);
  }
  return out;
}
