/** Items, equips and monsters. */
import { MOVES, plainEffect } from '../../src/editor/effectitems.js';
import { THROWN, isThrowable, setRecharges, thrownKind } from '../../src/editor/throwables.js';
import { isCanvas } from '../../src/assets.js';
import { str, int, num, bool, one, arr, obj, ref, any, api, wrong, isObj, idOf, itemOf, jobOf, open, save, called, nameOf, numberFor, slug, RESTART } from '../kit.mjs';
import { SOURCE, RECOLOUR, make, within, keep, recoloured, sizeTo } from '../pics.mjs';
import { ANIMATION, animation, kept } from './art.mjs';
import { canvasOf, character, pictureOf, poseFrames, posesOf, strip, sheet, trim } from '../draw.mjs';
import { noSuchSkill, publish, problemsOf, wear } from './general.mjs';
import { placeLife, PLACE } from './maps.mjs';
import { mobSkillOf } from './mobskills.mjs';
import { isMadeJob } from '../../src/editor/made.js';
import { ALL, setWearers } from '../../src/editor/wearrule.js';
import { giveCastPose, partsOfSkill } from '../../src/editor/mobskills.js';
import { SOUNDS, putSounds } from './reactors.mjs';

const folderOf = (name) => slug(name, 30).replace(/_/g, ' ');
const iconNode = (k) => ({ origin: [-Math.round((32 - k.canvas.width) / 2), k.canvas.height], ...k.node });
/** An icon from a source, no larger than the game's. */
async function iconOf(s, kind, name, a) { const c = await make(s, { kind, answer: a }); return iconNode(await keep(within(c, 32, 32), kind, `${slug(name, 26)}_icon`, { folder: folderOf(name) })); }
async function closing(kind, rec, x, a, fresh, more = '') {
  const say = called(kind, rec.id, nameOf(kind, rec));
  a.did(`${fresh ? 'made' : 'changed'} ${say}`).lines.unshift(`${fresh ? 'Made' : 'Changed'} ${say}, a draft.${more}`);
  for (const b of await problemsOf(kind, rec)) a.note(b);
  if (x.publish) { const p = await publish(kind, rec.id, a); if (x.place && a.may.publish) p.push(...await publish('map', await idOf('map', x.place.map), a)); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
}

// ---------------------------------------------------------------- items
const TYPES = { use: [2000000, 'drunk, eaten or used from the Use tab'], scroll: [2040000, 'an upgrade scroll'], etc: [4000000, 'a thing monsters drop, or a material'], quest: [4031000, 'for a quest: can’t be traded or sold'], chair: [3010000, 'sat on'], cash_effect: [5010000, 'sold in the Cash Shop: hearts, an aura, wings... about whoever uses it. Give worn'], box: [2022428, 'opened for one of several prizes: give prizes'], star: [2070000, 'thrown with a claw: give flies'], arrow: [2060000, 'shot with a bow'], bolt: [2061000, 'shot with a crossbow'], bullet: [2330000, 'shot with a gun'], cash_star: [5021000, 'sold in the Cash Shop: how all the stars of whoever has it look. Give flies'] };
const EFFECT = { hp: 'hp', mp: 'mp', hp_percent: 'hpR', mp_percent: 'mpR', seconds: 'time', weapon_attack: 'pad', magic_attack: 'mad', weapon_defense: 'pdd', magic_defense: 'mdd', accuracy: 'acc', avoidability: 'eva', speed: 'speed', jump: 'jump' };
export const STATS = { str: 'incSTR', dex: 'incDEX', int: 'incINT', luk: 'incLUK', hp: 'incMHP', mp: 'incMMP', weapon_attack: 'incPAD', magic_attack: 'incMAD', weapon_defense: 'incPDD', magic_defense: 'incMDD', accuracy: 'incACC', avoidability: 'incEVA', speed: 'incSpeed', jump: 'incJump' };
const STAT = obj(Object.fromEntries(Object.keys(STATS).map((k) => [k, int()])), [], 'What it adds');
const setStats = (info, s) => { for (const [k, v] of Object.entries(s || {})) if (v) info[STATS[k]] = v; else delete info[STATS[k]]; };

// ---------------------------------------------------------------- equips
/** Sorts of equip: how their numbers start. */
const SORTS = { hat: 100, face_accessory: 101, eye_accessory: 102, earring: 103, top: 104, overall: 105, bottom: 106, shoes: 107, gloves: 108, shield: 109, cape: 110, ring: 111, pendant: 112, belt: 113, medal: 114,
  sword: 130, axe: 131, mace: 132, dagger: 133, wand: 137, staff: 138, two_handed_sword: 140, two_handed_axe: 141, two_handed_mace: 142, spear: 143, polearm: 144, bow: 145, crossbow: 146, claw: 147, knuckle: 148, gun: 149, cash_weapon: 170 };
const sortOf = (id) => Object.keys(SORTS).find((k) => SORTS[k] === Math.floor(id / 10000));
const isWeapon = (id) => id >= 1300000 && id < 1800000, SWUNG = new Set([130, 131, 132, 133, 137, 138, 140, 141, 142, 143, 144, 170]), BOXED = new Set([100, 101, 102, 103, 109]);
/** A class made here, by its name, one of its jobs' or a number. */
async function classNamed(v) {
  const want = String(v).trim().toLowerCase(), c = ((await api('/made')).classes || []).find((x) => String(x.name || '').trim().toLowerCase() === want), id = c?.id ?? await jobOf(v);
  if (!isMadeJob(id)) wrong(`“${v}” is one of the game’s jobs: say warrior, magician, bowman, thief or pirate for those.`);
  return Math.floor(id / 100) * 100;
}
const JOBS = { all: 0, beginner: 32, warrior: 1, magician: 2, bowman: 4, thief: 8, pirate: 16 };
/** The first of the game's equips of a sort, for everyone to wear: what a new one is made from when nobody says. */
async function plainOf(sort) {
  const p = SORTS[sort] * 10000;
  for (const from of [p + 2000, p, p + 1000]) { const some = Array.from({ length: 1000 }, (_, i) => from + i), here = await api('/here', { method: 'POST', body: { keys: some.map((n) => `equip:${n}`) } }), id = some.find((n) => here[`equip:${n}`]?.here === 'game' || here[`equip:${n}`]?.here === true || (here[`equip:${n}`]?.here && here[`equip:${n}`].here !== 'own')); if (id) return id; }
  return wrong(`There is no ${sort} here to make one from: give like.`);
}
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
/** The long way of what is drawn: { mid, angle, lo, hi (how far it goes from its middle, along and against) }. */
function axis(c) {
  const d = pixels(c), w = c.width; let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 40) { const x = p % w, y = (p / w) | 0; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; }
  if (!n) return null;
  const mx = sx / n, my = sy / n, a = 0.5 * Math.atan2(2 * (xy / n - mx * my), xx / n - mx * mx - (yy / n - my * my)), cs = Math.cos(a), sn = Math.sin(a);
  let lo = 0, hi = 0;
  for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 40) { const t = ((p % w) - mx) * cs + (((p / w) | 0) - my) * sn; if (t < lo) lo = t; if (t > hi) hi = t; }
  return { mid: [mx, my], angle: a, lo, hi };
}
/** How alike two canvases of a size are where they are drawn, 0 to 1. */
function alike(a, b) { const p = pixels(a), q = pixels(b); let both = 0, any0 = 0; for (let i = 3; i < p.length; i += 4) { const x = p[i] > 60, y = q[i] > 60; if (x && y) both++; if (x || y) any0++; } return any0 ? both / any0 : 0; }
const POINTS = { up: -Math.PI / 2, right: 0, down: Math.PI / 2, left: Math.PI, up_right: -Math.PI / 4, up_left: -Math.PI * 3 / 4, down_right: Math.PI / 4, down_left: Math.PI * 3 / 4 };

