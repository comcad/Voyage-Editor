/**
 * Who can wear an equip: the game's six kinds of job and the classes made here. The game goes by the same rule (the
 * client's src/data/jobs.js): reqJob is 0 for everyone, -1 for beginners alone, else a bit for each kind, with one of
 * their own for beginners among others and one that is nobody's. A class of yours wears what beginners do and what the
 * kind it fights as does, or what its own `wears` says; an equip that names classes (reqMade) is for those alone.
 */
export const GAME_WEARERS = { 32: 'Beginner', 1: 'Warrior', 2: 'Magician', 4: 'Bowman', 8: 'Thief', 16: 'Pirate' };
export const BEGINNER = 32, NOBODY = 64, ALL = 63;
export const bitsOf = (info) => { const r = Number(info?.reqJob) || 0; return r === 0 ? ALL : r === -1 ? BEGINNER : r & ALL; };
/** What a class can wear of the game's equips when nothing else is said: what beginners do, and what the kind it fights as does. */
export const usualWears = (id) => BEGINNER | (1 << ((Math.floor(id / 100) % 10) - 1));
export const classWears = (c) => Number(c?.wears) || usualWears(c.id);
export const named = (info) => (info?.reqMade && typeof info.reqMade === 'object' ? Object.values(info.reqMade).map(Number) : null);
/** Whether a class ({ id, wears }) can wear an item with `info`. */
export function classCan(info, c) { if (!(Number(info?.reqJob) || 0)) return true; const list = named(info); return list ? list.includes(c.id) : (bitsOf(info) & classWears(c)) !== 0; }

/** Says who can wear an item: `bits` of the game's kinds, `classes` (their numbers, or null: as each class has it). */
export function setWearers(info, bits, classes) {
  if (bits === ALL && classes === 'all') { info.reqJob = 0; delete info.reqMade; return; }
  info.reqJob = bits === BEGINNER ? -1 : bits || NOBODY;
  if (Array.isArray(classes)) info.reqMade = Object.fromEntries(classes.map((id, i) => [i, id])); else delete info.reqMade;
}
