/**
 * What is kept of a record besides its tree: its words, a monster's drops, an NPC's shop, each made safe. Used by the
 * editor's server as it saves, and by the page, to say what wouldn't be kept before it is (jsonedit.js).
 */

/** Each kind's words, which go into a String file. */
export const WORDS = { map: ['streetName', 'mapName'], npc: ['name', 'func'], equip: ['name', 'desc'], item: ['name', 'desc'], pet: ['name', 'desc', 'descD'], quest: [], cash: [], emote: [], hits: [], locale: ['name'], mob: ['name'], reactor: ['name'], worldmap: ['name'], mobskill: ['name', 'desc'], job: ['name', 'desc'], skill: ['name', 'desc'], ui: ['name', 'desc'], login: ['name', 'desc'], hair: ['name'], face: ['name'], skin: ['name'], salon: [], gjob: ['name', 'bookName'],
  gskill: ['name', 'desc', ...Array.from({ length: 40 }, (_, i) => `h${i + 1}`)] };   // (h1, h2...: what each level says)

const int = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function cleanWords(k, words) { return Object.fromEntries(WORDS[k].map((w) => [w, String(words?.[w] ?? '').slice(0, w === 'desc' || w === 'descD' || /^h\d/.test(w) ? 600 : 100)])); }

/** A monster's drops as sent (each { item, chance (out of 1000000), min, max, quest }), made safe; null: it keeps the server's own. */
export function cleanDrops(list) {
  if (!Array.isArray(list)) return null;
  return list.slice(0, 200).filter((d) => d && typeof d === 'object').map((d) => {
    const min = int(d.min, 1, 2147483647, 1);
    return { item: int(d.item, 0, 9999999, 0), chance: int(d.chance, 1, 1000000, 1), min, max: Math.max(min, int(d.max, 1, 2147483647, min)), quest: int(d.quest, 0, 32767, 0) };
  });
}

/**
 * An NPC's shop as sent, made safe; null: it has none. sells: what players buy from it, each { item, price (mesos),
 * max (the most at once), off (shown greyed, not traded for now) }; buys: what it takes from players, each { item,
 * price (what it pays), off }; wish: leaving, players are asked what else they want; closed: it isn't doing business.
 */
export function cleanShop(shop) {
  if (!shop || typeof shop !== 'object' || Array.isArray(shop)) return null;
  const list = (v) => (Array.isArray(v) ? v : []).filter((e) => e && typeof e === 'object' && int(e.item, 0, 9999999, 0) >= 1000000).slice(0, 200);
  return {
    sells: list(shop.sells).map((e) => ({ item: int(e.item, 1000000, 9999999, 0), price: int(e.price, 1, 2147483647, 1), max: int(e.max, 1, 32767, 100), off: !!e.off })),
    buys: list(shop.buys).map((e) => ({ item: int(e.item, 1000000, 9999999, 0), price: int(e.price, 0, 2147483647, 0), off: !!e.off })),
    wish: !!shop.wish, closed: !!shop.closed,
  };
}
