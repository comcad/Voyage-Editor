/**
 * How characters look: hair, faces and skins of your own, and the salons and coupons that give them. What each is made
 * of, and what publishing makes of it. Used by the page (playertab.js), by the editor's server (playerstore.mjs) and by
 * the tools for AI apps.
 *
 * A style is one record, whatever the number of its colours:
 *
 *   hair   number 35000 to 39990, by tens. Its tree is the file of the colour it is drawn in, Character/Hair/<number +
 *          colour>.img: default (from the front) and backDefault (from behind) with a picture for each part, and any
 *          pose that has pictures of its own. The other poses, which only point at those two, are put in on publishing.
 *   face   number 22050 to 29099 with 50 to 99 at its end and a 0 before that. Its tree is
 *          Character/Face/<number + 100 x colour>.img: default (the plain face), and one group for each expression,
 *          numbered frames each with a face and how long it shows. One it lacks shows the plain face.
 *   skin   number 20 to 99. Its tree has nothing of its own but `own`: body and head are made from a skin of the game's.
 *
 * and in tree.own is how the files are made:
 *
 *   hair, face   { like: the game's one it was copied from (0: none), base: the colour it is drawn in, iris: [the colours
 *                of a face that are its eyes'], colours: { <digit>: { name, game: a file of the game's its pictures of
 *                that colour come from, paint: the recipe otherwise, pics: { "default/hair": a picture of its own } } } }
 *   skin         { like: the skin of the game's it is made from, paint: a recipe, pics: { "body/walk1/0/arm": ... } }
 *
 * A recipe is { main, to, shade, hue, sat, light }: the colour `main` becomes `to`, the darker and lighter ones as much
 * darker and lighter than it (`shade` percent of that), and all of it is then turned, greyed or lightened a little.
 *
 * A new expression is an item (5160020 to 5160099) whose tree.own.face has the frames every face shows for it. A coupon is
 * an item (5155000 to 5159999) whose tree.own.style says what it gives. A salon is a record called after its NPC.
 */
import { recolourPixels } from './recolour.js';

const pad = (id, n) => String(id).padStart(n, '0');
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isCanvas = (v) => isObj(v) && typeof v._canvas === 'string';
export const numbered = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
const int = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

// ---------------------------------------------------------------- numbers
export const STYLES = ['hair', 'face', 'skin'];
export const isStyle = (k) => STYLES.includes(k);
export const HAIR_OWN = [35000, 39990], FACE_OWN = [22050, 29099], SKIN_OWN = [20, 99], COUPONS = [5155000, 5159999], EXPRESSIONS = [5160020, 5160099];
export const isCoupon = (id) => id >= COUPONS[0] && id <= COUPONS[1];
export const isExpression = (id) => id >= EXPRESSIONS[0] && id <= EXPRESSIONS[1];
/** Whether a number is one a style of yours can have (the number of the style, not of one of its colours). */
export function isOwn(k, id) {
  if (!Number.isInteger(id)) return false;
  if (k === 'hair') return id >= HAIR_OWN[0] && id <= HAIR_OWN[1] && id % 10 === 0;
  // (the lens salons count from the last two digits: the game's own faces go to 32, so 50 and up are never one of them)
  if (k === 'face') return id >= FACE_OWN[0] && id <= FACE_OWN[1] && id % 1000 >= 50 && id % 1000 <= 99;
  return k === 'skin' && id >= SKIN_OWN[0] && id <= SKIN_OWN[1];
}
export const NUMBERS = {
  hair: 'A hair of yours is numbered 35000 to 39990, by tens: the last digit is its colour.',
  face: 'A face of yours is numbered 22050 to 22099, 23050 to 23099 and so on up to 29099: the hundreds are its eye colour.',
  skin: 'A skin of yours is numbered 20 to 99.',
};
/** Every number a style of yours can have, the lowest first. */
export function* ownNumbers(k) {
  if (k === 'hair') for (let n = HAIR_OWN[0]; n <= HAIR_OWN[1]; n += 10) yield n;
  else if (k === 'face') for (let t = 22000; t <= 29000; t += 1000) for (let n = 50; n <= 99; n++) yield t + n;
  else for (let n = SKIN_OWN[0]; n <= SKIN_OWN[1]; n++) yield n;
}
/** The style a number is a colour of, and which colour. */
export const styleOf = (k, n) => (k === 'hair' ? { id: n - (n % 10), colour: n % 10 } : k === 'face' ? { id: n - (Math.floor(n / 100) % 10) * 100, colour: Math.floor(n / 100) % 10 } : { id: n, colour: 0 });
export const inColourNo = (k, id, c) => (k === 'hair' ? id + Number(c) : k === 'face' ? id + 100 * Number(c) : id);
export const kindOfStyle = (n) => (n < 1000 ? 'skin' : n < 30000 ? 'face' : 'hair');
/** The file (no .json) a hair or face number is in; a skin's body, or its head. */
export const styleFile = (k, n, part = 'body') => (k === 'hair' ? `Character/Hair/${pad(n, 8)}.img` : k === 'face' ? `Character/Face/${pad(n, 8)}.img` : `Character/${pad((part === 'head' ? 12000 : 2000) + n, 8)}.img`);

