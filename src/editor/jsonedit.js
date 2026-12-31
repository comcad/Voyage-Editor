/**
 * The JSON of what is open, to change by hand: a window with a code editor, one page for each of its parts (its file,
 * its name, a monster's drops, an NPC's shop and dialogue). Apply puts it in the editor like any other change, so Save
 * and Publish keep it. (The files of the customs folder are written from what is published, at every publish and every
 * start of the editor, so a change typed into one of those doesn't last: this is the place for it.)
 *
 * Nothing typed is dropped quietly: Apply says what is wrong, and where, instead of leaving a part out.
 */
import { mobSkillShape } from './mobskills.js';
import { pageProblem } from './worldmaps.js';
import { isStyle } from './player.js';
import { entryProblem } from './shop.js';
import { cleanSounds, hasSounds } from './sounddata.js';
import { cleanDoes } from './reactordata.js';
import { cleanPet } from './pets.js';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { json, jsonLanguage } from '@codemirror/lang-json';
import { linter, lintGutter } from '@codemirror/lint';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { h, dialog } from './ui.js';
import { TYPES, MOST_LEVELS } from './made.js';
import { WORDS, cleanWords, cleanDrops, cleanShop } from './clean.js';
import { isLook, lookProblem } from './uilook.js';
import { OUTS } from './dialogue-script.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const say = (v) => { const s = JSON.stringify(v) ?? 'nothing'; return s.length > 60 ? `${s.slice(0, 57)}...` : s; };

/** JSON laid out to read: a line for each value, with a list of plain values (a point, an order) kept on one. */
export function pretty(v, pad = '') {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  const list = Array.isArray(v), rows = list ? v : Object.entries(v), deeper = `${pad}  `;
  if (!rows.length) return list ? '[]' : '{}';
  if (list && rows.every((x) => x === null || typeof x !== 'object')) return `[${rows.map((x) => JSON.stringify(x)).join(', ')}]`;
  return `${list ? '[' : '{'}\n${rows.map((x) => deeper + (list ? pretty(x, deeper) : `${JSON.stringify(x[0])}: ${pretty(x[1], deeper)}`)).join(',\n')}\n${pad}${list ? ']' : '}'}`;
}

/** What a text holds: { value }, or { why, at } (where in the text) when it isn't JSON or names a key twice, which would lose the first. */
export function readText(text) {
  let bad = null;
  const seen = [];
  jsonLanguage.parser.parse(text).iterate({
    enter(n) {
      if (bad) return false;
      if (n.type.isError) bad = { why: 'This isn’t JSON: a comma, a quote or a bracket is missing here, or there is one too many.', at: n.from };
      else if (n.name === 'Object') seen.push(new Set());
      else if (n.name === 'PropertyName') {
        const name = text.slice(n.from, n.to), names = seen[seen.length - 1];
        if (names?.has(name)) bad = { why: `${name} is there twice in the same place: only one of them can be kept.`, at: n.from };
        names?.add(name);
      }
      return undefined;
    },
    leave(n) { if (n.name === 'Object') seen.pop(); },
  });
  if (bad) return bad;
  try { return { value: JSON.parse(text) }; } catch (e) { return { why: `This isn’t JSON: ${e.message}`, at: 0 }; }
}

/** The first thing in `given` that isn't in `kept` as it was given, in words; null when all of it is kept. */
function lost(given, kept, at) {
  if ((isObj(given) && isObj(kept)) || (Array.isArray(given) && Array.isArray(kept))) {
    for (const k of Object.keys(given)) {
      const here = [...at, k];
      if (!(k in kept)) return Array.isArray(given) ? `${here.join(' / ')} can’t be kept: its item has to be an item’s number, and a list holds 200 at most.` : `There is no place for ${here.join(' / ')}.`;
      const deeper = lost(given[k], kept[k], here);
      if (deeper) return deeper;
    }
    return null;
  }
  return given === kept ? null : `${at.join(' / ')} can’t be ${say(given)}.`;
}

/** The values the game's files keep under a name of their own, which the game server only reads as these. */
const TEXT = (v) => typeof v === 'string', NUMBER = (v) => typeof v === 'number';
const OWN = { _canvas: [TEXT, 'text'], _uol: [TEXT, 'text'], _sound: [TEXT, 'text'], _err: [TEXT, 'text'], _w: [NUMBER, 'a number'], _h: [NUMBER, 'a number'], _ms: [NUMBER, 'a number'], _fmt: [NUMBER, 'a number'],
  _order: [(v) => Array.isArray(v) && v.every(TEXT), 'a list of names, each in quotes'] };
