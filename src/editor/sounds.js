/**
 * What a monster or a reactor sounds like, beside its board: each sound to hear, and to put another in its place: one of
 * another monster or reactor of the game's, an MP3 of yours, or silence. What the sounds are is in sounddata.js.
 */
import { h, toast, dialog, pickFromList } from './ui.js';
import { api } from './api.js';
import { importTrack, musicList, trackLength } from './music.js';
import { soundsFor, soundWords, soundsOfCopy } from './sounddata.js';

const WHOSE = { mob: 'monster', reactor: 'reactor' };
const games = new Map();   // the game's sounds of each, asked for once
/** The sounds the game has for one: { name: where it comes from }. */
export function gameSoundsOf(kind, id) {
  const key = `${kind}:${id}`;
  if (!games.has(key)) games.set(key, api(`/sounds/${kind}/${id}`).catch((e) => { games.delete(key); throw e; }));
  return games.get(key);
}
/** What a copy of a record sounds like. */
export const copiedSounds = async (kind, rec) => soundsOfCopy(kind, rec, await gameSoundsOf(kind, rec.id));

/** One sound at a time, played once. */
let playing = null;
export const hush = () => { playing?.pause(); playing = null; };
export async function playSound(ref) {
  hush();
  if (!ref) return;
  try {
    const { file } = await api(`/sound?of=${encodeURIComponent(ref)}`), el = (playing = new Audio(file));
    el.volume = 0.7; await el.play();
  } catch (e) { if (e.name !== 'AbortError') toast(`${ref} could not be played.`, true); }
}
const playIt = (ref, label = 'Play') => h('button', { type: 'button', class: 'play-sound', disabled: !ref, 'aria-label': `Play: ${label}`, onclick: () => playSound(ref) }, 'Play');

