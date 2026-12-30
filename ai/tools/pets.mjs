/** Pets: made from one picture or a copy, with what they obey, say, eat, wear and turn into. */
import { trimmed } from '../../src/editor/effects.js';
import { FIRST_MOVES, boxed, iconsOf, movesOf } from '../../src/editor/petmake.js';
import { EVOLVE_MOST, PET_EVENTS, PET_MONOLOG, PET_POSES, addCommand, evolving, fillIn, giveManners, commandWords, hasFrames, numbered, petPoses, poseOf, removeCommand, say, setEvolving } from '../../src/editor/pets.js';
import { str, int, num, bool, one, arr, obj, ref, api, wrong, isObj, idOf, open, save, called, nameOf, numberFor, slug, RESTART } from '../kit.mjs';
import { SOURCE, RECOLOUR, hexOf, make, keep, recoloured, sizeTo } from '../pics.mjs';
import { balloonCuts, clrOf, cutBalloon, cutTag, inkOn, tagCuts } from '../../src/editor/petart.js';
import { drawBalloon, drawTag } from '../../src/editor/pettry.js';
import { ANIMATION, animation, kept } from './art.mjs';
import { canvasOf, pictureOf, poseFrames, strip } from '../draw.mjs';
import { publish, problemsOf, wornOnPets } from './general.mjs';
import { GOES_WITH, GUIDE_HATS, TOOL_DOES, TOOL_NUMBERS, canBeClothes, canBeTool, isTool, toolPlace, dress, firstPlace, isClothes, isForPet, isPetEquip, petFrameAt, petsFor, placesOf, ownWear, putWear, setPetsFor, takeOff, wearersOf } from '../../src/editor/petwear.js';
import { made as drawnSo } from '../../src/editor/picedit.js';

const folderOf = (name) => slug(name, 30).replace(/_/g, ' ');
const COMMAND = obj({
  words: arr(str(), 'What its owner says: any of these', { minItems: 1, maxItems: 12 }), does: str('The animation it answers with'), says: arr(str(), 'Its lines, one at random'), refuses_with: str('The animation when it doesn’t obey'), refuses_saying: arr(str(), 'Its lines then'),
  chance: int('How often it obeys, in percent (60)', { minimum: 0, maximum: 100 }), closeness: int('The closeness it gives (1)', { minimum: -100, maximum: 100 }), from_level: int('From its level (1)', { minimum: 1, maximum: 30 }), to_level: int('To its level (30)', { minimum: 1, maximum: 30 }),
}, ['words'], 'A command');

/** Does something with each of a list, a few at a time: reading hundreds of pictures one after the other takes minutes. */
async function eachOf(list, fn, many = 24) { let n = 0; await Promise.all(Array.from({ length: Math.min(many, list.length) }, async () => { while (n < list.length) { const i = n++; await fn(list[i], i); } })); }
/** Gives every picture in a tree new colours; what looks the same is kept once, however many frames show it. Gives how many there are now. */
async function recolourTree(t, how, name, folder) {
  const nodes = [], walk = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object' && !Array.isArray(v)) { if (typeof v._canvas === 'string') nodes.push(v); else walk(v); } };
  walk(t);
  const read = new Map(), same = new Map();
  await eachOf([...new Set(nodes.map((n) => n._canvas))], async (at) => { const c = await pictureOf({ _canvas: at }, 'Character'); if (c) read.set(at, [c, c.toBuffer('image/png').toString('base64')]); });
  for (const [, [c, key]] of read) if (!same.has(key)) same.set(key, (await keep(recoloured(c, how), 'equip', `${slug(name, 24)}_c${same.size}`, { folder })).node._canvas);
  for (const n of nodes) if (read.has(n._canvas)) { n._canvas = same.get(read.get(n._canvas)[1]); delete n._hash; }
  return same.size;
}