function ownValues(node, at = []) {
  for (const [k, v] of Object.entries(node)) {
    const here = [...at, k], own = !Array.isArray(node) && OWN[k];
    if (own && !own[0](v)) return `${here.join(' / ')} has to be ${own[1]}: the game server can’t read the file otherwise.`;
    const deeper = v !== null && typeof v === 'object' ? ownValues(v, here) : null;
    if (deeper) return deeper;
  }
  return null;
}

const QUEST_PARTS = ['QuestInfo', 'Check', 'Act', 'Say'];
/** The changes to the shop as one text: { SN: an entry }. */
function shopProblem(tree) {
  for (const [sn, t] of Object.entries(tree)) {
    if (!/^[1-8]\d{7}$/.test(sn)) return `${sn} isn’t an SN: that is a number of eight digits, the first from 1 to 8.`;
    const why = entryProblem(t, Number(sn));
    if (why) return `${sn}: ${why}`;
  }
  return null;
}
function treeProblem(kind, tree, rec = {}) {
  if (!isObj(tree)) return 'It has to be one { ... } with everything in it.';
  if (kind === 'cash') return rec.all ? shopProblem(tree) : entryProblem(tree, rec.id);
  if (kind === 'quest') {
    for (const k of Object.keys(tree)) { if (!QUEST_PARTS.includes(k)) return `There is no place for ${k}: a quest has ${QUEST_PARTS.join(', ')}.`; if (!isObj(tree[k])) return `${k} has to be { ... }.`; }
    if (!tree.QuestInfo) return 'It needs its QuestInfo.';
  } else if (kind === 'gskill') {
    if (!isObj(tree.level) || !isObj(tree.level[1])) return 'It needs its level, as { 1: { ... }, 2: { ... }, ... }.';
    if (tree.own !== undefined && (!isObj(tree.own) || Object.keys(tree.own).some((k) => k !== 'sound'))) return 'own can only hold its sound here: what a skill of the game’s does is part of the game.';
  } else if (kind === 'mobskill') { const why = mobSkillShape(tree); if (why) return why;
  } else if (kind === 'worldmap') { const why = pageProblem(tree); if (why) return why;
  } else if (isLook(kind)) { const why = lookProblem(tree, kind); if (why) return why; } else if (!isObj(tree.info)) return 'It needs its info, as { ... }.';
  if (kind === 'job') {
    if (!isObj(tree.jobs)) return 'It needs its jobs, as { ... }.';
    for (const [k, j] of Object.entries(tree.jobs)) {
      if (!/^(0|[1-9][012])$/.test(k)) return `jobs / ${k}: a job is 0 (the 1st), or its branch (1 to 9) and then 0, 1 or 2 (the 2nd, 3rd and 4th).`;
      if (!isObj(j) || typeof j.name !== 'string' || !Number.isInteger(j.level) || !isObj(j.quests)) return `jobs / ${k} has to be { name, level, quests: { 0: a quest’s number, ... } }.`;
    }
  }
  if (kind === 'gjob' && (!isObj(tree.quests) || !Number.isInteger(tree.level))) return 'It has to be { info: { icon }, level, quests: { 0: a quest’s number, ... } }.';
  if (kind === 'skill') {
    if (!isObj(tree.own) || !TYPES[tree.own.type]) return `own / type has to be one of ${Object.keys(TYPES).join(', ')}.`;
    if (!isObj(tree.level) || !isObj(tree.level[1])) return 'It needs its level, as { 1: { ... }, 2: { ... }, ... }.';
    if (Object.keys(tree.level).filter((k) => /^\d+$/.test(k)).length > MOST_LEVELS) return `A skill has ${MOST_LEVELS} levels at most.`;
  }
  return ownValues(tree);
}
function dialogueProblem(g) {
  if (!isObj(g) || !Array.isArray(g.nodes) || !Array.isArray(g.wires)) return 'It has to be { "nodes": [...], "wires": [...] }.';
  const ids = new Set(), types = [...Object.keys(OUTS), 'choice'];
  for (const [i, n] of g.nodes.entries()) {
    if (!isObj(n) || typeof n.id !== 'string' || !n.id) return `nodes / ${i} needs an id, in quotes.`;
    if (ids.has(n.id)) return `Two nodes have the id ${n.id}.`;
    ids.add(n.id);
    if (!types.includes(n.type)) return `nodes / ${i} (${n.id}) can’t be of type ${say(n.type)}: it is one of ${types.join(', ')}.`;
    if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) return `nodes / ${i} (${n.id}) needs x and y, as numbers: where it is on the board.`;
    if (n.data !== undefined && !isObj(n.data)) return `nodes / ${i} (${n.id}): its data has to be { ... }.`;
    if (n.type === 'choice' && n.data?.options !== undefined && !(Array.isArray(n.data.options) && n.data.options.every(TEXT))) return `nodes / ${i} (${n.id}): its options have to be a list of texts.`;
  }
  if (!g.nodes.some((n) => n.type === 'start')) return 'It needs a node of type start.';
  for (const [i, w] of g.wires.entries()) for (const end of ['from', 'to']) {
    if (!Array.isArray(w?.[end]) || w[end].length !== 2 || !w[end].every(TEXT)) return `wires / ${i} / ${end} has to be a node’s id and the name of its way ${end === 'from' ? 'out' : 'in'}.`;
    if (!ids.has(w[end][0])) return `wires / ${i} / ${end}: there is no node ${w[end][0]}.`;
  }
  return null;
}