/** Where a sound comes from, in words. */
export function soundSays(ref) {
  const [set, a, b] = String(ref).split('/');
  if (set === 'BgmCustom') return `yours: ${a}`;
  if (set === 'Mob') return `monster ${Number(a)}, ${soundWords('mob', b).toLowerCase()}`;
  if (set === 'Reactor') return `reactor ${a}, ${soundWords('reactor', b).toLowerCase()}`;
  if (set === 'Skill') return `skill ${Number(a)}, ${b}`;
  return ref;
}
const findOne = async (kind) => pickFromList(`Which ${WHOSE[kind]}?`, async (q) => (await api(`/c/${kind}?q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
/** All the sounds one of them has now, yours over the game's. */
async function soundsNow(kind, id) {
  const [game, rec] = await Promise.all([gameSoundsOf(kind, id), api(`/c/${kind}/${id}`)]);
  return soundsOfCopy(kind, rec, game) || {};
}
/** Picks one sound of a monster or a reactor: where it comes from, or undefined. */
async function pickSound(kind) {
  const r = await findOne(kind);
  if (!r) return undefined;
  const list = Object.entries(await soundsNow(kind, r.id));
  if (!list.length) { toast(`${r.id} has no sounds.`, true); return undefined; }
  const picked = await dialog(`The sounds of ${WHOSE[kind]} ${r.id}`, (close) => h('div', { class: 'track-list' }, list.map(([name, ref]) => h('div', { class: 'track' }, h('strong', null, soundWords(kind, name)), h('span'), playIt(ref, soundWords(kind, name)), h('button', { type: 'button', class: 'primary', onclick: () => close(ref) }, 'Use it')))));
  hush();
  return picked;
}
/** Picks an MP3 brought in before. */
async function pickTrack() {
  const m = await musicList(), r = await pickFromList('Which of yours?', async (q) => m.tracks.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())).map((x) => ({ id: '', name: x.name, label: `${x.name}${x.ms ? `  (${trackLength(x.ms)})` : ''}` })), 'its name');
  return r ? `${m.own}/${r.name}` : undefined;
}
/** The buttons that put a sound somewhere: `set(ref)`. `kinds`: whose sounds of the game's are offered. */
export function soundSources(set, kinds = ['mob', 'reactor'], tail = null) {
  const file = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { set(`BgmCustom/${await importTrack(f)}`); } catch (err) { toast(`${f.name} was not brought in: ${err.message}.`, true); } } });
  const from = async (pick) => { try { const v = await pick(); if (v) set(v); } catch (e) { toast(e.message, true); } };
  return h('div', { class: 'side-buttons' }, file, h('button', { type: 'button', onclick: () => file.click() }, 'An MP3...'),
    kinds.map((k) => h('button', { type: 'button', onclick: () => from(() => pickSound(k)) }, `From a ${WHOSE[k]}...`)), h('button', { type: 'button', onclick: () => from(pickTrack) }, 'One brought in before...'), tail);
}

/**
 * The panel of a record's sounds. c: { rec, touch, side, showBoard, showing(rec) }; `soundsOf(rec)` below says in
 * short what it has.
 */
export function soundsPanel(c) {
  const { rec } = c, kind = rec.kind, game = c.gameSounds();
  if (!game) return [h('h3', null, 'Sounds'), h('p', { class: 'muted' }, 'Reading what it sounds like...')];
  const own = rec.sounds || {}, again = () => { c.touch(); c.showBoard(); c.side(); };
  const set = (name, v) => { const s = { ...rec.sounds }; if (v === undefined) delete s[name]; else s[name] = v; rec.sounds = Object.keys(s).length ? s : null; again(); };
  return [h('h3', null, 'Sounds'), h('p', { class: 'muted' }, kind === 'mob' ? 'What it sounds like when it is hit, dies, appears and attacks. A sound of its own takes the place of the game’s once it is published.' : 'What a hit sounds like, for each state a hit moves on. Reactors make no other sound by themselves; one for when it breaks is under What it does.'),
    soundsFor(kind, c.soundTree?.() || rec.tree, [...Object.keys(game), ...Object.keys(own)]).map(({ name, label }) => {
      const mine = name in own, ref = mine ? own[name] : game[name] || '';
      return h('div', { class: 'sound-row', 'data-sound': name }, h('strong', null, label), h('span', { class: 'muted' }, mine ? (ref ? soundSays(ref) : 'silent') : ref ? 'the game’s own' : 'none'), playIt(ref, label),
        soundSources((v) => set(name, v), [kind], [
          ref ? h('button', { type: 'button', class: 'quiet danger', onclick: () => set(name, game[name] ? '' : undefined) }, game[name] ? 'Silence it' : 'Take it off') : null,
          mine && game[name] ? h('button', { type: 'button', class: 'quiet', onclick: () => set(name, undefined) }, 'Back to the game’s') : null]));
    }),
    h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
      try {
        const r = await findOne(kind);
        if (!r) return;
        const s = await soundsNow(kind, r.id);
        if (!Object.keys(s).length) { toast(`${r.id} has no sounds.`, true); return; }
        rec.sounds = { ...rec.sounds, ...s }; again(); toast(`It sounds like ${WHOSE[kind]} ${r.id} now.`);
      } catch (e) { toast(e.message, true); }
    } }, `All the sounds of another ${WHOSE[kind]}...`)), h('p', { class: 'muted' }, 'An MP3 for a sound is best short: a second or less.')];
}
/** What the Sounds box on a board says. */
export function soundsBody(rec, game) {
  const own = Object.entries(rec.sounds || {}), n = Object.keys({ ...game, ...rec.sounds }).filter((k) => (rec.sounds && k in rec.sounds ? rec.sounds[k] : true)).length;
  return h('span', { class: own.length ? null : 'muted' }, !game ? '...' : own.length ? `${n} sound${n === 1 ? '' : 's'}, ${own.length} changed` : n ? 'the game’s own' : 'none');
}