export default [
  {
    name: 'make_pet', title: 'Make a pet', idempotent: false,
    description: 'Makes a pet of the person’s own, or changes one (give its id). One picture of it, facing left, is enough: it is made to breathe, waddle, jump and hang on a back, its icon with it, and animations it lacks are filled in. Or start from a copy of any pet (like). Then give it commands, lines and animations of its own. Sell it with edit_shop, or have a monster drop it, a quest give it or an NPC sell it by its number.',
    input: obj({
      id: int('The pet to change. Left out: a new one'), name: str('Its name'), description: str('What it says when pointed at'), picture: SOURCE, height: int('How tall it is made, in pixels (40; a character is about 65)', { minimum: 10, maximum: 400 }), like: ref('Or: a copy of this pet, which wears the same clothes'), recolour: RECOLOUR, icon: SOURCE,
      animations: arr(obj({ name: str(`Which: ${Object.entries(PET_POSES).slice(0, 9).map(([k, v]) => `${k} (${v})`).join(', ')}; or another for a command, as ${Object.keys(PET_POSES).slice(9).join(', ')}`), animation: ANIMATION }, ['name', 'animation']), 'Animations of its own, facing left'),
      name_tag: SOURCE, name_colour: str('The name’s colour on it, "#rrggbb" (black or white when left out)'), balloon: { ...SOURCE, short: `${SOURCE.short} An empty balloon without its tail: that is added. Its corners stay as drawn, its middle grows with the words` }, balloon_colour: str('The colour of the words in it'),
      days: int('How many days it lives before it is a doll (90)', { minimum: 1, maximum: 9999 }), hungry: int('How fast it gets hungry: 0 never, 1 slowly, 2 as most, up to 6', { minimum: 0, maximum: 6 }),
      commands: arr(COMMAND, 'What it obeys, in place of what it obeyed'), fed: arr(str(), 'What it says when it eats'), full: arr(str(), 'What it says when it doesn’t want to'),
      says: obj(Object.fromEntries([...Object.entries(PET_EVENTS).map(([k, v]) => [k, str(v)]), ['now_and_then', arr(str(), 'Of itself, once in half an hour')]]), [], 'What it says by itself, for an owner with the auto-speaking item'),
      evolves: obj({ how: one(['egg', 'rock', 'no'], 'egg: hatches when it is called out; rock: at Garnox with a Rock of Evolution, as the game’s dragons'), level: int('For rock: from its level (15)', { minimum: 15, maximum: 30 }), into: arr(obj({ pet: ref('Which pet'), share: int('How likely, next to the others', { minimum: 1 }) }, ['pet']), 'Into one of these', { maxItems: EVOLVE_MOST }) }, ['how'], 'What it turns into'),
      publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('pet', x.id).catch(() => null);
      const fresh = !rec;
      if (rec?.state?.assets) wrong('That is one of the game’s pets. make_pet makes one of the person’s own from it (like). To change the game’s itself: edit (its values, words and lines) and set_picture (its looks), with kind pet.');
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        if (!x.picture && x.like === undefined && !x.animations) wrong('Give a picture of it, or like: a pet to start from.');
        rec = { id: await numberFor('pet', x.id), kind: 'pet', tree: { info: { cash: 1, hungry: 2, life: 90 } }, words: { name: x.name, desc: '', descD: '' }, pet: { lines: {}, like: 0, clothes: {}, food: [] }, layout: {} };
        if (x.like !== undefined) {
          const n = await idOf('pet', x.like, a), b = await open('pet', n);
          Object.assign(rec, { tree: structuredClone(b.tree), words: { ...b.words, name: x.name }, pet: { ...structuredClone(b.pet), like: b.state?.assets ? n : b.pet.like, food: b.pet.food || [] } });
          setEvolving(rec.tree, { way: '' });
        }
      }
      const t = rec.tree, i = (t.info ??= {}), name = x.name || nameOf('pet', rec), folder = folderOf(name);
      rec.words = { ...rec.words, name, ...(x.description === undefined ? {} : { desc: x.description }) };
      const icons = async (canvas) => { const { icon, doll, origin } = iconsOf(canvas); for (const [k, c] of [['icon', icon], ['iconD', doll]]) { i[k] = { origin, ...(await keep(c, 'pet', `${slug(name, 24)}_${k}`, { folder })).node }; i[k.replace('icon', 'iconRaw')] = structuredClone(i[k]); } };
      if (x.picture) {
        const cut = trimmed([await make(x.picture, { kind: 'pet', answer: a })]).list[0], size = (x.height || 40) / cut.height;
        await icons(cut);
        for (const pose of FIRST_MOVES) { t[pose] = await kept(movesOf(cut, pose, size), 'pet', `${slug(name, 20)}_${pose}`, folder); Object.values(t[pose]).forEach(boxed); }
      }
      for (const y of x.animations || []) {
        if (!/^[A-Za-z][A-Za-z0-9_]{0,30}$/.test(y.name) || ['info', 'interact', 'food', 'slang', 'randAction', 'monolog', 'constructor', 'prototype'].includes(y.name)) wrong(`“${y.name}” can’t be an animation’s name.`);
        const list = await animation(y.animation, 'feet', 'pet', a);
        if (y.name === 'hang') for (const f of list) f.origin = [f.origin[0], f.origin[1] + 16];
        t[y.name] = await kept(list, 'pet', `${slug(name, 20)}_${y.name}`, folder); Object.values(t[y.name]).forEach(boxed);
        if (!i.icon && !x.icon) await icons(list[0].canvas);
      }
      if (x.icon) await icons(await make(x.icon, { kind: 'pet', answer: a }));
      if (x.recolour) {
        const seen = new Map();
        const each = async (o) => { if (typeof o._canvas === 'string') { if (!seen.has(o._canvas)) { const c = await pictureOf(o, 'Item'); seen.set(o._canvas, c ? (await keep(recoloured(c, x.recolour), 'pet', `${slug(name, 24)}_c${seen.size}`, { folder })).node._canvas : o._canvas); } o._canvas = seen.get(o._canvas); delete o._hash; } else for (const v of Object.values(o)) if (v && typeof v === 'object' && !Array.isArray(v)) await each(v); };
        for (const k of ['icon', 'iconRaw', ...petPoses(t)]) if (t[k] || i[k]) await each(t[k] || i[k]);
      }
      // (one picture each, empty: its ends and corners stay as they are, its middle grows with what is in it)
      for (const [key, from, colour, tall] of [['tag', x.name_tag, x.name_colour, 21], ['balloon', x.balloon, x.balloon_colour, 48]]) if (from) {
        let c = trimmed([await make(from, { kind: 'pet', answer: a })]).list[0];
        if (c.height > tall) c = sizeTo(c, c.width * tall / c.height, tall);
        if (c.width < 3 || c.height < 3) wrong(`The picture for its ${key === 'tag' ? 'name tag' : 'balloon'} is too small.`);
        const art = {};
        for (const [k, p] of Object.entries(key === 'tag' ? cutTag(c, tagCuts(c)) : cutBalloon(c, balloonCuts(c)))) art[k] = { origin: p.origin, ...(await keep(p.canvas, 'pet', `${slug(name, 20)}_${key}_${k}`, { folder })).node };
        art.clr = clrOf(colour ? `#${hexOf(colour).slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}` : inkOn(c)); rec.pet[key] = art;
        const n = { ...Object.fromEntries(Object.entries(art).filter(([, v]) => v._canvas).map(([k, v]) => [k, { ...v }])), clr: art.clr }, shown = new Map();
        for (const v of Object.values(n)) if (v._canvas) shown.set(v, await pictureOf(v, 'Item'));
        const see = canvasOf(260, 90), g = see.getContext('2d'); if (key === 'tag') drawTag(g, { image: (v) => shown.get(v) }, n, name, 130, 24); else drawBalloon(g, { image: (v) => shown.get(v) }, n, 'Shall we go for a walk?', 130, 84);
        a.show(see, key === 'tag' ? 'Its name tag (shown while it wears a Pet Name Tag):' : 'Its balloon (shown while it wears a Pet Quote Ring):');
      }
      const filled = fillIn(t);
      if (filled.length && (fresh || x.animations)) a.line(`Made from its others, for now: ${filled.join(', ')}.`);
      if (x.days) i.life = x.days;
      if (x.hungry !== undefined) i.hungry = x.hungry;
      if (x.commands) {
        for (const n of numbered(t.interact)) removeCommand(rec, n);
        for (const c of x.commands) {
          for (const p of [c.does, c.refuses_with]) if (p && !hasFrames(t, p)) wrong(`It has no animation “${p}”. It has ${petPoses(t).join(', ')}.`);
          addCommand(rec, { words: c.words, act: c.does || poseOf(t, 'love', 'happy'), says: c.says, failAct: c.refuses_with, failSays: c.refuses_saying, chance: c.chance, closeness: c.closeness, from: c.from_level, to: c.to_level });
        }
      }
      if (fresh) giveManners(rec);
      if (x.fed || x.full) for (const n of numbered(t.food)) for (const [side, list] of [['success', x.fed], ['fail', x.full]]) if (list && t.food[n][side]?.[0]) say(rec, t.food[n][side][0], list, `f${Number(n) + 1}_${side[0]}`);
      for (const [k, v] of Object.entries(x.says || {})) if (k === 'now_and_then') rec.pet.lines[PET_MONOLOG] = Object.fromEntries(v.map((s, n) => [n, s])); else rec.pet.lines[k] = v;
      if (x.evolves) {
        const into = [];
        for (const e of x.evolves.into || []) into.push([await idOf('pet', e.pet, a), e.share || 1]);
        if (x.evolves.how !== 'no' && !into.length) wrong('Say what it turns into: into.');
        setEvolving(t, { way: x.evolves.how === 'no' ? '' : x.evolves.how, level: x.evolves.level || evolving(t).level, into });
      }
      await save(rec);
      const say2 = called('pet', rec.id, name);
      a.did(`${fresh ? 'made' : 'changed'} ${say2}`).line(`${fresh ? 'Made' : 'Changed'} ${say2}, a draft. It obeys: ${numbered(t.interact).map((n) => commandWords(rec, t.interact[n])[0]).filter(Boolean).join(', ') || 'nothing'}.`);
      for (const p of ['stand0', 'move', ...(x.animations || []).map((y) => y.name)].filter((p, n, l) => l.indexOf(p) === n && hasFrames(t, p)).slice(0, 5)) { const f = await poseFrames('pet', t, p); a.show(strip(f.list), `${p}:`); }
      for (const b of await problemsOf('pet', rec)) a.note(b);
      if (x.publish) { const p = await publish('pet', rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'make_pet_equip', title: 'Make a pet equip', idempotent: false,
    description: 'Makes something pets wear (a hat, a scarf, wings), or changes one (give its id). One picture, as it looks on a pet facing left, is enough: it is put on every frame of every pet you name, on its head or its body. Call it again with id and pets to put it on more, or anew somewhere else. Pets it isn’t put on can’t wear it. It answers with it worn: look, then mend with move and size. Sell it with edit_shop.',
    input: obj({
      id: int('The one to change. Left out: a new one'), name: str('Its name'), description: str('What it says when pointed at'), like: ref('Or: a copy of this one, with all the pets that wear it'), recolour: RECOLOUR,
      does: arr(one(TOOL_DOES.map(([k]) => k), TOOL_DOES.map(([k, v]) => `${k}: ${v.toLowerCase()}`).join('; ')), 'Makes a pet tool instead, which has only an icon (give icon): what the pet does with it, all of it. Also changes what a tool does', { minItems: 1, maxItems: 8 }),
      picture: SOURCE, pictures: arr(SOURCE, 'In place of picture: several, taking turns from frame to frame', { minItems: 1, maxItems: 12 }), for_pets: arr(ref('A pet'), 'Only these pets can use it, however many it is drawn on; ["all"] for every pet again. This works for the game’s tools and rings too (1812000 to 1832000)', { minItems: 1, maxItems: 200 }), pets: arr(ref('A pet'), 'The pets it is put on; "all" for every one there is', { minItems: 1, maxItems: 200 }), off: arr(ref('A pet'), 'Pets it is taken off'),
      goes_with: one(Object.keys(GOES_WITH), Object.entries(GOES_WITH).map(([k, v]) => `${k}: ${v.toLowerCase()}`).join('; ')), size: num('How large, against the picture given (made to fit when left out)', { minimum: 0.01, maximum: 8 }), turn: int('Turned, in degrees clockwise', { minimum: -180, maximum: 180 }), move: arr(num(), 'Moved [right, down] by pixels from where it would sit', { minItems: 2, maxItems: 2 }),
      icon: SOURCE, level: int('The level its pet needs', { minimum: 0, maximum: 30 }), upgrades: int('How many scrolls it takes', { minimum: 0, maximum: 127 }), info: { type: 'object', additionalProperties: true, description: 'Any other values for info: what it adds to its owner, as incSTR' }, publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('equip', x.id).catch(() => null);
      const fresh = !rec, sources = x.pictures || (x.picture ? [x.picture] : []);
      if (x.does && (sources.length || x.pets || x.off)) wrong('A tool isn’t drawn on pets: give icon, not picture and pets.');
      if (x.does && x.id !== undefined && !(canBeTool(x.id) || (isTool(x.id) && rec))) wrong(`A pet tool has a number from ${TOOL_NUMBERS}.`);
      if (x.id !== undefined && !canBeClothes(x.id) && !canBeTool(x.id) && !(isPetEquip(x.id) && rec && !sources.length && !x.off)) wrong('What pets wear has a number from 1802000 to 1809099 whose last three digits are below 100.');
      if (fresh) {
        if (!x.name) wrong('Give it a name.');
        if (!sources.length && x.like === undefined && !x.does) wrong('Give a picture of it, or like: one to start from.');
        if (x.does && x.like === undefined && !x.icon) wrong('Give the tool an icon.');
        const base = x.like === undefined ? null : await idOf('equip', x.like, a), b = base ? await open('equip', base) : null;
        if (base && !isClothes(base) && !isTool(base)) wrong('That is nothing pets wear with pictures on them: search (kind equip, query “180”) lists those.');
        const tool = base ? isTool(base) : !!x.does;
        if (x.does && !tool) wrong('A tool is a copy of a tool, or a new one.');
        if (x.id !== undefined && tool !== isTool(x.id)) wrong(tool ? `A pet tool has a number from ${TOOL_NUMBERS}.` : 'That number is a pet tool’s: say what it does.');
        rec = { id: await numberFor('equip', x.id, tool ? 1812000 : 1802000), kind: 'equip', folder: 'PetEquip', tree: b ? structuredClone(b.tree) : { info: { cash: 1, reqLevel: 0, ...(tool ? {} : { tuc: 7 }) } }, words: { ...b?.words, name: x.name, desc: x.description ?? b?.words?.desc ?? '' }, layout: {} };
      }
      const t = rec.tree, i = (t.info ??= {}), name = x.name || nameOf('equip', rec), folder = folderOf(name);
      rec.words = { ...rec.words, name, ...(x.description === undefined ? {} : { desc: x.description }) };
      if (sources.length && isTool(rec.id)) wrong('A tool isn’t drawn on pets: give icon, not picture.');
      if (x.does) { for (const [k] of TOOL_DOES) i[k] = x.does.includes(k) ? 1 : 0; a.line(`With it a pet: ${TOOL_DOES.filter(([k]) => i[k]).map(([, v]) => v).join(', ')}. It goes in the place of the ${toolPlace(rec.id, t)}.`); }
      if (sources.length && !x.pets) wrong('Say which pets it is put on: pets, or ["all"].');
      const only = !fresh && !sources.length && x.pets;   // (moved where it is, on these pets alone)
      if (only && !x.move) wrong('Give its picture again to put it on pets (or move, to move it where it is).');
      if (!fresh && !sources.length && (x.size !== undefined || x.turn !== undefined || x.goes_with)) wrong('Another size, turn or goes_with is made from its picture: give picture and pets too.');
      if (!fresh && !sources.length && x.move) {
        const all = wearersOf(t), ids = only && !x.pets.some((p) => String(p).toLowerCase() === 'all') ? await Promise.all(x.pets.map((p) => idOf('pet', p, a))) : all, seen = new Set();
        if (isTool(rec.id) || !all.length) wrong('It isn’t drawn on any pet, so there is nothing to move.');
        const bare = ids.filter((p) => !all.includes(p)); if (bare.length) wrong(`Pet ${bare.join(', ')} doesn’t wear it: put it on with picture and pets.`);
        const each = (o) => { if (!isObj(o) || seen.has(o)) return; seen.add(o); if (typeof o._canvas === 'string') { o.origin = [(o.origin?.[0] || 0) - Math.round(x.move[0]), (o.origin?.[1] || 0) - Math.round(x.move[1])]; return; } Object.values(o).forEach(each); };
        for (const p of ids) { ownWear(t, p); each(t[p]); }
        a.line(`Moved by [${x.move.map(Math.round).join(', ')}] on ${ids.length} pet${ids.length === 1 ? '' : 's'}.`);
      }
      const pics = [];
      for (const s of sources) pics.push(trimmed([await make(s, { kind: 'equip', answer: a })]).list[0]);
      const icons = async (canvas) => { const { icon, origin } = iconsOf(canvas); i.icon = { ...(await keep(icon, 'equip', `${slug(name, 24)}_icon`, { folder })).node, origin: [origin[0], icon.height] }; i.iconRaw = structuredClone(i.icon); };
      const put = [];
      if (pics.length) {
        const all = x.pets.some((p) => String(p).toLowerCase() === 'all'), ids = all ? (await api('/c/pet?q=')).map((p) => p.id) : [];
        if (!all) for (const p of x.pets) ids.push(await idOf('pet', p, a));
        const hats = await Promise.all(GUIDE_HATS.map((n) => fetch(`/assets/Character/PetEquip/0${n}.img.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null))), along = x.goes_with || 'head';
        const px = async (n) => { const c = await pictureOf(n, 'Item'); if (!c) wrong('One of its pet’s pictures can’t be read.'); return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
        let first = null, nodes = null, skipped = 0;
        const pets = new Map();
        await eachOf([...new Set(ids)], async (id) => { pets.set(id, await open('pet', id).catch((e) => { if (!all) throw e; return null; })); }, 8);
        for (const id of new Set(ids)) {
          const p = pets.get(id), stand = p && petFrameAt(p.tree, 'stand0', numbered(p.tree.stand0)[0]);
          if (!stand) { if (!all) wrong(`Pet ${id} has no pictures to put it on.`); skipped++; continue; }
          if (!first) {
            first = firstPlace(pics[0], stand, along);
            if (x.size) { first.size = x.size; if (along === 'head') first.at = [0, Math.round(-(pics[0].height * x.size) / 2)]; }
            if (x.move) first.at = [first.at[0] + x.move[0], first.at[1] + x.move[1]];
            nodes = [];
            for (const [n, c] of pics.entries()) nodes.push((await keep(drawnSo(c, { origin: [0, 0], mid: true }, { scale: first.size, angle: x.turn || 0, flipX: false, flipY: false, dx: 0, dy: 0 }).canvas, 'equip', `${slug(name, 24)}_${n}`, { folder })).node);
          }
          putWear(t, id, dress(await placesOf(p.tree, p.state?.assets ? id : p.pet?.like || id, along, hats, px), nodes, nodes.map(() => ''), first.at)); put.push(id);
        }
        a.line(`It is on ${put.length} pet${put.length === 1 ? '' : 's'}, at ${Math.round(first.size * 100)}% of the picture’s size.${skipped ? ` ${skipped} without pictures were left out.` : ''}`);
        if (!x.icon && (fresh || !i.icon)) await icons(pics[0]);
      }
      for (const p of x.off || []) { const id = await idOf('pet', p, a); if (!t[id]) wrong(`Pet ${id} doesn’t wear it.`); takeOff(t, id); }
      if (x.for_pets) {
        if (x.for_pets.some((p) => String(p).toLowerCase() === 'all')) setPetsFor(t, null);
        else {
          const l = [];
          for (const p of x.for_pets) l.push(await idOf('pet', p, a));
          setPetsFor(t, l);
          const bare = isClothes(rec.id) ? l.filter((p) => !t[p] && p < 5000200) : [];
          if (bare.length) a.note(`It isn’t drawn on ${bare.join(', ')}: put it on with pets.`);
        }
        a.line(petsFor(t) ? `Only these can use it: ${petsFor(t).join(', ')}.` : 'Every pet can use it.');
      } else if (petsFor(t) && put.length) setPetsFor(t, [...petsFor(t), ...put]);
      if (x.icon) await icons(await make(x.icon, { kind: 'equip', answer: a }));
      if (x.recolour) {
        a.line(`${await recolourTree(t, x.recolour, name, folder)} pictures have new colours.`);
      }
      if (x.level !== undefined) i.reqLevel = x.level;
      if (x.upgrades !== undefined) i.tuc = x.upgrades;
      Object.assign(i, x.info || {});
      await save(rec);
      const say2 = called('equip', rec.id, name);
      a.did(`${fresh ? 'made' : 'changed'} ${say2}`).line(`${fresh ? 'Made' : 'Changed'} ${say2}, a draft.${isClothes(rec.id) ? ` ${wearersOf(t).filter((p) => isForPet(t, p)).length} pet${wearersOf(t).filter((p) => isForPet(t, p)).length === 1 ? '' : 's'} can wear it.` : ''}`);
      await wornOnPets(rec, a, null, put);
      if (put.length) await wornOnPets({ ...rec, tree: { info: i, [put[0]]: t[put[0]] } }, a, 'move');
      for (const b of await problemsOf('equip', rec)) a.note(b);
      if (x.publish) { const p = await publish('equip', rec.id, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
];
