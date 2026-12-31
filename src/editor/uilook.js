/**
 * A look for the game's UI, as it is kept: only what it changes. Its tree has a part for each file of the assets it
 * changes, by that file's place ("UI/UIWindow.img", "UI/Basic.img", "Map/Back/login.img"...), laid out as the file is
 * and holding nothing but the changed values: a picture of yours in place of one of the game's is
 * { _canvas, _w, _h } where that one is, and a button moved is a new origin. Everything it doesn't say stays the
 * game's own, so the assets are never written to and a look goes on working over a customs file made by hand.
 *
 * A value goes in place of the game's, { ... } is put into the game's, and null takes one away. One of the game's that
 * only leads to another (_uol) becomes a copy of that before anything is put into it.
 *
 * COLOURS is a file of its own the game's client reads: which colours of text and of plain boxes are drawn as which
 * others, for every window (every) and for each (windows / InventoryWin / #000000: "#ffffff").
 *
 * MOBILE UI (the phone's) is HTML the client makes, so what a look changes of it is in COLOURS too: mobile / colours,
 * the same kind of list for its style sheets, and mobile / rules, what each piece is given (mobilecss.js).
 *
 * A login screen (the kind login) is kept the same way: its changes to the login's own files (LOGIN_FILES), and LOGIN,
 * a file the client reads: { size ([across, down], when it isn't 800x600), zoom (of its signs and buttons, percent), colours, music, version: false, around, screens: { all, title, world, char, race, create (all three kinds of
 * character), explorer, knight, aran } },
 * where a screen can have a background (back, fit, colour), no scenery of the game's (scenery: false), pictures and
 * texts of its own (pictures: { 0: { frames | text, x, y, ... } }) and its boxes moved (boxes: { id: [right, down] }).
 *
 * Used by the editor's server as it publishes, and by the page to show it.
 */
import { SELECTOR, PICTURE } from './mobilecss.js';
import { GROUPS } from './lookrules.js';
import { DOES, WHEN, MENUS } from './loginart.js';

export const COLOURS = 'UI/CustomUI.img';
/** What the client adds to the bar, the emoji button: its own pictures, in no assets. */
export const OWN_UI = 'UI/Voyage.img';
/** The files a look may change, each with what it is called. */
export const UI_FILES = {
  'UI/StatusBar.img': 'Main bar', [OWN_UI]: 'Voyage’s own', 'UI/UIWindow.img': 'Windows', 'UI/Basic.img': 'Buttons, tabs, scroll bars and the cursor', 'UI/ChatBalloon.img': 'Chat balloons', 'UI/NameTag.img': 'Name tags',
  'UI/BuffIcon.img': 'Buff icons', 'UI/GuildBBS.img': 'Guild board', 'UI/GuildMark.img': 'Guild marks', 'UI/MapleTV.img': 'MapleTV', 'UI/CashShop.img': 'Cash Shop', 'UI/CashShopPreview.img': 'Cash Shop: preview', 'UI/ITC.img': 'MTS',
  'UI/ITCPreview.img': 'MTS: preview', 'UI/Logo.img': 'Logos', 'UI/tutorial.img': 'Tutorial', 'UI/DialogImage.img': 'Pictures in dialogues',
};
export const LOGIN = 'UI/CustomLogin.img';
/** The files a login screen may change. */
export const LOGIN_FILES = { 'UI/Login.img': 'Windows and buttons', 'Map/Obj/login.img': 'Logo, signs and scenery', 'Map/Back/login.img': 'Sky and background' };
export const ALL_FILES = { ...UI_FILES, ...LOGIN_FILES };
/** The kinds that are looks: one of each is in the game at a time. */
export const isLook = (kind) => kind === 'ui' || kind === 'login';
export const filesOfLook = (kind) => (kind === 'login' ? LOGIN_FILES : UI_FILES);
export const isLookFile = (rel) => rel === COLOURS || rel === LOGIN || Object.hasOwn(ALL_FILES, rel);
/** The steps of the login a screen of its own can be for, and what each is called; all: every one of them. */
export const LOGIN_STEPS = { all: 'Every screen', title: 'Title', world: 'Worlds', char: 'Characters', race: 'Kind of character', create: 'Every character creation', explorer: 'Explorer creation', knight: 'Cygnus Knight creation', aran: 'Aran creation' };
export const LOGIN_BOXES = ['sign', 'id', 'pw', 'check', 'board', 'looks', 'name', 'who'];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** A copy of `node` in which every link is replaced by a copy of what it leads to (`chain`: the nodes from the file's root down to it). */
export function inline(node, chain) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return node;
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object' && typeof v._uol === 'string') {
      const { target, stack } = follow(chain, v._uol);
      out[k] = target && typeof target === 'object' && typeof target._uol !== 'string' ? inline(target, stack) : undefined;
      if (out[k] === undefined) delete out[k];
    } else out[k] = v && typeof v === 'object' && !Array.isArray(v) ? inline(v, [...chain, v]) : v;
  }
  return out;
}
function follow(chain, link) {
  const stack = chain.slice();
  for (const seg of link.split('/')) { if (seg === '..') stack.pop(); else if (seg && seg !== '.') stack.push(stack[stack.length - 1]?.[seg]); }
  return { target: stack[stack.length - 1], stack };
}

