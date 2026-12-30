/** Hair, faces, skin colours and expressions of one's own, and who gets them: beauty parlours and coupons. */
import { COUPONS, EMOTES, EXPRESSIONS, HAIR_PARTS, cleanCoupon, cleanSalon, cleanStyle, coloursFor, coloursOf, differing, eachPicture, emptyStyle, inColourNo, isCoupon, isExpression, isOwn, kindOfStyle, mainColour, newColour, numbered, styleFile, styleOf } from '../../src/editor/player.js';
import { str, int, bool, one, arr, obj, ref, api, wrong, idOf, open, save, called, nameOf, numberFor, slug, isObj, RESTART } from '../kit.mjs';
import { SOURCE, RECOLOUR, make, keep, hexOf, settle, sizeTo } from '../pics.mjs';
import { ANIMATION, animation, replaced } from './art.mjs';
import { assets, character, characterFrame, pictureOf, putOwn, sheet, strip } from '../draw.mjs';
import { sized } from '../../src/editor/picedit.js';
import { GAME_EMOTES } from '../../src/editor/emotes.js';
import { BIGGER, CRIT_SMALL, DIGITS, GAME_HITS, HITS as HIT_ITEMS, HIT_COLOURS, HIT_GROUPS, colourDigit, cutTen, groupsOf, hasPictures, hitCanvas, isHits, overHits, placesOf } from '../../src/editor/hits.js';
import { publish, problemsOf, lookId } from './general.mjs';

const WHAT = { hair: 'hair', face: 'face', skin: 'skin colour' }, WHO = { everyone: -1, men: 0, women: 1 }, clean = (s) => String(s ?? '').trim().toLowerCase();
const folderOf = (name) => slug(name, 30).replace(/_/g, ' ');
const isCanvas = (n) => isObj(n) && typeof n._canvas === 'string';
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
const hex6 = (v, what) => `#${hexOf(v, what).slice(0, 3).map((n) => n.toString(16).padStart(2, '0')).join('')}`;

/** One of the person's hairs, faces or skins from its number or name: { kind, id, name, colours, live }. */
async function styleBy(v, all) {
  const list = ['hair', 'face', 'skin'].flatMap((k) => all[k].map((r) => ({ ...r, kind: k }))), s = String(v).trim();
  const hit = /^\d+$/.test(s) ? list.find((r) => { const n = Number(s), k = kindOfStyle(n); return r.kind === k && r.id === styleOf(k, n).id; }) : list.find((r) => clean(r.name) === clean(s));
  return hit || wrong(`There is no hair, face or skin colour of the person’s called “${v}”. ${list.length ? `There are: ${list.map((r) => `${r.id} ${r.name} (${WHAT[r.kind]})`).join('; ')}.` : 'Make one first, with make_style.'} The game’s own are offered by its salons already.`);
}
/** Its colours by name or digit. */
function coloursBy(list, r) {
  if (!list) return 'all';
  return list.map((v) => { const s = clean(v), hit = r.colours.find(([c, n]) => String(c) === s || clean(n) === s); return hit ? hit[0] : wrong(`${r.name} has no colour “${v}”. It has: ${r.colours.map(([c, n]) => `${c} ${n}`).join(', ')}.`); });
}
/** The colour the pictures of a tree are most of. */
async function mainOf(tree) { const nodes = []; eachPicture({ default: tree.default }, (n, at) => { if (!/hairShade/.test(at)) nodes.push(n); }); const list = []; for (const n of nodes) { const c = await pictureOf(n, 'Character'); if (c) list.push(pixels(c)); } return mainColour(list); }
/** Which colours of a face are its eyes': from two of the game's colours of it. */
async function irisOf(own) {
  const base = own.colours[own.base]?.game, other = Object.values(own.colours).find((c) => c.game && c.game !== base)?.game;
  if (!base || !other) return [];
  const [a, b] = await Promise.all([base, other].map((n) => assets().json(styleFile('face', n)))), pairs = [];
  for (const k of ['default', 'smile', 'cheers']) { const f = (t) => t?.[k]?.face || t?.[k]?.[0]?.face, [x, y] = [f(a), f(b)]; if (isCanvas(x) && isCanvas(y)) { const [p, q] = await Promise.all([pictureOf(x, 'Character'), pictureOf(y, 'Character')]); if (p && q) pairs.push([pixels(p), pixels(q)]); } }
  return differing(pairs);
}
const styleShot = async (k, id, c, expr = null, pose = 'stand1', gender = 0) => { const l = await character({ ...(gender === 1 ? { face: 21000, hair: 31000 } : {}), [k]: inColourNo(k, id, c), gender: gender === 1 ? 1 : 0 }); return (await characterFrame(l, pose, 0, expr)).canvas; };

const OFFER = {
  style: str('The hair, face or skin colour of the person’s: number or name'), colours: arr(str(), 'Only these colours of it, by name; left out: all it has'), who: one(Object.keys(WHO), 'For whom (everyone)'),
};
const sold = async (o, all, extra) => { const r = await styleBy(o.style, all); if (r.gender >= 0 && o.who && WHO[o.who] >= 0 && WHO[o.who] !== r.gender) wrong(`${r.name} is for ${r.gender ? 'women' : 'men'} only: change that with make_style (who), or offer it to them.`); return { style: r.id, colours: coloursBy(o.colours, r), gender: WHO[o.who || 'everyone'], ...extra }; };