// ---------------------------------------------------------------- colours
/** The colours a style can come in, in the order of the game's: [name, a colour to begin from]. */
export const HAIR_COLOURS = [['Black', '#4c4c55'], ['Red', '#c05a62'], ['Orange', '#dc8c40'], ['Blonde', '#f2d04a'], ['Green', '#6fae5e'], ['Blue', '#5a8dbd'], ['Purple', '#8463b0'], ['Brown', '#9a8250']];
export const EYE_COLOURS = [['Black', '#3c3c44'], ['Blue', '#4a7fd0'], ['Red', '#c8453f'], ['Green', '#4c9e52'], ['Hazel', '#a0793c'], ['Sapphire', '#3aa6c4'], ['Violet', '#8a56c4'], ['Amethyst', '#c25fb4']];
export const coloursFor = (k) => (k === 'hair' ? HAIR_COLOURS : k === 'face' ? EYE_COLOURS : []);
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const hexOf = (r, g, b) => `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
/** Puts a recipe over a picture's pixels, in place. `only`: the colours it is for (null: all of them). */
export function paintPixels(d, p, only = null) {
  if (!isObj(p)) return d;
  const main = HEX.test(p.main) ? rgb(p.main) : null, to = HEX.test(p.to) ? rgb(p.to) : null, shade = int(p.shade, 0, 300, 100) / 100;
  const pick = only ? new Set(only.map((h) => parseInt(h.slice(1), 16))) : null, more = p.hue || p.sat || p.light ? { hue: Number(p.hue) || 0, sat: Number(p.sat) || 0, light: Number(p.light) || 0, tint: '#000000', amount: 0, swap: false, spare: true } : null;
  const ym = main ? Math.max(1, lum(...main)) : 0, seen = new Map();
  const one = (r, g, b) => {
    let out = [r, g, b];
    if (main && to) {
      const y = lum(r, g, b), k = y <= ym ? (y / ym) ** shade : ((y - ym) / Math.max(1, 255 - ym)) * Math.min(1, shade);
      out = to.map((c) => Math.round(y <= ym ? c * k : c + (255 - c) * k));
    }
    if (more) { const px = new Uint8ClampedArray([...out, 255]); recolourPixels(px, more); out = [px[0], px[1], px[2]]; }
    return (out[0] << 16) | (out[1] << 8) | out[2];
  };
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    if (pick && !pick.has(key)) continue;
    let v = seen.get(key);
    if (v === undefined) seen.set(key, v = one(d[i], d[i + 1], d[i + 2]));
    d[i] = v >> 16; d[i + 1] = (v >> 8) & 255; d[i + 2] = v & 255;
  }
  return d;
}
/** The colour a picture is most of (outlines and white left aside when there is anything else): what a recipe starts from. */
export function mainColour(list) {
  const n = new Map();
  for (const d of list) for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; n.set(k, (n.get(k) || 0) + 1); }
  const all = [...n].sort((a, b) => b[1] - a[1]), y = (k) => lum(k >> 16, (k >> 8) & 255, k & 255), good = all.filter(([k]) => y(k) > 40 && y(k) < 250);
  const [k] = good[0] || all[0] || [0x999999];
  return hexOf(k >> 16, (k >> 8) & 255, k & 255);
}
/** The colours that are in the pictures of one list and not in the same places of the other: a face's eyes, from two of its colours. */
export function differing(pairs) {
  const out = new Map();
  for (const [a, b] of pairs) if (a.length === b.length) for (let i = 0; i < a.length; i += 4) if (a[i + 3] && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])) { const h = hexOf(a[i], a[i + 1], a[i + 2]); out.set(h, (out.get(h) || 0) + 1); }
  // (black is the outlines' too: left out, or they would be coloured with the eyes)
  return [...out.keys()].filter((h) => h !== '#000000').slice(0, 64);
}
/** The colours it has, [digit, its settings], the one it is drawn in among them. */
export const coloursOf = (tree) => numbered(tree?.own?.colours).filter((c) => Number(c) < 10 && isObj(tree.own.colours[c])).map((c) => [Number(c), tree.own.colours[c]]);

// ---------------------------------------------------------------- hair
/** The parts of a hair, in plain words. `back`: seen from behind (on a ladder or a rope). */
export const HAIR_PARTS = {
  hairOverHead: { name: 'On top', says: 'In front of everything, over the forehead. A hat hides it.' },
  hair: { name: 'Under a hat', says: 'Round the face. It is under On top, and stays when a hat is on.' },
  hairBelowBody: { name: 'Behind', says: 'Long hair, behind the head and the body.' },
  backHair: { name: 'From behind', says: 'The back of the head, on a ladder or a rope. A hat hides it.', back: true },
  backHairBelowCap: { name: 'From behind, under a hat', says: 'What is left of the back of the head with a hat on.', back: true },
  backHairOverCape: { name: 'From behind, over a cape', says: 'Long hair that falls over a cape.', back: true },
  backHairBelowCapWide: { name: 'From behind, under a wide hat', says: 'In the place of the one under a hat, for hats that leave more of it.', back: true },
  backHairBelowCapNarrow: { name: 'From behind, under a narrow hat', says: 'In the place of the one under a hat, for hats that leave less of it.', back: true },
};
/** The poses of a hair and how many frames each has. */
const HAIR_POSES = { walk1: 4, walk2: 4, stand1: 3, stand2: 3, alert: 3, swingO1: 3, swingO2: 3, swingO3: 3, swingOF: 4, swingT1: 3, swingT2: 3, swingT3: 3, swingTF: 4, swingP1: 3, swingP2: 3, swingPF: 4, stabO1: 2, stabO2: 2, stabOF: 3, stabT1: 3, stabT2: 3, stabTF: 4, shoot1: 3, shoot2: 5, shootF: 3, proneStab: 2, prone: 1, heal: 3, fly: 2, jump: 1, sit: 1, ladder: 2, rope: 2 };
const lookOf = (pose) => (pose === 'ladder' || pose === 'rope' ? 'backDefault' : 'default');
const partsIn = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => !k.startsWith('_'));
/** Whether a pose only points at the front or the back look, as nearly all do. */
function plainPose(tree, pose) {
  const look = lookOf(pose), has = partsIn(tree[look]).sort().join();
  return numbered(tree[pose]).every((f) => { const fr = tree[pose][f]; return partsIn(fr).sort().join() === has && partsIn(fr).every((p) => fr[p]?._uol === `../../${look}/${p}`); });
}
/** A hair as it is kept: without the poses that only point at its two looks. */
export function foldPoses(tree) {
  for (const pose of Object.keys(tree)) if (pose in HAIR_POSES && isObj(tree[pose]) && plainPose(tree, pose)) delete tree[pose];
  if (Array.isArray(tree._order)) delete tree._order;
  return tree;
}
/** The same as the game keeps it: every pose, pointing at the looks where it has no pictures of its own. */
export function unfoldPoses(tree) {
  const out = {};
  for (const k of ['info', 'default', 'backDefault']) if (tree[k]) out[k] = tree[k];
  for (const [pose, n] of Object.entries(HAIR_POSES)) {
    const look = lookOf(pose);
    out[pose] = tree[pose] || Object.fromEntries(Array.from({ length: n }, (_, f) => [f, Object.fromEntries(partsIn(tree[look]).map((p) => [p, { _uol: `../../${look}/${p}` }]))]));
  }
  for (const k of Object.keys(tree)) if (!(k in out) && k !== 'own' && !k.startsWith('_')) out[k] = tree[k];
  return out;
}

// ---------------------------------------------------------------- faces
/** The game's expressions in the order of their numbers (1 to 22), what each is called here, and what makes a character show it. */
export const EMOTES = { hit: ['Hit', 'F1, and when hurt'], smile: ['Smile', 'F2'], troubled: ['Troubled', 'F3'], cry: ['Crying', 'F4'], angry: ['Angry', 'F5'], bewildered: ['Bewildered', 'F6'], stunned: ['Stunned', 'F7'],
  vomit: ['Queasy', 'item 5160000'], oops: ['Panicky', 'item 5160001'], cheers: ['Sweetness', 'item 5160002'], chu: ['Smoochies', 'item 5160003'], wink: ['Wink', 'item 5160004'], pain: ['Ouch', 'item 5160005'], glitter: ['Sparkling eyes', 'item 5160006'],
  blaze: ['Flaming', 'item 5160007'], shine: ['Ray', 'item 5160008'], love: ['Goo goo', 'item 5160009'], despair: ['Whoa whoa', 'item 5160010'], hum: ['Constant sigh', 'item 5160011'], bowing: ['Drool', 'item 5160012'], hot: ['Dragon breath', 'item 5160013'], dam: ['Bleh', 'item 5160014'] };
/** What the plain face and the blink are called. */
export const FACE_FIRST = { default: ['The plain face', 'always, between the others'], blink: ['Blinking', 'every few seconds'] };
/** The key of an own expression in a face that has its own pictures for it. */
export const ownEmote = (item) => `own${item}`;

// ---------------------------------------------------------------- making the files
/** What a link in a file leads to (`chain`: the nodes from the root down to the one holding it). */
function follow(chain, uol) {
  const stack = chain.slice();
  for (const seg of uol.split('/')) { if (seg === '..') stack.pop(); else if (seg && seg !== '.') stack.push(stack[stack.length - 1]?.[seg]); if (!stack[stack.length - 1]) return null; }
  return stack[stack.length - 1];
}
/** Every picture of a tree: fn(node, its path, where it is). */
export function eachPicture(tree, fn) {
  const walk = (o, at) => { for (const [k, v] of Object.entries(o)) if (isObj(v) && k !== 'own') { if (isCanvas(v)) fn(v, at + k, o, k); walk(v, `${at}${k}/`); } };
  walk(tree, '');
}
const nodeIn = (tree, at) => { const chain = [tree]; for (const k of at.split('/')) { let n = chain[chain.length - 1]?.[k]; if (isObj(n) && typeof n._uol === 'string') n = follow(chain, n._uol); if (!isObj(n)) return null; chain.push(n); } return chain[chain.length - 1]; };
const moved = (a, b) => [0, 1].map((i) => (Number(a?.[i]) || 0) - (Number(b?.[i]) || 0));
/**
 * A hair or a face in one of its colours: { tree, paints: [{ node, paint, only }] }, the pictures still to be painted
 * (their _canvas is what they are painted from). `file(rel)`: a file of the game's, or null.
 */
export function inColour(k, tree, c, file) {
  const own = tree.own || {}, set = own.colours?.[c] || {}, base = Number(own.base) || 0, paints = [], out = structuredClone(tree), like = Number(own.like) || 0;
  delete out.own;
  const mark = like ? `${styleFile(k, inColourNo(k, styleOf(k, like).id, base)).slice(10)}/` : null, first = like ? file(`Character/${mark?.slice(0, -1)}`) : null, theirs = set.game ? file(styleFile(k, Number(set.game))) : null;
  eachPicture(out, (node, at) => {
    const mine = set.pics?.[at];
    if (isCanvas(mine)) { const { _at, ...keep } = node; for (const x of Object.keys(node)) delete node[x]; Object.assign(node, keep, structuredClone(mine)); return; }
    if (Number(c) === base) return;
    if (/(^|\/)hairShade(\/|$)/.test(at)) return;   // (the shadow on the skin: the same under every colour)
    // a picture still the game's is the game's own of that colour, moved as this one was
    const was = first && mark && node._canvas.startsWith(mark) ? nodeIn(first, at) : null, now = was && theirs ? nodeIn(theirs, at) : null;
    if (isCanvas(was) && isCanvas(now) && was._canvas === node._canvas) {
      const by = moved(node.origin, was.origin), map = JSON.stringify(node.map) === JSON.stringify(was.map) ? now.map : node.map;
      delete node._at;
      Object.assign(node, structuredClone({ ...now, origin: [(now.origin?.[0] || 0) + by[0], (now.origin?.[1] || 0) + by[1]], map, z: node.z, delay: node.delay }));
      if (node.delay === undefined) delete node.delay;
      return;
    }
    if (set.paint) paints.push({ node, paint: set.paint, only: k === 'face' ? own.iris || [] : null });
  });
  if (k === 'hair') out.info = { islot: 'Hr', vslot: 'H1H2H3H4H5H6HfHsHb', cash: 1, ...out.info };
  else out.info = { islot: 'Fc', vslot: 'Fc', cash: 1, ...out.info };
  return { tree: k === 'hair' ? unfoldPoses(out) : out, paints };
}
/** The files a style is made from, to have at hand before makeStyle(). */
export function sourcesOf(k, tree) {
  const own = tree?.own || {};
  if (k === 'skin') return [styleFile('skin', skinLike(own)), styleFile('skin', skinLike(own), 'head')];
  const like = Number(own.like) || 0, list = like ? [styleFile(k, inColourNo(k, styleOf(k, like).id, own.base || 0))] : [];
  for (const [, c] of coloursOf(tree)) if (c.game) list.push(styleFile(k, Number(c.game)));
  return [...new Set(list)];
}
export const GAME_SKINS = { 0: 'Light', 1: 'Tanned', 2: 'Dark', 3: 'Pale', 4: 'Blue', 5: 'Green', 9: 'White', 10: 'Pink', 11: 'Brown' };
const skinLike = (own) => (Object.hasOwn(GAME_SKINS, own?.like) ? Number(own.like) : 0);
/** Whether what a style's colours have in common is still as this file of the game's has it. */
function sameShape(k, tree, first) {
  const plain = (t) => { const o = structuredClone(t); delete o.own; return JSON.stringify(k === 'hair' ? foldPoses(o) : o, (key, v) => (key === '_at' ? undefined : v)); };
  return plain(tree) === plain(first);
}
/**
 * All a style is in the game: { files: [{ rel, tree, colour }], paints } (see inColour()). `file(rel)` gives a file of
 * the game's; `colours`: only these.
 */
export function makeStyle(k, id, tree, file, colours = null) {
  const files = [], paints = [];
  if (k === 'skin') {
    const own = tree.own || {};
    for (const part of ['body', 'head']) {
      const from = file(styleFile('skin', skinLike(own), part));
      if (!from) continue;
      const out = structuredClone(from);
      eachPicture(out, (node, at) => {
        const mine = own.pics?.[`${part}/${at}`];
        if (isCanvas(mine)) { delete node._at; Object.assign(node, structuredClone(mine)); } else if (own.paint) { delete node._at; paints.push({ node, paint: own.paint, only: null }); }
      });
      files.push({ rel: styleFile('skin', id, part), tree: out, colour: 0 });
    }
    return { files, paints };
  }
  // (one of the game's, changed under its own number: a colour nothing was done to is the game's file as it is)
  const like = Number(tree.own?.like) || 0, first = like && styleOf(k, like).id === id ? file(styleFile(k, inColourNo(k, id, tree.own.base || 0))) : null, asIs = !!first && sameShape(k, tree, first);
  for (const [c, set] of coloursOf(tree)) {
    if (colours && !colours.includes(c)) continue;
    const theirs = asIs && Number(set.game) === inColourNo(k, id, c) && !set.paint && !Object.keys(set.pics || {}).length ? file(styleFile(k, Number(set.game))) : null;
    if (theirs) { files.push({ rel: styleFile(k, inColourNo(k, id, c)), tree: structuredClone(theirs), colour: c }); continue; }
    const made = inColour(k, tree, c, file);
    files.push({ rel: styleFile(k, inColourNo(k, id, c)), tree: made.tree, colour: c });
    paints.push(...made.paints);
  }
  return { files, paints };
}
/** What each number of a style is called in the game: [[number, name]]. */
export function namesOfStyle(k, id, tree, words) {
  const name = String(words?.name || '').trim() || (k === 'hair' ? 'Hair' : k === 'face' ? 'Face' : 'Skin');
  if (k === 'skin') return [[id, name]];
  return coloursOf(tree).map(([c, set]) => { const colour = String(set.name || coloursFor(k)[c]?.[0] || c); return [inColourNo(k, id, c), k === 'hair' ? `${colour} ${name}` : `${name} (${colour})`]; });
}

// ---------------------------------------------------------------- making one
/** A style of yours from one of the game's: every colour the game has of it. `has(rel)`: whether the game has a file; `n`: the number copied. */
export function copyOfGame(k, n, tree, has) {
  const out = structuredClone(tree), { id, colour } = styleOf(k, n);
  delete out.own;
  if (k === 'skin') return { own: { like: n, paint: null, pics: {} } };
  if (k === 'hair') foldPoses(out);
  const colours = {};
  // (imported ones have up to ten; the game's own names stop at eight)
  for (let c = 0; c < 10; c++) if (has(styleFile(k, inColourNo(k, id, c)))) colours[c] = { name: coloursFor(k)[c]?.[0] || `Colour ${c + 1}`, game: inColourNo(k, id, c), paint: null, pics: {} };
  colours[colour] ??= { name: String(colour), game: n, paint: null, pics: {} };
  out.own = { like: n, base: colour, iris: [], colours };
  return out;
}
/** One with nothing drawn yet, in the first of the colours. */
export const emptyStyle = (k) => (k === 'skin' ? { own: { like: 0, paint: { main: '#ffeecc', to: '#c98d6b', shade: 100, hue: 0, sat: 0, light: 0 }, pics: {} } }
  : { info: {}, default: {}, ...(k === 'hair' ? { backDefault: {} } : {}), own: { like: 0, base: 0, iris: [], colours: { 0: { name: coloursFor(k)[0][0], game: 0, paint: null, pics: {} } } } });
/** A colour more, coloured from the one it is drawn in. */
export const newColour = (k, c, main) => ({ name: coloursFor(k)[c]?.[0] || `Colour ${c + 1}`, game: 0, paint: { main, to: coloursFor(k)[c]?.[1] || '#888888', shade: 100, hue: 0, sat: 0, light: 0 }, pics: {} });

// ---------------------------------------------------------------- what is kept
function cleanPaint(p) {
  if (!isObj(p)) return null;
  return { main: HEX.test(p.main) ? p.main.toLowerCase() : null, to: HEX.test(p.to) ? p.to.toLowerCase() : null, shade: int(p.shade, 0, 300, 100), hue: int(p.hue, -180, 180, 0), sat: int(p.sat, -100, 100, 0), light: int(p.light, -100, 100, 0) };
}
const cleanPics = (p) => Object.fromEntries(Object.entries(isObj(p) ? p : {}).filter(([at, v]) => /^[A-Za-z0-9_/]{1,80}$/.test(at) && isCanvas(v)).slice(0, 2000));
/** A style's tree as sent, made safe (changed in place). */
export function cleanStyle(k, tree) {
  const own = isObj(tree.own) ? tree.own : {};
  if (k === 'skin') { tree.own = { ...own, like: skinLike(own), paint: cleanPaint(own.paint), pics: cleanPics(own.pics) }; return tree; }
  const colours = {};
  for (const c of numbered(own.colours)) if (Number(c) < 10 && isObj(own.colours[c])) { const s = own.colours[c]; colours[c] = { name: String(s.name || '').slice(0, 40), game: int(s.game, 0, 49999, 0), paint: cleanPaint(s.paint), pics: cleanPics(s.pics) }; }
  const base = int(own.base, 0, 9, 0);
  colours[base] ??= { name: coloursFor(k)[base]?.[0] || String(base), game: 0, paint: null, pics: {} };
  tree.own = { ...own, like: int(own.like, 0, 49999, 0), base, iris: (Array.isArray(own.iris) ? own.iris : []).filter((h) => HEX.test(h)).map((h) => h.toLowerCase()).slice(0, 64), colours };
  if (int(own.gender, -1, 1, -1) < 0) delete tree.own.gender; else tree.own.gender = Number(own.gender);
  if (k === 'hair') foldPoses(tree);
  return tree;
}
/** What is wrong with a style, or still missing: `stop` would leave it broken in the game. */
export function styleProblems(k, rec) {
  const t = rec.tree || {}, stop = [], note = [];
  if (!String(rec.words?.name || '').trim()) stop.push('It has no name.');
  if (k === 'hair') {
    if (!partsIn(t.default).some((p) => p !== 'hairShade')) stop.push('It has no picture from the front.');
    else if (!isCanvas(t.default.hair)) note.push('It has nothing under a hat: with a hat on, the head is bald.');
    if (!partsIn(t.backDefault).length) stop.push('It has no picture from behind: on a ladder or a rope the head is bald.');
    else if (!['backHairBelowCap', 'backHairBelowCapWide', 'backHairBelowCapNarrow'].some((p) => isCanvas(t.backDefault[p]))) note.push('It has nothing from behind under a hat.');
  }
  if (k === 'face') {
    if (!isCanvas(t.default?.face)) stop.push('It has no plain face.');
    if (!numbered(t.blink).length) note.push('It doesn’t blink.');
    if (coloursOf(t).length > 1 && !t.own?.iris?.length && coloursOf(t).some(([c, s]) => c !== t.own.base && !s.game)) note.push('It isn’t said which colours are its eyes’, so its eye colours look the same.');
  }
  if (k === 'skin' && !t.own?.paint?.to && !Object.keys(t.own?.pics || {}).length) note.push('It is as the game’s: give it a colour.');
  return { stop, note };
}

// ---------------------------------------------------------------- salons and coupons
/** One thing a salon offers, or a coupon gives, made safe: { style, colours ('all', or [digits]), gender (-1 both, 0 male, 1 female) } and, in a salon, coupon (an item, 0: none) and meso. */
const cleanOffer = (e, sold) => ({ style: int(e.style, 0, 49999, 0), colours: Array.isArray(e.colours) ? [...new Set(e.colours.map((c) => int(c, 0, 9, 0)))].sort() : 'all', gender: int(e.gender, -1, 1, -1), ...(sold ? { coupon: int(e.coupon, 0, 5999999, 0), meso: int(e.meso, 0, 2147483647, 0) } : {}) });
const offers = (list, sold) => Object.fromEntries((isObj(list) ? numbered(list).map((k) => list[k]) : []).filter((e) => isObj(e) && Number.isFinite(Number(e.style)) && e.style !== null).slice(0, 200).map((e, i) => [i, cleanOffer(e, sold)]));
export const cleanSalon = (tree) => ({ says: String(tree?.says ?? '').slice(0, 400), closed: tree?.closed ? 1 : 0, styles: offers(tree?.styles, true) });
/** What a salon offers with what another does beside it: `mine` as it is, then what of `more` it hasn't. */
export function joinedSalon(mine, more) {
  const a = cleanSalon(mine), b = cleanSalon(more), list = numbered(a.styles).map((k) => a.styles[k]), has = new Set(list.map((o) => o.style));
  for (const k of numbered(b.styles)) if (!has.has(b.styles[k].style)) list.push(b.styles[k]);
  return { ...a, says: a.says || b.says, styles: Object.fromEntries(list.map((o, i) => [i, o])) };
}
/** What a coupon is: { styles, use: 'bag' (used from the bag) or 'salon', at: { 0: npc... } the salons that take it }. */
export const cleanCoupon = (s) => (isObj(s) ? { styles: offers(s.styles, false), use: s.use === 'salon' ? 'salon' : 'bag', at: Object.fromEntries((isObj(s.at) ? numbered(s.at).map((k) => int(s.at[k], 0, 9999999, 0)) : []).filter(Boolean).slice(0, 100).map((n, i) => [i, n])) } : null);
/** Who a hair or a face of yours is for: -1 anyone, 0 men, 1 women. */
export const styleGender = (tree) => int(tree?.own?.gender, -1, 1, -1);
/** Who gets what is offered: as the offer says, and never others than the style is for; null when that leaves nobody. */
export function offeredTo(offer, tree) {
  const of = int(offer.gender, -1, 1, -1), its = styleGender(tree);
  return its < 0 || its === of ? of : of < 0 ? its : null;
}
/** The numbers an offer comes to; `tree`: the style's, or null when it isn't in the game (then none of its colours are). */
export function numbersOf(offer, tree) {
  const k = kindOfStyle(offer.style);
  if (!tree) return [];
  if (k === 'skin') return [offer.style];
  const { id } = styleOf(k, offer.style);
  return coloursOf(tree).map(([c]) => c).filter((c) => offer.colours === 'all' || offer.colours.includes(c)).map((c) => inColourNo(k, id, c));
}