/**
 * A weapon's own picture put in every one of its frames, where the game's was: turned the way that one points, its
 * handle in the hand. `points`: which way its tip points in the picture.
 */
async function rearm(tree, id, pic, { points = 'up_right', size = 1, hold = 0.06 }, put) {
  const c = await character({ equips: [id] }, [[id, tree]]), hands = new Map(), plain = (n) => n._canvas.replace(/^Character\//, '');   // (a file as it is worn has the folder before it, as it is kept it hasn't)
  for (const pose of c.actionList()) for (let f = 0; f < c.frameCount(pose); f++) {
    const parts = c.compose(pose, f), arm = parts.find((p) => p.node.group === 'skin' && p.node.map?.hand);
    for (const p of parts) if (c.weapon && !hands.has(plain(p.node)) && /Weapon\/|weapon/i.test(`${p.node._canvas}${p.node.z}`) && arm && p.node !== arm.node && !/^0000|^0001/.test(plain(p.node))) { const o = arm.node.origin || [0, 0]; hands.set(plain(p.node), [arm.x + o[0] + arm.node.map.hand[0] - p.x, arm.y + o[1] + arm.node.map.hand[1] - p.y]); }
  }
  const from = POINTS[points], cs = Math.cos(from), sn = Math.sin(from);
  // the picture's own handle and tip: how far it goes along the way it points
  const d = pixels(pic), w = pic.width; let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 40) { const x = p % w, y = (p / w) | 0, t = x * cs + y * sn; lo = Math.min(lo, t); hi = Math.max(hi, t); sum += -x * sn + y * cs; n++; }
  const across = sum / n, long = hi - lo, grip = [lo * cs - across * sn, lo * sn + across * cs], swung = SWUNG.has(Math.floor(id / 10000)), made = new Map();
  let done = 0;
  const each = async (o, path) => {
    for (const [k, v] of Object.entries(o)) {
      if (!isObj(v) || k === 'info') continue;
      if (typeof v._canvas !== 'string') { await each(v, [...path, k]); continue; }
      if (!made.has(v._canvas)) {
        const was = await pictureOf(v, 'Character'), ax = was && axis(was);
        if (!ax || ax.hi - ax.lo < 6 || /effect/i.test(k)) { made.set(v._canvas, null); continue; }
        const L = (ax.hi - ax.lo) * size, k1 = L / long, ends = [[ax.lo, ax.angle], [-ax.hi, ax.angle + Math.PI]].map(([t, ang]) => ({ ang, at: [ax.mid[0] + Math.cos(ang) * t, ax.mid[1] + Math.sin(ang) * t] })), hand = hands.get(plain(v));
        let tries = ends;
        if (swung && hand) { const far = ends.map((e) => Math.hypot(e.at[0] - hand[0], e.at[1] - hand[1])); if (Math.abs(far[0] - far[1]) > 4) tries = [ends[far[0] < far[1] ? 0 : 1]]; }
        const pad = Math.ceil(Math.max(L, pic.height * k1, pic.width * k1)) + 8, W = was.width + pad * 2, H = was.height + pad * 2, base = canvasOf(W, H);
        base.getContext('2d').drawImage(was, pad, pad);
        let best = null;
        for (const e of tries) for (const flip of [1, -1]) {
          const c1 = canvasOf(W, H), g = c1.getContext('2d');
          g.imageSmoothingEnabled = k1 < 1; g.imageSmoothingQuality = 'high';
          // (made larger or smaller about its handle, which stays where the old one's was)
          const h0 = (ax.hi - ax.lo) * hold * (size - 1);
          g.translate(pad + e.at[0] - Math.cos(e.ang) * h0, pad + e.at[1] - Math.sin(e.ang) * h0); g.rotate(e.ang); g.scale(k1, k1 * flip); g.rotate(-from); g.translate(-grip[0], -grip[1]); g.drawImage(pic, 0, 0);
          const s = alike(base, c1) + (flip > 0 ? 0.01 : 0);
          if (!best || s > best.s) best = { s, c: c1 };
        }
        const t = trim(best.c, 8);
        made.set(v._canvas, t ? { ...(await put(t.canvas, made.size)), dx: pad - t.x, dy: pad - t.y } : null);
      }
      const m = made.get(v._canvas);
      if (m) { v.origin = [(v.origin?.[0] || 0) + m.dx, (v.origin?.[1] || 0) + m.dy]; Object.assign(v, m.node); done++; }
    }
  };
  await each(tree, []);
  return done;
}
/**
 * A picture put in the place of each of an equip's (a hat, glasses, a shield): as wide, on the same middle, its bottom
 * where theirs was. `brow`: a hat that nobody said what it is like, sat on the head as most of the game's are (45 wide,
 * its bottom 11 under the brow in front and 15 behind).
 */
async function redress(tree, pic, back, { size = 1, move = [0, 0], brow = false }, put) {
  const made = new Map(), front = Object.values(tree).flatMap((v) => (isObj(v) ? Object.values(v) : [])).find((v) => v?._canvas), wide = brow ? 45 : front?._w || pic.width;
  const each = async (o) => {
    for (const [k, v] of Object.entries(o)) {
      if (!isObj(v) || k === 'info') continue;
      if (typeof v._canvas !== 'string') { await each(v); continue; }
      const rear = /back/i.test(v.z || ''), key = v._canvas;
      if (!made.has(key)) { const src = rear && back ? back : pic, w = Math.max(1, Math.round((brow || rear || Math.abs(v._w - wide) < 6 ? wide : v._w) * size)), c = sizeTo(src, w, Math.max(1, Math.round((src.height * w) / src.width))); made.set(key, { ...(await put(c, made.size)), w: c.width, h: c.height }); }
      const m = made.get(key), o0 = v.origin || [0, 0];
      const b = brow && v.map?.brow;
      v.origin = b ? [Math.round(m.w / 2 - 5 - b[0] - move[0]), Math.round(m.h - (rear ? 15 : 11) - b[1] - move[1])] : [Math.round(o0[0] - (v._w - m.w) / 2 - move[0]), Math.round(o0[1] - (v._h - m.h) - move[1])];
      Object.assign(v, m.node);
    }
  };
  await each(tree);
  return made.size;
}

