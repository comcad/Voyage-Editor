/**
 * A pet's board: its name, its settings, its icon, what it obeys and says, what it eats and wears, and its animations;
 * and making a new one, from pictures or from a copy. What a pet is made of is in pets.js; the board is shown by
 * things.js, which hands it what it needs of the tab (`c`).
 */
import { ask, h, fill, toast, dialog, pickFromList, pictureUrl } from './ui.js';
import { api, sendPicture } from './api.js';
import { loadCanvas, pngOf, shrink } from './picedit.js';
import { makeAnimation, lively, keepFrames, trimmed } from './effects.js';
import { picturesWindow, toPng, dropped, natural, isPicture, cleanName } from './pictures.js';
import { shared } from './preview.js';
import { standing } from './skillview.js';
import { FIRST_MOVES, MOVES, boxed, iconsOf, movesOf } from './petmake.js';
import { petArt } from './pettry.js';
import { clothesPanel, sellPanel } from './petextras.js';
import { artDialog } from './petartdialog.js';
import { PET_MIN,
  PET_POSES, PET_FROM, PET_EVENTS, PET_MONOLOG, PET_OWN, PET_MAX, EVOLVE_LEVEL, EVOLVE_MOST, evolving, setEvolving, addCommand, commandWords, fillIn, giveManners, hasFrames, numbered,
  petFrame, petLacks, petLink, petPoint, petPoses, petProblems, poseOf, removeCommand, saidBy, say,
} from './pets.js';

const called = new Map();   // (pets' names by number, for those a pet turns into)
const nameOf = (id) => called.get(id) || String(id);
/** Reads the names it doesn't know yet, then calls `done`. */
function learnNames(ids, done) {
  const some = ids.filter((id) => !called.has(id));
  if (!some.length) return;
  for (const id of some) called.set(id, '');
  Promise.all(some.map((id) => api(`/c/pet/${id}`).then((r) => called.set(id, r.words?.name || ''), () => {}))).then(done);
}
const openAt = new WeakMap();   // (a pet's record -> the command last worked on: its card stays open)
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const poseLabel = (p) => (PET_POSES[p] ? `${p}  ${PET_POSES[p]}` : p);
/** A pet's folder of your pictures: its name. */
export const petFolder = (rec) => (rec.words?.name || `Pet ${rec.id}`).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 40) || `Pet ${rec.id}`;

// ---------------------------------------------------------------- pictures made into a pet's
/** An icon and a doll's (grey) from a picture, as large as the game's: { icon, iconRaw, iconD, iconRawD }, kept as pictures of yours. */
export async function petIcons(id, canvas, folder) {
  const { icon, doll, origin } = iconsOf(canvas), kept = await keepFrames('pet', [{ canvas: icon, origin }, { canvas: doll, origin }], `${id}-icon`, folder);
  for (const f of Object.values(kept)) delete f.delay;
  return { icon: kept[0], iconRaw: structuredClone(kept[0]), iconD: kept[1], iconRawD: structuredClone(kept[1]) };
}
/** Files of the computer brought in as pictures of a pet's, in the order of their names: [{ name, w, h }]. */
export async function bringIn(files, folder, kind = 'pet') {
  const out = [], list = [...files].filter(isPicture).sort((a, b) => natural(a.name, b.name));
  if (!list.length) throw new Error('there is no picture among them');
  for (const f of list) out.push(await sendPicture(`/pictures/${kind}/${cleanName(f.name)}?folder=${encodeURIComponent(folder)}`, await toPng(f)));
  return out;
}
/** A picture of yours as a frame: its empty edges cut off when it has some, so that its feet are on the ground. */
export async function framesOfPictures(pose, pics, delay = 180) {
  const all = await Promise.all(pics.map((p) => loadCanvas(pictureUrl('pet', p.name, p.at)))), same = all.every((a) => a.width === all[0].width && a.height === all[0].height);
  // (all of one size: cut alike, so that what moves within them still does)
  const cuts = same ? trimmed(all) : null;
  return Object.fromEntries(pics.map((p, i) => {
    const f = petFrame(pose, p, delay), one = cuts ? { w: cuts.list[i].width, h: cuts.list[i].height, dx: cuts.dx, dy: cuts.dy } : (() => { const x = trimmed([all[i]]); return { w: x.list[0].width, h: x.list[0].height, dx: x.dx, dy: x.dy }; })();
    const at = petPoint(pose, one.w, one.h);
    f.origin = [at[0] + one.dx, at[1] + one.dy]; f.lt = [-at[0], -at[1]]; f.rb = [one.w - at[0], one.h - at[1]];
    return [i, f];
  }));
}
/** A whole pet from one still picture: it breathes, waddles along, stretches as it jumps... Gives its tree. */
export async function petFromPicture(rec, pic, tall = 0, said = () => {}) {
  const was = await loadCanvas(pictureUrl('pet', pic.name, pic.at)), cut = trimmed([was]).list[0], size = tall ? tall / cut.height : 1, t = rec.tree, folder = petFolder(rec);
  Object.assign(t.info, await petIcons(rec.id, cut, folder));
  for (const pose of FIRST_MOVES) {
    said(PET_POSES[pose]);
    t[pose] = await keepFrames('pet', movesOf(cut, pose, size), `${rec.id}-${pose}`, folder);
    for (const f of Object.values(t[pose])) boxed(f);
  }
  fillIn(t);
  return t;
}

