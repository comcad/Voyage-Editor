/**
 * What is thrown or shot: stars, arrows, bolts, bullets, capsules, and the Cash Shop's covers for them. Which numbers are
 * which, those for your own, and whether a stack of them can be recharged (used by the page and by the editor's server).
 */
const S = (name, digits, own, more) => ({ name, digits, own, ...more });
/** Each: what its number starts with, the numbers for your own, what throws it (a weapon to show it with) and one of the game's like it. */
export const THROWN = {
  star: S('Throwing star', 207, [2071000, 2079999], { weapon: 1472000, with: 'a claw', like: 2070000, spins: true }),
  arrow: S('Arrow for bows', 2060, [2060100, 2060999], { weapon: 1452002, with: 'a bow', like: 2060000 }),
  bolt: S('Arrow for crossbows', 2061, [2061100, 2061999], { weapon: 1462001, with: 'a crossbow', like: 2061000 }),
  fire: S('Flamethrower capsule', 2331, [2331100, 2331999], { weapon: 1492000, with: 'a gun, by Flamethrower alone', like: 2331000 }),
  ice: S('Ice Splitter capsule', 2332, [2332100, 2332999], { weapon: 1492000, with: 'a gun, by Ice Splitter alone', like: 2332000 }),
  bullet: S('Bullet', 233, [2333000, 2339999], { weapon: 1492000, with: 'a gun', like: 2330000 }),
  starcover: S('Cash star', 5021, [5021100, 5021999], { weapon: 1472000, with: 'a claw', like: 5021000, cover: 'stars', spins: true }),
  arrowcover: S('Cash arrow', 5020, [5020100, 5020999], { weapon: 1452002, with: 'a bow or a crossbow', like: 5021000, cover: 'arrows' }),
  bulletcover: S('Cash bullet', 5022, [5022100, 5022999], { weapon: 1492000, with: 'a gun', like: 5021000, cover: 'bullets' }),
};
const starts = (id, d) => { const s = String(id); return s.length === 7 && s.startsWith(String(d)); };
/** Which of those a number is, or ''. */
export const thrownKind = (id) => Object.keys(THROWN).find((k) => starts(id, THROWN[k].digits)) || '';
export const isThrowable = (id) => thrownKind(id) !== '';
/** Whether the game lets it be recharged when the item doesn't say. */
export const rechargesAnyway = (id) => ['star', 'bullet', 'fire', 'ice'].includes(thrownKind(id));
/** Whether a stack of it stays when it runs out, to be filled again at a shop. */
export const recharges = (id, info) => (THROWN[thrownKind(id)]?.cover ? false : info?.rechargeable === undefined ? rechargesAnyway(id) : Number(info.rechargeable) !== 0);
/** Whether two stacks of it never become one, rechargeable or not (the game server goes by the same): only the game's own arrows are put together. */
export const staysApart = (id, info) => rechargesAnyway(id) || Number(id) % 1000 >= 100 || info?.rechargeable !== undefined;
/** What one costs to fill up when nobody has said, and the least the game counts (it goes by 1/32 of a meso). */
export const UNIT_PRICE = 0.3, LEAST_UNIT = 1 / 32;
/** What one costs to fill up as the game counts it, what a whole stack from empty then costs, and the price each for a stack to cost `mesos`. */
export const unitPrice = (info) => Math.round((Number(info?.unitPrice) || 0) * 32) / 32;
export const fullPrice = (info) => Math.ceil(unitPrice(info) * (Number(info?.slotMax) || 1));
export const unitFor = (info, mesos) => Math.max(LEAST_UNIT, Math.round((mesos / (Number(info?.slotMax) || 1)) * 32) / 32);
/** Says whether it can be: what is as usual isn't written down. */
export function setRecharges(id, info, on) {
  if (on === rechargesAnyway(id)) delete info.rechargeable; else info.rechargeable = on ? 1 : 0;
  if (on && !(Number(info.unitPrice) >= LEAST_UNIT)) info.unitPrice = UNIT_PRICE;
}
/** The sorts one of number `id` can be turned into: what is thrown stays that, and a cover stays one. */
export const sortsFor = (id) => { const now = THROWN[thrownKind(id)]; return now ? ['star', 'arrow', 'bolt', 'bullet', 'fire', 'ice', 'starcover', 'arrowcover', 'bulletcover'].filter((k) => !THROWN[k].cover === !now.cover) : []; };
/** What is in one of number `from`, made right for the number `to`, which can be one of another sort. */
export function asSort(tree, from, to) {
  const a = THROWN[thrownKind(from)], b = THROWN[thrownKind(to)], t = structuredClone(tree), info = (t.info ??= {});
  if (!a || !b || a === b) return t;
  // (nothing said: it is as the new sort usually is)
  if (!b.cover) setRecharges(to, info, info.rechargeable === undefined ? rechargesAnyway(to) : recharges(from, info));
  if (t.bullet && a.spins && !b.spins) delete t.bullet.rotatePeriod;
  if (t.bullet && !a.spins && b.spins && Object.keys(t.bullet).filter((k) => /^\d+$/.test(k)).length === 1) t.bullet.rotatePeriod ??= 300;
  return t;
}
/** The numbers for another one of the same sort: yours first, then any of its sort. */
export function* throwableNumbers(id) {
  const k = THROWN[thrownKind(id)];
  if (!k) return;
  for (let n = k.own[0]; n <= k.own[1]; n++) yield n;
}
