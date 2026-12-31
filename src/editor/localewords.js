/** How a line of the game's is told and said in another language: the same as Voyage-Client's data/locale.js, which says it to players. */
const PLACE = /\{(\d{1,2})\}/g;
/** What stands between the parts of what an NPC says: ends of lines, choices, and the codes for colours at either end. */
const BETWEEN = /(\\r\\n|\\n|\r\n|\n|\r|#L\d+#|#l)/;
const EDGE = /^(?:\\r\\n|\\n|#[bdegklnr](?![a-z])|#L\d+#|\s)+|(?:\\r\\n|\\n|#[bdegklnr]|\s)+$/g;
/** The least letters in a row a line with places in it needs, for it to be told from others. */
const LEAST = 3, KEPT = 4000, RUN = 12;

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isIn = (v) => /\p{L}/u.test(v);
/** A text without what is around its words: [before, the words, after]. */
export function core(text) {
  let a = 0, b = text.length;
  EDGE.lastIndex = 0;
  for (const m of text.matchAll(EDGE)) { if (m.index === 0) a = m[0].length; else if (m.index + m[0].length === text.length) b = m.index; }
  return a >= b ? [text, '', ''] : [text.slice(0, a), text.slice(a, b), text.slice(b)];
}

/** Texts found by what they say in English, those with places ({1}, {2}) for what changes among them. */
export class Words {
  constructor(lists, names = null) {
    this.exact = new Map(); this.lines = []; this.kept = new Map(); this.names = names;
    for (const list of lists) for (const [from, to] of Object.entries(list || {})) if (typeof to === 'string' && to !== '') this.exact.set(core(from)[1] || from, core(to)[1] || to);
    for (const [from, to] of this.exact) {
      const parts = from.split(PLACE);   // (words, a place's number, words ...)
      if (parts.length < 3) continue;
      const words = parts.filter((_, i) => i % 2 === 0), most = words.reduce((a, b) => (b.length > a.length ? b : a), '');
      if (!new RegExp(`\\p{L}{${LEAST}}`, 'u').test(most)) continue;
      const at = parts.filter((_, i) => i % 2 === 1);
      this.lines.push({ most, at, to, letters: words.join('').length, is: new RegExp(`^${parts.map((p, i) => (i % 2 ? '([\\s\\S]*?)' : escaped(p))).join('')}$`) });
    }
    this.lines.sort((a, b) => b.letters - a.letters);   // (the one that says the most of it)
  }
  get size() { return this.exact.size; }
  /** What a text says in the language; the same text when nothing is known of it. */
  say(text) {
    if (typeof text !== 'string' || !text || !this.exact.size) return text;
    let out = this.kept.get(text);
    if (out === undefined) {
      out = this.find(text, 0);
      if (this.kept.size >= KEPT) this.kept.clear();
      this.kept.set(text, out);
    }
    return out;
  }
  one(text, some, deep) {
    const hit = this.exact.get(text);
    if (hit !== undefined) return hit;
    for (const l of some) {
      const m = l.is.exec(text);
      if (!m) continue;
      const got = {};
      l.at.forEach((n, i) => { const v = m[i + 1]; got[n] = isIn(v) ? this.names?.get(v) ?? (deep < 3 ? this.find(v, deep + 1) : v) : v; });
      return l.to.replace(PLACE, (all, n) => got[n] ?? all);
    }
    return null;
  }
  find(text, deep) {
    if (!isIn(text)) return text;
    const some = this.lines.filter((l) => text.includes(l.most)), [a, words, b] = core(text), whole = this.one(words, some, deep);
    if (whole !== null) return a + whole + b;
    // put together from more than one: the longest run of its parts that is known, then on from there
    const parts = text.split(BETWEEN);
    if (parts.length < 2) return text;
    let out = '';
    for (let i = 0; i < parts.length;) {
      let hit = null, j = Math.min(parts.length, i + RUN);
      if (isIn(parts[i]) && !(i % 2)) for (; j > i; j--) { const [x, w, y] = core(parts.slice(i, j).join('')), s = w ? this.one(w, some, deep) : null; if (s !== null) { hit = x + s + y; break; } }
      if (hit === null) { out += parts[i]; i++; } else { out += hit; i = j; }
    }
    return out;
  }
}