// ---------------------------------------------------------------- a new one
const FRESH = { assets: false, draft: false, live: false };
const emptyPet = () => ({ info: { cash: 1, hungry: 2, life: 90 } });
/** Makes a pet: from pictures (one is enough), a copy of another, or nothing yet. Resolves a record not saved yet. `like`: the pet to copy. */
export async function newPet(like = null) {
  let free = PET_OWN;
  try { free = (await api('/free/pet')).id; } catch (e) { toast(e.message, true); return null; }
  let way = like ? 'copy' : 'pics', pics = [], source = like;
  return dialog(like ? `A pet of your own from ${like.name || like.id}` : 'A new pet', (close) => {
    const name = h('input', { type: 'text', required: true, maxLength: 40, value: like?.name || '', placeholder: 'Little Slime' }), id = h('input', { type: 'number', required: true, min: PET_OWN, max: PET_MAX, value: free });
    const note = h('p', { class: 'error', role: 'alert' }), box = h('div', { class: 'form-group' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make it');
    const tall = h('input', { type: 'number', min: 0, max: 400, value: 40, class: 'deg' });
    const WAYS = { pics: ['From pictures', 'One is enough: it is made to move for you. Several are its frames, standing, in the order of their names.'], copy: ['A copy of a pet', 'All its animations, commands and lines, to change as you like. It can wear the same clothes.'], none: ['Empty', 'Only a name: everything is put in on its board.'] };
    const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it starts as' }, Object.entries(WAYS).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'data-way': k, onclick: () => { way = k; draw(); } }, h('strong', null, title), h('span', null, hint))));
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { take([...e.target.files]); e.target.value = ''; } });
    const take = async (files) => { note.textContent = ''; try { pics = await bringIn(files, petFolder({ words: { name: name.value.trim() }, id: Number(id.value) })); draw(); } catch (e) { note.textContent = `That can’t be brought in: ${e.message}.`; } };
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); take((await dropped(e.dataTransfer)).map(([f]) => f)); } });
    function draw() {
      for (const b of cards.children) { const on = b.dataset.way === way; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
      if (way === 'pics') {
        fill(drop, pics.length ? h('div', { class: 'nb-thumbs' }, pics.slice(0, 12).map((p) => h('img', { alt: p.name, src: pictureUrl('pet', p.name, p.at) }))) : h('p', { class: 'muted' }, 'Drop pictures of it here, facing left as the game’s pets do.'),
          h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'), h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('pet', { many: true }); if (l?.length) { pics = l; draw(); } } }, 'From your pictures...')));
        fill(box, drop, file, pics.length === 1 ? h('label', { class: 'field' }, h('span', null, 'Its height in the game'), tall, h('span', { class: 'muted' }, 'pixels (0: as the picture is; a character is about 65)')) : null, pics.length > 1 ? h('p', { class: 'muted' }, `${pics.length} frames for standing. The other animations start the same, to give pictures of their own on the board.`) : null);
      } else if (way === 'copy') fill(box, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList('A copy of which pet?', async (q) => (await api(`/c/pet?q=${encodeURIComponent(q || '5000')}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
        if (r) { source = { id: r.id, name: r.label }; if (!name.value.trim()) name.value = r.label; draw(); }
      } }, source ? `${source.id} ${source.name || ''}` : 'Which pet...')));
      else fill(box);
    }
    draw();
    return h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim();
      if (!called) { note.textContent = 'Give it a name.'; return; }
      if (way === 'pics' && !pics.length) { note.textContent = 'Bring in a picture of it first, or start empty.'; return; }
      if (way === 'copy' && !source) { note.textContent = 'Say which pet it is a copy of.'; return; }
      go.disabled = true;
      try {
        const st = await api(`/c/pet/${n}/state`);
        if (st.assets || st.draft || st.live) throw new Error(`Pet ${n} is there already. Take a free number.`);
        let rec = { id: n, kind: 'pet', tree: emptyPet(), words: { name: called, desc: '', descD: '' }, pet: { lines: {}, like: 0, clothes: {}, food: [] }, layout: {}, state: { ...FRESH } };
        if (way === 'copy') {
          const src = await api(`/c/pet/${source.id}`);
          rec = { ...rec, tree: src.tree, words: { ...src.words, name: called }, pet: { ...src.pet, like: src.state.assets ? source.id : src.pet.like, food: src.pet.food || [] }, layout: src.layout || {} };
          for (const k of Object.keys(rec.tree.info || {})) if (/^evol/.test(k)) delete rec.tree.info[k];   // (what the game's turn into is their own)
        } else if (way === 'pics') {
          if (pics.length === 1) await petFromPicture(rec, pics[0], Math.max(0, Number(tall.value) || 0), (what) => { go.textContent = `Making it: ${what}...`; });
          else { rec.tree.stand0 = await framesOfPictures('stand0', pics); Object.assign(rec.tree.info, await petIcons(n, await loadCanvas(pictureUrl('pet', pics[0].name, pics[0].at)), petFolder(rec))); fillIn(rec.tree); }
          giveManners(rec);
        } else giveManners(rec);
        close(rec);
      } catch (err) { note.textContent = err.message; go.disabled = false; go.textContent = 'Make it'; }
    } }, h('div', { class: 'pet-new-top' }, h('label', null, 'Its name', name), h('label', null, 'Number', id)), cards, box, note,
    h('p', { class: 'muted' }, `Pets of your own are ${PET_OWN} to ${PET_MAX}: the number is a free one already.`), h('div', { class: 'dialog-foot' }, go));
  }, { wide: true });
}

// ---------------------------------------------------------------- the board
/** Boxes for the levels something is for. */
const levels = (e, redo) => h('div', { class: 'tool-row' }, h('span', { class: 'muted' }, 'From level'), ...[['l0', 'From level'], ['l1', 'To level']].flatMap(([k, label], i) => [i ? h('span', { class: 'muted' }, 'to') : null, h('input', { type: 'number', min: 1, max: 30, class: 'deg', value: e[k] ?? (i ? 30 : 1), 'aria-label': label, onchange: (ev) => { e[k] = Math.max(1, Math.min(30, Math.round(Number(ev.target.value) || 1))); redo(); } })]));

export function petSpec(c) {
  const { rec } = c, t = rec.tree, p = rec.pet, things = c.things();
  t.info ??= {};
  const redo = () => { c.touch(); c.showBoard(); c.side(); }, poses = () => petPoses(t).filter((x) => hasFrames(t, x));
  const order = (list) => [...Object.keys(PET_POSES).filter((x) => list.includes(x)), ...list.filter((x) => !PET_POSES[x])];
  const commands = () => numbered(t.interact).filter((n) => isObj(t.interact[n]));
  const extra = () => [...Object.keys(PET_EVENTS).filter((k) => p.lines[k]), ...numbered(p.lines[PET_MONOLOG])];
  const gameWears = () => { const of = rec.state?.assets ? rec.id : p.like; return of ? things.equips.filter((e) => e.pets.includes(of)).length : 0; };
  learnNames(evolving(t).into.map(([id]) => id), () => { if (c.showing(rec)) { c.showBoard(); c.side(); } });
  const chips = (list, most = 6) => h('div', { class: 'nb-chips' }, list.slice(0, most).map((x) => h('span', { class: 'nb-chip' }, x)), list.length > most ? h('span', { class: 'muted' }, `+${list.length - most}`) : null);
  const none = (text) => h('span', { class: 'muted' }, text);
  const hungerWord = (n) => (!n ? 'never hungry' : n === 1 ? 'seldom hungry' : n <= 2 ? 'hungry now and then' : n <= 4 ? 'often hungry' : 'always hungry');
  const types = {
    pet: { label: 'Pet', color: '#2a78d6', outs: () => [['settings', 'settings'], ['icon', 'icon'], ['answers', 'obeys'], ['feeding', 'food'], ['lines', 'says'], ['clothes', 'wears'], ['grows', 'evolves'], ['poses', 'animations']].map(([name, label]) => ({ name, label, kind: name === 'poses' ? 'pose' : name })),
      body: () => { const w = petProblems(rec).stop.length; return [h('span', null, rec.words?.name || '(no name)'), w ? h('span', { class: 'nb-chip warn' }, `${plural(w, 'thing')} missing`) : h('span', { class: 'nb-chip' }, 'ready')]; } },
    settings: { label: 'Settings', color: '#7a5af5', ins: [{ name: 'in', accepts: ['settings'] }], body: () => chips([hungerWord(Number(t.info.hungry) || 0), Number(t.info.permanent) ? 'lives for ever' : `lives ${plural(Number(t.info.life) || 90, 'day')}`]) },
    icon: { label: 'Icon', color: '#d97706', ins: [{ name: 'in', accepts: ['icon'] }], body: () => h('div', { class: 'nb-thumbs' }, ['icon', 'iconD'].filter((k) => isPic(t.info[k])).map((k) => h('img', { alt: '', class: 'nb-icon', src: c.picSrc(t.info[k]) })), isPic(t.info.icon) ? null : none('none')) },
    answers: { label: 'Commands', color: '#16a34a', ins: [{ name: 'in', accepts: ['answers'] }], body: () => { const l = [...new Set(commands().map((n) => commandWords(rec, t.interact[n])[0]).filter(Boolean))]; return l.length ? chips(l) : none('it obeys none'); } },
    feeding: { label: 'Food', color: '#b45309', ins: [{ name: 'in', accepts: ['feeding'] }], body: () => none(`${numbered(t.food).length ? 'answers being fed' : 'says nothing when fed'}${p.food?.length ? `; ${plural(p.food.length, 'Cash food')}` : ''}`) },
    lines: { label: 'By itself', color: '#0891b2', ins: [{ name: 'in', accepts: ['lines'] }], body: () => { const l = extra().length + numbered(t.randAction).length; return none(l ? plural(l, 'thing') : 'nothing'); } },
    grows: { label: 'Evolves', color: '#9333ea', ins: [{ name: 'in', accepts: ['grows'] }], body: () => { const e = evolving(t); return e.way ? chips([e.way === 'egg' ? 'hatches' : `from level ${e.level}`, ...e.into.map(([id]) => nameOf(id))], 4) : none('it stays as it is'); } },
    clothes: { label: 'Clothes', color: '#be185d', ins: [{ name: 'in', accepts: ['clothes'] }], body: () => { const own = Object.keys(p.clothes).length, g = gameWears(); return none([own ? `${own} drawn for it` : '', g ? `${g} of the game’s` : ''].filter(Boolean).join(', ') || 'none fit it yet'); } },
    pose: { label: 'Animation', color: '#0e7490', deletable: true, ins: [{ name: 'in', accepts: ['pose'] }, { name: 'same', label: 'same as', accepts: ['frames'] }], outs: () => [{ name: 'frames', label: 'its frames', kind: 'frames' }],
      body: (n) => { const to = petLink(t, n.data.pose); return to ? none(`the same as ${to}`) : c.thumbs(t, n.data.pose, 'pet', 5); } },
  };
  function build() {
    const nodes = [{ id: 'pet', type: 'pet', title: String(rec.id) }], wires = [];
    for (const k of ['settings', 'icon', 'answers', 'feeding', 'lines', 'clothes', 'grows']) { nodes.push({ id: k, type: k }); wires.push({ from: ['pet', k], to: [k, 'in'], fixed: true }); }
    const all = order(petPoses(t));
    for (const x of all) { nodes.push({ id: `pose:${x}`, type: 'pose', title: poseLabel(x), data: { pose: x } }); wires.push({ from: ['pet', 'poses'], to: [`pose:${x}`, 'in'], fixed: true }); }
    for (const x of all) { const to = petLink(t, x); if (to && t[to]) wires.push({ from: [`pose:${to}`, 'frames'], to: [`pose:${x}`, 'same'] }); }
    return { nodes, wires };
  }

  // ---------------------------------------------------------------- its animations
  const put = (pose, frames) => { for (const f of Object.values(t[pose] || {})) c.edits.delete(f); t[pose] = frames; };
  async function maker(pose, begin = 'one') {
    const [motion, ms] = MOVES[pose] || ['breathe', 900], man = pose === 'hang' ? null : standing();
    return makeAnimation({ slot: pose, id: rec.id, folder: petFolder(rec), kind: 'pet', alive: true, title: PET_POSES[pose] || pose, where: pose === 'hang' ? 'It is drawn on its owner’s back while they climb: its point is under it.' : 'It is drawn facing left; the game turns it round. The character is there for its size.', motion, ms, start: begin,
      pointOf: (w, hh) => petPoint(pose, w, hh), backdrop: man ? (ctx) => { ctx.save(); ctx.translate(-70, 0); man(ctx); ctx.restore(); } : null });
  }
  function posePanel(pose) {
    const to = petLink(t, pose), own = hasFrames(t, pose) && !to;
    const add = async (files) => { try { const pics = await bringIn(files, petFolder(rec)), fr = await framesOfPictures(pose, pics); if (own) { let i = numbered(t[pose]).length; for (const f of Object.values(fr)) t[pose][i++] = f; } else put(pose, fr); redo(); toast(`${plural(pics.length, 'frame')} added.`); } catch (e) { toast(`That can’t be brought in: ${e.message}.`, true); } };
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { add([...e.target.files]); e.target.value = ''; } });
    const drop = h('div', { class: 'drop-here', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: async (e) => { e.preventDefault(); drop.classList.remove('over'); add((await dropped(e.dataTransfer)).map(([f]) => f)); } },
      h('p', { class: 'muted' }, own ? 'Drop pictures here to add them after its frames.' : 'Drop its pictures here: they are its frames, in the order of their names.'),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => file.click() }, 'Choose files...'),
        h('button', { type: 'button', onclick: async () => { const l = await picturesWindow('pet', { many: true, folder: petFolder(rec) }); if (l?.length) { const fr = await framesOfPictures(pose, l); if (own) { let i = numbered(t[pose]).length; for (const f of Object.values(fr)) t[pose][i++] = f; } else put(pose, fr); redo(); } } }, 'From your pictures...'),
        ...[['one', 'Make one picture move...'], ['sheet', 'Cut a strip...'], ['gif', 'From a GIF...']].map(([w, label]) => h('button', { type: 'button', onclick: async () => { const g = await maker(pose, w); if (g && (!own || confirm('Put it in place of the frames it has?'))) { put(pose, g); redo(); } } }, label))), file);
    const all = Object.values(t[pose] || {}).filter(isPic);
    return [...c.poseFrames(t, pose, 'pet', 'It stands on its point: the middle of the picture’s bottom edge for one you bring in.'), drop,
      own && all.length > 1 ? h('label', { class: 'field' }, h('span', null, 'Every frame shows for (ms)'), h('input', { type: 'number', min: 10, max: 60000, step: 10, value: all.every((f) => f.delay === all[0].delay) ? all[0].delay ?? 120 : '', placeholder: 'each its own', onchange: (e) => { const v = Math.max(10, Math.round(Number(e.target.value) || 0)); for (const f of all) f.delay = v; redo(); } })) : null];
  }

  // ---------------------------------------------------------------- what it answers
  const actSelect = (r, label) => h('label', { class: 'field' }, h('span', null, label), h('select', { onchange: (e) => { if (e.target.value) r.act = e.target.value; else delete r.act; redo(); } }, h('option', { value: '' }, 'nothing'),
    [...new Set([...(r.act ? [r.act] : []), ...order(poses())])].map((x) => h('option', { value: x, selected: x === r.act }, hasFrames(t, x) ? poseLabel(x) : `${x} (it has none)`))));
  const linesBox = (r, label, base) => h('label', { class: 'word' }, label, h('textarea', { rows: 2, value: saidBy(p.lines, r).join('\n'), placeholder: 'One line each; one of them is said at random', onchange: (e) => { say(rec, r, e.target.value.split('\n'), base); redo(); } }));
  /** The first answer of a side (others, which some of the game's pets have, are left as they are and counted). */
  const answer = (e, side, title, base) => {
    const g = (e[side] = isObj(e[side]) ? e[side] : {}), first = numbered(g)[0];
    if (first === undefined) return h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet', onclick: () => { g[0] = { act: poseOf(t, 'stand1') }; redo(); } }, `Answer ${title}`));
    return h('div', { class: 'form-group' }, h('strong', null, title), actSelect(g[first], 'It does'), linesBox(g[first], 'and says', base), numbered(g).length > 1 ? h('p', { class: 'muted' }, `It has ${numbered(g).length - 1} more to choose from (JSON... shows them).`) : null);
  };
  function commandsPanel() {
    const l = commands(), groups = new Map();
    for (const n of l) { const w = commandWords(rec, t.interact[n]).join(', ') || '(no words)'; if (!groups.has(w)) groups.set(w, []); groups.get(w).push(n); }
    return [h('h3', null, 'Commands'), h('p', { class: 'muted' }, 'Said by its owner while it stands still. The same word may have a card for each range of levels, answered better as it grows.'),
      l.length ? null : h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: () => { giveManners(rec); redo(); } }, 'Start with a few usual ones')),
      ...[...groups].map(([w, ns]) => h('details', { class: 'group', open: groups.size < 4 || ns.includes(openAt.get(rec)) }, h('summary', null, h('span', { class: 'group-name' }, w), h('span', { class: 'muted' }, `level ${ns.map((n) => `${t.interact[n].l0}-${t.interact[n].l1}`).join(', ')}`)), ns.map((n) => {
        const e = t.interact[n];
        return h('div', { class: 'frame-card', onfocusin: () => { openAt.set(rec, String(n)); } }, h('label', { class: 'word' }, 'The words (any of them)', h('input', { type: 'text', value: commandWords(rec, e).join(', '), placeholder: 'sit, sit down', onchange: (ev) => { openAt.set(rec, String(n)); p.lines[e.command] = ev.target.value.split(/[,|]/).map((x) => x.trim()).filter(Boolean).join('|'); redo(); } })),
          levels(e, redo),
          h('label', { class: 'field', title: 'How often it does as it is told' }, h('span', null, 'Obeys'), h('input', { type: 'number', min: 0, max: 100, value: e.prob ?? 0, onchange: (ev) => { e.prob = Math.max(0, Math.min(100, Math.round(Number(ev.target.value) || 0))); redo(); } }), h('span', { class: 'muted' }, '% of the time')),
          h('label', { class: 'field', title: 'What makes it go up levels: the game’s pets have 1 to 3' }, h('span', null, 'Closeness it gives'), h('input', { type: 'number', min: 0, max: 100, value: e.inc ?? 0, onchange: (ev) => { e.inc = Math.max(0, Math.min(100, Math.round(Number(ev.target.value) || 0))); redo(); } })),
          answer(e, 'success', 'when it obeys', `${e.command}_s`), answer(e, 'fail', 'when it doesn’t', `${e.command}_f`),
          h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet', onclick: () => { openAt.set(rec, String(addCommand(rec, { words: commandWords(rec, e), from: Math.min(30, (e.l1 ?? 0) + 1), to: 30, chance: Math.min(100, (e.prob ?? 50) + 15), closeness: e.inc, act: e.success?.[0]?.act, says: saidBy(p.lines, e.success?.[0]), failAct: e.fail?.[0]?.act, failSays: saidBy(p.lines, e.fail?.[0]) }))); redo(); } }, 'The same for higher levels'),
            h('button', { type: 'button', class: 'quiet danger', onclick: () => { removeCommand(rec, n); redo(); } }, 'Take it off')));
      }))),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => { openAt.set(rec, String(addCommand(rec, { words: ['new'], act: poseOf(t, 'love', 'chat'), says: ['...'] }))); redo(); } }, 'Add a command'))];
  }
  /** Food or slang: each for a range of levels. */
  const ranged = (key, make, card) => { const g = (t[key] = isObj(t[key]) ? t[key] : {}); return [...numbered(g).filter((n) => isObj(g[n])).map((n) => h('div', { class: 'frame-card' }, levels(g[n], redo), card(g[n], n), h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet danger', onclick: () => { for (const r of key === 'food' ? [...Object.values(g[n].success || {}), ...Object.values(g[n].fail || {})] : [g[n]]) if (isObj(r)) say(rec, r, [], 'x'); delete g[n]; redo(); } }, 'Take it off')))),
    h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => { g[numbered(g).reduce((m, k) => Math.max(m, Number(k) + 1), 0)] = make(); redo(); } }, 'Add one'))]; };
  function foodPanel() {
    const eats = new Set(p.food || []);
    return [h('h3', null, 'Food'), h('p', { class: 'muted' }, 'Any pet eats the pet food shops sell for mesos. This is what it does then: when it was hungry, and when it was full already.'),
      ...ranged('food', () => ({ l0: 1, l1: 30, success: { 0: { act: poseOf(t, 'eat', 'love') } }, fail: { 0: { act: poseOf(t, 'no', 'angry') } } }), (e, n) => [answer(e, 'success', 'when it was hungry', `f${Number(n) + 1}_s`), answer(e, 'fail', 'when it was full', `f${Number(n) + 1}_f`)]),
      h('h4', null, 'Cash Shop foods it eats'), h('p', { class: 'muted' }, 'Each is made for some pets only. One of your own is an item 524xxxx on the Items tab.'),
      h('div', { class: 'form-group' }, things.foods.map((f) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: eats.has(f.id), onchange: (e) => { p.food = (p.food || []).filter((x) => x !== f.id); if (e.target.checked) p.food.push(f.id); redo(); } }), `${f.name || f.id}`, f.own ? h('span', { class: 'chip' }, 'yours') : null)))];
  }
  function linesPanel() {
    const mono = Object.entries(isObj(p.lines[PET_MONOLOG]) ? p.lines[PET_MONOLOG] : {}).filter(([k]) => /^\d+$/.test(k)).map(([, v]) => v);
    return [h('h3', null, 'By itself'), h('h4', null, 'While it stands about'), h('p', { class: 'muted' }, 'Standing still, now and then it does one of these, whatever its level.'),
      ...numbered(t.randAction).filter((n) => isObj(t.randAction[n])).map((n) => h('div', { class: 'frame-card' }, actSelect(t.randAction[n], 'It does'), linesBox(t.randAction[n], 'and says', `r${Number(n) + 1}_`), h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet danger', onclick: () => { say(rec, t.randAction[n], [], 'x'); delete t.randAction[n]; if (!numbered(t.randAction).length) delete t.randAction; redo(); } }, 'Take it off')))),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => { const g = (t.randAction = isObj(t.randAction) ? t.randAction : {}); g[numbered(g).reduce((m, k) => Math.max(m, Number(k) + 1), 0)] = { l0: 1, l1: 30, act: poseOf(t, 'love', 'chat') }; redo(); } }, 'Add one')),
      h('h4', null, 'Every half hour'), h('label', { class: 'word' }, 'One of these lines', h('textarea', { rows: 3, value: mono.join('\n'), onchange: (e) => { const l = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); if (l.length) p.lines[PET_MONOLOG] = Object.fromEntries(l.map((x, i) => [i, x])); else delete p.lines[PET_MONOLOG]; redo(); } })),
      h('h4', null, 'When something happens'), h('p', { class: 'muted' }, 'Only a pet with the auto-speaking skill says these (an item gives it).'),
      ...Object.entries(PET_EVENTS).map(([k, label]) => h('label', { class: 'word' }, label, h('input', { type: 'text', maxLength: 200, value: typeof p.lines[k] === 'string' ? p.lines[k] : '', onchange: (e) => { if (e.target.value.trim()) p.lines[k] = e.target.value.trim(); else delete p.lines[k]; redo(); } }))),
      h('h4', null, 'When its owner has it swear'), h('p', { class: 'muted' }, 'A pet of level 15 or more says what its owner types after /pet. Asked to say a bad word, it answers with this instead.'),
      ...ranged('slang', () => ({ l0: 1, l1: 30, act: poseOf(t, 'angry', 'no') }), (e, n) => [actSelect(e, 'It does'), linesBox(e, 'and says', `s${Number(n) + 1}_`)])];
  }

  // ---------------------------------------------------------------- its settings and icon
  /** Styles of the game's (name tags, balloons) to pick from, each drawn as it is. */
  function styles(set, key, label, none2) {
    const own = set === 'tags' ? 'tag' : 'balloon', mine = p[own];
    const box = h('div', { class: 'pet-styles', role: 'radiogroup', 'aria-label': label });
    const { assets } = shared();
    petArt().then((a) => {
      const ids = [0, ...Object.keys(a[set]).filter((k) => /^\d+$/.test(k) && Number(k) > 0 && Number(k) < PET_MIN).map(Number).sort((x, y) => x - y)], now = p[own] ? -1 : Number(t.info[key]) || 0;   // (those of pets of yours are theirs)
      fill(box, ids.map((id) => {
        const n = a[set][id], parts = id ? (set === 'tags' ? [n.w, n.c, n.c, n.c, n.e] : [n.nw, n.n, n.ne]) : [];
        return h('button', { type: 'button', role: 'radio', 'aria-checked': id === now, class: id === now ? 'on' : null, title: id ? `Style ${id}` : none2, onclick: async () => { if (p[own] && !(await ask('Put this in place of its own?', 'Put it there'))) return; delete p[own]; if (id) t.info[key] = id; else delete t.info[key]; redo(); } },
          id ? h('span', { class: 'pet-style' }, parts.filter(Boolean).map((x) => h('img', { alt: '', src: `${assets.base}/${x._canvas}` }))) : none2);
      }));
    }, () => { box.textContent = 'They couldn’t be read.'; });
    const make = async () => { const art = await artDialog(own, { name: rec.words?.name, id: rec.id, folder: petFolder(rec) }); if (art) { p[own] = art; redo(); } };
    return h('div', { class: 'form-group' }, h('strong', null, label), box, h('div', { class: 'side-buttons' }, mine ? h('span', { class: 'pet-style own' }, (own === 'tag' ? ['w', 'c', 'c', 'c', 'e'] : ['nw', 'n', 'ne']).map((k) => h('img', { alt: '', src: c.picSrc(mine[k]) }))) : null,
      h('button', { type: 'button', onclick: make }, mine ? 'Its own: another picture...' : 'One of its own, from a picture...'), mine ? h('button', { type: 'button', class: 'quiet danger', onclick: () => { delete p[own]; redo(); } }, 'Take it off') : null));
  }
  function settingsPanel() {
    const ever = !!Number(t.info.permanent);
    return [h('h3', null, 'Settings'),
      h('label', { class: 'field', title: 'How much of its fullness (100) it loses each time the server looks: 0 never, most of the game’s pets 2, the hungriest 5' }, h('span', null, 'Gets hungry'), h('select', { onchange: (e) => { t.info.hungry = Number(e.target.value); redo(); } }, [...new Set([0, 1, 2, 3, 4, 5, Number(t.info.hungry) || 0])].sort((a, b) => a - b).map((n) => h('option', { value: n, selected: n === (Number(t.info.hungry) || 0) }, ['never', 'slowly', 'as most pets do', 'a bit fast', 'fast', 'very fast'][n] || String(n))))),
      h('label', { class: 'check', title: 'It never turns back into a doll' }, h('input', { type: 'checkbox', checked: ever, onchange: (e) => { if (e.target.checked) t.info.permanent = 1; else delete t.info.permanent; redo(); } }), 'Lives for ever'),
      ever ? null : h('label', { class: 'field' }, h('span', null, 'Lives'), h('input', { type: 'number', min: 1, max: 3650, value: Number(t.info.life) || 90, onchange: (e) => { t.info.life = Math.max(1, Math.min(3650, Math.round(Number(e.target.value) || 90))); redo(); } }), h('span', { class: 'muted' }, 'days')),
      ever ? null : h('p', { class: 'muted' }, 'This is for one from a monster, a quest or an NPC’s shop. In the Cash Shop, the entry that sells it says for how long.'),
      styles('tags', 'nameTag', 'Its name tag', 'plain'), styles('balloons', 'chatBalloon', 'Its balloon', 'plain'), h('p', { class: 'muted' }, 'They show while it wears a Pet Name Tag or a Pet Quote Ring.'),
      h('label', { class: 'check', title: 'It needs an animation called angry_short for it' }, h('input', { type: 'checkbox', checked: !!Number(t.info.autoReact), onchange: (e) => { if (e.target.checked) { t.info.autoReact = 1; if (!hasFrames(t, 'angry_short') && hasFrames(t, 'angry')) { const at = petLink(t, 'angry') || 'angry'; t.angry_short = Object.fromEntries(numbered(t[at]).map((f) => [f, { _uol: `../${at}/${f}` }])); } } else delete t.info.autoReact; redo(); } }), 'Gets cross now and then as you attack'),
      h('p', { class: 'muted' }, 'Whether it picks things up is not the pet’s: it does with a Meso Magnet or an Item Pouch on, as any pet.')];
  }
  /** What it turns into, as the game's dragon and robo do. */
  function growsPanel() {
    const e = evolving(t), put = (x) => { setEvolving(t, { ...e, ...x }); redo(); }, all = e.into.reduce((m, [, n]) => m + n, 0), WAYS2 = { '': ['It stays as it is', ''], egg: ['It is an egg', 'It hatches the first time it is called out.'], rock: ['It evolves', 'Garnox in New Leaf City does it, for a Rock of Evolution and 10,000 mesos, as for the game’s dragons and robos.'] };
    if (rec.state?.assets) return [h('h3', null, 'Evolves'), h('p', { class: 'muted' }, e.way ? `Into ${e.into.map(([id, n]) => `${nameOf(id)} (${Math.round(n / all * 1000) / 10}%)`).join(', ')}${e.way === 'egg' ? ', the first time it is called out' : `, from level ${e.level}, at Garnox`}.` : 'It stays as it is.')];
    return [h('h3', null, 'Evolves'), h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'Whether it evolves' }, Object.entries(WAYS2).map(([k, [title, hint]]) => h('button', { type: 'button', role: 'radio', 'aria-checked': k === e.way, class: k === e.way ? 'on' : null, onclick: () => put({ way: k }) }, h('strong', null, title), hint ? h('span', null, hint) : null))),
      e.way === 'rock' ? h('label', { class: 'field' }, h('span', null, 'From its level'), h('input', { type: 'number', min: EVOLVE_LEVEL, max: 30, value: e.level, title: 'Garnox’s quest asks for level 15 at least', onchange: (ev) => put({ level: Number(ev.target.value) }) })) : null,
      e.way ? h('h4', null, 'Into') : null,
      ...(e.way ? e.into.map(([id, n], i) => h('div', { class: 'tool-row' }, h('strong', { title: String(id) }, nameOf(id)), h('input', { type: 'number', min: 1, max: 100000, class: 'deg', value: n, 'aria-label': `The share of ${nameOf(id)}`, onchange: (ev) => put({ into: e.into.map((x, k) => (k === i ? [id, Number(ev.target.value)] : x)) }) }), h('span', { class: 'muted' }, `${Math.round(n / all * 1000) / 10}%`), h('button', { type: 'button', class: 'quiet danger', onclick: () => put({ into: e.into.filter((_, k) => k !== i) }) }, 'Take it off'))) : []),
      e.way && e.into.length < EVOLVE_MOST ? h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Into which pet?', async (q) => (await api(`/c/pet?q=${encodeURIComponent(q)}`)).filter((x) => x.id !== rec.id).map((x) => ({ id: x.id, label: x.name || '(no name)' }))); if (r && !e.into.some(([id]) => id === r.id)) { called.set(r.id, r.label); put({ into: [...e.into, [r.id, 10]] }); }; } }, 'Add a pet...')) : null,
      e.way ? h('p', { class: 'muted' }, `Each is as likely as its share of all of them. Its name, level and closeness ${e.way === 'egg' ? 'start anew' : 'go along'}. ${e.way === 'rock' ? 'Garnox knows of it after the game server is restarted.' : ''}`) : null];
  }
  function iconPanel() {
    const from = async (canvas) => { try { for (const k of ['icon', 'iconRaw', 'iconD', 'iconRawD']) c.dropEdit(t.info[k]); Object.assign(t.info, await petIcons(rec.id, canvas, petFolder(rec))); redo(); } catch (e) { toast(`It couldn’t be made: ${e.message}`, true); } };
    return [h('h3', null, 'Icon'), h('p', { class: 'muted' }, 'What it is in the inventory and the shop, and the doll it turns back into. Made from a picture, it is made small enough, and the doll grey.'),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: isPic(t.info.icon) ? null : 'primary', onclick: async () => { const x = await c.pickPicture(); if (x) from(await loadCanvas(pictureUrl('pet', x.name, x.at))); } }, 'Make it from a picture...'),
        h('button', { type: 'button', disabled: !hasFrames(t, 'stand0'), onclick: async () => { const at = petLink(t, 'stand0') || 'stand0'; from(await loadCanvas(c.picSrc(t[at][numbered(t[at])[0]]))); } }, 'Make it from how it stands')),
      ...[['icon', 'The icon'], ['iconRaw', 'While it is dragged'], ['iconD', 'The doll'], ['iconRawD', 'The doll, dragged']].map(([k, label]) => c.pictureRow(t.info, k, label, (x) => [-Math.round((32 - x.w) / 2), x.h]))];
  }

  // ---------------------------------------------------------------- the pet itself
  function petPanel() {
    const { stop, note } = petProblems(rec), lacks = petLacks(t, true);
    return [h('h3', null, 'Pet'), c.preview?.el, h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: c.tryIt }, 'Try it...'), c.animateButton(null, 'Animate it')),
      c.wordsPanel(), rec.state?.assets ? null : h('div', null, h('button', { type: 'button', class: 'link', onclick: c.changeNumber }, 'Change number...')),
      rec.state?.assets ? h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: c.copyIt }, 'Copy into a pet of my own...')) : sellPanel(c),
      h('h4', null, 'What is still missing'),
      stop.length || note.length ? h('ul', { class: 'problems' }, stop.map((x) => h('li', { class: 'bad' }, x)), note.map((x) => h('li', null, x))) : h('p', { class: 'muted' }, 'Nothing: it is ready to be published.'),
      lacks.length && poses().length ? h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => { const made = fillIn(t); redo(); toast(`Filled in: ${made.join(', ')}.`); } }, `Fill in what is missing (${lacks.length})`)) : null,
      !commands().length ? h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => { giveManners(rec); redo(); } }, 'Give it a few commands and answers')) : null,
      h('p', { class: 'muted' }, 'Its settings, commands, food, clothes and animations are boxes on the board.')];
  }
  return {
    types, build, addable: [{ type: 'pose', label: 'An animation...' }],
    problems: () => petProblems(rec).stop,
    connect(from, to) {
      const a = from[0].slice(5), b = to[0].slice(5);
      if (!t[a] || !t[b] || a === b || petLink(t, a) === b || !hasFrames(t, a)) return false;
      if (hasFrames(t, b) && !petLink(t, b) && !confirm(`${b} has frames of its own. Make it the same as ${a} instead?`)) return false;
      const at = petLink(t, a) || a;
      put(b, Object.fromEntries(numbered(t[at]).map((f) => [f, { _uol: `../${at}/${f}` }])));
      return true;
    },
    disconnect(w) { const b = w.to[0].slice(5); t[b] = c.ownFrames(t, b); return true; },
    remove(id) {
      const x = id.slice(5);
      if (!confirm(`Take the animation ${x} off?`)) return false;
      for (const q of petPoses(t)) if (petLink(t, q) === x) t[q] = c.ownFrames(t, q);
      delete t[x];
      return true;
    },
    async add() {
      const left = Object.keys(PET_POSES).filter((k) => !hasFrames(t, k)), name = h('input', { type: 'text', maxLength: 24, placeholder: 'wave', pattern: '[a-z][A-Za-z0-9_]*' });
      const choose = h('select', { onchange: () => { own.hidden = choose.value !== ''; } }, left.map((k) => h('option', { value: k }, poseLabel(k))), h('option', { value: '' }, 'One of my own...')), own = h('label', { hidden: left.length > 0 }, 'What it is called', name);
      const x = await dialog('An animation', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); const v = choose.value || name.value.trim(); if (/^[a-z][A-Za-z0-9_]*$/.test(v) && !['info', 'interact', 'food', 'slang', 'monolog', 'zigzag'].includes(v)) close(v); } },
        h('label', null, 'Which', choose), own, h('p', { class: 'muted' }, 'The first nine are played by the game itself as it stands, walks, jumps and climbs. The others play when a command, food or something it does by itself has it do them.'), h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Add it'))));
      if (!x) return null;
      if (!hasFrames(t, x)) { const from = (PET_FROM[x] || ['stand0']).find((k) => hasFrames(t, k)); t[x] = from ? Object.fromEntries(Object.entries(c.ownFrames(t, from)).slice(0, x === 'hang' ? 1 : 99)) : {}; if (x === 'hang') for (const f of Object.values(t[x])) if (isPic(f)) f.origin = petPoint('hang', f._w, f._h); }
      return `pose:${x}`;
    },
    inspect(id) {
      if (!id || id === 'pet') return petPanel();
      if (id.startsWith('pose:')) return posePanel(id.slice(5));
      return { settings: settingsPanel, icon: iconPanel, answers: commandsPanel, feeding: foodPanel, lines: linesPanel, grows: growsPanel, clothes: () => clothesPanel(c, redo) }[id]?.() || null;
    },
  };
}