/** A file of the assets with a look's part for it put in: a new tree (`base` is left as it is). */
export function dressed(base, over) {
  const out = structuredClone(base || {});
  const put = (into, from, chain) => {
    for (const [k, v] of Object.entries(from)) {
      if (k === '__proto__') continue;
      if (v === null) { delete into[k]; if (Array.isArray(into._order)) into._order = into._order.filter((x) => x !== k); continue; }
      if (!isObj(v)) { into[k] = structuredClone(v); continue; }
      if (typeof into[k]?._uol === 'string') { const { target, stack } = follow(chain, into[k]._uol); into[k] = isObj(target) && typeof target._uol !== 'string' ? inline(target, stack) : {}; }
      if (!isObj(into[k])) { into[k] = {}; if (Array.isArray(into._order) && !k.startsWith('_') && !into._order.includes(k)) into._order.push(k); }
      put(into[k], v, [...chain, into[k]]);
    }
  };
  if (isObj(over)) put(out, over, [out]);
  return out;
}

/** What is wrong with a look's (or a login screen's) tree, in words, or null. */
export function lookProblem(tree, kind = 'ui') {
  const files = filesOfLook(kind), extra = kind === 'login' ? LOGIN : COLOURS;
  for (const [rel, part] of Object.entries(tree)) {
    if (rel !== extra && !Object.hasOwn(files, rel)) return `There is no place for ${rel}: a ${kind === 'login' ? 'login screen' : 'look'} changes ${Object.keys(files).join(', ')}, and ${extra}.${kind === 'ui' && Object.hasOwn(LOGIN_FILES, rel) ? ' The login screen has a tab of its own.' : ''}`;
    if (!isObj(part)) return `${rel} has to be { ... }.`;
  }
  const c = tree[COLOURS], colours = (m, at) => { if (!isObj(m)) return `${at} has to be { ... }.`; for (const [k, v] of Object.entries(m)) if (typeof v !== 'string' || !COLOUR.test(v)) return `${at} / ${k} has to be a colour, as "#rrggbb" or "rgba(r, g, b, a)".`; return null; };
  if (kind === 'login') return tree[LOGIN] ? loginProblem(tree[LOGIN], colours) : null;
  if (!c) return null;
  for (const k of Object.keys(c)) if (!['every', 'windows', 'mobile', 'places'].includes(k)) return `There is no place for ${COLOURS} / ${k}: it has every, windows, mobile and places.`;
  if (c.places !== undefined) { const why = placesProblem(c.places); if (why) return why; }
  if (c.every !== undefined) { const why = colours(c.every, `${COLOURS} / every`); if (why) return why; }
  if (c.windows !== undefined) { if (!isObj(c.windows)) return `${COLOURS} / windows has to be { ... }.`; for (const [w, m] of Object.entries(c.windows)) { const why = colours(m, `${COLOURS} / windows / ${w}`); if (why) return why; } }
  if (c.mobile !== undefined) {
    const at = `${COLOURS} / mobile`;
    if (!isObj(c.mobile)) return `${at} has to be { ... }.`;
    for (const k of Object.keys(c.mobile)) if (k !== 'colours' && k !== 'rules') return `There is no place for ${at} / ${k}: it has colours and rules.`;
    if (c.mobile.colours !== undefined) { const why = colours(c.mobile.colours, `${at} / colours`); if (why) return why; }
    if (c.mobile.rules !== undefined) { if (!isObj(c.mobile.rules)) return `${at} / rules has to be { ... }.`; for (const [sel, r] of Object.entries(c.mobile.rules)) { const why = ruleProblem(sel, r); if (why) return `${at} / rules / ${sel}${why}`; } }
  }
  return null;
}
const range = (lo, hi) => [(v) => typeof v === 'number' && v >= lo && v <= hi, `a number from ${lo} to ${hi}`], colour = [(v) => typeof v === 'string' && COLOUR.test(v), 'a colour, as "#rrggbb" or "rgba(r, g, b, a)"'];
const picture = [(v) => isObj(v) && typeof v._canvas === 'string' && PICTURE.test(v._canvas), 'a picture of yours: { "_canvas": "_custom/ui/name.png", "_w": 32, "_h": 32 }'];
/** What a rule for a piece of MOBILE UI can say: what each has to be, tested and in words. */
const RULE = {
  fill: [(v) => colour[0](v) || (Array.isArray(v) && v.length === 2 && v.every(colour[0])), 'a colour, or two of them (top and bottom)'], ink: colour, edge: colour, line: range(0, 20), round: range(0, 200), see: range(0, 1), size: range(25, 400), corner: range(1, 200),
  picture, icon: picture, fit: [(v) => ['stretch', 'cover', 'whole', 'tile', 'frame'].includes(v), 'stretch, cover, whole, tile or frame'], shadow: [(v) => v === false, 'false'], hide: [(v) => v === true, 'true'],
  move: [(v) => Array.isArray(v) && v.length === 2 && v.every(range(-2000, 2000)[0]), 'two numbers: right and down'],
};
const whole = (lo, hi) => [(v) => Number.isInteger(v) && v >= lo && v <= hi, `a whole number from ${lo} to ${hi}`], words = (most) => [(v) => typeof v === 'string' && v.length <= most, `text, up to ${most} letters`], truth = (v) => [(x) => x === v, String(v)];
const pair = (lo, hi) => [(v) => Array.isArray(v) && v.length === 2 && v.every(range(lo, hi)[0]), 'two numbers: right and down'], FITS = [(v) => ['stretch', 'cover', 'whole', 'tile'].includes(v), 'stretch, cover, whole or tile'];
/** What a login screen's file can say. */
const one = (list) => [(v) => list.includes(v), `one of ${list.join(', ')}`];
const LOGIN_ITEM = {
  name: words(60), frames: [(v) => isObj(v) && Object.keys(v).length > 0 && Object.values(v).every((f) => picture[0](f) && (f.delay === undefined || range(10, 60000)[0](f.delay))), '{ "0": a picture of yours with its delay in ms, "1": ... }'],
  text: words(500), ink: colour, edge: colour, font: whole(6, 120), bold: truth(true), face: [(v) => ['Arial', 'Tahoma', 'Georgia', 'Verdana', 'Courier New', 'Impact', 'Comic Sans MS'].includes(v), 'Arial, Tahoma, Georgia, Verdana, Courier New, Impact or Comic Sans MS'],
  x: whole(-4000, 4000), y: whole(-4000, 4000), size: range(5, 1000), see: range(0, 1), flip: truth(true), at: one(['sky', 'back', 'front']), drift: pair(-1000, 1000), bob: pair(0, 1000),
  hide: truth(true),
  link: [(v) => typeof v === 'string' && /^https?:\/\/[^\s"<>]{3,300}$/.test(v), 'an address that begins with https:// or http://'],
};
const fourth = (n) => [(v) => Array.isArray(v) && v.length === n && v.every(range(-4000, 4000)[0]), n === 2 ? 'two numbers: x and y' : 'four numbers: x, y, width and height'];
/** What a rule for a thing in a window can say (lookrules.js). */
const PIECE = {
  pic: [(v) => typeof v === 'string' && /^[A-Za-z]+\/[^\s"<>]{3,300}$/.test(v) && !v.includes('..'), 'the place of a picture in the asset files, as "UI/UIWindow.img/Item/BtSort"'], kind: [(v) => ['text', 'box', 'area', 'spot'].includes(v), 'text, box, area or spot'], at: null, group: [(v) => Object.hasOwn(GROUPS, v), Object.keys(GROUPS).join(', ')], apart: truth(true),
  part: [(v) => ['small', 'full', 'worn', 'pet', 'taming', 'book'].includes(v), 'small, full, worn, pet, taming or book'], room: whole(1, 40),
  tint: [(v) => isObj(v) && Object.keys(v).length > 0 && Object.entries(v).every(([k, c]) => /^#[0-9a-f]{6}$/.test(k) && colour[0](c)), 'colours by what they were: { "#000000": "#ffffff" }'],
  hold: [(v) => ['left', 'right'].includes(v), 'left or right'], does: one(DOES), when: one(WHEN),
  move: pair(-2000, 2000), hide: truth(true), size: range(25, 400), see: range(0, 1), flip: truth(true), ink: colour, edge: colour, font: range(6, 72), bold: [(v) => typeof v === 'boolean', 'true or false'], face: LOGIN_ITEM.face, align: [(v) => ['left', 'center', 'right'].includes(v), 'left, center or right'], say: words(200),
};
/** What a picture or a text of yours can be on a window, beside what it can on a login screen (loginart.js). */
const SMART = { at: one(['sky', 'back', 'front', ...MENUS]), frames: LOGIN_ITEM.frames, over: LOGIN_ITEM.frames, down: LOGIN_ITEM.frames, does: one(DOES), when: one(WHEN), hold: one(['left', 'right', 'across', 'log', 'line']), align: one(['center', 'right']), shows: [(v) => typeof v === 'string' && v.length <= 60 && /^(?:hp|mp|exp|me|(?:icon:)?[a-z]+(?:\.[a-z0-9]+)*)$/.test(v), 'hp, mp, exp, me, one of the game’s values (docs/JSON.md), or "icon:" and one'], gap: whole(-20, 40), part: one(['small', 'full', 'worn', 'pet', 'taming', 'book']),
  jobs: [(v) => Array.isArray(v) && v.length === 1 && isJob(v[0]), 'the number of the job whose tab it is, as [4200]'],
  glyphs: [(v) => isObj(v) && Object.keys(v).length > 0 && Object.entries(v).every(([k, f]) => /^(?:[A-Za-z0-9]|slash|dot|percent|open|close|comma|space)$/.test(k) && picture[0](f)), '{ "0": a picture of yours, "1": ..., "slash", "dot", "percent", "open", "close", "comma", "space" }'] };
/** What the bar as a whole can be told (lookrules.js: readBar). */
const HOLD = one(['left', 'right']), BAR = { own: truth(true), slots: null, chat: null }, BAR_SLOTS = { at: pair(-4000, 4000), step: pair(16, 200), panels: whole(1, 4), hold: HOLD }, BAR_CHAT = { at: pair(-4000, 4000), w: whole(300, 900), h: whole(26, 507), hold: HOLD, back: colour };
const barProblem = (b, at, name) => (!/^StatusBar(@|$)/.test(name) ? `${at}: only the bar (StatusBar) has that.` : saysOf(BAR, b, at) || [['slots', BAR_SLOTS], ['chat', BAR_CHAT]].map(([k, has]) => (b[k] === undefined ? null : saysOf(has, b[k], `${at} / ${k}`) || (b[k].at ? null : `${at} / ${k} needs at: [x, y].`))).find(Boolean) || null);
const isJob = (j) => Number.isInteger(j) && j >= 0 && j <= 9999;
const CLASS_TABS = [(v) => isObj(v) && Object.entries(v).every(([k, rows]) => /^\d{1,4}$/.test(k) && isObj(rows) && Object.keys(rows).length > 0 && Object.keys(rows).length <= 12 && Object.entries(rows).every(([n, r]) => /^\d{1,2}$/.test(n) && isObj(r) && isJob(r.job) && Object.keys(r).every((x) => x === 'job' || x === 'says') && (r.says === undefined || (typeof r.says === 'string' && r.says.length <= 20)))), 'each class’s tabs by its last job: { "232": { "0": { "job": 0 }, "1": { "job": 4200, "says": "V" } } }'];
const PLACE = { size: range(50, 300), see: range(0, 1), face: LOGIN_ITEM.face, pictures: null, pieces: null, layers: null, bar: null, pets: one(['page']), jobs: CLASS_TABS };
/** One thing put over another (lookrules.js: layers). */
const LAYER_NAME = /^(?:text:-?\d+,-?\d+|box:(?:-?\d+,){3}-?\d+|group:[\w.]{1,24}|own:(?:[a-z]+:)?\d{1,6}|[A-Za-z]+\/[^\s"<>]{3,300})$/;
const layer = (none) => [(v) => typeof v === 'string' && ((none && v === '') || (LAYER_NAME.test(v) && !v.includes('..'))), `a layer: the place of a picture, or "text:x,y", "box:x,y,w,h", "group:name" or "own:0"${none ? ', or "" for the bottom' : ''}`];
const LAYER = { put: layer(false), over: layer(true) };
const layersProblem = (list, at) => eachProblem(list, LAYER, at, (r, here) => (r.put === undefined || r.over === undefined ? `${here} has to have put and over.` : null));
const saysOf = (has, v, at) => { if (!isObj(v)) return `${at} has to be { ... }.`; for (const [k, x] of Object.entries(v)) { if (!Object.hasOwn(has, k)) return `${at} has ${k}, which isn’t one of ${Object.keys(has).join(', ')}.`; if (has[k] && !has[k][0](x)) return `${at} / ${k} has to be ${has[k][1]}.`; } return null; };
/** Each of a list of numbered things; `more(thing, where)`: what else is wrong with one. */
function eachProblem(list, has, at, more) {
  if (!isObj(list)) return `${at} has to be { ... }.`;
  for (const [n, r] of Object.entries(list)) { const why = /^\d{1,6}$/.test(n) ? saysOf(has, r, `${at} / ${n}`) || more(r, `${at} / ${n}`) : `${at}: ${n} has to be a number.`; if (why) return why; }
  return null;
}
const piecesProblem = (list, at) => eachProblem(list, PIECE, at, (r, here) => {
  if ([r.pic, r.kind, r.group].filter((v) => v !== undefined).length !== 1) return `${here} has to have one of pic, kind and group, to say what it is for.`;
  const four = r.kind && fourth(r.kind === 'text' ? 2 : 4);
  return four && !four[0](r.at) ? `${here} / at has to be ${four[1]}.` : (r.does || r.when) && !r.pic ? `${here}: only a button (pic) has does or when.` : null;
});
function placesProblem(all) {
  const { link, ...PLAIN } = LOGIN_ITEM, ITEM = { ...PLAIN, ...SMART };
  if (!isObj(all)) return `${COLOURS} / places has to be { ... }.`;
  for (const [w, p] of Object.entries(all)) {
    const at = `${COLOURS} / places / ${w}`;
    const why = saysOf(PLACE, p, at) || (p.pictures !== undefined && eachProblem(p.pictures, ITEM, `${at} / pictures`, (r, here) => ((/^(me$|icon:)/.test(r.shows || '') ? r.frames || r.text !== undefined : !r.frames === (r.text === undefined)) ? `${here} has to have either frames or text${/^(me$|icon:)/.test(r.shows || '') ? ', and none when it shows me' : ''}.` : null))) || (p.bar !== undefined && barProblem(p.bar, `${at} / bar`, w)) || (p.pieces !== undefined && piecesProblem(p.pieces, `${at} / pieces`)) || (p.layers !== undefined && layersProblem(p.layers, `${at} / layers`));
    if (why) return why;
  }
  return null;
}
const LOGIN_SCREEN = { back: picture, fit: FITS, colour, scenery: truth(false), sky: truth(false) };
function loginProblem(t, colours) {
  const says = (has, v, at, what) => { if (!isObj(v)) return `${at} has to be { ... }.`; for (const [k, x] of Object.entries(v)) { if (!Object.hasOwn(has, k)) return `${at} has ${k}, which isn’t one of ${what}.`; if (has[k] && !has[k][0](x)) return `${at} / ${k} has to be ${has[k][1]}.`; } return null; };
  const why = says({ colours: null, screens: null, around: null, version: truth(false), size: [(v) => Array.isArray(v) && v.length === 2 && v.every((x) => Number.isInteger(x) && x >= 480 && x <= 3840), 'two whole numbers from 480 to 3840: across and down'], zoom: range(50, 500), music: [(v) => v === '' || (typeof v === 'string' && /^[\w .-]{1,40}\/[^\\"<>]{1,80}$/.test(v)), 'a track, as "BgmUI/Title" or "BgmCustom/name", or "" for none'] }, t, LOGIN, 'size, zoom, colours, music, version, around and screens')
    || (t.colours !== undefined && colours(t.colours, `${LOGIN} / colours`)) || (t.around !== undefined && says({ colour, picture, fit: FITS }, t.around, `${LOGIN} / around`, 'colour, picture and fit'));
  if (why) return why;
  if (t.screens !== undefined && !isObj(t.screens)) return `${LOGIN} / screens has to be { ... }.`;
  for (const [step, s] of Object.entries(t.screens || {})) {
    const at = `${LOGIN} / screens / ${step}`;
    if (!Object.hasOwn(LOGIN_STEPS, step)) return `There is no place for ${at}: it is one of ${Object.keys(LOGIN_STEPS).join(', ')}.`;
    const bad = says({ ...LOGIN_SCREEN, pictures: null, boxes: null, pieces: null, layers: null }, s, at, 'back, fit, colour, scenery, sky, pictures, boxes, pieces and layers') || (s.boxes !== undefined && says(Object.fromEntries(LOGIN_BOXES.map((k) => [k, pair(-4000, 4000)])), s.boxes, `${at} / boxes`, LOGIN_BOXES.join(', ')));
    if (bad) return bad;
    if (s.pieces !== undefined) { const why = step === 'all' || step === 'create' ? `${at} can’t have pieces: they are for one screen.` : piecesProblem(s.pieces, `${at} / pieces`); if (why) return why; }
    if (s.layers !== undefined) { const why = step === 'all' || step === 'create' ? `${at} can’t have layers: they are for one screen.` : layersProblem(s.layers, `${at} / layers`); if (why) return why; }
    if (s.pictures !== undefined && !isObj(s.pictures)) return `${at} / pictures has to be { ... }.`;
    for (const [n, p] of Object.entries(s.pictures || {})) { const w = says(LOGIN_ITEM, p, `${at} / pictures / ${n}`, Object.keys(LOGIN_ITEM).join(', ')) || (!p.frames && !p.text ? `${at} / pictures / ${n} needs frames or text.` : null); if (w) return w; }
  }
  return null;
}
function ruleProblem(sel, r) {
  if (!SELECTOR.test(sel)) return ': that is no piece of MOBILE UI.';
  if (!isObj(r)) return ' has to be { ... }.';
  for (const [k, v] of Object.entries(r)) { if (!Object.hasOwn(RULE, k)) return ` has ${k}, which isn’t one of ${Object.keys(RULE).join(', ')}.`; if (!RULE[k][0](v)) return ` / ${k} has to be ${RULE[k][1]}.`; }
  return null;
}
export const COLOUR = /^(#[0-9a-f]{6}|rgba?\([0-9., ]{5,40}\))$/i;
/** The pictures of a look the editor made itself (painted, recoloured...) are called this and a name made from what is in them. */
export const MADE_PIC = 'made--';