/** The parts of a record to show: { id, name, note, value, problem(value) -> what is wrong with it, or null }. */
function partsOf(rec) {
  const { kind } = rec, files = rec.files?.map((f) => `customs/${f}.json`).join(', ');
  const kept = (clean, at) => (v) => lost(v, clean(v), [at]);
  const out = [{ id: 'tree', name: kind === 'cash' ? 'The entry' : isLook(kind) ? 'What it changes' : kind === 'job' || kind === 'skill' || kind === 'gjob' || kind === 'mobskill' ? 'What it is' : kind === 'quest' || kind === 'item' || kind === 'gskill' ? 'Its part of the file' : 'Its file', value: rec.tree, problem: (v) => treeProblem(kind, v, rec),
    note: kind === 'cash' ? `${rec.all ? 'Every entry you changed or added, by its SN. One you take out of here goes back to the game’s own, or out of the shop when it is yours. ' : ''}Period is in days (-1: it never runs out), Gender 0 male, 1 female, 2 either, Class its mark (0 New, 1 Sale, 2 Hot, 3 Event, -1 none). docs/JSON.md says more. Publishing writes only what differs from the game’s.` : isLook(kind) ? 'Only what differs from the game’s UI, by file and by place in it; publishing puts it into those files. A value goes in place of the game’s, and null takes one away. docs/JSON.md says more.' : kind === 'job' || kind === 'skill' || kind === 'gjob' ? `What publishing makes its part of these from: ${files || 'the files of the jobs that have it'}. docs/JSON.md says what each value is.` : isStyle(kind) ? 'own is how it is made: its colours (or its shade, for a skin), each with its recipe and what you painted by hand. The rest is laid out as the game’s own file; publishing makes one such file for each colour. docs/JSON.md says more.' : kind === 'salon' ? '{ says, closed, styles: { 0: { style, colours, gender, coupon, meso } } }. style is the number of a hair, a face or a skin of yours, colours "all" or a list, gender -1 (everyone), 0 (men) or 1 (women). docs/JSON.md says more.' : `What publishing writes ${kind === 'quest' ? 'for it, each part into its file' : kind === 'item' ? 'for it into its file' : 'as its file'}${files ? `: ${files}` : ''}.` }];
  if (WORDS[kind].length) out.push({ id: 'words', name: 'Name', value: cleanWords(kind, rec.words), note: 'Goes into the String file its name belongs to.', problem: (v) => (isObj(v) ? kept((x) => cleanWords(kind, x), 'words')(v) : 'It has to be { ... }.') });
  if (kind === 'mob') out.push({ id: 'drops', name: 'Drops', value: rec.drops ?? null, note: 'A list of { item, chance (out of 1000000), min, max, quest }; null: it keeps the game server’s own drops.', problem: kept(cleanDrops, 'drops') });
  if (hasSounds(kind)) out.push({ id: 'sounds', name: 'Sounds', value: rec.sounds ?? null, note: '{ sound: where it comes from }: "Mob/0100100/Damage", "Reactor/2000/0/Hit" or "BgmCustom/<name>" (an MP3 of yours); "" is silence. One that isn’t here is the game’s own; null: all are.', problem: kept((v) => cleanSounds(kind, v), 'sounds') });
  if (kind === 'reactor') out.push({ id: 'does', name: 'What it does', value: rec.does ?? null, note: '{ drops: [{ item, chance (out of 1000000), min, max, quest }], acts: [{ what, ... }], back }; null: what the game server has for it. docs/JSON.md says what an act has.', problem: kept(cleanDoes, 'does') });
  if (kind === 'pet') out.push({ id: 'pet', name: 'What it says, wears and eats', value: cleanPet(rec.pet), note: 'lines: what it says, and the words of its commands, by the keys its file has. like: the pet of the game’s whose clothes it wears. clothes: { equip: { animation: { frame: picture } } }. food: the Cash Shop foods it eats (null: as the game has it).', problem: kept(cleanPet, 'pet') });
  if (kind === 'npc') {
    out.push({ id: 'shop', name: 'Shop', value: rec.shop ?? null, note: '{ sells: [{ item, price, max, off }], buys: [{ item, price, off }], wish, closed }; null: it has no shop.', problem: kept(cleanShop, 'shop') });
    out.push({ id: 'dialogue', name: 'Dialogue', value: rec.dialogue, note: 'The boxes of its Dialogue board and the wires between them; publishing makes its script from them.', problem: dialogueProblem });
  }
  return out;
}

