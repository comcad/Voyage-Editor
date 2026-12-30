/**
 * Reactors as data: the boxes, plants and rocks of a map that are hit, stepped into, or have a skill used or an item
 * dropped on them. What a state is, what moves it on, what one of yours does when it breaks, and the script made of
 * that. Used by the page (reactors.js), by the server (reactorstore.mjs) and by the AI's tools.
 *
 * A reactor's tree is a file of the game's (Reactor/<number>.img): info (its name, link: another whose states it
 * uses, activateByTouch), quest (only those doing it can hit it), and its states, 0, 1, 2...: each its picture (0, 1...,
 * over and over with repeat 1), hit (played as a blow moves it on), and event, what moves it on:
 *   { 0: { type, state (the one it goes to), ... }, timeOut (ms, with a type 101) }
 * A state nothing moves on is an end: the reactor is broken (or open, or done).
 *
 * rec.does is what one does, or null: what the game server has for it (its script and its drops there).
 *   drops: [{ item (0: mesos), chance (out of 1000000), min, max, quest }], each tried by itself
 *   acts:  [{ what: 'monsters', id, count }, { what: 'npc', id }, { what: 'message', text, to }, { what: 'music', bgm },
 *           { what: 'sound', sound }, { what: 'warp', map, portal, to }]   (to: 'player', who set it off, or 'map', everybody on it)
 *   back:  after how many seconds one put on a map comes back (each on a map can have its own)
 */
import { cleanDrops } from './clean.js';
import { FIELD_SOUNDS, isSound, soundNode } from './sounddata.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export const REACTOR_DROPS = 'server/reactor-drops.json';
export const MOST_STATES = 100;

/** What moves a state on: the game's number for it, what it is called, and what it needs besides. */
export const WAYS = {
  hit: { type: 0, name: 'A hit', does: 'hit' }, right: { type: 1, name: 'A hit from the left', does: 'hit facing right' }, left: { type: 2, name: 'A hit from the right', does: 'hit facing left' },
  airRight: { type: 3, name: 'A hit in the air, from the left', does: 'hit in the air facing right' }, airLeft: { type: 4, name: 'A hit in the air, from the right', does: 'hit in the air facing left' },
  skill: { type: 5, name: 'A skill used near it', does: 'a skill used near it', area: true }, enter: { type: 6, name: 'Someone steps into it', does: 'stepped into', touch: true }, leave: { type: 7, name: 'Everyone steps out of it', does: 'everyone stepped out', touch: true },
  item: { type: 100, name: 'An item dropped on it', does: 'an item dropped on it', area: true }, time: { type: 101, name: 'Time passing', does: 'time passing' },
};
export const wayOf = (type) => Object.keys(WAYS).find((k) => WAYS[k].type === Number(type)) || null;
const numbers = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
export const statesOf = (tree) => numbers(tree).filter((k) => isObj(tree[k]));
/** What moves a state on: [{ key, way, node }], in the order the game server looks at them. */
export const movesOf = (state) => numbers(state?.event).filter((k) => isObj(state.event[k])).map((key) => ({ key, way: wayOf(state.event[key].type), node: state.event[key] }));
const isPic = (v) => isObj(v) && typeof v._canvas === 'string';
const hasPics = (o) => numbers(o).some((k) => isPic(o[k]));
/** Puts its links through: a picture that is the same as another's (_uol) becomes one of its own, to change by itself. */
export function openLinks(tree) {
  const walk = (o, chain) => {
    for (const [k, v] of Object.entries(o)) {
      if (!isObj(v)) continue;
      let n = v, up = [...chain, o];
      for (let hops = 0; typeof n?._uol === 'string' && hops < 6; hops++) {
        const at = up.slice();
        let to = null;
        for (const seg of n._uol.split('/')) { if (seg === '..') at.pop(); else if (seg && seg !== '.') at.push(at[at.length - 1]?.[seg]); to = at[at.length - 1]; if (!to) break; }
        n = to; up = at.slice(0, -1);
      }
      if (n !== v) { if (isObj(n) && typeof n._uol !== 'string') o[k] = structuredClone(n); } else walk(v, [...chain, o]);
    }
  };
  if (isObj(tree)) walk(tree, []);
  return tree;
}
/** Its animations: [{ path, name }]: each state's picture, and what is played as a blow moves it on. */
export function reactorLooks(tree) {
  const out = [];
  for (const s of statesOf(tree)) {
    if (hasPics(tree[s])) out.push({ path: s, name: `state ${s}` });
    if (hasPics(tree[s].hit)) out.push({ path: `${s}/hit`, name: `state ${s}, hit` });
    for (const m of movesOf(tree[s])) if (hasPics(m.node.hit)) out.push({ path: `${s}/event/${m.key}/hit`, name: `state ${s}, ${m.way ? WAYS[m.way].does : `type ${m.node.type}`}` });
  }
  if (hasPics(tree?.hit)) out.push({ path: 'hit', name: 'hit, in every state' });
  return out;
}
/** Those of a tree as one list of poses, by path, for what shows poses. */
export const reactorPoses = (tree) => Object.fromEntries(reactorLooks(tree).map((l) => [l.path, l.path.split('/').reduce((o, k) => o[k], tree)]));