export default [
  {
    name: 'make_style', title: 'Make hair, a face or a skin colour', idempotent: false,
    description: 'Makes a hair, a face or a skin colour of the person’s own for players to wear, or changes one (give its id). Begin with one of the game’s (like): then give it colours, and pictures of its own. The other colours are made from the one it is drawn in; a hair has up to ten, a face up to ten eye colours. A skin is one of the game’s in another colour, the whole body in every pose. Players get it at a beauty parlour (set_salon) or from a coupon (make_coupon). Look at what comes back: it is shown on a character.',
    input: obj({
      kind: one(['hair', 'face', 'skin'], 'What it is'), id: int('The one to change. Left out: a new one'), name: str('Its name, without its colour'), like: str('Begin with this one of the game’s: number or name (skin: 0 light, 1 tanned, 2 dark, 3 pale...). search finds them'),
      colours: arr(obj({ name: str('What it is called: "Teal"'), colour: str('The colour, as #20c0a0. Left out: the game’s own of that place, where it has one'), place: int('Which of the ten (0 black, 1 red, 2 orange, 3 blonde, 4 green, 5 blue, 6 purple, 7 brown for hair)', { minimum: 0, maximum: 9 }), shade: int('How strong its shadows are, in percent (100)', { minimum: 0, maximum: 300 }) }, []), 'The colours it comes in, all of them. The one it is drawn in stays', { maxItems: 10 }),
      colour: str('For a skin: its colour, as #7a9ad0'), shade: int('For a skin: how strong its shadows are, in percent (100)', { minimum: 0, maximum: 300 }),
      parts: arr(obj({ part: one(Object.keys(HAIR_PARTS), Object.entries(HAIR_PARTS).map(([k, p]) => `${k}: ${p.name.toLowerCase()}`).join('; ')), picture: SOURCE, width: int('How wide, in pixels (as wide as the one it takes the place of; a head is about 40)', { minimum: 1, maximum: 200 }), move: arr(int(), 'And moved [right, down]', { minItems: 2, maxItems: 2 }), remove: bool('Take that part off') }, ['part']), 'For a hair: pictures of its own for its parts, in the colour it is drawn in. With only move, a part it has is moved'),
      drawn_in: str('What the colour it is drawn in is called (black when it is drawn from nothing): "Honey"'), eyes: arr(str(), 'For a face drawn anew: which of its colours are the eyes’, "#rrggbb" each. Only they change with the eye colour', { minItems: 1, maxItems: 64 }),
      expressions: arr(obj({ name: one(['default', 'blink', ...Object.keys(EMOTES)], 'Which: default is the plain face'), animation: ANIMATION, width: int('How wide, in pixels (as the plain face)', { minimum: 1, maximum: 100 }), move: arr(int(), 'And moved [right, down]', { minItems: 2, maxItems: 2 }) }, ['name', 'animation']), 'For a face: its eyes and mouth drawn anew, see-through round them. What isn’t drawn shows the plain face'),
      who: one(Object.keys(WHO), 'For a hair or a face: who can get it, whatever a coupon or a parlour says (everyone)'),
      publish: bool('Put it in the game too'),
    }, ['kind']),
    async run(x, a) {
      const k = x.kind;
      if (x.who && k === 'skin') wrong('who is for hair and faces: a skin colour is for everyone. A coupon or a parlour can offer it to men or women only.');
      if (x.id !== undefined && !isOwn(k, styleOf(k, x.id).id)) wrong(`${x.id} is one of the game’s, which stay as they are: make one of the person’s own with like.`);
      let rec = x.id === undefined ? null : await open(k, styleOf(k, x.id).id);
      const fresh = !rec;
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        let from = { tree: emptyStyle(k) };
        if (x.like !== undefined || k === 'skin') { const n = k === 'skin' ? await skinBy(x.like ?? '0') : await lookId(k, x.like, a); if (k !== 'skin' && isOwn(k, styleOf(k, n).id)) from = { tree: structuredClone((await open(k, styleOf(k, n).id)).tree) }; else from = await api(`/player/game/${k}/${n}`).catch((e) => wrong(e.message)); } else if (!x.parts && !x.expressions) wrong('Give like: one of the game’s to begin with. Or draw all of it, with parts or expressions.');
        rec = { id: await numberFor(k), kind: k, tree: cleanStyle(k, from.tree), words: { name: x.name } };
      } else if (x.like !== undefined && k !== 'skin') wrong('like is only for a new one.');
      if (x.name) rec.words = { ...rec.words, name: x.name };
      const t = rec.tree, own = t.own, name = rec.words.name, folder = folderOf(name);
      if (k === 'skin') {
        if (x.like !== undefined) own.like = await skinBy(x.like);
        if (x.colour || x.shade !== undefined) own.paint = { ...(own.paint || { to: '#c98d6b', hue: 0, sat: 0, light: 0 }), main: await skinMain(own.like || 0), ...(x.colour ? { to: hex6(x.colour, 'Its colour') } : {}), shade: x.shade ?? own.paint?.shade ?? 100 };
        if (fresh && !own.paint) a.note('It looks as the game’s does: give it a colour.');
      }
      const drawn = async (part, was, source, width, move) => {
        let c = source.canvas || await make(source, { kind: k, answer: a });
        const w = width || was?._w;
        if (w && w !== c.width) c = sizeTo(c, w, c.height * w / c.width);
        const n = replaced(was || { origin: [Math.round(c.width / 2), Math.round(c.height / 2)], map: { brow: [0, 0] } }, await keep(c, k, `${slug(name, 20)}_${slug(part, 14)}`, { folder }));
        if (move) n.origin = [n.origin[0] - move[0], n.origin[1] - move[1]];
        return n;
      };
      let redrawn = false;
      for (const p of x.parts || []) {
        if (k !== 'hair') wrong('parts are a hair’s. A face has expressions.');
        const g = (t[HAIR_PARTS[p.part].back ? 'backDefault' : 'default'] ??= {});
        if (p.remove) delete g[p.part]; else if (!p.picture && p.move && !p.width && isCanvas(g[p.part])) { const n = g[p.part]; n.origin = [n.origin[0] - p.move[0], n.origin[1] - p.move[1]]; continue; } else if (!p.picture) wrong(isCanvas(g[p.part]) ? `${p.part} needs a picture, move or remove.` : `It has no ${p.part} yet: give a picture.`);
        else g[p.part] = { ...await drawn(p.part, g[p.part] || Object.values(g).find(isCanvas), p.picture, p.width, p.move), z: p.part };
        redrawn = true;
      }
      for (const e of x.expressions || []) {
        if (k !== 'face') wrong('expressions are a face’s.');
        const list = await animation(e.animation, 'feet', k, a), was = t.default?.face, group = {};
        if (e.name === 'default') t.default = { face: { ...await drawn('default', was, list[0], e.width, e.move), z: 'face' } };
        else { for (const [i, f] of list.entries()) group[i] = { face: { ...await drawn(`${e.name}_${i}`, was, f, e.width, e.move), z: 'face' }, delay: f.delay }; t[e.name] = group; }
        redrawn = true;
      }
      if (x.eyes) { if (k !== 'face') wrong('eyes is for a face.'); own.iris = x.eyes.map((c) => hex6(c, 'A colour of its eyes')); }
      if (x.drawn_in) { if (k === 'skin') wrong('drawn_in is for hair and faces.'); own.colours[own.base] = { ...own.colours[own.base], name: x.drawn_in }; }
      if (k !== 'skin' && (x.colours || redrawn || x.eyes)) {
        const main = await mainOf(t), base = own.base;
        if (k === 'face' && !own.iris?.length) own.iris = await irisOf(own);
        if (x.colours) {
          const list = { [base]: own.colours[base] }, first = [...Array(10).keys()].filter((c) => c !== base);
          const had = fresh ? [] : coloursOf(t);
          const placeOf = (c) => c.place ?? had.find(([, s]) => clean(s.name) === clean(c.name))?.[0] ?? coloursFor(k).findIndex(([n]) => clean(n) === clean(c.name));
          // (one it has keeps its place: players wear that number. Those with a place first, so no other is put there)
          for (const c of [...x.colours].sort((p, q) => (placeOf(q) >= 0) - (placeOf(p) >= 0))) {
            const at = placeOf(c), slot = at >= 0 && (at === base || !list[at]) ? at : first.find((n) => !list[n]);
            if (slot === undefined) wrong('It can have ten colours, not more.');
            const was = own.colours[slot];
            if (slot === base) { if (c.name) list[base] = { ...list[base], name: c.name }; if (c.colour) a.note(`${coloursFor(k)[base]?.[0] || base} is the colour it is drawn in, so it stays as it is drawn: give the new colour another place.`); continue; }
            const keepIt = was && !c.colour && (fresh || c.place !== undefined || clean(was.name) === clean(c.name)), set = keepIt ? { ...was } : { ...newColour(k, slot, main), game: !c.colour && own.like && !isOwn(k, styleOf(k, own.like).id) ? inColourNo(k, styleOf(k, own.like).id, slot) : 0 };
            if (c.name) set.name = c.name;
            if (c.colour) set.paint = { ...set.paint, to: hex6(c.colour, 'A colour'), shade: c.shade ?? 100 };
            list[slot] = set;
          }
          own.colours = list;
        }
        // (what is drawn anew isn't in the game's other colours: those are made from it)
        if (redrawn) for (const [c, set] of coloursOf(t)) if (c !== base) set.paint = set.paint ? { ...set.paint, main } : newColour(k, c, main).paint;
        if (k === 'face' && !own.iris?.length && coloursOf(t).length > 1) a.note('It isn’t known which of its colours are the eyes’, so all of it would be coloured. Say which with eyes: the colours the eyes are drawn in.');
      }
      if (x.who) own.gender = WHO[x.who];
      cleanStyle(k, t);
      await save(rec); await putOwn(k, rec.id, t);
      const say = called(k, rec.id, name), cols = k === 'skin' ? [[0, name]] : coloursOf(t).map(([c, s]) => [c, s.name]);
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft.${k === 'skin' ? '' : ` Its colours: ${cols.map(([c, n]) => `${n} (${inColourNo(k, rec.id, c)})`).join(', ')}.`}`);
      const list = [];
      for (const [c, n] of cols) list.push({ canvas: await styleShot(k, rec.id, c, null, 'stand1', own.gender), label: n });
      if (k !== 'face') for (const [pose, n] of [['ladder', 'on a ladder'], ...(k === 'skin' ? [['prone', 'lying'], ['swingO1', 'swinging']] : [])]) list.push({ canvas: await styleShot(k, rec.id, cols[0][0], null, pose), label: n });
      if (k === 'hair') list.push({ canvas: (await characterFrame(await character({ hair: rec.id + own.base, equips: [1002001] }), 'stand1')).canvas, label: 'with a hat' });
      if (k === 'face') for (const e of (x.expressions || []).filter((y) => y.name !== 'default').slice(0, 8)) list.push({ canvas: await styleShot(k, rec.id, own.base, { name: e.name, frame: 0 }), label: e.name });
      a.show(sheet(list, { cell: 100 }));
      for (const b of await problemsOf(k, rec)) a.note(b);
      if (x.publish) { const p = await publish(k, rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
      a.line('Nobody can get it by itself: offer it with set_salon, or make_coupon.');
    },
  },
  {
    name: 'make_expression', title: 'Make or change a facial expression', idempotent: false,
    description: 'Makes a new facial expression, or changes one: an item that whoever has it puts on a key, to make that face. Its eyes and mouth are drawn once, for every face, see-through round them. Sell it with edit_shop (tab "Etc > Facial Expression" or as read_shop names it). With game (smile, cry, blink...) one of the game’s own is changed instead: its pictures for every face or only some, or only how long it shows. unpublish gives the game’s back: the answer says which kind and number.',
    input: obj({
      id: int('The one of the person’s to change. Left out: a new one'), game: one(['blink', ...Object.keys(EMOTES)], `Change this one of the game’s: ${GAME_EMOTES.map((e) => `${e.key} (${e.name})`).join(', ')}`), name: str('Its name'), description: str('What players read about it'),
      animation: ANIMATION, width: int('How wide, in pixels (as an ordinary face, about 26)', { minimum: 1, maximum: 100 }), move: arr(int(), 'And moved [right, down]', { minItems: 2, maxItems: 2 }),
      who: one(['all', 'faces', 'times'], 'With game, who shows the change. all: every face, with the eye colour drawn. faces: only those in faces. times: every face keeps its own pictures, only the times change'), faces: arr(str(), 'With who faces: which, by number or name', { minItems: 1, maxItems: 200 }), from_face: str('With game: the face its pictures are copied from to begin with (20000)'),
      times: arr(int(undefined, { minimum: 20, maximum: 60000 }), 'How long each frame shows, in ms, the first first', { minItems: 1, maxItems: 100 }), lasts: int('How long the face is made in all, in ms (5000)', { minimum: 100, maximum: 600000 }),
      publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      const e = x.game ? GAME_EMOTES.find((g) => g.key === x.game) : null, kind = e?.kind || 'item';
      if (e && x.id !== undefined) wrong('Give id for one of the person’s, or game for one of the game’s, not both.');
      if (!e && (x.who || x.faces || x.from_face)) wrong('who, faces and from_face go with game: one of the person’s is the same on every face.');
      if (e && kind === 'emote' && (x.name || x.description)) wrong(`${e.name} is no item, so it has no name or description to change.`);
      if (x.id !== undefined && !isExpression(x.id)) wrong(`An expression of the person’s is numbered ${EXPRESSIONS[0]} to ${EXPRESSIONS[1]}. For one of the game’s give game.`);
      const fresh = !e && x.id === undefined, first = (await assets().json(styleFile('face', 20000))).default.face;
      if (fresh && (!x.name || !x.animation)) wrong('A new one needs its name and its animation.');
      const there = e && kind === 'emote' && (await api('/player')).changed.some((c) => c.key === e.key);
      const rec = fresh ? { id: (await api(`/player/free-item/${EXPRESSIONS.join('/')}`)).id, kind: 'item', tree: { info: { cash: 1 }, own: { face: {} } }, words: { name: '', desc: 'On the KeyConfig, configure this expression on a button of your choice. Press the button and watch your character make the face.' } }
        : e && kind === 'emote' && !there ? { id: e.id, kind, tree: { own: {} }, words: {} } : await open(kind, e ? e.id : x.id);
      if (kind === 'item') rec.words = { ...rec.words, ...(x.name ? { name: x.name } : {}), ...(x.description === undefined ? {} : { desc: x.description }) };
      const name = kind === 'item' ? rec.words.name || e?.name : e.name, folder = folderOf(name), own = (rec.tree.own ??= {});
      if (e && !numbered(own.face).length && !x.animation) {
        const n = x.from_face === undefined ? 20000 : await lookId('face', x.from_face, a), t = (await assets().json(styleFile('face', n)))?.[e.key], face = {};
        for (const f of numbered(t)) { const c = isCanvas(t[f]?.face) && await pictureOf(t[f].face, 'Character'); if (c) { const { origin, map } = t[f].face; face[numbered(face).length] = { face: { origin, map, ...(await keep(c, 'item', `${slug(name, 20)}_${f}`, { folder })).node, z: 'face' }, delay: Number(t[f].delay) || 1000 }; } }
        if (!numbered(face).length) wrong(`Face ${n} has no pictures for ${e.key}. Give another from_face, or an animation.`);
        if (Number(t.delay) > 0) face.delay = Number(t.delay);
        own.face = face;
      }
      if (x.animation) {
        if (x.who === 'times') wrong('With who times every face keeps its own pictures: leave the animation out.');
        const list = await animation(x.animation, 'feet', 'item', a), face = own.face?.delay ? { delay: own.face.delay } : {};
        for (const [i, f] of list.entries()) {
          const w = x.width || first._w, c = w === f.canvas.width ? f.canvas : sizeTo(f.canvas, w, f.canvas.height * w / f.canvas.width), n = replaced({ origin: first.origin, map: first.map, _w: first._w, _h: first._h }, await keep(c, 'item', `${slug(name, 20)}_${i}`, { folder }));
          if (x.move) n.origin = [n.origin[0] - x.move[0], n.origin[1] - x.move[1]];
          face[i] = { face: { ...n, z: 'face' }, delay: f.delay };
        }
        own.face = face;
      } else if (x.move) for (const f of numbered(own.face)) { const n = own.face[f].face; n.origin = [n.origin[0] - x.move[0], n.origin[1] - x.move[1]]; }
      const frames = numbered(own.face);
      if (x.times) { if (x.times.length > frames.length) wrong(`It has ${frames.length} frame${frames.length === 1 ? '' : 's'}, so ${frames.length} time${frames.length === 1 ? '' : 's'} at most.`); for (const [i, ms] of x.times.entries()) own.face[frames[i]].delay = ms; }
      if (x.lasts) { if (e?.key === 'blink') wrong('A blink lasts as long as its frames: give times.'); own.face.delay = x.lasts; }
      if (e) {
        if (x.faces && (x.who || own.who) !== 'faces') wrong('faces goes with who: "faces".');
        if (x.who) own.who = x.who;
        if (x.faces) own.faces = Object.fromEntries([...new Set(await Promise.all(x.faces.map(async (f) => styleOf('face', await lookId('face', f, a)).id)))].map((n, i) => [i, n]));
        if (own.who === 'faces' && !numbered(own.faces).length) wrong('Say which faces: faces.');
      }
      const shots = [];
      for (const f of frames.slice(0, 8)) { const c = await character({}), n = own.face[f].face; c.face = { ...c.face, live: { [f]: { face: { ...structuredClone(n), _canvas: /^(?:Item|Character)\//.test(n._canvas) ? n._canvas : `Item/${n._canvas}` } } } }; shots.push(await characterFrame(c, 'stand1', 0, { name: 'live', frame: Number(f) })); }
      if (kind === 'item' && x.animation && shots.length) { const s = shots[0].canvas, w = Math.min(s.width, 46), h = document.createElement('canvas'); h.width = w; h.height = w; h.getContext('2d').drawImage(s, Math.round((w - s.width) / 2), 0); const n = { origin: [0, 32], z: 0, ...(await keep(sizeTo(h, 32, 32), 'item', `${slug(name, 24)}_icon`, { folder })).node }; Object.assign((rec.tree.info ??= {}), { icon: n, iconRaw: structuredClone(n) }); }
      await save(rec);
      const say = e ? `the game’s expression ${e.name}` : called('item', rec.id, name), who = { all: 'every face shows it', faces: `only face ${Object.values(own.faces || {}).join(', ')} shows it`, times: 'every face keeps its own pictures, with these times' }[own.who || 'all'];
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft: ${frames.length} frame${frames.length === 1 ? '' : 's'} (${frames.map((f) => `${own.face[f].delay} ms`).join(', ')})${own.face.delay ? `, ${own.face.delay} ms in all` : ''}.${e ? ` Once published, ${who}. To have the game’s own back: unpublish with kind ${kind}, id ${rec.id}, how "delete".` : ''}`).show(strip(shots));
      for (const b of await problemsOf(kind, rec)) a.note(b);
      if (x.publish) { const p = await publish(kind, rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'make_hit_numbers', title: 'Make hit numbers', idempotent: false,
    description: 'Makes a set of hit numbers, or changes one: an item that whoever uses it shows its digits over the monsters they hit, criticals too. Give the game’s digits other colours, or bring ten of your own in one picture (an SVG will do: ten digits beside each other with a clear gap between them). Sell it with edit_shop (tab "Etc > Effect"). With game: true the game’s own are changed instead, for everyone.',
    input: obj({
      id: int('The one to change. Left out: a new one'), game: bool('Change the game’s own numbers, not an item'), name: str('Its name'), description: str('What players read about it'),
      ten: SOURCE, lines: int('In how many lines the ten are: 1 or 2 (1)', { minimum: 1, maximum: 2 }), begins: int('Which digit is first on it: 0 or 1 (0)', { minimum: 0, maximum: 1 }), height: int('How tall an ordinary digit is made (33, as the game’s)', { minimum: 8, maximum: 120 }),
      miss: SOURCE, splash: SOURCE,
      colours: obj({ ready: one(HIT_COLOURS.map((q) => q.name), 'Ready-made ones'), fill: arr(str(), 'The fill from top to bottom, "#rrggbb" each', { minItems: 1, maxItems: 6 }), line: str('The light line round it'), outline: str('The dark outline'), glow: str('The glow of the splash behind a critical') }, [], 'Colours for the digits, their shapes kept'),
      parts: arr(one(Object.keys(HIT_GROUPS)), 'Which numbers get this: hit, crit (both when left out); of the game’s own also hurt (damage taken) and heal'), space: int('Pixels more or fewer between two digits', { minimum: -12, maximum: 24 }), publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      const kind = x.game ? 'hits' : 'item', fresh = !x.game && x.id === undefined;
      if (!x.game && !fresh && !isHits(x.id)) wrong(`Hit numbers of the person’s are numbered ${HIT_ITEMS[0]} to ${HIT_ITEMS[1]}.`);
      if (fresh && (!x.name || !(x.ten || x.colours))) wrong('A new one needs its name, and colours or a picture with the ten digits.');
      const there = x.game && (await api('/player')).gameHits, desc = 'Double-click it to show these numbers when you hit a monster. Double-click it in the Equipment window to take it off.';
      const rec = x.game ? (there ? await open('hits', GAME_HITS.id) : { id: GAME_HITS.id, kind: 'hits', tree: { own: {} }, words: {} }) : fresh ? { id: (await api(`/player/free-item/${HIT_ITEMS.join('/')}`)).id, kind: 'item', tree: { info: { cash: 1 }, own: {} }, words: { name: '', desc } } : await open('item', x.id);
      if (!x.game) rec.words = { ...rec.words, ...(x.name ? { name: x.name } : {}), ...(x.description === undefined ? {} : { desc: x.description }) };
      const n = ((rec.tree.own ??= {}).numbers ??= { gap: 0, bigger: BIGGER }), parts = x.parts || ['hit', 'crit'], base = await (await fetch('/assets/Effect/BasicEff.img.json')).json(), under = x.game ? base : overHits(base, (await api('/player')).hitsNow), name = x.game ? 'Game numbers' : rec.words.name, folder = folderOf(name);
      for (const g of parts) if (!groupsOf(kind).includes(g)) wrong(`Only the game’s own numbers have “${g}” (game: true).`);
      if (x.space !== undefined) n.gap = x.space;
      const pic = (node) => pictureOf(node, node._canvas.startsWith('_custom/items/') ? 'Item' : 'Effect');
      const put = async (row, key, c, more = {}) => { const like = under[row]?.[key], { node } = await keep(c, 'item', `${row.slice(2).toLowerCase()}_${key}`, { folder }); (n[row] ??= {})[key] = { origin: [more.ox ?? Math.round(((like?.origin?.[0] || 0) / (like?._w || 1)) * c.width), c.height - 1], z: 0, ...node, ...(more.from ? { from: more.from } : {}), ...(more.made ? { made: 1 } : {}) }; };
      if (x.ten) {
        const c = await make({ ...x.ten, trim: false }, { kind: 'item', answer: a }), list = cutTen(pixels(c), c.width, c.height, x.lines || 1), tall0 = x.height || 33;
        for (const g of parts) for (const [i, r] of list.entries()) {
          const d = String((i + (x.begins || 0)) % 10), one2 = document.createElement('canvas'), tall = tall0 * (g === 'crit' ? CRIT_SMALL : 1), big = (tall * (n.bigger || BIGGER)) / 100;
          one2.width = r.w; one2.height = r.h; one2.getContext('2d').drawImage(c, -r.x, -r.y);
          await put(HIT_GROUPS[g].small, d, sized(one2, (r.w * tall) / r.h, tall)); await put(HIT_GROUPS[g].big, d, sized(one2, (r.w * big) / r.h, big), { made: 1 });
        }
      }
      if (x.miss) for (const g of parts) if (HIT_GROUPS[g].miss) await put(HIT_GROUPS[g].small, 'Miss', await make({ height: 38, ...x.miss }, { kind: 'item', answer: a }));
      if (x.splash) await put('NoCri1', 'effect', await make({ height: 57, ...x.splash }, { kind: 'item', answer: a }));
      if (x.colours) {
        const q = x.colours, ready = HIT_COLOURS.find((r) => r.name === q.ready) || {}, hex = (v, what) => (v === undefined ? undefined : hex6(v, what)), p = { fill: q.fill?.map((v) => hex6(v, 'A colour')) || ready.fill || wrong('Colours need fill or ready.'), edge: hex(q.line, 'The line') || ready.edge || '#ffffff', line: hex(q.outline, 'The outline') || ready.line || '#000000' };
        p.glow = hex(q.glow, 'The glow') || ready.glow || p.fill[Math.floor(p.fill.length / 2)];
        for (const g of parts) {
          for (const [row, key] of placesOf(g)) {
            const now = n[row]?.[key], from = now ? now.from || { origin: now.origin, _w: now._w, _h: now._h, _canvas: now._canvas } : 'game', node = from === 'game' ? under[row][key] : from, c = await pic(node);
            if (!c) continue;
            const ctx = c.getContext('2d'), d = ctx.getImageData(0, 0, c.width, c.height);
            colourDigit(d.data, c.width, p, key === 'effect'); ctx.putImageData(d, 0, 0);
            await put(row, key, c, { from, ox: node.origin?.[0] || 0, made: now?.made });
          }
          n.paint = { ...n.paint, [g]: { ...p } };
        }
      }
      if (!hasPictures(n) && !(x.game && n.gap)) wrong('Nothing is changed: give colours, or a picture with the ten digits.');
      await settle();
      const rows = overHits(under, n), got = new Map();
      for (const g of groupsOf(kind)) for (const [row, key] of placesOf(g)) { const c = await pic(rows[row][key]); if (c) got.set(`${row}/${key}`, { img: c, ox: rows[row][key].origin?.[0] || 0 }); }
      const at = (row, key) => got.get(`${row}/${key}`) || null, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
      if (!x.game && (!rec.tree.info.icon || x.ten || x.colours)) {
        const c = [...'75324689', '1', '0'].map((d) => at('NoRed0', d)?.img).find((i) => i && i.width <= 32 && i.height <= 32) || at('NoRed0', '7').img, k = Math.min(1, 32 / c.width, 32 / c.height), s = sized(c, c.width * k, c.height * k), o = canvas(32, 32);
        o.getContext('2d').drawImage(s, Math.floor((32 - s.width) / 2), Math.floor((32 - s.height) / 2));
        const icon = { origin: [0, 32], z: 0, ...(await keep(o, 'item', 'icon', { folder })).node }; Object.assign(rec.tree.info, { icon, iconRaw: structuredClone(icon) });
      }
      await save(rec);
      const say = x.game ? GAME_HITS.name.toLowerCase() : called('item', rec.id, name), shots = groupsOf(kind).flatMap((g) => [[1234567890, 'all ten'], [846201, 'a hit'], ...(HIT_GROUPS[g].miss ? [[0, 'a miss']] : [])].map(([v, l]) => ({ canvas: hitCanvas(canvas, at, g, v, n.gap || 0), label: `${HIT_GROUPS[g].name}: ${l}` })));
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft.`).show(sheet(shots.filter((s) => s.canvas), { cell: 260, across: 2 }));
      for (const b of await problemsOf(kind, rec)) a.note(b);
      if (x.publish) { const p = await publish(kind, rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); } else if (!x.game) a.line('Players get it by buying it: publish it, then edit_shop.');
    },
  },
  {
    name: 'make_coupon', title: 'Make a coupon for a look', idempotent: false,
    description: 'Makes a coupon that gives hair, a face or a skin colour of the person’s, or changes one. With several in it the player picks. It is used from the bag, anywhere, or only at the NPCs in at. Then sell it with edit_shop (its number as item, on a tab of Etc).',
    input: obj({ id: int('The one to change. Left out: a new one'), name: str('Its name'), description: str('What players read about it; left out, it is written from what it gives'), gives: arr(obj(OFFER, ['style']), 'What it gives, all of it', { minItems: 1, maxItems: 50 }), use: one(['bag', 'salon'], 'bag: anywhere, by a double-click (when left out). salon: only at the NPCs in at'), at: arr(ref('An NPC'), 'NPCs that take it'), icon: SOURCE, publish: bool('Put it in the game too, with what it gives') }),
    async run(x, a) {
      if (x.id !== undefined && !isCoupon(x.id)) wrong(`A coupon of the person’s is numbered ${COUPONS[0]} to ${COUPONS[1]}.`);
      const fresh = x.id === undefined, all = await api('/player');
      if (fresh && !x.gives) wrong('Say what it gives.');
      const rec = fresh ? { id: (await api(`/player/free-item/${COUPONS.join('/')}`)).id, kind: 'item', tree: { info: { cash: 1 }, own: {} }, words: {} } : await open('item', x.id), own = (rec.tree.own ??= {}), s = own.style || cleanCoupon({});
      const list = x.gives ? await Promise.all(x.gives.map((o) => sold(o, all))) : null, at = x.at ? await Promise.all(x.at.map((n) => idOf('npc', n, a))) : null;
      own.style = cleanCoupon({ ...s, ...(list ? { styles: Object.assign({}, list) } : {}), ...(x.use ? { use: x.use } : {}), ...(at ? { at: Object.assign({}, at) } : {}) });
      if (own.style.use === 'salon' && !numbered(own.style.at).length) wrong('Say which NPCs take it: at.');
      const first = await styleBy(own.style.styles[0].style, all), names = await Promise.all(numbered(own.style.styles).map(async (i) => { const r = await styleBy(own.style.styles[i].style, all); return `the ${WHAT[r.kind]} #c${r.name}#`; }));
      rec.words = { name: x.name || rec.words.name || `${first.name} Coupon`, desc: x.description ?? (x.gives || !rec.words.desc ? `Gives you ${names.length > 1 ? `one of these: ${names.join(', ')}` : names[0]}. (one-time use)` : rec.words.desc) };
      if (x.icon || !rec.tree.info.icon) {
        let c = x.icon ? await make(x.icon, { kind: 'item', answer: a }) : null;
        if (!c) { const f = await styleShot(first.kind, first.id, first.colours[0]?.[0] || 0), h = document.createElement('canvas'); h.width = h.height = 46; h.getContext('2d').drawImage(f, Math.round((46 - f.width) / 2), 0); c = h; }
        const k = Math.min(1, 32 / c.width, 32 / c.height), n = await keep(sizeTo(c, c.width * k, c.height * k), 'item', `${slug(rec.words.name, 24)}_icon`, { folder: 'Coupons' }), node = { origin: [-Math.round((32 - n.canvas.width) / 2), n.canvas.height], z: 0, ...n.node };
        Object.assign(rec.tree.info, { icon: node, iconRaw: structuredClone(node) });
      }
      await save(rec);
      const say = called('item', rec.id, rec.words.name);
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft: “${rec.words.desc}” ${own.style.use === 'bag' ? 'Used from the bag.' : 'Used at the NPCs given.'}`);
      for (const b of await problemsOf('item', rec)) a.note(b);
      if (x.publish) { const p = await publish('item', rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
      a.line(`To sell it: edit_shop with item ${rec.id}, a price and a tab of Etc.`);
    },
  },
  {
    name: 'set_salon', title: 'Have an NPC offer looks', idempotent: true,
    description: 'Has an NPC, the game’s or the person’s, offer hair, faces and skin colours of the person’s, for mesos, a coupon, or both. The NPC goes on doing what it did: players are asked which they want. A game’s hair salon keeps its own styles. What is given here takes the place of what it offered of the person’s before; add puts it beside.',
    input: obj({ npc: ref('Which NPC'), says: str('What it says first'), offers: arr(obj({ ...OFFER, mesos: int('What it costs (0)', { minimum: 0, maximum: 2147483647 }), coupon: str('And this item, which it takes: number or name') }, ['style']), 'What it offers', { maxItems: 200 }), add: bool('Beside what it offers already'), closed: bool('Offer none of it for now'), publish: bool('Put it in the game too, with what it offers') }, ['npc']),
    async run(x, a) {
      const id = await idOf('npc', x.npc, a), all = await api('/player'), had = all.salons.find((s) => s.id === id), rec = had ? await open('salon', id) : { id, kind: 'salon', tree: cleanSalon({}), words: {} }, npc = await open('npc', id), t = rec.tree;
      if (!had && !x.offers) wrong('Say what it offers.');
      if (x.says !== undefined) t.says = x.says;
      if (x.closed !== undefined) t.closed = x.closed ? 1 : 0;
      if (x.offers) {
        const list = x.add ? numbered(t.styles).map((k) => t.styles[k]) : [];
        for (const o of x.offers) { const n = await sold(o, all, { meso: o.mesos || 0, coupon: o.coupon ? await idOf('item', o.coupon, a) : 0 }), i = list.findIndex((e) => e.style === n.style && e.gender === n.gender); if (x.add && i >= 0) list[i] = n; else list.push(n); }
        t.styles = Object.assign({}, list);
      }
      rec.tree = cleanSalon(t); await save(rec);
      const who = called('npc', id, nameOf('npc', npc)), n = numbered(rec.tree.styles);
      a.did(`set what ${who} offers`).line(`${who} offers ${n.length} of the person’s looks${rec.tree.closed ? ', closed for now' : ''}, a draft:`);
      for (const k of n) { const o = rec.tree.styles[k], r = await styleBy(o.style, all).catch(() => null); a.line(`- ${r ? `${WHAT[r.kind]} ${r.id} ${r.name}` : `${o.style}, which isn’t there any more`}${o.colours === 'all' ? '' : `, in ${o.colours.length} colour${o.colours.length === 1 ? '' : 's'}`}${o.gender < 0 ? '' : o.gender ? ', women' : ', men'}: ${[o.meso ? `${o.meso} mesos` : '', o.coupon ? `item ${o.coupon}` : ''].filter(Boolean).join(' and ') || 'free'}`); if (!o.meso && !o.coupon) a.note('Some of it costs nothing.'); }
      if (x.publish) { const p = await publish('salon', id, a); if (p.length) a.line(`Published: ${p.join(', ')}. A new look needs a restart of Voyage-Server and Voyage-Client; a change of price or words doesn’t.`); }
    },
  },
];
/** A skin of the game's from its number or word. */
async function skinBy(v) { const l = await api(`/player/game/skin?q=${encodeURIComponent(String(v).trim())}`); return l.length ? l[0].id : wrong(`There is no skin “${v}” of the game’s: ${(await api('/player/game/skin')).map((r) => `${r.id} ${r.name}`).join(', ')}.`); }
/** The colour a skin of the game's is most of. */
async function skinMain(n) { const t = await assets().json(styleFile('skin', n, 'head')), v = t?.front?.head, c = isCanvas(v) && await pictureOf(v, 'Character'); return c ? mainColour([pixels(c)]) : '#ffeecc'; }
