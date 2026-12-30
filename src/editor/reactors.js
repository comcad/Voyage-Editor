/**
 * The board of a reactor: a box, plant or rock of a map. Reactor -> Settings, What it does, Sounds, and its states,
 * each wired to the one it goes to by what moves it on (a hit, a step, a skill, an item, time). What they are as data,
 * and what is wrong with one, is in reactordata.js; trying one out is in reactortry.js.
 */
import { h, toast, dialog, pickFromList, DIRS } from './ui.js';
import { api } from './api.js';
import { picturesWindow } from './pictures.js';
import { makeAnimation } from './effects.js';
import { pickGameSkill } from './classes.js';
import { musicList, playButton } from './music.js';
import { ACTS, MOST_STATES, NOTHING, WAYS, actWords, areaOf, dropState, movesOf, openLinks, reactorLooks, reactorPoses, reactorProblems, setMoves, setTouch, statesOf } from './reactordata.js';
import { copiedSounds, playSound, soundSays, soundSources, soundsBody, soundsPanel } from './sounds.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : d; };
const frame = (p, delay = 120) => ({ origin: [Math.round(p.w / 2), p.h], _w: p.w, _h: p.h, _canvas: `_custom/${DIRS.reactor}/${p.name}.png`, delay });
const pct = (chance) => `${Math.round(chance / 100) / 100}%`;
const fresh = { assets: false, draft: false, live: false };

/** A reactor made of one picture: hit three times it breaks, fading as it goes. */
export const fromPicture = (p) => ({ info: {}, ...Object.fromEntries([0, 1, 2].map((s) => [s, { 0: frame(p), hit: { 0: frame(p, 80), 1: { ...frame(p, 80), origin: [Math.round(p.w / 2) - 3, p.h] }, 2: { ...frame(p, 80), origin: [Math.round(p.w / 2) + 3, p.h] } }, event: { 0: { type: 0, state: s + 1 } } }])), 3: {} });
/** What a new one starts as from `like` (a copy) or a picture. */
export async function reactorFrom({ id, like, picture }) {
  if (!like) return { id, kind: 'reactor', tree: fromPicture(picture), words: { name: picture.name }, does: NOTHING(), sounds: { 0: 'Reactor/2000/0/Hit', 1: 'Reactor/2000/0/Hit', 2: 'Reactor/2000/3/Hit' }, state: fresh };
  const src = await api(`/c/reactor/${like}`), tree = src.tree;
  if (tree.info?.link) { const from = await api(`/c/reactor/${Number(tree.info.link)}`); Object.assign(tree, Object.fromEntries(statesOf(from.tree).map((s) => [s, from.tree[s]]))); if (from.tree.hit) tree.hit = from.tree.hit; delete tree.info.link; }
  delete tree.action;   // (the name of the game's own script for it)
  return { id, kind: 'reactor', tree, words: { ...src.words }, layout: src.layout, does: src.does || NOTHING(), sounds: await copiedSounds('reactor', src), state: fresh };
}

const links = new Map();   // the reactors others take their states from
/** The reactor whose states this one uses, read once; null while it is on its way. */
function linkedTo(c) {
  const link = Number(c.rec.tree.info?.link) || 0;
  if (!link || statesOf(c.rec.tree).length) return null;
  if (!links.has(link)) { links.set(link, null); api(`/c/reactor/${link}`).then((r) => { links.set(link, r.tree); if (c.showing(c.rec)) { c.showBoard(); c.side(); } }, () => { links.set(link, {}); }); }
  return { id: link, tree: links.get(link) };
}
async function ownStates(c) {
  const t = c.rec.tree, from = await api(`/c/reactor/${Number(t.info.link)}`);
  for (const s of statesOf(from.tree)) t[s] = openLinks(from.tree)[s];
  if (from.tree.hit) t.hit = from.tree.hit;
  delete t.info.link; setTouch(t); c.touch();
}