// ---------------------------------------------------------------- monsters
let levels = null;
/** What the game's monsters of about a level have, the middle one of each value. (Read once: every one of them.) */
async function usual(level) {
  if (!levels) {
    levels = [];
    const names = await fetch('/assets/String/Mob.img.json').then((r) => r.json()), ids = Object.keys(names).map(Number).filter((n) => n >= 100100 && n < 8800000), next = ids.values();
    const some = async () => { for (const id of next) { const t = await fetch(`/assets/Mob/${String(id).padStart(7, '0')}.img.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null), i = t?.info; if (i && !i.boss && Number(i.maxHP) > 1 && Number(i.exp) > 0 && Number(i.level) > 0) levels.push(Object.fromEntries(['level', 'maxHP', 'maxMP', 'exp', 'PADamage', 'PDDamage', 'MADamage', 'MDDamage', 'acc', 'eva', 'pushed'].map((k) => [k, Number(i[k]) || 0]))); } };
    await Promise.all(Array.from({ length: 24 }, some));
  }
  if (!levels.length) return null;
  let near = [];
  for (let d = 0; d < 60 && near.length < 5; d++) near = levels.filter((m) => Math.abs(m.level - level) <= d);
  return Object.fromEntries(Object.keys(near[0]).map((k) => { const v = near.map((m) => m[k]).sort((p, q) => p - q); return [k, v[v.length >> 1]]; }));
}
const DROP = obj({ item: ref('Which item'), mesos: arr(int(), 'Or mesos, [least, most]', { minItems: 2, maxItems: 2 }), chance: num('How often, in percent', { minimum: 0.0001, maximum: 100 }), min: int(undefined, { minimum: 1 }), max: int(undefined, { minimum: 1 }), quest: int('Only for those on this quest') }, ['chance']);
const body = (f) => ({ lt: [-f.origin[0], -f.origin[1]], rb: [f.canvas.width - f.origin[0], f.canvas.height - f.origin[1]] });
const faded = (c, o, squash = 1) => { const x = canvasOf(c.width, c.height), g = x.getContext('2d'); g.globalAlpha = o; g.drawImage(c, 0, c.height * (1 - squash), c.width, c.height * squash); return x; };
const lit = (c) => { const x = canvasOf(c.width, c.height), g = x.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, 0, c.width, c.height); return x; };

/** How an attack of a monster's finds whom it hits, in the order of info/type. */
const AIMS = { close: 'whoever is in reach', shot: 'one, at once', ball: 'one, with something that flies', spots: 'several spots on the ground', high_spots: 'several spots at a set height' };
const ATTACK = obj({
  kind: one(Object.keys(AIMS), Object.entries(AIMS).map(([k, v]) => `${k}: ${v}`).join('; ')), reach: int('How far it reaches, in pixels', { minimum: 10, maximum: 3000 }), both_sides: bool('For close: behind it too'), spots: int('How many spots at once (4)', { minimum: 1, maximum: 30 }), after_ms: int('How long into the pose it hits', { minimum: 0, maximum: 10000 }), damage: int('Its attack for this one (its own when left out)', { minimum: 1 }), magic: bool('Magic damage'), mp: int('MP it takes (0)', { minimum: 0 }), knocks_back: bool(),
  gives: obj({ id: ref('A monster skill that curses, the person’s own or the game’s'), skill: int('Or what it does: 120 seal, 121 darkness, 122 weakness, 123 stun, 124 curse, 125 poison, 126 slow, 127 dispel, 128 seduce'), level: int('and its level', { minimum: 1 }) }, [], 'A bad state for whoever it hits'), ball: ANIMATION, hit: ANIMATION, effect: ANIMATION, warning: ANIMATION,
}, [], 'One attack. ball: what flies; hit: on whoever is hit; effect: on the monster itself; warning: on the ground before spots hit');
const MOBSKILL = obj({ id: ref('A monster skill, the person’s own (make_monster_skill) or the game’s'), skill: int('Or what it does: guide tables (Monster skills), 100 attack up, 114 heal, 120 seal, 121 darkness...'), level: int('and its level', { minimum: 1 }), pose: int('Which pose it takes: 1 is skill1 (1 when left out)', { minimum: 1, maximum: 9 }), after_ms: int('How long into the pose it happens (0)', { minimum: 0 }) });
/** Which one is meant, as a monster keeps it: { skill, level }. */
async function skillLevel(s, a) { const { type: skill, level } = partsOfSkill(await mobSkillOf(s, a)), why = await noSuchSkill(skill, level); if (why) wrong(why); return { skill, level }; }

export default [
  {
    name: 'make_item', title: 'Make an item', idempotent: false,
    description: 'Makes an item for the Use, Etc or Set-up tab, or changes one (give its id): potions, food, scrolls, quest items, materials, chairs, and the effects the Cash Shop sells to wear about you. Give its icon as any picture (an SVG or pixel art you draw works well at 32 by 32; it is made to fit). For weapons and clothes use make_equip.',
    input: obj({
      id: int('The item to change. Left out: a new one'), name: str('Its name'), description: str('What it says when pointed at'), type: one(Object.keys(TYPES), `For a new one: ${Object.entries(TYPES).map(([k, [, v]]) => `${k} (${v})`).join(', ')}`), like: ref('Or: start from a copy of this item'), icon: SOURCE, recolour: RECOLOUR,
      price: int('What it is worth', { minimum: 0 }), stack: int('How many go in one slot', { minimum: 1, maximum: 32767 }), effect: obj({ ...Object.fromEntries(Object.keys(EFFECT).map((k) => [k, int()])), to_map: ref('Using it takes one to this map') }, [], 'What using it does: hp and mp given back; or a boost for so many seconds'),
      scroll: obj({ success: int('In percent', { minimum: 1, maximum: 100 }), destroys: int('Chance that a failure destroys the equip, in percent', { minimum: 0, maximum: 100 }), adds: STAT }, [], 'For a scroll. What it goes on is by its number, as the one it is like'), prizes: arr(obj({ item: ref('Which item'), chance: int('Its share against the others: 30 comes up three times as often as 10', { minimum: 1 }), count: int('How many (1)', { minimum: 1, maximum: 32767 }) }, ['item', 'chance']), 'For a box: one of these comes out when it is opened', { minItems: 1, maxItems: 100 }), flies: { ...ANIMATION, description: 'For a star, an arrow, a bullet or a cash_star: how it looks in the air, pointing left' }, strikes: { ...ANIMATION, description: 'For a cash_star: played where it strikes' }, attack: int('For what is thrown: weapon attack it adds', { minimum: 0 }), level: int('For what is thrown: the level it needs', { minimum: 0 }), rechargeable: bool('For what is thrown: a stack that runs out stays, to be filled up at a shop (stars and bullets are when left out, arrows aren’t)'), recharge_price: num('For what is rechargeable: mesos for each one filled up, such as 0.3', { minimum: 0.04 }), seat: obj({ picture: ANIMATION, behind: bool('Drawn behind whoever sits (true when left out)'), hp: int('HP it gives back every 10 seconds', { minimum: 0 }), mp: int('MP too', { minimum: 0 }) }, [], 'For a chair: how it looks with somebody in it, the middle of its bottom edge at their feet, and what it gives back'),
      worn: obj({ picture: ANIMATION, moves: obj(Object.fromEntries(MOVES.map(([k, n]) => [k, { ...ANIMATION, description: `${n}: this instead` }])), [], 'Others for when they do something. picture shows for all the rest'), follows: arr(ANIMATION, 'Instead of picture: one to five things that come after them, the nearest first', { minItems: 1, maxItems: 5 }), behind: bool('Drawn behind them (in front when left out)'), hangs_from: one(['feet', 'head'], 'What the point of each picture is put on: feet (when left out) or head (the brow, about 52 over the feet; what follows them always hangs from it)'), copies: bool('They leave fading copies of themselves as they move'), upright: bool('It never turns round with them: for writing') }, [], 'For a cash_effect: how it looks about who uses it. They stand about 75 high and face left. Each picture’s middle bottom is its point: make pictures about 120 by 110 with the figure’s place left empty'),
      no_trade: bool('Can’t be traded'), one_only: bool('One can only have one'), info: { type: 'object', additionalProperties: true, description: 'Any other values for info, as the guide (items) has them' }, publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('item', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        if (!x.icon && !x.like) wrong('Give it an icon (or like, another item to start from).');
        const base = x.like ? await idOf('item', x.like, a) : TYPES[x.type || 'etc'][0], b = await open('item', base);
        rec = { id: await numberFor('item', x.id, base), kind: 'item', tree: structuredClone(b.tree), words: { ...b.words, name: x.name, desc: x.description ?? (x.like ? b.words?.desc : '') } };
        if (!x.like && rec.tree.spec) rec.tree.spec = {};
        if (!x.like) { delete rec.tree.reward; if (x.type === 'chair') { delete rec.tree.effect; delete rec.tree.info.recoveryMP; } if (x.type === 'box') for (const k of ['tradeBlock', 'notSale']) delete rec.tree.info[k]; if (x.type === 'cash_effect') rec.tree.effect = {}; if (x.type === 'cash_star') delete rec.tree.hit; }
        if (x.type === 'quest') Object.assign(rec.tree.info, { quest: 1, tradeBlock: 1, notSale: 1 });
      }
      const t = rec.tree, i = (t.info ??= {});
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.description !== undefined) rec.words = { ...rec.words, desc: x.description };
      if (x.icon) { i.icon = await iconOf(x.icon, 'item', nameOf('item', rec), a); i.iconRaw = structuredClone(i.icon); }
      if (x.recolour) for (const k of ['icon', 'iconRaw']) if (isCanvas(i[k])) i[k] = { ...i[k], ...(await keep(recoloured(await pictureOf(i[k], 'Item'), x.recolour), 'item', `${slug(nameOf('item', rec), 26)}_${k}`, { folder: folderOf(nameOf('item', rec)) })).node };
      if (x.price !== undefined) i.price = x.price;
      if (x.stack) i.slotMax = x.stack;
      for (const [k, v] of [['tradeBlock', x.no_trade], ['only', x.one_only]]) if (v !== undefined) i[k] = v ? 1 : 0;
      if (x.effect) { const { to_map: map, ...e } = x.effect; t.spec = Object.fromEntries(Object.entries(e).map(([k, v]) => [EFFECT[k], k === 'seconds' ? v * 1000 : v])); if (map) t.spec.moveTo = await idOf('map', map, a); if (!t.spec.time && ['pad', 'mad', 'pdd', 'mdd', 'acc', 'eva', 'speed', 'jump'].some((k) => t.spec[k])) wrong('A boost needs seconds: how long it lasts.'); if (Math.floor(rec.id / 1000000) !== 2) a.note('Only items of the Use tab (type use) can be used: this one’s effect does nothing.'); }
      if (x.scroll) { if (x.scroll.success) i.success = x.scroll.success; if (x.scroll.destroys !== undefined) i.cursed = x.scroll.destroys; setStats(i, x.scroll.adds); }
      const top = Math.floor(rec.id / 10000), tab = Math.floor(rec.id / 1000000), pre = slug(nameOf('item', rec), 22), folder = folderOf(nameOf('item', rec));
      if (x.prizes) { if (tab !== 2) wrong('Only something of the Use tab (type box) can be opened.'); const l = []; for (const p of x.prizes) l.push({ item: (await itemOf(p.item, a)).id, prob: p.chance, count: p.count || 1, Effect: 'Effect/BasicEff/Event1/Success' }); t.reward = Object.fromEntries(l.map((p, n) => [n, p])); }
      else if (fresh && x.type === 'box') a.note('Nothing comes out of it yet: give prizes.');
      const cover = !!THROWN[thrownKind(rec.id)]?.cover;
      for (const k of ['attack', 'level', 'rechargeable', 'recharge_price']) if (x[k] !== undefined && (!isThrowable(rec.id) || cover)) wrong(`${k} is for stars, arrows and bullets.`);
      if (x.attack !== undefined) i.incPAD = x.attack;
      if (x.level !== undefined) i.reqLevel = x.level;
      if (x.recharge_price !== undefined) i.unitPrice = x.recharge_price;
      if (x.rechargeable !== undefined) setRecharges(rec.id, i, x.rechargeable);
      if (x.strikes) { if (!cover) wrong('Only a cash_star has something where it strikes.'); t.hit = await kept(await animation(x.strikes, 'hit', 'item', a), 'item', `${pre}_strikes`, folder); }
      if (x.flies) { if (!isThrowable(rec.id)) wrong('Only a star, an arrow or a bullet flies.'); t.bullet = await kept(await animation(x.flies, 'ball', 'item', a), 'item', `${pre}_flies`, folder); }
      if (x.seat) {
        if (top !== 301) wrong('Only a chair has a seat.');
        if (x.seat.picture) t.effect = { ...(await kept(await animation(x.seat.picture, 'feet', 'item', a), 'item', `${pre}_seat`, folder)), z: x.seat.behind === false ? 1 : -1, pos: 0 };
        else if (x.seat.behind !== undefined && t.effect) t.effect.z = x.seat.behind ? -1 : 1;
        for (const [k, v] of [['recoveryHP', x.seat.hp], ['recoveryMP', x.seat.mp]]) if (v !== undefined) i[k] = v;
      } else if (fresh && x.type === 'chair' && !x.like) a.note('Nobody sees a chair under whoever sits on it yet: give seat with a picture.');
      if (x.worn) {
        if (top !== 501) wrong('Only a cash_effect (a number that starts with 501) is worn about somebody.');
        const w = x.worn, e = (t.effect = fresh || w.picture || w.follows ? {} : plainEffect(t.effect || {})), one = async (p, name) => ({ ...(await kept(await animation(p, 'feet', 'item', a), 'item', `${pre}_${name}`, folder)), z: w.behind || (w.follows && w.behind !== false) ? -1 : 1, ...(w.hangs_from === 'head' || w.follows ? { pos: 1 } : {}), ...(w.upright ? { fixed: 1 } : {}) });
        if (w.picture && w.follows) wrong('Give picture or follows, not both.');
        if (w.picture) e.default = await one(w.picture, 'worn');
        if (w.follows) { e.follow = 1; for (const [n, p] of w.follows.entries()) e[n] = { ...(await one(p, `after${n}`)), loose: [10, 22, 37, 57, 79][n] }; }
        for (const [k, p] of Object.entries(w.moves || {})) { if (e.follow) wrong('What follows them is the same whatever they do: no moves with follows.'); e.action = '1'; const n = await one(p, k); for (const pose of MOVES.find((m) => m[0] === k)[2]) e[pose] = structuredClone(n); }
        if (w.copies) Object.assign(e, { spectrum: '1', delay: 600, interval: 100, alpha: 224 }); else if (w.copies === false) for (const k of ['spectrum', 'delay', 'interval', 'alpha']) delete e[k];
      } else if (fresh && x.type === 'cash_effect' && !x.like) a.note('Nothing shows on who uses it yet: give worn with a picture.');
      Object.assign(i, x.info || {});
      await save(rec);
      const c = await pictureOf(i.icon, 'Item');
      if (c) a.show(strip([{ canvas: c, origin: [0, 0] }], { ground: false }), 'Its icon:');
      if (t.reward) a.line(`One comes out: ${Object.values(t.reward).filter((p) => p?.item).map((p) => `item ${p.item}${p.count > 1 ? ` x${p.count}` : ''} (${p.prob})`).join(', ')}.`);
      if (top === 204) a.line(`It goes on what the scrolls ${Math.floor(rec.id / 100)}xx go on: the number of a scroll decides that (like, or an id of that group, for another).`);
      for (const [k, what] of [['bullet', 'As it flies:'], ['effect', 'With somebody in it (the line is the ground, the middle where they are):']]) if (isObj(t[k])) { const l = []; for (const f of Object.values(t[k]).filter((v) => v?._canvas).slice(0, 8)) { const q = await pictureOf(f, 'Item'); if (q) l.push({ canvas: q, origin: f.origin || [0, 0] }); } if (l.length) a.show(strip(l), what); }
      await closing('item', rec, x, a, fresh);
    },
  },
  {
    name: 'make_equip', title: 'Make an equip', idempotent: false,
    description: 'Makes something to wear or wield, or changes one (give its id). For clothes, start from one of the game’s (like) and give it other colours with recolour: every pose is done. Weapons swung in the hand, hats, glasses, masks, earrings and shields can have a picture of their own (picture): it is fitted into every pose. Clothes, shoes, gloves and capes can’t be drawn from one picture. It answers with it worn.',
    input: obj({
      id: int('The equip to change. Left out: a new one'), name: str('Its name'), description: str('What it says when pointed at'), sort: one(Object.keys(SORTS), 'For a new one, when like is left out'), like: ref('The equip it is made from: look with search (only: "Weapon", "Cap", "Longcoat"...) and view'),
      recolour: RECOLOUR, picture: SOURCE, points: one(Object.keys(POINTS), 'For a weapon’s picture: which way its tip points in it (up_right when left out)'), size: num('For picture: how large against the one it takes the place of (1)', { minimum: 0.2, maximum: 5 }), move: arr(num(), 'For a hat or the like: moved [right, down] by pixels', { minItems: 2, maxItems: 2 }), back: SOURCE, icon: SOURCE,
      stats: STAT, level: int('Level needed', { minimum: 0, maximum: 250 }), needs: obj({ str: int(), dex: int(), int: int(), luk: int(), fame: int() }, [], 'Stats needed'), jobs: arr(str(), 'Who can wear it: all, beginner, warrior, magician, bowman, thief, pirate, or classes made here by name or number (all when left out)'),
      upgrades: int('How many scrolls it takes', { minimum: 0, maximum: 127 }), attack_speed: int('For a weapon: 2 faster to 9 slower', { minimum: 2, maximum: 9 }), price: int(undefined, { minimum: 0 }), cash: bool('A Cash equip: only for looks'), no_trade: bool(), one_only: bool(), info: { type: 'object', additionalProperties: true, description: 'Any other values for info' }, publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('equip', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        if (!x.like && !x.sort) wrong('Say its sort, or what it is like.');
        const base = x.like ? await idOf('equip', x.like, a) : await plainOf(x.sort), b = await open('equip', base), id = await numberFor('equip', x.id, base);
        if (Math.floor(id / 10000) !== Math.floor(base / 10000)) wrong(`Its number has to start with ${Math.floor(base / 10000)}, as the ${sortOf(base) || 'one'} it is made from does.`);
        rec = { id, kind: 'equip', folder: b.folder, tree: structuredClone(b.tree), words: { ...b.words, name: x.name, desc: x.description ?? '' } };
        if (!x.like) { for (const k of Object.values(STATS)) delete rec.tree.info[k]; a.note(`It is made from ${called('equip', base, nameOf('equip', b))}.`); }
      }
      // (made anew from another: its pictures, with the values it has)
      if (!fresh && x.like) { const b = await open('equip', await idOf('equip', x.like, a)); if (Math.floor(b.id / 10000) !== Math.floor(rec.id / 10000)) wrong(`It is a ${sortOf(rec.id) || 'thing'} and can’t be made from a ${sortOf(b.id) || 'thing of another sort'}: that goes by its number.`); const had = rec.tree.info || {}; rec.tree = { ...structuredClone(b.tree), info: { ...structuredClone(b.tree.info), ...had } }; for (const k of ['icon', 'iconRaw']) rec.tree.info[k] = structuredClone(b.tree.info?.[k] ?? had[k]); }
      if (!x.picture && (x.size !== undefined || x.points || x.back || (x.move && x.move.some(Boolean)))) wrong('size, points, move and back go with picture. To make it larger, give its picture again, with like (what it was first made from) and the size; to move what it has, set_picture has move.');
      if (!fresh && x.picture && !x.like && x.size) a.note('size was taken against how large it was before. With like (what it was first made from) it is against that again.');
      const t = rec.tree, i = (t.info ??= {}), name = x.name || nameOf('equip', rec), folder = folderOf(name), pre = Math.floor(rec.id / 10000);
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.description !== undefined) rec.words = { ...rec.words, desc: x.description };
      if (x.picture) {
        const c = await make(x.picture, { kind: 'equip', answer: a }), put = (canvas, n) => keep(canvas, 'equip', `${slug(name, 26)}_${n}`, { folder });
        if (SWUNG.has(pre) || (isWeapon(rec.id) && pre !== 170)) { const n = await rearm(t, rec.id, c, { points: x.points || 'up_right', size: x.size || 1 }, put); a.line(`Its picture was fitted into ${n} frames.`); if (!SWUNG.has(pre)) a.note('A bow, crossbow, claw, knuckle or gun is held in many ways: look at every pose with view (pose) and mend one with set_picture.'); }
        else if (BOXED.has(pre)) await redress(t, c, x.back ? await make(x.back, { kind: 'equip', answer: a }) : null, { size: x.size || 1, move: x.move || [0, 0], brow: pre === 100 && fresh && !x.like }, put);
        else wrong(`A ${sortOf(rec.id) || 'thing'} like this moves with the body, so one picture can’t make it. Use like and recolour, or put a picture for each pose with set_picture (at: "stand1/0/...").`);
        if (!x.icon) { i.icon = iconNode(await keep(within(c, 32, 32), 'equip', `${slug(name, 26)}_icon`, { folder })); i.iconRaw = structuredClone(i.icon); }
      }
      if (x.recolour) {
        const seen = new Map(), each = async (o) => { for (const [k, v] of Object.entries(o)) { if (!isObj(v) || (x.picture && (o === i || k === 'info'))) continue; if (typeof v._canvas === 'string') { if (!seen.has(v._canvas)) { const c = await pictureOf(v, 'Character'); seen.set(v._canvas, c ? (await keep(recoloured(c, x.recolour), 'equip', `${slug(name, 26)}_c${seen.size}`, { folder })).node._canvas : v._canvas); } v._canvas = seen.get(v._canvas); } else await each(v); } };
        await each(t);
        a.line(`${seen.size} pictures have new colours.`);
      }
      if (x.icon) { i.icon = await iconOf(x.icon, 'equip', name, a); i.iconRaw = structuredClone(i.icon); }
      setStats(i, x.stats);
      if (x.level !== undefined) i.reqLevel = x.level;
      for (const [k, v] of Object.entries(x.needs || {})) i[k === 'fame' ? 'reqPOP' : `req${k.toUpperCase()}`] = v;
      if (x.jobs) {
        const all = x.jobs.some((j) => String(j).trim().toLowerCase() === 'all'), mine = [];
        let bits = 0;
        for (const j of x.jobs) { const b = JOBS[String(j).trim().toLowerCase()]; if (b !== undefined) { bits |= b; continue; } const n = await classNamed(j); if (!mine.includes(n)) mine.push(n); }
        if (all) setWearers(i, ALL, 'all'); else setWearers(i, bits, mine.length ? mine : null);
      }
      for (const [k, v] of [['tuc', x.upgrades], ['attackSpeed', x.attack_speed], ['price', x.price]]) if (v !== undefined) i[k] = v;
      for (const [k, v] of [['cash', x.cash], ['tradeBlock', x.no_trade], ['only', x.one_only]]) if (v !== undefined) i[k] = v ? 1 : 0;
      Object.assign(i, x.info || {});
      await save(rec);
      const icon = await pictureOf(i.icon, 'Character');
      if (icon) a.show(strip([{ canvas: icon, origin: [0, 0] }], { ground: false }), 'Its icon:');
      if (Object.keys(t).some((k) => k !== 'info')) await wear(rec, a);
      await closing('equip', rec, x, a, fresh);
    },
  },
  {
    name: 'make_monster', title: 'Make a monster', idempotent: false,
    description: 'Makes a monster, or changes one (give its id): its look, level and stats, what it drops, and where it lives. The look can be one of the game’s monsters (like), in other colours (recolour) or another size, with all its poses and attacks; or pictures of its own: one picture is enough (it hops along, flashes when hit and fades when it dies), or an animation for each pose. Stats that aren’t given are what the game’s monsters of that level usually have.',
    input: obj({
      id: int('The monster to change. Left out: a new one'), name: str('Its name'), like: ref('A monster of the game’s it looks like'), recolour: RECOLOUR, size: num('How large against that one (1)', { minimum: 0.2, maximum: 5 }), picture: SOURCE, height: int('How tall picture is made, in pixels: a snail is about 25, a mushroom 60', { minimum: 8, maximum: 800 }),
      poses: { type: 'object', additionalProperties: ANIMATION, description: 'Or: its poses, each an animation: stand, move (or fly), hit1, die1, attack1... { "stand": { "picture": {...}, "sheet": {...} } }' },
      level: int(undefined, { minimum: 1, maximum: 250 }), hp: int(undefined, { minimum: 1, maximum: 2147483647 }), mp: int(undefined, { minimum: 0 }), exp: int(undefined, { minimum: 0 }), attack: int('Weapon attack', { minimum: 0 }), magic_attack: int(undefined, { minimum: 0 }), defense: int(undefined, { minimum: 0 }), magic_defense: int(undefined, { minimum: 0 }), accuracy: int(undefined, { minimum: 0 }), avoidability: int(undefined, { minimum: 0 }),
      speed: int('Added to 100: -30 is slow'), boss: bool(), attacks_first: bool('Comes at you before it is hit'), undead: bool('Heal hurts it'), harmless: bool('Touching it doesn’t hurt'), elements: str('Letters F fire, I ice, L lightning, S poison, H holy, D dark, P physical, each with 1 immune, 2 strong, 3 weak: "F3I2" is weak to fire, strong against ice'),
      attacks: { type: 'object', additionalProperties: ATTACK, description: 'Its attacks, by the pose each is: { "attack1": { "kind": "ball", "reach": 250, "damage": 90, "ball": {...} } }. The pose has to be there (poses, or like)' }, skills: arr(MOBSKILL, 'Skills it uses, all of them (an empty list: none)'),
      sounds: SOUNDS('What it sounds like; one made with like has that one’s already: { "dying": "Mob/100100/Die", "hit": "https://.../ouch.mp3" }'),
      drops: arr(DROP, 'All it drops; takes the place of what it dropped. Leave out to keep it'), add_drops: arr(DROP, 'These too'), info: { type: 'object', additionalProperties: true, description: 'Any other values for info' }, place: PLACE, publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('mob', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh && !x.name) wrong('Give it a name.');
      if (fresh && !x.like && !x.picture && !x.poses) wrong('Give it a look: like, picture or poses.');
      const drop = async (d) => { if (d.mesos) { const [lo, hi] = d.mesos; return { item: 0, chance: Math.round(d.chance * 10000), min: Math.max(1, Math.min(lo, hi)), max: Math.max(lo, hi, Math.min(lo, hi) + 1), quest: d.quest || 0 }; } if (!d.item) wrong('A drop is an item, or mesos.'); const min = d.min || 1; return { item: (await itemOf(d.item, a)).id, chance: Math.round(d.chance * 10000), min, max: Math.max(min, d.max || min), quest: d.quest || 0 }; };
      const drops = x.drops ? [] : null, more = [];
      for (const d of x.drops || []) drops.push(await drop(d));
      for (const d of x.add_drops || []) more.push(await drop(d));
      const name = x.name || nameOf('mob', rec), folder = folderOf(name), pre = slug(name, 22);
      let art = null, from = null;
      if (x.like) {
        const n = await idOf('mob', x.like, a); from = await open('mob', n);
        art = structuredClone(from.tree.info?.link ? (await open('mob', Number(from.tree.info.link))).tree : from.tree);
        const k = x.size || 1;
        if (x.recolour || k !== 1) {
          const seen = new Map(), each = async (o) => { for (const [q, v] of Object.entries(o)) { if (!isObj(v)) continue; if (typeof v._canvas === 'string') { if (!seen.has(v._canvas)) { let c = await pictureOf(v, 'Mob'); if (c) { if (k !== 1) c = sizeTo(c, c.width * k, c.height * k); if (x.recolour) c = recoloured(c, x.recolour); seen.set(v._canvas, (await keep(c, 'mob', `${pre}_${seen.size}`, { folder })).node); } else seen.set(v._canvas, {}); } Object.assign(v, seen.get(v._canvas)); if (k !== 1) for (const p of ['origin', 'lt', 'rb', 'head']) if (Array.isArray(v[p])) v[p] = v[p].map((y) => Math.round(y * k)); } else { if (k !== 1 && q === 'range') for (const p of ['lt', 'rb', 'sp']) if (Array.isArray(v[p])) v[p] = v[p].map((y) => Math.round(y * k)); await each(v); } } };
          const { info, ...rest } = art; void info; await each(rest); if (k !== 1 && isObj(info)) for (const [q, v] of Object.entries(art)) if (isObj(v?.info)) await each({ [q]: v.info });
          a.line(`${seen.size} pictures of it were made anew.`);
        }
      } else if (x.poses || x.picture) {
        art = {};
        for (const [p, an] of Object.entries(x.poses || {})) { if (!/^(stand|move|fly|jump|hit1|die1|regen|chase|attack\d|skill\d)$/.test(p)) wrong(`${p} is not a pose a monster has: stand, move, fly, jump, hit1, die1, regen, chase, attack1..., skill1...`); art[p] = await kept(await animation(an, 'feet', 'mob', a), 'mob', `${pre}_${p}`, folder, body); }
        let still = null;
        if (x.picture) { still = await make(x.picture, { kind: 'mob', answer: a }); const h = x.height || (x.picture.height || x.picture.width ? still.height : Math.min(still.height, 60)); still = sizeTo(still, (still.width * h) / still.height, h); } else { const f = Object.values(art)[0]?.[0]; still = await pictureOf(f, 'Mob'); }
        const at = (c, up = 0) => [Math.round(c.width / 2), c.height + up], put = async (p, l) => { if (!art[p]) art[p] = await kept(l.map((f) => ({ delay: 120, ...f })), 'mob', `${pre}_${p}`, folder, (f) => ({ lt: [-Math.round(f.canvas.width / 2), -f.canvas.height], rb: [Math.round(f.canvas.width / 2), 0] })); }, hop = Math.max(2, Math.round(still.height * 0.09));
        await put('stand', [{ canvas: still, origin: at(still), delay: 500 }]);
        if (!art.fly) await put('move', [0, hop, Math.round(hop * 1.4), hop].map((up) => ({ canvas: still, origin: at(still, up) })));
        await put('hit1', [{ canvas: lit(still), origin: at(still), delay: 500 }]);
        await put('die1', [[0.85, 0.9], [0.6, 0.65], [0.3, 0.4], [0.1, 0.2]].map(([o, q]) => ({ canvas: faded(still, o, q), origin: at(still), delay: 130 })));
      }
      if (fresh) rec = { id: await numberFor('mob', x.id), kind: 'mob', tree: { info: {} }, words: { name }, drops: [] };
      const info = { ...(fresh && from ? structuredClone(from.tree.info) : {}), ...rec.tree.info };
      if (art) { delete info.link; delete art.info; rec.tree = { ...art }; }
      const level = x.level ?? (Number(info.level) || 1);
      if (fresh && (!from || x.level !== undefined)) { const u = await usual(level); if (u) { for (const k of Object.keys(u)) info[k] = u[k]; } info.level = level; info.speed ??= -30; info.bodyAttack ??= 1; info.fs ??= 10; }
      for (const [k, v] of [['level', x.level], ['maxHP', x.hp], ['maxMP', x.mp], ['exp', x.exp], ['PADamage', x.attack], ['MADamage', x.magic_attack], ['PDDamage', x.defense], ['MDDamage', x.magic_defense], ['acc', x.accuracy], ['eva', x.avoidability], ['speed', x.speed]]) if (v !== undefined) info[k] = v;
      if (x.boss && fresh && x.hp === undefined) a.note('It has the HP and EXP of a common monster of its level: give hp and exp for a boss.');
      for (const [k, v] of [['boss', x.boss], ['firstAttack', x.attacks_first], ['undead', x.undead]]) if (v !== undefined) info[k] = v ? 1 : 0;
      if (x.harmless !== undefined) info.bodyAttack = x.harmless ? 0 : 1;
      if (x.elements !== undefined) info.elemAttr = x.elements;
      rec.tree.info = { ...info, ...(x.info || {}) };
      if (x.sounds || (fresh && from)) await putSounds(rec, x.sounds, fresh && from ? Number(from.id) : null, false);
      const inf = rec.tree.info, tree = rec.tree;
      if (inf.link && (x.attacks || x.skills)) wrong(`It has the looks and attacks of monster ${inf.link} (info/link). Give it like: ${inf.link} for its own.`);
      // (an attack of the game's says its own damage: that follows the attack asked for)
      if (from && x.attack !== undefined) { const was = Number(from.tree.info.PADamage) || 0; for (const [k, v] of Object.entries(tree)) if (/^attack\d+$/.test(k) && Number(v?.info?.PADamage) > 0 && !x.attacks?.[k]?.damage) { const p = v.info.PADamage; v.info.PADamage = was ? Math.max(1, Math.round((p * x.attack) / was)) : x.attack; a.line(`Its ${k} does ${v.info.PADamage} now (${p} before).`); } }
      for (const [k, at] of Object.entries(x.attacks || {})) {
        if (!/^attack[1-9]$/.test(k)) wrong(`Attacks are attack1, attack2...; not ${k}.`);
        if (!isObj(tree[k])) wrong(`It has no pose ${k}: give it one in poses. It has ${posesOf(tree).join(', ')}.`);
        const had = isObj(tree[k].info) ? tree[k].info : null, n = had ? { ...had } : {}, f = tree[k][0] || {}, half = Math.round((f._w || 60) / 2), tall = Math.round(f._h || 60), long = Object.entries(tree[k]).reduce((s, [q, v]) => s + (/^\d+$/.test(q) ? Number(v?.delay) || 100 : 0), 0);
        if (at.kind || !had) n.type = Object.keys(AIMS).indexOf(at.kind || (at.ball ? 'ball' : 'close'));
        if (at.reach !== undefined || at.kind || !n.range) { const r = at.reach ?? (n.type ? 250 : half + 60); n.range = n.type === 1 || n.type === 2 ? { sp: [-half, -Math.round(tall / 2)], r } : n.type === 3 || n.type === 4 ? { lt: [-60, -150], rb: [60, 0], start: -Math.round(r / 60), areaCount: Math.max(1, Math.round((r * 2) / 60)), attackCount: at.spots || 4 } : { lt: [-r, -Math.max(tall, 60)], rb: [at.both_sides ? r : 0, 10] }; }
        n.attackAfter = at.after_ms ?? n.attackAfter ?? Math.round(long * 0.6); n.effectAfter ??= 0; n.conMP = at.mp ?? n.conMP ?? 0;
        if (at.damage !== undefined) n.PADamage = at.damage;
        if (at.magic !== undefined) { if (at.magic) n.magic = 1; else delete n.magic; }
        if (at.knocks_back !== undefined) { if (at.knocks_back) n.knockback = 1; else delete n.knockback; }
        if (at.gives) { const g = await skillLevel(at.gives, a); n.disease = g.skill; n.level = g.level; }
        for (const [q, slot] of [['ball', 'ball'], ['hit', 'hit'], ['effect', 'feet'], ['warning', 'feet']]) if (at[q]) n[q === 'warning' ? 'areaWarning' : q] = await kept(await animation(at[q], slot, 'mob', a), 'mob', `${pre}_${k}_${q}`, folder);
        if (n.type === 2 && !n.ball) wrong(`${k} throws a ball: give it one (ball).`);
        if (n.conMP > (Number(inf.maxMP) || 0)) a.note(`${k} uses ${n.conMP} MP and it has ${Number(inf.maxMP) || 0}: it can’t do it. Give it mp.`);
        tree[k] = { ...tree[k], info: n };
        a.line(`Its ${k}: ${Object.keys(AIMS)[n.type]}, hits after ${n.attackAfter} ms${n.PADamage ? `, attack ${n.PADamage}` : ', with its own attack'}${n.magic ? ', magic' : ''}${n.disease ? `, and gives skill ${n.disease} of level ${n.level}` : ''}.`);
      }
      if (x.skills) {
        const l = [];
        if (x.skills.length && giveCastPose(tree)) a.line('It had no pose for using a skill, so it got one (skill1), a copy of another: poses gives it one of its own.');
        if (x.skills.length && x.mp === undefined && !(Number(inf.maxMP) > 0)) { inf.maxMP = 100; a.line('It had no MP, which skills take, so it has 100 now.'); }
        for (const s of x.skills) { const { skill, level } = await skillLevel(s, a), no = s.pose ?? 1; if (!isObj(tree[`skill${no}`])) wrong(`Using a skill takes a pose: it has no skill${no}. Give it one in poses. It has ${posesOf(tree).join(', ')}.`); l.push({ skill, level, action: no, effectAfter: s.after_ms ?? 0 }); }
        if (l.length) inf.skill = Object.fromEntries(l.map((s, n) => [n, s])); else delete inf.skill;
      }
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (drops) rec.drops = drops;
      if (more.length) { if (!rec.drops) wrong('It is one of the game’s, and what it drops now is on the game server, where it can’t be read from here: adding to it would lose the rest. Give drops with all it should drop.'); rec.drops.push(...more); }
      if (drops && rec.state?.assets && !(await open('mob', rec.id)).drops) a.note('It is one of the game’s: this list takes the place of everything it dropped.');
      await save(rec);
      const i = rec.tree.info;
      a.line(`Level ${i.level}, HP ${i.maxHP}, EXP ${i.exp}, attack ${i.PADamage}, magic attack ${i.MADamage}, defense ${i.PDDamage} and ${i.MDDamage}, accuracy ${i.acc}, avoidability ${i.eva}. Poses: ${posesOf(rec.tree).join(', ')}.`, rec.drops?.length ? `Drops: ${rec.drops.map((d) => `${d.item ? `item ${d.item}` : 'mesos'} ${d.min}-${d.max} at ${d.chance / 10000}%`).join(', ')}.` : rec.drops ? 'It drops nothing: give drops if it should.' : 'It drops what the game server has for it, which can’t be read from here.');
      if (x.place) a.line(await placeLife('m', rec.id, x.place, a));
      const list = [];
      for (const p of posesOf(rec.tree).slice(0, 8)) { const f = await poseFrames('mob', rec.tree, p).catch(() => null); if (f?.list[0]) list.push({ canvas: f.list[Math.min(1, f.list.length - 1)].canvas, label: `${p} (${f.list.length})` }); }
      a.show(sheet(list, { cell: 150 }), 'How it looks, a frame of each pose:');
      await closing('mob', rec, x, a, fresh);
    },
  },
];
void any;