const colours = syntaxHighlighting(HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--accent)' }, { tag: tags.string, color: 'var(--json-text)' }, { tag: [tags.number, tags.bool, tags.null], color: 'var(--json-number)' },
]));
const problems = linter((view) => { const text = view.state.doc.toString(), r = readText(text); return r.why ? [{ from: Math.min(r.at, text.length), to: Math.min(r.at + 1, text.length), severity: 'error', message: r.why }] : []; });

/**
 * Opens the window for a record ({ kind, tree, words, drops, shop, dialogue, files }) on the part `start`. Apply calls
 * apply(changed) with the parts that were changed, by name; what it throws is shown and the window stays open.
 */
export function editJson(title, rec, apply, start = 'tree') {
  const parts = partsOf(rec), extensions = [basicSetup, json(), colours, problems, lintGutter(), EditorView.lineWrapping, EditorView.updateListener.of((u) => { if (u.docChanged) note.textContent = ''; })];
  let part = parts.find((p) => p.id === start) || parts[0];
  for (const p of parts) p.was = pretty(p.value);
  const stateOf = (p) => (p.state ??= EditorState.create({ doc: p.was, extensions }));
  const about = h('p', { class: 'muted' }), note = h('p', { class: 'error', role: 'alert' });
  const view = new EditorView({ state: stateOf(part) });
  view.contentDOM.setAttribute('aria-label', 'JSON');
  const text = (p) => (p === part ? view.state : p.state)?.doc.toString() ?? p.was;
  const changed = () => parts.filter((p) => text(p) !== p.was);
  const pick = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which part' }, parts.map((p) => h('button', { type: 'button', onclick: () => show(p) }, p.name)));
  function show(p) {
    part.state = view.state;
    part = p;
    view.setState(stateOf(p));
    view.contentDOM.setAttribute('aria-label', 'JSON');
    parts.forEach((q, i) => { pick.children[i].classList.toggle('on', q === p); pick.children[i].setAttribute('aria-pressed', q === p); });
    about.textContent = p.note; note.textContent = '';
    view.focus();
  }
  /** Says what is wrong with a part, with the cursor put there when it is known where. */
  function wrong(p, why, at) {
    if (part !== p) show(p);
    if (at === undefined) { note.textContent = why; return; }
    const line = view.state.doc.lineAt(Math.min(at, view.state.doc.length));
    view.dispatch({ selection: { anchor: Math.min(at, view.state.doc.length) }, effects: EditorView.scrollIntoView(Math.min(at, view.state.doc.length), { y: 'center' }) });
    note.textContent = `Line ${line.number}: ${why}`;
    view.focus();
  }
  function tidy() {
    const r = readText(text(part));
    if (r.why) wrong(part, r.why, r.at); else view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: pretty(r.value) } });
  }
  const keep = (e) => { if (changed().length) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', keep);
  const closed = dialog(title, (close) => {
    const use = () => {
      const values = {};
      for (const p of changed()) {
        const r = readText(text(p)), why = r.why || p.problem(r.value);
        if (why) { wrong(p, why, r.why ? r.at : undefined); return; }
        values[p.id] = r.value;
      }
      if (Object.keys(values).length) { try { apply(values); } catch (e) { note.textContent = e.message; return; } }
      close(true);
    };
    return [parts.length > 1 ? pick : null, about, view.dom, note, h('div', { class: 'dialog-foot' },
      h('button', { type: 'button', onclick: tidy, title: 'Lay it out again, a line for each value' }, 'Tidy up'), h('span', { class: 'spacer' }),
      h('button', { type: 'button', onclick: () => { if (leave()) close(false); } }, 'Cancel'),
      h('button', { type: 'button', class: 'primary', onclick: use, title: 'Put it in the editor; Save or Publish then keeps it' }, 'Apply'))].filter(Boolean);
  }, { wide: true, leave });
  function leave() { return !changed().length || confirm('Leave without applying what you changed in the JSON?'); }
  show(part);
  return closed.finally(() => { removeEventListener('beforeunload', keep); view.destroy(); });
}