/** Gives a state's events their order again: time last (the game server goes by the last one when the time is up), numbered from 0. */
export function setMoves(state, list) {
  const timed = list.filter((n) => Number(n.type) === 101), rest = list.filter((n) => Number(n.type) !== 101), all = [...rest, ...timed.slice(0, 1)], out = Object.fromEntries(all.map((n, i) => [i, n]));
  if (timed.length) out.timeOut = int(state.event?.timeOut, 1, 2147483647, 3000);
  if (all.length) state.event = out; else delete state.event;
}
/** Whether it is stepped into is a flag of its own, which follows from its states. */
export function setTouch(tree) {
  const on = statesOf(tree).some((s) => movesOf(tree[s]).some((m) => WAYS[m.way]?.touch));
  tree.info = isObj(tree.info) ? tree.info : {};
  if (on) tree.info.activateByTouch = 1; else if (tree.info.activateByTouch !== undefined && !tree.info.link) delete tree.info.activateByTouch;
}
/** The area round it an item or a skill has to be in, when none is said: its picture's, with some room. */
export function areaOf(tree, s) {
  const c = numbers(tree[s]).map((k) => tree[s][k]).find(isPic), o = c?.origin || [30, 50], w = c?._w || 60, h = c?._h || 50;
  return { lt: [-o[0] - 40, -o[1] - 30], rb: [w - o[0] + 40, Math.max(h - o[1], 0) + 30] };
}
/** Takes a state out: those after it close up, and what led to it leads to the one that takes its place (or the last). */
export function dropState(tree, s, sounds = null) {
  const all = statesOf(tree), at = Number(s), last = all.length - 2;
  for (let i = at; i <= last; i++) tree[i] = tree[i + 1];
  delete tree[last + 1];
  if (Array.isArray(tree._order)) tree._order = tree._order.filter((k) => String(k) !== String(last + 1));
  for (const k of statesOf(tree)) for (const m of movesOf(tree[k])) { const to = Number(m.node.state); if (to > at || to > last) m.node.state = Math.max(0, to - 1); }
  if (sounds) { const now = {}; for (const [k, v] of Object.entries(sounds)) if (Number(k) !== at) now[Number(k) > at ? Number(k) - 1 : k] = v; for (const k of Object.keys(sounds)) delete sounds[k]; Object.assign(sounds, now); }
}