export function reactorSpec(c) {
  const { rec } = c, t = rec.tree;
  t.info = isObj(t.info) ? t.info : {};
  const link = linkedTo(c), shown = link ? link.tree || {} : t, redo = () => { setTouch(t); c.touch(); c.showBoard(); c.side(); };
  const nameOf = (k, id) => c.names.get(`${k}:${id}`) || '', itemName = (id) => (id ? nameOf('item', id) || String(id) : 'mesos');
  const none = (x) => h('span', { class: 'muted' }, x), handmade = !rec.state?.assets;
  const moveLabel = (m) => { const n = m.node; return m.way === 'time' ? 'after a time' : m.way === 'item' ? `item: ${itemName(num(n[0]))}` : m.way ? WAYS[m.way].does : `type ${n.type}`; };
  const types = {
    // (the board keeps these as they were made: what may change since is asked for again)
    reactor: { label: 'Reactor', color: '#c2410c', outs: () => [['settings', 'settings'], ['does', 'what it does'], ['sounds', 'sounds'], ['first', 'its first state']].map(([name, label]) => ({ name, label, kind: 'x' })),
      body: () => { const link = linkedTo(c), w = reactorProblems({ ...rec, tree: link?.tree ? { ...t, ...link.tree, info: t.info } : t }), n = w.stop.length + w.note.length; return [h('span', null, rec.words?.name || '(no name)'), link && !link.tree ? null : n ? h('span', { class: 'nb-chip warn' }, `${n} thing${n === 1 ? '' : 's'} to look at`) : h('span', { class: 'nb-chip' }, 'ready')]; } },
    settings: { label: 'Settings', color: '#7a5af5', ins: [{ name: 'in', accepts: ['a'] }], body: () => h('div', { class: 'nb-facts' }, num(t.quest) ? h('span', null, `only for quest ${t.quest}`) : h('span', null, 'for everybody'), rec.does ? h('span', null, rec.does.back ? `comes back after ${rec.does.back} s` : 'comes back at once') : null) },
    does: { label: 'What it does', color: '#16a34a', ins: [{ name: 'in', accepts: ['a'] }], body: () => {
      const d = rec.does;
      if (!d) return none(handmade ? 'nothing' : 'what the game server has for it');
      if (!d.drops.length && !d.acts.length) return none('nothing yet');
      return [d.drops.length ? h('div', { class: 'nb-chips' }, d.drops.slice(0, 6).map((x) => h('span', { class: 'nb-chip' }, `${itemName(x.item)} ${pct(x.chance)}`)), d.drops.length > 6 ? none(`+${d.drops.length - 6}`) : null) : null, d.acts.length ? h('ul', { class: 'nb-list' }, d.acts.slice(0, 5).map((a) => h('li', null, actWords(a, nameOf)))) : null];
    } },
    sounds: { label: 'Sounds', color: '#db2777', ins: [{ name: 'in', accepts: ['a'] }], body: () => soundsBody(rec, c.gameSounds()) },
    linked: { label: 'Its states', color: '#0e7490', ins: [{ name: 'in', accepts: ['a'] }], body: () => none(`those of reactor ${t.info.link}`) },
    state: { label: 'State', color: '#0e7490', deletable: true, ins: [{ name: 'in', accepts: ['next'] }], outs: (n) => [...movesOf(t[n.data.s]).map((m, i) => ({ name: `m${i}`, label: moveLabel(m), kind: 'next' })), { name: 'new', label: 'then...', kind: 'next' }],
      body: (n) => [c.thumbs(c.flat(), n.data.s, 'reactor', 4), movesOf(t[n.data.s]).length ? null : none('its end')] },
  };
  function build() {
    const nodes = [{ id: 'reactor', type: 'reactor', title: String(rec.id) }, ...['settings', 'does', 'sounds'].map((k) => ({ id: k, type: k }))], wires = ['settings', 'does', 'sounds'].map((k) => ({ from: ['reactor', k], to: [k, 'in'], fixed: true }));
    if (link) return { nodes: [...nodes, { id: 'linked', type: 'linked' }], wires: [...wires, { from: ['reactor', 'first'], to: ['linked', 'in'], fixed: true }] };
    for (const s of statesOf(t)) {
      nodes.push({ id: `state:${s}`, type: 'state', title: s, data: { s } });
      movesOf(t[s]).forEach((m, i) => { if (isObj(t[m.node.state])) wires.push({ from: [`state:${s}`, `m${i}`], to: [`state:${m.node.state}`, 'in'] }); });
    }
    if (t[0]) wires.push({ from: ['reactor', 'first'], to: ['state:0', 'in'], fixed: true });
    return { nodes, wires };
  }
  const list = (s) => movesOf(t[s]).map((m) => m.node), stateOf = (id) => id.slice(6);

  // ---------------------------------------------------------------- a state
  const setWay = (s, i, way) => {
    const l = list(s), was = l[i], n = { type: WAYS[way].type, state: was.state, ...(was.hit ? { hit: was.hit } : {}) };
    if (WAYS[way].area) Object.assign(n, was.lt && was.rb ? { lt: was.lt, rb: was.rb } : areaOf(t, s));
    if (way === 'item') { n[0] = num(was[0]); n[1] = num(was[1], 1) || 1; } if (way === 'skill') n.activeSkillID = {};
    if (way === 'time' && l.some((x, k) => k !== i && Number(x.type) === 101)) { toast('One of them is time passing already.', true); c.side(); return; }
    l[i] = n; setMoves(t[s], l); redo();
  };
  const box = (label, value, put, extra = {}) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'number', value, 'aria-label': label, ...extra, onchange: (e) => { put(num(e.target.value)); redo(); } }));
  const select = (label, value, options, put) => h('label', { class: 'field' }, h('span', null, label), h('select', { 'aria-label': label, onchange: (e) => put(e.target.value) }, options.map(([v, words]) => h('option', { value: v, selected: String(v) === String(value) }, words))));
  const area = (n) => h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'How near'), h('span', { class: 'muted' }, `  ${n.rb[0] - n.lt[0]} × ${n.rb[1] - n.lt[1]}`)), h('div', { class: 'fields' },
    [['lt', 0, 'Left'], ['lt', 1, 'Above'], ['rb', 0, 'Right'], ['rb', 1, 'Below']].map(([k, i, label]) => box(label, k === 'lt' ? -n[k][i] : n[k][i], (v) => { n[k] = [...n[k]]; n[k][i] = k === 'lt' ? -v : v; }))), h('p', { class: 'muted' }, 'In pixels, from its point.'));
  function moveCard(s, m, i) {
    const n = m.node, states = statesOf(t);
    return h('div', { class: 'frame-card move-card' },
      select('Moves on by', m.way || '', [...(m.way ? [] : [['', `type ${n.type} (a script’s)`]]), ...Object.entries(WAYS).map(([k, w]) => [k, w.name])], (v) => { if (v) setWay(s, i, v); }),
      select('Then it is', n.state, [...states.map((x) => [x, `state ${x}${x === s ? ' (it stays)' : ''}`]), ['new', 'a new state']], (v) => { if (v === 'new') { const k = addState(); if (k === null) return; n.state = Number(k); } else n.state = Number(v); redo(); }),
      m.way === 'item' ? [c.pickRow('Item', n, '0', 'item'), box('How many', num(n[1], 1), (v) => { n[1] = Math.max(1, v); }, { min: 1 }), h('p', { class: 'muted' }, 'Exactly that many, dropped on it together. It takes them after about five seconds.')] : null,
      m.way === 'skill' ? [h('div', { class: 'nb-chips' }, Object.entries(n.activeSkillID || {}).filter(([k]) => /^\d+$/.test(k)).map(([k, id]) => h('button', { type: 'button', class: 'quiet', title: 'Take it out', onclick: () => { const l = Object.entries(n.activeSkillID).filter(([q]) => q !== k && /^\d+$/.test(q)).map(([, v]) => v); n.activeSkillID = Object.fromEntries(l.map((v, q) => [q, v])); redo(); } }, `${nameOf('skill', id) || id} ×`))),
        h('button', { type: 'button', onclick: async () => { try { const r = await skillDialog(); if (r) { n.activeSkillID = { ...n.activeSkillID, [Object.keys(n.activeSkillID || {}).filter((k) => /^\d+$/.test(k)).length]: r.id }; c.names.set(`skill:${r.id}`, r.name); redo(); } } catch (e) { toast(e.message, true); } } }, 'Add a skill...')] : null,
      m.way && WAYS[m.way].area && Array.isArray(n.lt) && Array.isArray(n.rb) ? area(n) : null,
      m.way === 'time' ? box('After (ms)', t[s].event.timeOut ?? 3000, (v) => { t[s].event.timeOut = Math.max(1, v); }, { min: 1, step: 100 }) : null,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet danger', onclick: () => { const l = list(s); l.splice(i, 1); setMoves(t[s], l); redo(); } }, 'Take it off')));
  }
  function addState() {
    const k = statesOf(t).length;
    if (k >= MOST_STATES) { toast(`A reactor has ${MOST_STATES} states at most.`, true); return null; }
    t[k] = {}; if (Array.isArray(t._order)) t._order.push(String(k));
    return String(k);
  }
  const folder = () => rec.words?.name?.trim() || `Reactor ${rec.id}`;
  async function make(put, slot) {
    const g = await makeAnimation({ slot: slot.replace(/ /g, '-'), id: rec.id, folder: folder(), kind: 'reactor', title: slot, where: 'It stands on the ground: its point is the middle of its bottom edge.', motion: null, pointOf: (w, hh) => [Math.round(w / 2), hh], backdrop: null });
    if (g) { put(g); redo(); }
  }
  const several = async (put) => { const l = await picturesWindow('reactor', { many: true }); if (l?.length) { put(Object.fromEntries(l.map((p, i) => [i, frame(p)]))); redo(); } };
  /** The frames of a state's picture or of its hit, with ways to fill it. */
  function pictures(s, hit) {
    const path = hit ? `${s}/hit` : s, node = hit ? t[s].hit : t[s], keys = Object.keys(node || {}).filter((k) => /^\d+$/.test(k));
    const put = (frames) => { const to = hit ? (t[s].hit = isObj(t[s].hit) ? t[s].hit : {}) : t[s]; for (const k of Object.keys(to)) if (/^\d+$/.test(k)) { c.dropEdit(to[k]); delete to[k]; } Object.assign(to, frames); };
    const words = hit ? 'Played once as a hit (or whatever moves it on) reaches it, before the next state shows.' : 'What it looks like in this state. It stands on its point: the middle of the picture’s bottom edge for one you bring in.';
    return [h('h4', null, hit ? 'As it is hit' : 'Its picture'), keys.length ? c.poseFrames(c.flat(), path, 'reactor', words).slice(3) : h('p', { class: 'muted' }, hit ? 'It has none: it goes to the next state without one.' : 'It has none: nothing is seen in this state.'),
      h('div', { class: 'side-buttons' }, keys.length ? null : h('button', { type: 'button', class: 'primary', onclick: async () => { const p = await picturesWindow('reactor', { pick: true }); if (p) { put({ 0: frame(p) }); redo(); } } }, 'A picture...'),
        h('button', { type: 'button', onclick: () => several(put) }, 'Several pictures...'), h('button', { type: 'button', onclick: () => make(put, hit ? `state ${s} hit` : `state ${s}`) }, 'Make an animation...'),
        keys.length ? h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (hit) { put({}); delete t[s].hit; } else put({}); redo(); } }, 'Take them all off') : null)];
  }
  function statePanel(s) {
    const moves = movesOf(t[s]), many = Object.keys(t[s]).filter((k) => /^\d+$/.test(k)).length > 1;
    return [h('h3', null, `State ${s}`), c.preview?.el, reactorLooks({ [s]: t[s] }).length ? c.animateButton(reactorLooks({ [s]: t[s] })[0].path, 'Animate it') : null,
      h('h4', null, 'What moves it on'), moves.length ? moves.map((m, i) => moveCard(s, m, i)) : h('p', null, s === '0' ? 'Nothing: it only stands there.' : 'Nothing: this is its end. Getting here is when it does what it does, and it is gone until it comes back.'),
      h('button', { type: 'button', onclick: () => { const next = t[Number(s) + 1] ? String(Number(s) + 1) : addState(); if (next !== null) { setMoves(t[s], [...list(s), { type: 0, state: Number(next) }]); redo(); } } }, moves.length ? 'Something else too' : 'Have something move it on'),
      pictures(s, false), many ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: num(t[s].repeat) === 1, onchange: (e) => { if (e.target.checked) t[s].repeat = 1; else delete t[s].repeat; redo(); } }), 'Over and over') : null, pictures(s, true)];
  }

  // ---------------------------------------------------------------- what it does
  function doesPanel() {
    const d = rec.does, out = [h('h3', null, 'What it does')];
    if (!d) return [...out, h('p', null, handmade ? 'It does nothing.' : 'It does what the game server has for it: its own script and its own drops.'),
      h('button', { type: 'button', class: 'primary', onclick: async () => {
        if (!handmade) { const r = await api(`/reactors/${rec.id}/script`).catch(() => null); if (!confirm(`What you say here takes the place of everything the game server does for it, once it is published.${r?.own ? ' (A script of yours is in the customs folder: that stays, and goes before this.)' : ''}\n\nIf a quest or a party quest needs this reactor, it may no longer work. A copy with a number of its own leaves the game’s as it is. Go on?`)) return; }
        rec.does = NOTHING(); redo();
      } }, 'Say what it does')];
    out.push(h('p', { class: 'muted' }, 'It happens when a player moves it into its last state (one nothing moves on). A state that time alone moves on does none of it.'));
    out.push(h('h4', null, 'It drops'), d.drops.length ? null : h('p', { class: 'muted' }, 'Nothing yet.'));
    d.drops.forEach((x, i) => {
      const n = (label, key) => box(label, x[key], (v) => { x[key] = Math.max(1, v); if (key === 'min' && x.max < x.min) x.max = x.min; if (key === 'max' && x.min > x.max) x.min = x.max; }, { min: 1 });
      out.push(h('div', { class: 'frame-card drop-card' }, x.item === 0 ? h('div', { class: 'npc-row' }, h('strong', null, 'Mesos')) : c.pickRow('Item', x, 'item', 'item'),
        h('label', { class: 'field', title: 'How often it drops, before the server’s own drop rate: 100 always.' }, h('span', null, 'Chance (%)'), h('input', { type: 'number', min: 0.0001, max: 100, step: 'any', 'aria-label': 'Chance (%)', value: x.chance / 10000, onchange: (e) => { const v = Number(e.target.value); x.chance = Math.max(1, Math.min(1000000, Math.round((Number.isFinite(v) ? v : 0) * 10000))); redo(); } })),
        n(x.item ? 'How many, at least' : 'Mesos, at least', 'min'), n(x.item ? 'How many, at most' : 'Mesos, at most', 'max'), box('Only for quest', x.quest || 0, (v) => { x.quest = Math.max(0, Math.min(32767, v)); }, { min: 0, max: 32767, title: 'Only dropped for someone doing this quest; 0 for everybody.' }),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { d.drops.splice(i, 1); redo(); } }, 'Take it off')));
    });
    out.push(h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
      const r = await pickFromList('Which item?', async (q) => (await Promise.all(['item', 'equip'].map((k) => api(`/c/${k}?q=${encodeURIComponent(q)}`)))).flat().map((x) => ({ id: x.id, label: x.name || '(no name)' })));
      if (r) { c.names.set(`item:${r.id}`, r.label); d.drops.push({ item: r.id, chance: 1000000, min: 1, max: 1, quest: 0 }); redo(); }
    } }, 'Add an item...'), d.drops.some((x) => x.item === 0) ? null : h('button', { type: 'button', onclick: () => { d.drops.push({ item: 0, chance: 1000000, min: 10, max: 50, quest: 0 }); redo(); } }, 'Add mesos')));
    out.push(h('h4', null, 'And'));
    d.acts.forEach((a, i) => {
      const who = (label) => select(label, a.to, [['player', 'who set it off'], ['map', 'everybody on the map']], (v) => { a.to = v; redo(); });
      out.push(h('div', { class: 'frame-card act-card' }, h('strong', null, ACTS[a.what]),
        a.what === 'monsters' ? [c.pickRow('Monster', a, 'id', 'mob'), box('How many', a.count, (v) => { a.count = Math.max(1, Math.min(50, v)); }, { min: 1, max: 50 })] : null,
        a.what === 'npc' ? c.pickRow('NPC', a, 'id', 'npc') : null,
        a.what === 'message' ? [h('label', { class: 'word' }, 'What it says', h('textarea', { rows: 2, maxLength: 200, value: a.text, onchange: (e) => { a.text = e.target.value; redo(); } })), who('To')] : null,
        a.what === 'music' ? [h('div', { class: 'npc-row' }, h('span', null, a.bgm || 'none yet'), a.bgm ? playButton(() => a.bgm) : null, h('button', { type: 'button', onclick: async () => { const b = await pickMusic(); if (b) { a.bgm = b; redo(); } } }, 'Pick...')), h('p', { class: 'muted' }, 'For everybody on the map, until they leave it.')] : null,
        a.what === 'sound' ? [h('div', { class: 'npc-row' }, h('span', null, a.sound ? soundSays(a.sound) : 'none yet'), h('button', { type: 'button', disabled: !a.sound, onclick: () => playSound(a.sound) }, 'Play')), soundSources((v) => { a.sound = v; redo(); }), h('p', { class: 'muted' }, 'Everybody on the map hears it.')] : null,
        a.what === 'warp' ? [c.pickRow('Map', a, 'map', 'map'), who('Who'), a.to === 'map' ? null : h('label', { class: 'field' }, h('span', null, 'At portal'), h('input', { type: 'text', value: a.portal, placeholder: 'where players arrive', onchange: (e) => { a.portal = e.target.value.trim(); redo(); } }))] : null,
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { d.acts.splice(i, 1); redo(); } }, 'Take it off')));
    });
    const add = h('select', { 'aria-label': 'Add something it does', onchange: (e) => { const w = e.target.value; if (!w) return; d.acts.push({ what: w, ...{ monsters: { id: 0, count: 1 }, npc: { id: 0 }, message: { text: '', to: 'player' }, music: { bgm: '' }, sound: { sound: '' }, warp: { map: 100000000, portal: '', to: 'player' } }[w] }); redo(); } }, h('option', { value: '' }, 'Add something it does...'), Object.entries(ACTS).map(([k, w]) => h('option', { value: k }, w)));
    out.push(add);
    if (!handmade) out.push(h('button', { type: 'button', class: 'quiet danger', onclick: () => { if ((!d.drops.length && !d.acts.length) || confirm('What you said here goes: it does what the game server has for it again. Go on?')) { rec.does = null; redo(); } } }, 'Back to the server’s own'));
    return out;
  }

  return {
    types, build, addable: link ? [] : [{ type: 'state', label: 'A state' }],
    connect(from, to) {
      if (!from[0].startsWith('state:') || !to[0].startsWith('state:')) return false;
      const s = stateOf(from[0]), to2 = Number(stateOf(to[0])), l = list(s);
      if (from[1] === 'new') l.push({ type: 0, state: to2 }); else l[Number(from[1].slice(1))].state = to2;
      setMoves(t[s], l); setTouch(t);
      return true;
    },
    disconnect(w) { if (!w.from[0].startsWith('state:')) return false; const s = stateOf(w.from[0]), l = list(s); l.splice(Number(w.from[1].slice(1)), 1); setMoves(t[s], l); setTouch(t); return true; },
    remove(id) {
      const s = stateOf(id);
      if (statesOf(t).length < 2) { toast('It keeps one state at least.', true); return false; }
      if (!confirm(`Take state ${s} off? Those after it close up.`)) return false;
      const own = { ...rec.sounds };
      dropState(t, s, own); rec.sounds = Object.keys(own).length ? own : null; setTouch(t);
      if (isObj(rec.layout?.nodes)) for (const k of Object.keys(rec.layout.nodes)) if (k.startsWith('state:')) delete rec.layout.nodes[k];
      return true;
    },
    async add() { const k = addState(); return k === null ? null : `state:${k}`; },
    inspect(id) {
      if (num(t.quest) === 0) delete t.quest;
      const wrong = reactorProblems({ ...rec, tree: link?.tree ? { ...t, ...link.tree, info: t.info } : t });
      if (!id || id === 'reactor') return [h('h3', null, 'Reactor'), c.preview?.el, h('div', { class: 'side-buttons' }, link ? null : c.animateButton(null, 'Animate it'), h('button', { type: 'button', onclick: c.tryIt }, 'Try it')), c.wordsPanel(),
        link && !link.tree ? null : [...wrong.stop, ...wrong.note].map((w) => h('p', { class: wrong.stop.includes(w) ? 'bad-text' : null }, w)),
        h('p', { class: 'muted' }, 'Its name is only for you: players never see it. Put it on a map in the map editor (Add, then Reactor...). Published, it is written into the customs folder, which the game server and the client read when they start.')];
      if (id === 'settings') return [h('h3', null, 'Settings'), c.pickRow('Only for quest', t, 'quest', 'quest'), h('p', { class: 'muted' }, 'With a quest, only those doing it can hit it. Empty: everybody.'),
        rec.does ? [box('Comes back after (seconds)', rec.does.back, (v) => { rec.does.back = Math.max(0, Math.min(86400, v)); }, { min: 0, max: 86400 }), h('p', { class: 'muted' }, 'For one put on a map from now on: each on a map has its own time, in the map editor’s panel.')] : h('p', { class: 'muted' }, 'How soon it comes back is set for each on its map, in the map editor’s panel.')];
      if (id === 'does') return doesPanel();
      if (id === 'sounds') return soundsPanel({ ...c, soundTree: () => shown });
      if (id === 'linked') return !link ? [] : [h('h3', null, 'Its states'), c.preview?.el, h('p', null, `It uses the states of reactor ${link.id}: their pictures, and what moves them on.`), h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: async () => { try { await ownStates(c); c.redraw(); } catch (e) { toast(e.message, true); } } }, 'Give it its own (a copy)'), h('button', { type: 'button', onclick: () => c.openHere('reactor', link.id) }, `Open ${link.id}`))];
      return t[stateOf(id)] ? statePanel(stateOf(id)) : [];
    },
  };
}
/** What Animate needs to know of a reactor (over what it knows of any other). */
export const reactorAnim = (c) => ({
  ownPoses: () => reactorLooks(c.rec.tree).map((l) => l.path), nameOf: (p) => reactorLooks(c.rec.tree).find((l) => l.path === p)?.name || p, whole: null,
  borrowed: () => (c.rec.tree.info?.link && !statesOf(c.rec.tree).length ? `It uses the states of reactor ${c.rec.tree.info.link}, so it has none of its own to change.` : null),
  ownLooks: async () => { try { await ownStates(c); c.redraw(); return false; } catch (e) { toast(e.message, true); return false; } },
});
export const flatReactor = (tree) => ({ info: tree.info || {}, ...reactorPoses(tree) });

/** A skill of the game's or one of yours. */
async function skillDialog() {
  const mine = await api('/made').then((m) => m.skills || [], () => []);
  if (!mine.length) return pickGameSkill('Which skill?');
  const own = await dialog('Which skill?', (close) => h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: () => close('game') }, 'One of the game’s...'), h('button', { type: 'button', onclick: () => close('own') }, 'One of mine...')));
  if (own === 'game') return pickGameSkill('Which skill?');
  if (own !== 'own') return null;
  const r = await pickFromList('Which of yours?', async (q) => mine.filter((s) => `${s.id} ${s.name}`.toLowerCase().includes(q.toLowerCase())).map((s) => ({ id: s.id, label: s.name, name: s.name })));
  return r || null;
}
async function pickMusic() {
  const m = await musicList(), all = [...m.tracks.map((x) => `${m.own}/${x.name}`), ...m.sets.flatMap((s) => s.names.map((n) => `${s.set}/${n}`))];
  const r = await pickFromList('Which music?', async (q) => all.filter((b) => b.toLowerCase().includes(q.toLowerCase())).slice(0, 200).map((b) => ({ id: '', label: b, bgm: b })), 'its name');
  return r?.bgm;
}
