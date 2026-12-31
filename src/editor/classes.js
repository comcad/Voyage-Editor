/**
 * The boards of the Jobs and Skills tabs: a class of your own (its jobs from the 1st to the 4th, the questline that makes
 * you each, and the skills each has), and a skill of your own (what it does, its levels, its pictures and sounds, and
 * who has it). What they are and what publishing makes of them is in made.js; the boards are shown by things.js, which
 * hands these what they need of it (`c`).
 */
import { h, toast, dialog, pickFromList, openOnTab, pictureUrl } from './ui.js';
import { api } from './api.js';
import { playButton, musicList, importTrack } from './music.js';
import { loadCanvas } from './picedit.js';
import { makeAnimation, iconsFrom, letterIcon, keepIcons } from './effects.js';
import { framesOf, standing } from './skillview.js';
import { wearsSide } from './wearers.js';
import { CLASS_KINDS, TIER, TYPES, LOOKS, WEAPONS, STATUSES, ELEMENTS, ACTIONS, FIELDS, GAME_JOBS, MOST_LEVELS, jobsOf, tierOf, branchOf, listed, numbered, topOf, endsOf, spread, describe, retype, reachFor, newSkill,
  AMMO, ammoKinds, namedAmmo, isAmmo, POSE_MS, CAST_MS, canCastAgain, HIT_MS, MOVE_AFTER, fieldName, fieldsFor, canReach, needsReach, gameJobName, isMadeJob, classOf, kindOf, isPassive, skillProblems, classProblems } from './made.js';

const HUES = [210, 0, 130, 280, 35, 175, 320, 95];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const problemList = (list) => (list.length ? h('ul', { class: 'problems' }, list.map((p) => h('li', { class: 'bad' }, p))) : h('p', { class: 'muted' }, 'Nothing wrong found.'));
const isPic = (v) => typeof v?._canvas === 'string';
const ask = (label, value, props = {}) => h('label', null, label, h('input', { type: 'text', value, maxLength: 60, ...props }));
/** The levels the game's own classes change jobs at. */
const LEVELS = { 1: 10, 2: 30, 3: 70, 4: 120 };
/** What a new job is called until it is given a name. */
const newJob = (name, tier) => ({ name, level: LEVELS[tier], quests: {} });