// ---------------------------------------------------------------- what it does
export const ACTS = { monsters: 'Monsters come out', npc: 'An NPC appears', message: 'A message', music: 'The music changes', sound: 'A sound', warp: 'Players are sent to a map' };
/** What a reactor does as sent, made safe; null: what the game server has for it. */
export function cleanDoes(v) {
  if (!isObj(v)) return null;
  const to = (a) => (a.to === 'map' ? 'map' : 'player'), acts = [];
  for (const a of (Array.isArray(v.acts) ? v.acts : []).filter(isObj).slice(0, 30)) {
    if (a.what === 'monsters') acts.push({ what: 'monsters', id: int(a.id, 0, 9999999, 0), count: int(a.count, 1, 50, 1) });
    else if (a.what === 'npc') acts.push({ what: 'npc', id: int(a.id, 0, 9999999, 0) });
    else if (a.what === 'message') acts.push({ what: 'message', text: String(a.text ?? '').replace(/[\r\n]+/g, ' ').slice(0, 200), to: to(a) });
    else if (a.what === 'music') acts.push({ what: 'music', bgm: /^[A-Za-z0-9_]{1,40}\/[A-Za-z0-9 _.'()&-]{1,60}$/.test(a.bgm || '') ? a.bgm : '' });
    else if (a.what === 'sound') acts.push({ what: 'sound', sound: isSound(a.sound) ? a.sound : '' });
    else if (a.what === 'warp') acts.push({ what: 'warp', map: int(a.map, 0, 999999999, 0), portal: /^[A-Za-z0-9_]{1,30}$/.test(a.portal || '') ? a.portal : '', to: to(a) });
  }
  return { drops: cleanDrops(v.drops) || [], acts, back: int(v.back, 0, 86400, 30) };
}
export const NOTHING = () => ({ drops: [], acts: [], back: 30 });
/** What an act does, in words. `name(kind, id)` gives a thing's name. */
export function actWords(a, name = () => '') {
  const called = (k, id) => name(k, id) || `${{ mob: 'monster', npc: 'NPC', map: 'map' }[k]} ${id || '?'}`;
  switch (a.what) {
    case 'monsters': return `${a.count} × ${called('mob', a.id)}`;
    case 'npc': return `${called('npc', a.id)} appears`;
    case 'message': return `says “${a.text}”${a.to === 'map' ? ' to everybody' : ''}`;
    case 'music': return `plays ${a.bgm || 'nothing yet'}`;
    case 'sound': return `sounds like ${a.sound || 'nothing yet'}`;
    case 'warp': return `sends ${a.to === 'map' ? 'everybody' : 'the player'} to ${called('map', a.map)}`;
    default: return a.what;
  }
}

const quoted = (s) => JSON.stringify(s).replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
/** The name a sound of a reactor's is played by, in FIELD_SOUNDS. */
const fieldName = (id, i) => ['reactor', `${id}_${i}`];
/** The script the game server runs for one of yours (scripts/reactor/<number>.js). */
export function reactorScript(id, does) {
  const d = cleanDoes(does) || NOTHING(), lines = [], last = [];
  if (d.drops.length) lines.push('rm.dropOwn();');
  d.acts.forEach((a, i) => {
    if (a.what === 'monsters' && a.id) lines.push(`rm.spawnMonster(${a.id}, ${a.count});`);
    if (a.what === 'npc' && a.id) lines.push(`rm.spawnNpc(${a.id});`);
    if (a.what === 'message' && a.text) lines.push(`rm.${a.to === 'map' ? 'mapMessage' : 'playerMessage'}(6, ${quoted(a.text)});`);
    if (a.what === 'music' && a.bgm) lines.push(`rm.changeMusic(${quoted(a.bgm)});`);
    if (a.what === 'sound' && a.sound) lines.push(`rm.playSound(${quoted(fieldName(id, i).join('/'))});`);
    // (whoever is sent away goes last: the rest is for the map they were on)
    if (a.what === 'warp') last.push(a.to === 'map' ? `rm.warpMap(${a.map});` : a.portal ? `rm.warp(${a.map}, ${quoted(a.portal)});` : `rm.warp(${a.map});`);
  });
  const body = [...lines, ...last.slice(0, 1)].map((l) => `    ${l}\n`).join('');
  return `// Reactor ${id}, made with Voyage-Editor: change it there, this file is written again each time it is published.\n\n/** It broke, or did whatever its last state is. */\nfunction act() {\n${body}}\n\n/** Someone stepped into it, or out of it: its next state, when that is what this one waits for. */\nfunction touch() {\n    rm.step(true);\n}\n\nfunction untouch() {\n    rm.step(false);\n}\n`;
}
/** The sounds reactors play for a map, put into the game's own of that kind; null when there are none. things: [{ id, does }]. */
export function fieldSounds(things, base, tracks) {
  const own = {};
  for (const { id, does } of things) (cleanDoes(does)?.acts || []).forEach((a, i) => { const n = a.what === 'sound' ? soundNode(a.sound, base, tracks) : null; if (n) own[fieldName(id, i)[1]] = n; });
  return Object.keys(own).length ? new Map([[FIELD_SOUNDS, { ...structuredClone(base(FIELD_SOUNDS) || {}), reactor: own }]]) : new Map();
}

// ---------------------------------------------------------------- what is wrong with one
/** Whether what it does ever happens: a player moves it into a state that ends, goes back or stays (time passing alone never does it). */
export function everDoes(tree) {
  const next = (s, i) => { const m = movesOf(tree[s])[i]; return m ? Number(m.node.state) : -1; };
  return statesOf(tree).some((s) => movesOf(tree[s]).some((m, i) => { if (m.way === 'time') return false; const to = Number(m.node.state), then = next(to, i); return then <= to; }));
}
/** { stop: what would keep the game server from loading the map it is on, note: what won't work as it looks }, in words. */
export function reactorProblems(rec) {
  const t = rec.tree || {}, stop = [], note = [], states = statesOf(t), link = t.info?.link !== undefined && t.info.link !== '', does = cleanDoes(rec.does);
  if (!link || states.length) {
    if (!states.length) stop.push('It has no states: it needs state 0 at least.');
    states.forEach((s, i) => { if (Number(s) !== i && !stop.length) stop.push(`Its states have to go from 0 without a gap: there is no state ${i}.`); });
    if (states.length > MOST_STATES) stop.push(`It has ${states.length} states: ${MOST_STATES} is the most.`);
    if (states.length && !hasPics(t[states[0]])) note.push('State 0 has no picture, so nobody sees it.');
    for (const s of states) {
      const moves = movesOf(t[s]), hits = moves.filter((m) => m.way !== 'time');
      for (const m of moves) {
        const n = m.node, what = m.way ? WAYS[m.way].does : `type ${n.type}`;
        if (!Number.isFinite(Number(n.type)) || n.type === '') stop.push(`State ${s}, event ${m.key} has no type.`);
        else if (!Number.isInteger(Number(n.state)) || n.state === '' || !isObj(t[n.state])) stop.push(`State ${s} goes to state ${n.state ?? '(none)'} by ${what}, which it hasn’t.`);
        if (m.way === 'item' && !(Number(n[0]) > 0)) stop.push(`State ${s} waits for an item: say which.`);
        if (m.way === 'item' && !(Array.isArray(n.lt) && Array.isArray(n.rb))) stop.push(`State ${s} waits for an item, and has no area (lt, rb) to drop it in.`);
        if (m.way === 'skill' && !(Array.isArray(n.lt) && Array.isArray(n.rb))) note.push(`State ${s} waits for a skill, and has no area (lt, rb) to use it in: it never happens.`);
        if (m.way === 'skill' && !numbers(n.activeSkillID).length) note.push(`State ${s} waits for a skill: say which.`);
      }
      if (moves.some((m) => m.way === 'time') && !(Number(t[s].event.timeOut) > 0)) note.push(`State ${s} goes on with time, and doesn’t say after how long (timeOut).`);
      if (moves.some((m, i) => m.way === 'time' && i < moves.length - 1)) note.push(`State ${s}: time passing has to be the last of its events, or it goes where the last one leads.`);
      const items = new Set(hits.filter((m) => m.way === 'item').map((m) => `${m.node[0]}x${m.node[1] ?? 1}`));
      if (items.size > 1) note.push(`State ${s} waits for ${items.size} different items: the game server only takes the first of them, unless a script says otherwise.`);
      if (hits.length > 1 && new Set(hits.map((m) => (['skill', 'item'].includes(m.way) ? m.way : WAYS[m.way]?.touch ? 'touch' : 'hit'))).size > 1) note.push(`State ${s} waits for different kinds of things at once: the game server goes by the first of them.`);
    }
    if (states.some((s) => movesOf(t[s]).some((m) => WAYS[m.way]?.touch)) && !(Number(t.info?.activateByTouch) > 0)) note.push('It waits for someone to step into it, and isn’t set to notice (info/activateByTouch 1).');
  }
  if (does) {
    if ((does.drops.length || does.acts.length) && states.length && !everDoes(t)) note.push('What it does never happens: a player has to move it into a state that is its end (one nothing moves on).');
    does.acts.forEach((a) => { if ((['monsters', 'npc'].includes(a.what) && !a.id) || (a.what === 'message' && !a.text) || (a.what === 'music' && !a.bgm) || (a.what === 'sound' && !a.sound)) note.push(`“${ACTS[a.what]}” isn’t filled in.`); });
    if (does.acts.filter((a) => a.what === 'warp').length > 1) note.push('It sends players to more than one map: only the first counts.');
  }
  return { stop: [...new Set(stop)], note: [...new Set(note)] };
}