// ---------------------------------------------------------------- new ones
/** Makes a class: its name, what it fights as, and its jobs' names. Resolves a record not saved yet. */
export function newClass() {
  const name = h('input', { type: 'text', required: true, maxLength: 40, placeholder: 'Ninja' }), note = h('p', { class: 'error', role: 'alert' });
  const kinds = h('select', null, Object.entries(CLASS_KINDS).map(([k, n]) => h('option', { value: k }, `${n}s`)));
  const names = [1, 2, 3, 4].map((t) => h('input', { type: 'text', maxLength: 40, placeholder: TIER[t], 'aria-label': `The ${TIER[t]}’s name` }));
  return dialog('A new class', (close) => h('form', { class: 'form', onsubmit: async (e) => {
    e.preventDefault();
    try {
      const kind = Number(kinds.value), { id } = await api(`/free/job?from=${kind}`), n = name.value.trim(), at = (i, d) => names[i].value.trim() || d;
      const jobs = { 0: newJob(at(0, n), 1), 10: newJob(at(1, `${n} II`), 2), 11: newJob(at(2, `${n} III`), 3), 12: newJob(at(3, `${n} IV`), 4) };
      if (kind === 2) jobs[0].level = 8;
      const icon = await keepIcons('job', id, { icon: iconsFrom(letterIcon(n, HUES[(id / 100) % HUES.length]), 26, 30).icon }, [-4, 30]);
      close({ id, kind: 'job', tree: { info: icon, jobs }, words: { name: n, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } });
    } catch (err) { note.textContent = err.message; }
  } }, h('label', null, 'Its name', name), h('label', null, 'It fights as', kinds),
  h('p', { class: 'muted' }, 'This says how much HP and MP a level gives, which stat its damage comes from, and which of the game’s gear it can wear. It can’t be changed later: it is part of the class’s number.'),
  h('div', { class: 'form-group' }, h('strong', null, 'Its jobs'), h('p', { class: 'muted' }, 'A Beginner becomes the 1st, then goes on to the rest. More branches can be added on the board.'), names), note,
  h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it'))));
}
/** Makes a skill: its name and what kind it is, for `jobs`. Resolves a record not saved yet. */
export function newSkillRecord(jobs = []) {
  const name = h('input', { type: 'text', required: true, maxLength: 40, placeholder: 'Shadow Slash' }), note = h('p', { class: 'error', role: 'alert' });
  let type = 'attack';
  const cards = h('div', { class: 'type-cards', role: 'radiogroup', 'aria-label': 'What it is' }, Object.entries(TYPES).map(([k, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': k === type, class: k === type ? 'on' : null,
    onclick: (e) => { type = k; for (const b of cards.children) { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-checked', b === e.currentTarget); } } }, h('strong', null, t.name), h('span', null, t.hint))));
  return dialog('A new skill', (close) => h('form', { class: 'form', onsubmit: async (e) => {
    e.preventDefault();
    try {
      const { id } = await api('/free/skill'), n = name.value.trim(), tree = newSkill(type, jobs);
      Object.assign(tree, await keepIcons('skill', id, iconsFrom(letterIcon(n, HUES[id % HUES.length])), [0, 32], n));
      close({ id, kind: 'skill', tree, words: { name: n, desc: '' }, layout: {}, state: { assets: false, draft: false, live: false } });
    } catch (err) { note.textContent = err.message; }
  } }, h('label', null, 'Its name', name), cards, h('p', { class: 'muted' }, 'It starts with 20 levels and an icon of its first letter, all to change on its board.'), note,
  h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it'))), { wide: true });
}
export const keepDraft = (kind, rec) => api(`/c/${kind}/${rec.id}`, { method: 'PUT', body: { tree: rec.tree, words: rec.words, layout: rec.layout } });
/** Changes the jobs one of your skills is given to, and keeps it as its draft. */
export async function changeJobs(id, fn) {
  const s = await api(`/c/skill/${id}`);
  s.tree.info ??= {};
  s.tree.info.jobs = numbered(fn(listed(s.tree.info.jobs).map(Number)));
  await keepDraft('skill', s);
}

// ---------------------------------------------------------------- a class
/** What is known of a class's quests, by number, from what /made gives. */
const questsKnown = (made) => new Map((made?.classes || []).flatMap((x) => x.jobs.flatMap((j) => j.quests.map((q) => [q.id, q]))));
/** The panel of a questline: o = { job() -> { id, name, tier, level, quests }, put(quests), fromName(), known() -> its quests by number, again(), empty (what to say of none), more }. */
export function questline(c, o) {
  async function newQuest() {
    const j = o.job(), npc = { gives: 0, takes: 0 }, name = h('input', { type: 'text', required: true, maxLength: 80, value: `${j.quests.length ? `The Way of the ${j.name || TIER[j.tier]}, part ${j.quests.length + 1}` : `The Way of the ${j.name || TIER[j.tier]}`}` }), note = h('p', { class: 'error', role: 'alert' });
    const who = (key, label) => { const b = h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Which NPC?', async (q) => (await api(`/c/npc?q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' }))); if (r) { npc[key] = r.id; b.textContent = `${r.id} ${r.label}`; } } }, 'Pick...'); return h('div', { class: 'npc-row' }, h('strong', null, label), b); };
    const made = await dialog(`A quest to become ${j.name || TIER[j.tier]}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      if (!npc.gives) { note.textContent = 'Pick the NPC that gives it.'; return; }
      try {
        const { id } = await api('/free/quest');
        const tree = { QuestInfo: { name: name.value.trim(), area: 10, 0: `Someone can teach you the way of the ${j.name || TIER[j.tier]}.`, 1: `Do what is asked of you to become a ${j.name || TIER[j.tier]}.`, 2: `Done.` }, Check: { 0: { npc: npc.gives, lvmin: j.level }, 1: { npc: npc.takes || npc.gives } }, Act: { 0: {}, 1: { exp: 0 } },
          Say: { 0: { 0: `So you want to become a #b${j.name || TIER[j.tier]}#k? Show me what you can do.` }, 1: { 0: 'Well done.' } } };
        await keepDraft('quest', { id, tree, words: {}, layout: {} });
        close(id);
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'Its name', name), who('gives', 'Given by'), who('takes', 'Handed in to'), h('p', { class: 'muted' }, 'Leave the second as it is for the same NPC. What it asks for, says and gives is on its own board, which opens from here. Who can start it (the job before, the level, the quest before it) is put in for you.'), note,
    h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it'))));
    if (!made) return;
    o.put([...o.job().quests, made]);
    if (await c.save()) { await c.reloadMade(); c.showBoard(); c.side(); toast('Made. Open it to say what it asks for.'); }
  }
  async function takeQuest() {
    const r = await pickFromList('Which quest?', async (q) => (await api(`/c/quest?q=${encodeURIComponent(q)}`)).filter((x) => !x.line && (x.live || x.draft)).map((x) => ({ id: x.id, label: x.name || '(no name)' })), 'one of your own quests');
    if (!r) return;
    o.put([...o.job().quests, r.id]);
    if (await c.save()) { await c.reloadMade(); c.showBoard(); c.side(); }
  }
  function panel() {
    const j = o.job(), list = j.quests, set = (l) => { o.put(l); o.again(); };
    const move = (i, by) => { const l = [...list]; [l[i], l[i + by]] = [l[i + by], l[i]]; set(l); };
    return [h('h3', null, `The questline to ${j.name || TIER[j.tier]}`), h('p', { class: 'muted' }, `Each quest opens once the one before is done. Finishing the last makes a ${o.fromName()} of level ${j.level} or more a ${j.name || TIER[j.tier]}.${o.more ? ` ${o.more}` : ''}`),
      list.length ? h('div', { class: 'line-list' }, list.map((q, i) => { const k = o.known().get(q); return h('div', { class: 'line-row' }, h('span', { class: 'line-n' }, i + 1), h('div', null, h('strong', null, k?.name || `Quest ${q}`), h('span', { class: 'muted' }, `  ${q}${k && !k.here ? ', not here' : ''}`), k?.live ? h('span', { class: 'chip on' }, 'published') : null),
        h('div', { class: 'line-buttons' }, h('button', { type: 'button', class: 'primary', onclick: () => c.openHere('quest', q) }, 'Open'), h('button', { type: 'button', disabled: i === 0, 'aria-label': 'Earlier', title: 'Earlier', onclick: () => move(i, -1) }, '↑'), h('button', { type: 'button', disabled: i === list.length - 1, 'aria-label': 'Later', title: 'Later', onclick: () => move(i, 1) }, '↓'),
          h('button', { type: 'button', class: 'quiet danger', title: 'Take it out of the questline', 'aria-label': `Take quest ${q} out`, onclick: () => { if (confirm('Take it out of the questline? The quest itself is kept, on the Quests tab. It stops being published with this.')) set(list.filter((x) => x !== q)); } }, '×'))); })) : h('p', null, o.empty),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: list.length ? null : 'primary', onclick: () => newQuest() }, 'Add a quest...'), h('button', { type: 'button', onclick: () => takeQuest() }, 'One of my quests...'))];
  }
  return { panel };
}
export function jobSpec(c) {
  const { rec } = c, t = rec.tree;
  t.info ??= {}; t.jobs ??= {};
  const jobs = () => jobsOf(rec.id, t), at = (off) => t.jobs[off], jobName = (j) => j.name || TIER[j.tier];
  const known = () => questsKnown(c.made()), skillsOf = (job) => (c.made()?.skills || []).filter((s) => s.jobs.includes(job));
  const problems = () => classProblems(rec, known());
  const types = {
    class: { label: 'Class', color: '#2a78d6', outs: () => [{ name: 'next', label: 'from a Beginner', kind: 'x' }], body: () => [isPic(t.info.icon) ? h('img', { alt: '', class: 'nb-icon', src: c.picSrc(t.info.icon) }) : null, h('span', null, rec.words?.name || '(no name)'), h('span', { class: 'muted' }, `fights as a ${CLASS_KINDS[kindOf(rec.id)].toLowerCase()}`)] },
    line: { label: 'Questline', color: '#d97706', ins: [{ name: 'in', accepts: ['x'] }], outs: () => [{ name: 'next', label: 'makes you', kind: 'x' }],
      body: (n) => { const list = listed(at(n.data.off)?.quests); return list.length ? h('ol', { class: 'nb-list' }, list.map((q) => h('li', null, known().get(q)?.name || `Quest ${q}`))) : h('span', { class: 'bad-text' }, 'no quests yet'); } },
    job: { label: 'Job', color: '#7a5af5', deletable: true, ins: [{ name: 'in', accepts: ['x'] }], outs: (n) => [{ name: 'skills', label: 'skills', kind: 'x' }, ...(tierOf(n.data.off) < 4 ? [{ name: 'next', label: 'goes on to', kind: 'x' }] : [])],
      body: (n) => h('span', null, `${TIER[tierOf(n.data.off)]}, from level ${at(n.data.off)?.level}`) },
    skills: { label: 'Skills', color: '#16a34a', ins: [{ name: 'in', accepts: ['x'] }], body: (n) => { const list = skillsOf(rec.id + n.data.off); return list.length ? h('ul', { class: 'nb-list' }, list.map((s) => h('li', null, s.name || `Skill ${s.id}`))) : h('span', { class: 'muted' }, 'none yet'); } },
  };
  function build() {
    const nodes = [{ id: 'class', type: 'class', title: String(rec.id) }], wires = [], all = jobs();
    for (const j of all) {
      const data = { off: j.off };
      nodes.push({ id: `line:${j.off}`, type: 'line', data }, { id: `job:${j.off}`, type: 'job', title: `${j.id}  ${jobName(j)}`, data }, { id: `skills:${j.off}`, type: 'skills', data });
      const before = all.find((x) => x.id === j.from);
      if (j.off === 0) wires.push({ from: ['class', 'next'], to: ['line:0', 'in'], fixed: true });
      else if (before) wires.push({ from: [`job:${before.off}`, 'next'], to: [`line:${j.off}`, 'in'], fixed: true });
      wires.push({ from: [`line:${j.off}`, 'next'], to: [`job:${j.off}`, 'in'], fixed: true }, { from: [`job:${j.off}`, 'skills'], to: [`skills:${j.off}`, 'in'], fixed: true });
    }
    return { nodes, wires };
  }
  /** A row for each branch; along it, each job's questline, then the job, then its skills (under the next questline). */
  function defaults() {
    const out = { class: [0, 0] }, rows = [...new Set(jobs().map((j) => j.branch))].filter(Boolean);
    for (const j of jobs()) { const x = 270 + (j.tier - 1) * 540, y = Math.max(0, rows.indexOf(j.branch)) * 340; out[`line:${j.off}`] = [x, y]; out[`job:${j.off}`] = [x + 270, y]; out[`skills:${j.off}`] = [x + 540, y + 150]; }
    return out;
  }
  const again = () => { c.touch(); c.showBoard(); c.side(); };
  function addJob(off) { t.jobs[off] = newJob(`${rec.words?.name || 'Job'} ${['', 'I', 'II', 'III', 'IV'][tierOf(off)]}${branchOf(off) > 1 ? ` (${branchOf(off)})` : ''}`, tierOf(off)); return `job:${off}`; }
  const freeBranch = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => b * 10).find((o) => !t.jobs[o]);
  const nextOf = (off) => (off === 0 ? null : tierOf(off) < 4 && !t.jobs[off + 1] ? off + 1 : null);
  const lineOf = (off) => questline(c, { job: () => jobs().find((x) => x.off === off), put: (l) => { at(off).quests = numbered(l); }, fromName: () => { const f = jobs().find((x) => x.off === off).from; return f ? gameOrMade(f) : 'Beginner'; }, known, again, empty: 'It has no quests yet, so nobody can become one.' });
  const gameOrMade = (id) => jobs().find((x) => x.id === id)?.name || gameJobName(id) || `job ${id}`;
  function skillsPanel(off) {
    const job = rec.id + off, list = skillsOf(job), j = jobs().find((x) => x.off === off);
    const give = async (id, fn) => { try { await changeJobs(id, fn); await c.reloadMade(); c.showBoard(); c.side(); } catch (e) { toast(e.message, true); } };
    return [h('h3', null, `${jobName(j)}’s skills`), h('p', { class: 'muted' }, 'A player gets 3 skill points a level to put in them. Everyone also keeps the Beginner’s skills.'),
      list.length ? h('div', { class: 'line-list' }, list.map((s) => h('div', { class: 'line-row' }, h('div', null, h('strong', null, s.name || `Skill ${s.id}`), h('span', { class: 'muted' }, `  ${TYPES[s.type]?.name || '?'}, ${plural(s.max, 'level')}`), s.live ? h('span', { class: 'chip on' }, 'published') : h('span', { class: 'chip' }, 'draft')),
        h('div', { class: 'line-buttons' }, h('button', { type: 'button', class: 'primary', onclick: () => openOnTab('skill', s.id) }, 'Open'), h('button', { type: 'button', class: 'quiet danger', title: 'This job no longer has it', 'aria-label': `Take ${s.name} off`, onclick: () => give(s.id, (l) => l.filter((x) => x !== job)) }, '×'))))) : h('p', null, 'None yet.'),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: list.length ? null : 'primary', onclick: async () => { const s = await newSkillRecord([job]); if (!s) return; try { await keepDraft('skill', s); await c.reloadMade(); openOnTab('skill', s.id); } catch (e) { toast(e.message, true); } } }, 'A new skill...'),
        h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Which of your skills?', async (q) => (c.made()?.skills || []).filter((s) => !s.jobs.includes(job) && (!q || `${s.id} ${s.name}`.toLowerCase().includes(q.toLowerCase()))).map((s) => ({ id: s.id, label: `${s.name}  (${TYPES[s.type]?.name || '?'})` }))); if (r) give(r.id, (l) => [...l, job]); } }, 'One of my skills...'))];
  }
  const add = (off) => { const id = addJob(off); again(); c.select(id); };
  return {
    types, build, defaults,
    addable: [{ type: 'branch', label: 'Another 2nd job (a branch)' }, { type: 'next', label: 'The next job of a branch' }],
    add(type) {
      const off = type === 'branch' ? freeBranch() : jobs().map((j) => nextOf(j.off)).find((o) => o !== null);
      if (!off) { toast(type === 'branch' ? 'It has nine branches, which is all there is room for.' : 'Every branch goes up to its 4th job.', true); return null; }
      return addJob(off);
    },
    connect: () => false, disconnect: () => false,
    remove(id) {
      const off = Number(id.slice(4)), gone = jobs().filter((j) => (off === 0 ? true : branchOf(j.off) === branchOf(off) && j.off >= off));
      if (off === 0) { toast('A class keeps its 1st job. Throw the class away from More instead.', true); return false; }
      if (!confirm(`Take off ${gone.map((j) => jobName(j)).join(', ')}? Players who are one now keep the number but have nothing to go with it. Their quests are kept, on the Quests tab.`)) return false;
      for (const j of gone) delete t.jobs[j.off];
      return true;
    },
    inspect(id) {
      const [what, o] = String(id || 'class').split(':'), off = Number(o), j = jobs().find((x) => x.off === off);
      if (what === 'line' && j) return lineOf(off).panel();
      if (what === 'skills' && j) return skillsPanel(off);
      if (what === 'job' && j) {
        const next = off === 0 ? null : nextOf(off);
        return [h('h3', null, `${TIER[j.tier]}  (${j.id})`), h('label', { class: 'word' }, 'Its name', h('input', { type: 'text', maxLength: 40, value: j.name, oninput: (e) => { at(off).name = e.target.value; c.touch(); } })),
          h('label', { class: 'field' }, h('span', null, 'From level'), h('input', { type: 'number', min: 1, max: 200, value: j.level, onchange: (e) => { at(off).level = Math.max(1, Math.min(200, Number(e.target.value) || 1)); again(); } })),
          h('p', { class: 'muted' }, off === 0 ? 'A Beginner becomes one by finishing its questline.' : `A ${gameOrMade(j.from)} becomes one by finishing its questline.`),
          h('div', { class: 'side-buttons' }, off === 0 ? h('button', { type: 'button', onclick: () => add(freeBranch()) }, 'Add a branch (another 2nd job)') : null, next ? h('button', { type: 'button', onclick: () => add(next) }, `Add its ${TIER[tierOf(next)]}`) : null),
          h('p', { class: 'muted' }, `To try it without the quests, a GM types !job ${j.id} in the game.`)];
      }
      return [h('h3', null, 'The class'), c.wordsPanel(), h('h4', null, 'Its icon'), h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, isPic(t.info.icon) ? h('img', { alt: '', src: c.picSrc(t.info.icon) }) : 'none'),
        h('div', { class: 'pic-buttons' }, h('button', { type: 'button', onclick: async () => { const p = await c.pickPicture(); if (!p) return; try { c.dropEdit(t.info.icon); Object.assign(t.info, await keepIcons('job', rec.id, { icon: iconsFrom(await loadCanvas(pictureUrl('job', p.name, p.at)), 26, 30).icon }, [-4, 30])); again(); } catch (e) { toast(e.message, true); } } }, 'Use a picture...'), isPic(t.info.icon) ? h('button', { type: 'button', onclick: () => c.paintDialog(t.info.icon) }, 'Paint...') : null)),
        h('p', { class: 'muted' }, 'It shows at the top of the skill window.'), wearsSide(rec, c.touch), h('h4', null, 'Check'), problemList(problems()),
        h('p', { class: 'muted' }, 'Read along the board: a Beginner does a questline and becomes a job, with skills of its own, then goes on to the next. Pick a box to change it. Publish puts the class in the game with its quests.')];
    },
    problems,
  };
}

// ---------------------------------------------------------------- what its board and that of a game skill share
/** Picks one of the game's skills that has what is wanted: { id, looks, sounds }. */
export async function pickGameSkill(title) {
  const r = await pickFromList(title, async (q) => (await api(`/game-skills?q=${encodeURIComponent(q)}`)).map((s) => ({ id: s.id, label: `${s.name}${s.book ? `  (${s.book})` : ''}` })));
  return r ? { id: r.id, ...(await api(`/game-skills/${r.id}`)) } : null;
}
const poseLengths = new Map();
let body = null;
/** How long one of the character's motions takes with a weapon of normal speed, in ms; 0 when it isn't known. */
async function poseLength(action) {
  if (!poseLengths.has(action)) {
    body ??= fetch('/assets/Character/00002000.img.json').then((r) => (r.ok ? r.json() : {}), () => ({}));
    const list = (await body)[action] || {};
    poseLengths.set(action, Object.entries(list).reduce((n, [k, f]) => n + (/^\d+$/.test(k) ? Math.abs(Number(f?.delay ?? 150)) : 0), 0));
  }
  return poseLengths.get(action);
}
/** When one of the character's motions strikes, in ms at normal speed: after the frames that wait (a delay below 0), or as its last begins. */
async function strikeTime(action) {
  if (!(await poseLength(action))) return 0;
  const fr = Object.entries((await body)[action]).filter(([k]) => /^\d+$/.test(k)).sort((a, b) => a[0] - b[0]).map(([, f]) => f), ms = (f) => Number(f?.delay ?? 150);
  return fr.some((f) => f?.action) ? fr.reduce((n, f) => n + (ms(f) < 0 ? -ms(f) : 0), 0) : fr.slice(0, -1).reduce((n, f) => n + Math.abs(ms(f)), 0);
}
/** When a skill hits after it is cast: when its motion strikes, or a time of yours (`t`.hitTime); `flies`: it is a shot, that leaves then. */
export function hitsAfter(t, action, again, flies = false) {
  const label = flies ? 'It flies after (seconds)' : 'Hits after (seconds)', hint = h('p', { class: 'muted' }, ' '), lasts = framesOf(t.effect).reduce((n, f) => n + (Number(f.delay) || 100), 0);
  const says = `${lasts ? `Its pictures on you last ${(lasts / 1000).toFixed(1)} s. ` : ''}Empty leaves it to the motion; 0 is at once.`;
  if (action) strikeTime(action).then((ms) => { hint.textContent = `${ms ? `By itself this motion ${flies ? 'lets go' : 'strikes'} after about ${(ms / 1000).toFixed(1)} s, sooner with a fast weapon. ` : ''}${says}`; }); else hint.textContent = says;
  return [h('label', { class: 'field', title: 'Counted from the moment it is cast' }, h('span', null, label), h('input', { type: 'number', min: 0, max: HIT_MS / 1000, step: 0.1, placeholder: 'as its motion', 'aria-label': label, value: t.hitTime === undefined ? '' : t.hitTime / 1000,
    onchange: (e) => { const v = Number(e.target.value); if (e.target.value !== '' && v >= 0) t.hitTime = Math.min(HIT_MS, Math.round(v * 1000)); else delete t.hitTime; again(); } })), hint];
}
/** How long the character stands still for a skill: as long as its motion takes, or a time of yours (`t`.poseTime) the motion is fitted to. */
export function standStill(t, action, again) {
  const hint = h('p', { class: 'muted' }, ' '), box = h('input', { type: 'number', min: 0.1, max: 10, step: 0.1, placeholder: 'as its motion', 'aria-label': 'Stands still for, in seconds', value: t.poseTime ? t.poseTime / 1000 : '',
    onchange: (e) => { const v = Number(e.target.value); if (v > 0) t.poseTime = Math.max(POSE_MS[0], Math.min(POSE_MS[1], Math.round(v * 1000))); else delete t.poseTime; again(); } });
  const says = 'The motion goes faster or slower to fit. Its pictures, and when it hits, stay as they are, so with a short time you can walk on while it plays out.';
  if (action) poseLength(action).then((ms) => { hint.textContent = `${ms ? `By itself this motion takes about ${(ms / 1000).toFixed(1)} s. ` : ''}Empty leaves it as it is. ${says}`; });
  else hint.textContent = `Empty leaves it as it is: as long as a swing of the weapon. ${says}`;
  return [h('label', { class: 'field', title: 'Nothing else can be done until this is over' }, h('span', null, 'Stands still for (seconds)'), box), hint,
    h('label', { class: 'check', title: 'Walking or jumping away ends the motion early. The skill still does all it does.' }, h('input', { type: 'checkbox', checked: !!t.moveAfter, onchange: (e) => { if (e.target.checked) t.moveAfter = 'hit'; else delete t.moveAfter; again(); } }), 'Can move before the motion is over'),
    t.moveAfter ? [h('label', { class: 'field' }, h('span', null, 'From when'), h('select', { onchange: (e) => { t.moveAfter = e.target.value; again(); } }, Object.entries(MOVE_AFTER).map(([v, name]) => h('option', { value: v, selected: v === t.moveAfter }, name)))), h('p', { class: 'muted' }, 'Other attacks and skills still wait until the motion would have been over.')] : null];
}
/** How soon the same skill can be cast again: once its motion is over, or a time of yours (`t`.castAgain, ms). */
export function castAgain(t, again) {
  const label = 'Can cast again after (ms)';
  return [h('label', { class: 'field', title: 'Counted from the moment it is cast. 1000 ms is one second.' }, h('span', null, label), h('input', { type: 'number', min: CAST_MS[0], max: CAST_MS[1], step: 10, placeholder: 'once its motion ends', 'aria-label': label, value: t.castAgain || '',
    onchange: (e) => { const v = Math.trunc(Number(e.target.value)); if (v > 0) t.castAgain = Math.max(CAST_MS[0], Math.min(CAST_MS[1], v)); else delete t.castAgain; again(); } })),
    h('p', { class: 'muted' }, 'How long a player waits before the same skill goes again. Holding its key keeps casting it. Shorter than the motion, the next cast cuts it off. Longer, they can move and use other skills meanwhile. Empty: once the motion is over.')];
}
/** What a skill sounds like (`t`.own.sound), used or hitting. */
export function soundRow(t, again, which, label) {
  const s = t.own?.sound?.[which], set = (v) => { const own = (t.own ??= {}); own.sound = { ...own.sound }; if (v) own.sound[which] = v; else delete own.sound[which]; if (!Object.keys(own.sound).length) delete own.sound; if (!Object.keys(own).length) delete t.own; again(); };
  const file = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { set(`BgmCustom/${await importTrack(f)}`); } catch (err) { toast(`${f.name} was not brought in: ${err.message}.`, true); } } });
  return h('div', { class: 'sound-row' }, h('strong', null, label), h('span', { class: 'muted' }, s ? s.replace(/^BgmCustom\//, 'yours: ').replace(/^Skill\/0*(\d+)\/(.*)$/, 'game skill $1, $2') : 'none'), s ? playButton(() => s) : null, file,
    h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { try { const g = await pickGameSkill('The sound of which skill?'); if (!g) return; const want = which === 'use' ? 'Use' : 'Hit', have = g.sounds.includes(want) ? want : g.sounds[0]; if (!have) { toast(`${g.name} has no sound.`, true); return; } set(`Skill/${String(g.id).padStart(7, '0')}/${have}`); } catch (e) { toast(e.message, true); } } }, 'From a game skill...'),
      h('button', { type: 'button', onclick: () => file.click() }, 'An MP3...'), h('button', { type: 'button', onclick: async () => { const m = await musicList(), r = await pickFromList('Which of yours?', async (q) => m.tracks.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())).map((x) => ({ id: '', name: x.name, label: x.name })), 'its name'); if (r) set(`${m.own}/${r.name}`); } }, 'One brought in before...'), s ? h('button', { type: 'button', class: 'quiet danger', onclick: () => set(null) }, 'None') : null));
}


// ---------------------------------------------------------------- a skill
export function skillSpec(c) {
  const { rec } = c, t = rec.tree;
  t.info ??= {}; t.own ??= { type: 'attack' }; t.level ??= {};
  const own = t.own, type = () => (TYPES[own.type] ? own.type : 'attack'), again = () => { c.touch(); c.showBoard(); c.side(); };
  const jobs = () => listed(t.info.jobs).map(Number), known = () => new Map((c.made()?.classes || []).flatMap((x) => x.jobs.map((j) => [j.id, `${j.name || TIER[j.tier]} (${x.name})`])));
  const jobName = (id) => known().get(id) || gameJobName(id) || `Job ${id}, not here`;
  const looks = () => TYPES[type()].looks, folder = () => rec.words?.name?.trim() || `Skill ${rec.id}`;
  const mine = () => (c.made()?.skills || []).filter((s) => s.id !== rec.id);
  const types = {
    skill: { label: 'Skill', color: '#2a78d6', outs: () => ['icon', 'how', 'levels', 'looks', 'sounds', 'jobs'].filter((k) => k !== 'looks' || looks().length).map((k) => ({ name: k, label: k === 'how' ? 'how it works' : k === 'jobs' ? 'who has it' : k, kind: 'x' })), body: () => [h('span', null, rec.words?.name || '(no name)'), h('span', { class: 'muted' }, TYPES[type()].name)] },
    icon: { label: 'Icon', color: '#d97706', ins: [{ name: 'in', accepts: ['x'] }], body: () => (isPic(t.icon) ? h('img', { alt: '', class: 'nb-icon', src: c.picSrc(t.icon) }) : h('span', { class: 'bad-text' }, 'none')) },
    how: { label: 'How it works', color: '#7a5af5', ins: [{ name: 'in', accepts: ['x'] }], body: () => h('span', null, [TYPES[type()].name, TYPES[type()].shapes?.[own.shape || '']?.[0], own.status ? STATUSES[own.status] : null].filter(Boolean).join(', ')) },
    levels: { label: 'Levels', color: '#dc2626', ins: [{ name: 'in', accepts: ['x'] }], body: () => { const n = topOf(t); return n ? [h('span', null, plural(n, 'level')), h('span', { class: 'nb-text' }, `${n}: ${describe(t, n)}`)] : h('span', { class: 'bad-text' }, 'none'); } },
    looks: { label: 'Looks', color: '#0891b2', ins: [{ name: 'in', accepts: ['x'] }], outs: () => looks().map((k) => ({ name: k, label: LOOKS[k][0].toLowerCase(), kind: 'x' })), body: () => h('span', { class: 'muted' }, 'what is seen when it is used') },
    slot: { label: 'Animation', color: '#0e7490', ins: [{ name: 'in', accepts: ['x'] }], body: (n) => (framesOf(t[n.data.slot]).length ? c.thumbs(t, n.data.slot, 'skill', 6) : h('span', { class: 'muted' }, 'nothing yet')) },
    sounds: { label: 'Sounds', color: '#db2777', ins: [{ name: 'in', accepts: ['x'] }], body: () => { const s = Object.keys(own.sound || {}); return h('span', { class: s.length ? null : 'muted' }, s.length ? s.map((k) => (k === 'use' ? 'using it' : 'hitting')).join(', ') : 'none'); } },
    jobs: { label: 'Who has it', color: '#16a34a', ins: [{ name: 'in', accepts: ['x'] }], body: () => (jobs().length ? h('ul', { class: 'nb-list' }, jobs().slice(0, 6).map((j) => h('li', null, jobName(j)))) : h('span', { class: 'bad-text' }, 'no job yet')) },
  };
  function build() {
    const parts = types.skill.outs().map((o) => o.name), nodes = [{ id: 'skill', type: 'skill', title: String(rec.id) }, ...parts.map((k) => ({ id: k, type: k }))], wires = parts.map((k) => ({ from: ['skill', k], to: [k, 'in'], fixed: true }));
    for (const k of looks()) { nodes.push({ id: `pose:${k}`, type: 'slot', title: LOOKS[k][0], data: { slot: k } }); wires.push({ from: ['looks', k], to: [`pose:${k}`, 'in'], fixed: true }); }
    return { nodes, wires };
  }
  const defaults = () => ({ skill: [0, 120], icon: [280, 0], how: [280, 120], levels: [280, 230], looks: [280, 380], sounds: [280, 560], jobs: [280, 670], ...Object.fromEntries(looks().map((k, i) => [`pose:${k}`, [560, 260 + i * 130]])) });
  const select = (options, value, fn) => h('select', { onchange: (e) => fn(e.target.value) }, options.map(([v, name]) => h('option', { value: v, selected: String(v) === String(value ?? '') }, name)));
  const check = (label, on, fn, title) => h('label', { class: 'check', title: title || null }, h('input', { type: 'checkbox', checked: !!on, onchange: (e) => { fn(e.target.checked); again(); } }), label);
  const flag = (k) => (on) => { if (on) own[k] = 1; else delete own[k]; };

  /** What it uses up: nothing, what the weapon shoots (a shot), or stars, bullets and arrows whatever the weapon. */
  const itemNames = new Map();
  function ammoPart(ty) {
    const kinds = ammoKinds(own), named = namedAmmo(own), way = own.uses !== undefined ? 'mine' : ty === 'shot' && !own.noAmmo ? 'weapon' : '';
    const set = (v) => {
      for (const k of ['uses', 'ammo', 'takes', 'throws', 'noAmmo']) delete own[k];
      if (v === 'mine') { own.uses = 'star'; own.throws = 1; } else if (v === 'weapon') delete own.weapon; else if (ty === 'shot') own.noAmmo = 1;
      again();
    };
    const only = (l) => { if (l.length) own.ammo = numbered(l); else delete own.ammo; again(); };
    const nameOf = (id) => { const el = h('strong', null, itemNames.get(id) || `Item ${id}`); if (!itemNames.has(id)) api(`/c/item?q=${id}`).then((l) => { const n = l.find((x) => x.id === id)?.name; if (n) { itemNames.set(id, n); el.textContent = n; } }, () => {}); return el; };
    const find = async (q) => (await Promise.all(kinds.flatMap((k) => AMMO[k][2]).map((p) => api(`/c/item?q=${p}`)))).flat().filter((x) => isAmmo(x.id, kinds) && !named.includes(x.id) && (!q || `${x.id} ${x.name}`.toLowerCase().includes(q.toLowerCase()))).map((x) => ({ id: x.id, label: x.name || '(no name)' }));
    return [h('label', { class: 'field' }, h('span', null, 'It uses up'), select([['', 'nothing'], ...(ty === 'shot' ? [['weapon', 'what the weapon shoots']] : []), ['mine', 'stars, bullets or arrows']], way, set)),
      way === 'weapon' ? h('p', { class: 'muted' }, 'One for each hit, and only with a bow, a crossbow, a claw or a gun in hand.') : null,
      way !== 'mine' ? null : [h('div', { class: 'check-grid' }, Object.entries(AMMO).map(([k, [name]]) => check(name, kinds.includes(k), (on) => { const l = Object.keys(AMMO).filter((x) => (x === k ? on : kinds.includes(x))); own.uses = l.join(','); const keep = named.filter((n) => isAmmo(n, l)); if (keep.length) own.ammo = numbered(keep); else delete own.ammo; }))),
        h('p', { class: 'muted' }, named.length ? 'Only these. The first of them in the player’s Use tab is taken:' : 'Any of those the player’s level allows, the first in their Use tab. Pick some to allow only those.'),
        named.length ? h('div', { class: 'line-list' }, named.map((n) => h('div', { class: 'line-row' }, h('div', null, nameOf(n), h('span', { class: 'muted' }, `  ${n}`)), h('div', { class: 'line-buttons' }, h('button', { type: 'button', class: 'quiet danger', 'aria-label': `Don’t allow ${itemNames.get(n) || n}`, onclick: () => only(named.filter((x) => x !== n)) }, '×'))))) : null,
        kinds.length ? h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Which can it use?', find); if (r) { itemNames.set(r.id, r.label); only([...named, r.id]); } } }, named.length ? 'Allow another...' : 'Allow only some...') : null,
        h('label', { class: 'field' }, h('span', null, 'How many each time'), h('input', { type: 'number', min: 1, max: 200, value: own.takes || 1, onchange: (e) => { const v = Math.max(1, Math.min(200, Math.trunc(Number(e.target.value)) || 1)); if (v > 1) own.takes = v; else delete own.takes; again(); } })),
        check('The item is seen flying out', own.throws, (on) => { if (on) own.throws = 1; else delete own.throws; }, 'Unticked, it is used up but only the skill’s own pictures are seen')]];
  }

  function howPanel() {
    const ty = type(), shapes = TYPES[ty].shapes, weapons = new Set(String(own.weapon || '').split(',').filter(Boolean)), hits = ['attack', 'shot', 'magic'].includes(ty), acts = Object.entries(ACTIONS), act = t.action?.[0];
    return [h('h3', null, 'How it works'), h('label', { class: 'field' }, h('span', null, 'It is a'), select(Object.entries(TYPES).map(([k, x]) => [k, x.name]), ty, (v) => { retype(t, v); again(); })), h('p', { class: 'muted' }, TYPES[ty].hint),
      shapes ? [h('label', { class: 'field' }, h('span', null, 'It hits'), select(Object.entries(shapes).map(([k, x]) => [k, x[0]]), own.shape, (v) => {
        if (v) own.shape = v; else delete own.shape;
        if (needsReach(ty, v) && !t.level[1]?.lt) { t.level = spread({ ...endsOf(t), ...reachFor(ty) }, topOf(t)); }
        const n = topOf(t);
        if (v && t.level[n].mobCount < 2) for (let i = 1; i <= n; i++) t.level[i].mobCount = 6;
        again();
      })), h('p', { class: 'muted' }, shapes[own.shape || '']?.[1])] : null,
      ty !== 'passive' ? h('label', { class: 'field' }, h('span', null, 'The character'), select([...(TYPES[ty].action ? [] : [['', 'as it is']]), ...acts, ...(act && !ACTIONS[act] ? [[act, act]] : [])], act, (v) => { if (v) t.action = { 0: v }; else delete t.action; again(); })) : null,
      ty !== 'passive' && act ? standStill(t, act, again) : null,
      canCastAgain(ty) ? castAgain(t, again) : null,
      hits ? hitsAfter(t, act, again, ty === 'shot' || (ty === 'magic' && !!t.ball)) : null,
      hits ? [h('label', { class: 'field' }, h('span', null, 'Its element'), select(Object.entries(ELEMENTS), t.elemAttr, (v) => { if (v) t.elemAttr = v; else delete t.elemAttr; again(); })),
        h('label', { class: 'field' }, h('span', null, 'It also'), select(Object.entries(STATUSES).map(([k, n]) => [k, k ? n.toLowerCase() : 'does nothing else']), own.status, (v) => {
          if (v) { own.status = v; const n = topOf(t); for (let i = 1; i <= n; i++) { const l = t.level[i]; l.prop ??= Math.round(30 + (50 * i) / n); l.time ??= 3; if (v === 'slow') l.slow ??= 30; } } else delete own.status;
          again();
        })), own.status ? h('p', { class: 'muted' }, 'How often and for how long is on Levels. Bosses shrug it off, as they do the game’s.') : null] : null,
      hits ? ammoPart(ty) : null,
      ty === 'shot' && (t.ball || own.throws) && own.shape !== 'rain' ? check('One flies for each hit', own.each, (on) => { if (on) own.each = 1; else delete own.each; }, 'Unticked, one flies and does all its hits. Ticked, as many fly as it has hits on each') : null,
      ty === 'magic' ? check('It can be used in the air', own.air, flag('air')) : null,
      ty === 'heal' ? check('It also cures (poison, curse, darkness...)', own.cure, flag('cure')) : null,
      ty === 'buff' ? check('It reaches the party around you', topOf(t) && t.level[1].lt, (on) => { const n = topOf(t); if (on) t.level = spread({ ...endsOf(t), ...reachFor(ty) }, n); else for (let i = 1; i <= n; i++) { delete t.level[i].lt; delete t.level[i].rb; } }) : null,
      hits || ty === 'passive' || ty === 'buff' ? h('details', { class: 'group', open: weapons.size > 0 }, h('summary', null, h('span', { class: 'group-name' }, 'Weapons'), h('span', { class: 'muted' }, weapons.size ? plural(weapons.size, 'kind') : 'any')),
        h('div', { class: 'check-grid' }, Object.entries(WEAPONS).filter(([k]) => ty !== 'shot' || own.noAmmo || own.uses || ['45', '46', '47', '49'].includes(k)).map(([k, n]) => check(n, weapons.has(k), (on) => { if (on) weapons.add(k); else weapons.delete(k); const l = [...weapons].sort(); if (l.length) own.weapon = l.join(','); else delete own.weapon; }))), h('p', { class: 'muted' }, 'None ticked: it works with any.')) : null];
  }

  function levelsPanel() {
    const n = topOf(t), ends = endsOf(t), fields = fieldsFor(type()), has = fields.filter((k) => k in ends), left = fields.filter((k) => !(k in ends)), reach = canReach(type());
    const redo = (changed, count = n) => { t.level = spread({ ...endsOf(t), ...changed }, count); again(); };
    const num = (value, fn, label) => h('input', { type: 'number', step: 1, value, 'aria-label': label, onchange: (e) => { const v = Math.trunc(Number(e.target.value)); if (e.target.value !== '' && Number.isFinite(v)) fn(v); else e.target.value = value; } });
    const boxRow = (label, key, i, sign) => { const [a, b] = ends[key]; const put = (which) => (v) => { const x = [[...a], [...b]]; x[which][i] = v * sign; redo({ [key]: x }); }; return h('tr', null, h('th', null, label), h('td', null, num(a[i] * sign, put(0), `${label}, at level 1`)), h('td', null, num(b[i] * sign, put(1), `${label}, at level ${n}`)), h('td')); };
    return [h('h3', null, 'Levels'), h('label', { class: 'field' }, h('span', null, 'How many'), num(n, (v) => redo({}, Math.max(1, Math.min(MOST_LEVELS, v))), 'How many levels')),
      h('p', { class: 'muted' }, 'Say what each value is at level 1 and at the highest: the levels between go evenly from one to the other.'),
      h('table', { class: 'level-ends' }, h('thead', null, h('tr', null, h('th'), h('th', null, 'Level 1'), h('th', null, `Level ${n}`), h('th'))), h('tbody', null, has.map((k) => h('tr', { title: FIELDS[k][2] || null }, h('th', null, fieldName(type(), k)), h('td', null, num(ends[k][0], (v) => redo({ [k]: [v, ends[k][1]] }), `${fieldName(type(), k)}, at level 1`)), h('td', null, num(ends[k][1], (v) => redo({ [k]: [ends[k][0], v] }), `${fieldName(type(), k)}, at level ${n}`)),
        h('td', null, h('button', { type: 'button', class: 'quiet', 'aria-label': `Take ${fieldName(type(), k)} off`, title: 'Take it off', onclick: () => { for (let i = 1; i <= n; i++) delete t.level[i][k]; again(); } }, '×')))),
      reach && ends.lt && ends.rb ? [h('tr', null, h('th', { colSpan: 4, class: 'part' }, 'Its reach, in pixels from your feet')), boxRow('In front', 'lt', 0, -1), boxRow('Up', 'lt', 1, -1), boxRow('Behind', 'rb', 0, 1), boxRow('Down', 'rb', 1, 1)] : null)),
      h('div', { class: 'side-buttons' }, left.length ? h('select', { class: 'adder', 'aria-label': 'Add a value', onchange: (e) => { const k = e.target.value; if (k) redo({ [k]: [1, k === 'mobCount' ? 6 : 10] }); } }, h('option', { value: '' }, 'Add a value...'), left.map((k) => h('option', { value: k, title: FIELDS[k][2] || null }, fieldName(type(), k)))) : null,
        reach && type() !== 'buff' && !(ends.lt && ends.rb) ? h('button', { type: 'button', onclick: () => redo(reachFor(type())) }, 'Give it a reach') : null,
        reach && ends.lt && !needsReach(type(), own.shape) && type() !== 'buff' ? h('button', { type: 'button', onclick: () => { for (let i = 1; i <= n; i++) { delete t.level[i].lt; delete t.level[i].rb; } again(); } }, 'As far as the weapon reaches') : null),
      h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Each level by itself')), h('p', { class: 'muted' }, 'For values that don’t go evenly. Changing an end above fills them in evenly again.'), h('div', { class: 'table-wrap' }, h('table', { class: 'level-table' }, h('thead', null, h('tr', null, h('th', null, ''), has.map((k) => h('th', null, fieldName(type(), k))))),
        h('tbody', null, Array.from({ length: n }, (_, i) => h('tr', null, h('th', null, i + 1), has.map((k) => h('td', null, num(t.level[i + 1][k] ?? 0, (v) => { t.level[i + 1][k] = v; again(); }, `${fieldName(type(), k)}, level ${i + 1}`))))))))),
      h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'What players read')), h('ul', { class: 'says' }, Array.from({ length: n }, (_, i) => h('li', null, h('strong', null, `${i + 1} `), describe(t, i + 1)))))];
  }

  const clearLook = (k) => { for (const f of framesOf(t[k])) c.dropEdit(f); delete t[k]; };
  function slotPanel(k) {
    const frames = framesOf(t[k]), put = (g) => { const turn = t[k]?.rotatePeriod; clearLook(k); t[k] = { ...g, ...(turn && k === 'ball' ? { rotatePeriod: turn } : {}) }; again(); };
    const all = frames.reduce((s, f) => s + (Number(f.delay) || 100), 0);
    const nudge = (dx, dy) => { for (const f of framesOf(t[k])) { f.origin = [(f.origin?.[0] || 0) - dx, (f.origin?.[1] || 0) - dy]; const ed = c.edits.get(f); if (ed) c.dropEdit(f); } again(); };
    return [h('h3', null, LOOKS[k][0]), c.preview?.el, h('p', { class: 'muted' }, LOOKS[k][1]),
      frames.length ? [c.animateButton(k, 'Animate: move, turn, paint'), c.thumbs(t, k, 'skill', 40), h('p', null, `${plural(frames.length, 'frame')}, ${all} ms.`)] : null,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: frames.length ? null : 'primary', onclick: async () => { const g = await makeAnimation({ slot: k, name: rec.words?.name, id: rec.id, folder: folder(), backdrop: k === 'ball' || k === 'hit' ? null : standing() }); if (g) put(g); } }, frames.length ? 'Make another...' : 'Make an animation...'),
        h('button', { type: 'button', onclick: async () => { try { const s = await pickGameSkill('Take it from which of the game’s skills?'); if (!s) return; const have = Object.keys(LOOKS).filter((x) => s.looks[x]), from = s.looks[k] ? k : await chooseLook(s, have); if (from) put(structuredClone(s.looks[from])); } catch (e) { toast(e.message, true); } } }, 'From a game skill...')),
      frames.length ? h('div', { class: 'fields' }, h('label', { class: 'field' }, h('span', null, 'It takes (ms)'), h('input', { type: 'number', min: 10, value: all, onchange: (e) => { const v = Number(e.target.value); if (v >= 10) { for (const f of frames) f.delay = Math.max(10, Math.round(((Number(f.delay) || 100) * v) / all)); again(); } } })),
        k === 'ball' ? h('label', { class: 'field', title: 'Empty: it doesn’t spin' }, h('span', null, 'A spin takes (ms)'), h('input', { type: 'number', min: 0, value: t.ball.rotatePeriod || '', placeholder: 'none', onchange: (e) => { const v = Number(e.target.value); if (v > 0) t.ball.rotatePeriod = Math.round(v); else delete t.ball.rotatePeriod; again(); } })) : null,
        h('div', { class: 'tool-row' }, h('span', null, 'Move it'), [['←', -5, 0], ['→', 5, 0], ['↑', 0, -5], ['↓', 0, 5]].map(([label, x, y]) => h('button', { type: 'button', title: '5 pixels', 'aria-label': `Move it ${{ '←': 'left', '→': 'right', '↑': 'up', '↓': 'down' }[label]}`, onclick: async () => { if (await c.flush()) nudge(x, y); } }, label))),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { clearLook(k); again(); } }, 'Take it off')) : null];
  }
  const chooseLook = (s, have) => (have.length ? dialog(`${s.name} has no picture for that`, (close) => [h('p', null, 'Use another of its animations instead?'), h('div', { class: 'side-buttons' }, have.map((x) => h('button', { type: 'button', onclick: () => close(x) }, LOOKS[x][0])))]) : (toast(`${s.name} has no pictures.`, true), null));

  function jobsPanel() {
    const list = jobs(), set = (l) => { t.info.jobs = numbered([...new Set(l)]); again(); };
    const classes = c.made()?.classes || [];
    const adder = h('select', { class: 'adder', 'aria-label': 'Give it to a job', onchange: (e) => { if (e.target.value !== '') set([...list, Number(e.target.value)]); } }, h('option', { value: '' }, 'Give it to a job...'),
      classes.map((x) => h('optgroup', { label: x.name || `Class ${x.id}` }, x.jobs.filter((j) => !list.includes(j.id)).map((j) => h('option', { value: j.id }, `${j.name || TIER[j.tier]}  (${TIER[j.tier]})`)))),
      GAME_JOBS.map(([label, js]) => h('optgroup', { label }, Object.entries(js).filter(([j]) => !list.includes(Number(j))).map(([j, n]) => h('option', { value: j }, n)))));
    const needs = listed(t.info.needs), setNeeds = (l) => { if (l.length) t.info.needs = numbered(l); else delete t.info.needs; again(); };
    return [h('h3', null, 'Who has it'), h('p', { class: 'muted' }, 'Give it to as many jobs as you like, yours and the game’s. It joins the skills a job of the game’s has; those stay as they are.'),
      h('div', { class: 'line-list' }, list.map((j) => h('div', { class: 'line-row' }, h('div', null, h('strong', null, jobName(j)), h('span', { class: 'muted' }, `  ${j}`)), h('div', { class: 'line-buttons' }, isMadeJob(j) && known().has(j) ? h('button', { type: 'button', onclick: () => openOnTab('job', classOf(j)) }, 'Open') : null, h('button', { type: 'button', class: 'quiet danger', 'aria-label': `Take it off ${jobName(j)}`, title: 'This job no longer has it', onclick: () => set(list.filter((x) => x !== j)) }, '×'))))), adder,
      list.some((j) => j % 1000 === 0) ? h('p', { class: 'muted' }, 'A Beginner’s skill is given to everyone of that kind at once, at its highest level.') : null,
      h('h4', null, 'Needs first'), h('p', { class: 'muted' }, 'Skills of yours to have learned before it. One the job can’t have counts for nothing.'),
      needs.map((n, i) => h('div', { class: 'line-row' }, h('strong', null, mine().find((s) => s.id === n.skill)?.name || `Skill ${n.skill}`), h('label', { class: 'mini' }, 'level', h('input', { type: 'number', min: 1, max: 30, value: n.level, onchange: (e) => { n.level = Math.max(1, Math.min(30, Number(e.target.value) || 1)); setNeeds(needs); } })), h('button', { type: 'button', class: 'quiet danger', 'aria-label': 'Not needed', onclick: () => setNeeds(needs.filter((_, x) => x !== i)) }, '×'))),
      h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Which has to be learned first?', async (q) => mine().filter((s) => !needs.some((n) => n.skill === s.id) && (!q || `${s.id} ${s.name}`.toLowerCase().includes(q.toLowerCase()))).map((s) => ({ id: s.id, label: s.name }))); if (r) setNeeds([...needs, { skill: r.id, level: 1 }]); } }, 'Add one...')];
  }

  function iconPanel() {
    const put = async (canvas) => { for (const k of ['icon', 'iconMouseOver', 'iconDisabled']) c.dropEdit(t[k]); Object.assign(t, await keepIcons('skill', rec.id, iconsFrom(canvas), [0, 32], folder())); again(); };
    const tried = (fn) => async () => { try { await fn(); } catch (e) { toast(e.message, true); } };
    return [h('h3', null, 'Icon'), h('div', { class: 'icon-row' }, [['icon', 'as it is'], ['iconMouseOver', 'pointed at'], ['iconDisabled', 'not learned']].map(([k, label]) => h('figure', null, isPic(t[k]) ? h('img', { alt: '', src: c.picSrc(t[k]) }) : h('span', { class: 'muted' }, 'none'), h('figcaption', null, label)))),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: tried(async () => { const p = await c.pickPicture(); if (p) await put(await loadCanvas(pictureUrl('skill', p.name, p.at))); }) }, 'Use a picture...'),
        h('button', { type: 'button', onclick: tried(async () => { const s = await pickGameSkill('The icon of which skill?'); if (!s) return; if (!s.looks.icon) throw new Error(`${s.name} has no icon.`); for (const k of ['icon', 'iconMouseOver', 'iconDisabled']) { c.dropEdit(t[k]); if (s.looks[k]) t[k] = structuredClone(s.looks[k]); } again(); }) }, 'From a game skill...'),
        isPic(t.icon) ? h('button', { type: 'button', onclick: tried(async () => { await c.paintDialog(t.icon); if (c.edits.get(t.icon) && await c.flush()) await put(await loadCanvas(c.picSrc(t.icon))); }) }, 'Paint...') : null,
        h('button', { type: 'button', onclick: tried(() => put(letterIcon(rec.words?.name || '?', HUES[Math.floor(Math.random() * HUES.length)]))) }, 'Its first letter')),
      h('p', { class: 'muted' }, 'Any size will do: it is made 32 × 32 with round corners, like the game’s, and the lit and greyed ones are made from it.')];
  }

  const problems = () => skillProblems(rec);
  return {
    types, build, defaults, addable: [], connect: () => false, disconnect: () => false, remove: () => false, problems,
    inspect(id) {
      if (id === 'icon') return iconPanel();
      if (id === 'how') return howPanel();
      if (id === 'levels') return [levelsPanel()[0], isPassive(t) ? null : c.preview?.el, ...levelsPanel().slice(1)];
      if (id === 'sounds') return [h('h3', null, 'Sounds'), soundRow(t, again, 'use', 'Using it'), ['attack', 'shot', 'magic'].includes(type()) ? soundRow(t, again, 'hit', 'Hitting') : null];
      if (id === 'jobs') return jobsPanel();
      if (id?.startsWith('pose:') && looks().includes(id.slice(5))) return slotPanel(id.slice(5));
      return [h('h3', null, 'The skill'), isPassive(t) ? null : c.preview?.el, c.wordsPanel(), id === 'looks' ? null : [h('h4', null, 'Check'), problemList(problems())],
        looks().length ? h('button', { type: 'button', onclick: async () => { try { const s = await pickGameSkill('Look and sound like which of the game’s skills?'); if (!s) return; for (const k of looks()) { clearLook(k); if (s.looks[k]) t[k] = structuredClone(s.looks[k]); } if (s.sounds.length) own.sound = Object.fromEntries(s.sounds.map((x) => [x.toLowerCase(), `Skill/${String(s.id).padStart(7, '0')}/${x}`])); if (s.looks.action) t.action = s.looks.action; again(); toast(`It looks like ${s.name} now. Change any of it.`); } catch (e) { toast(e.message, true); } } }, 'Start from a game skill’s looks...') : null,
        h('p', { class: 'muted' }, 'Pick a box on the board to change that part of it.')];
    },
  };
}
