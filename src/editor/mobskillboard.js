/**
 * The board of a monster's skill (Mobs, then Skills): what it does, when it is used, how far it reaches, which monsters
 * it calls, what else it does with it, its pictures, and who uses it. What one is, is in mobskills.js; the board is shown
 * by things.js, which hands it what it needs of it (`c`). And, for a monster's own board: the skills it has.
 */
import { h, fill, toast, dialog, pickFromList } from './ui.js';
import { api } from './api.js';
import { refs } from './refs.js';
import { makeAnimation } from './effects.js';
import { framesOf, standing } from './skillview.js';
import { atPath, LOOKS as SKILL_LOOKS } from './made.js';
import { pickGameSkill, problemList } from './classes.js';
import { EFFECTS, GROUPS, LOOKS, MOST_ALSO, MOST_SUMMONS, WHEN, alsoOf, calledBy, canMake, describeMobSkill, isCurse, isOwnSkill, lookPath, mobSkillLooks, mobSkillProblems, newMobSkill, partsOfSkill, setAlso, setCalled, skillId, skillTypes } from './mobskills.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const numbers = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
/** The ways monsters it calls can appear, as the game's file has them. */
const ARRIVALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 25, 26, 27, 28, 29];
const DEFAULT_MOTION = { effect: 'burst', mob: 'pulse', affected: 'orbit', tile: 'pulse' };

// ---------------------------------------------------------------- names
const names = new Map();   // "mob:100100" -> its name
/** An element with the name of a thing, filled in once it is known. */
export function nameOf(kind, id) {
  const key = `${kind}:${id}`, el = h('span', null, names.get(key) || `${kind === 'mob' ? 'Monster' : 'Skill'} ${id}`);
  if (!names.has(key)) api(`/c/${kind}?q=${id}`).then((l) => { const n = l.find((x) => x.id === id)?.name; if (n) { names.set(key, n); el.textContent = n; } }, () => {});
  return el;
}
/** Picks a monster's skill, one of yours or of the game's: its number, or nothing. `only(id)`: which can be picked. */
export async function pickMobSkill(title, only = () => true) {
  const r = await pickFromList(title, async (q) => (await api(`/c/mobskill?all=1&q=${encodeURIComponent(q)}`)).filter((x) => only(x.id)).map((x) => ({ id: x.id, name: x.name, label: `${x.name}${x.draft || x.live ? '  (yours)' : ''}  ${x.sub.replace(/^[^:]*: /, '')}` })), 'what it does, or a name');
  if (!r) return null;
  names.set(`mobskill:${r.id}`, r.name);
  return r.id;
}
const pickMob = async (title) => { const r = await pickFromList(title, async (q) => (await api(`/c/mob?q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, name: x.name, label: x.name || '(no name)' }))); if (r) names.set(`mob:${r.id}`, r.name || r.label); return r?.id ?? null; };
/** What a skill can do, to pick from, by group. */
const typeSelect = (value, fn, only = () => true) => h('select', { 'aria-label': 'What it does', onchange: (e) => fn(Number(e.target.value)) }, Object.entries(GROUPS).map(([g, label]) => { const l = skillTypes().filter((t) => EFFECTS[t].group === g && only(t)); return l.length ? h('optgroup', { label }, l.map((t) => h('option', { value: t, selected: t === value }, EFFECTS[t].name))) : null; }));

// ---------------------------------------------------------------- a new one
/** Makes a skill: its name, what it does, and a copy of one or from the start. Resolves a record not saved yet. `like`: the one it copies. */
export function newMobSkillRecord(like = null, only = () => true) {
  let type = like ? partsOfSkill(like.id).type : skillTypes().find(only), from = like;
  const name = h('input', { type: 'text', required: true, maxLength: 40, placeholder: 'Bone Chill', value: like?.name ? `${like.name} copy`.slice(0, 40) : '' }), note = h('p', { class: 'error', role: 'alert' }), says = h('p', { class: 'muted' }), what = h('div'), go = h('button', { class: 'primary', type: 'submit' }, 'Make it');
  const copy = h('button', { type: 'button', onclick: async () => { const id = await pickMobSkill('A copy of which skill?', (n) => canMake(partsOfSkill(n).type) && only(partsOfSkill(n).type)); if (id) { from = { id, name: names.get(`mobskill:${id}`) }; type = partsOfSkill(id).type; draw(); } } });
  const draw = () => {
    copy.textContent = from ? `A copy of ${from.name || from.id}` : 'Or a copy of...';
    says.textContent = `${EFFECTS[type].hint}${from ? '' : ' It starts with the game’s pictures for that, to change.'}`;
    fill(what, h('label', null, 'What it does', typeSelect(type, (t) => { type = t; if (from && partsOfSkill(from.id).type !== t) from = null; draw(); }, only)), says);
  };
  draw();
  return dialog('A new monster skill', (close) => h('form', { class: 'form', onsubmit: async (e) => {
    e.preventDefault(); note.textContent = ''; go.disabled = true;
    try {
      const { id } = await api(`/free/mobskill?from=${type}`);
      const tree = from ? (await api(`/c/mobskill/${from.id}`)).tree : { ...newMobSkill(type), ...(await api(`/mob-skill-looks/${type}`)) };
      if (from) { const start = newMobSkill(type); for (const k of Object.keys(start)) tree[k] ??= start[k]; }   // (what the game's leaves unsaid)
      if (Array.isArray(tree._order)) delete tree._order;
      close({ id, kind: 'mobskill', tree, words: { name: name.value.trim(), desc: '' }, state: { assets: false, draft: false, live: false } });
    } catch (err) { note.textContent = err.message; } finally { go.disabled = false; }
  } }, h('label', null, 'Its name', name), what, h('div', { class: 'side-buttons' }, copy), h('p', { class: 'muted' }, 'Players never see the name: it is for you to find it by.'), note, h('div', { class: 'dialog-foot' }, go)));
}

// ---------------------------------------------------------------- its board
export function mobSkillSpec(c) {
  const { rec } = c, t = rec.tree, { type, level } = partsOfSkill(rec.id), e = EFFECTS[type] || EFFECTS[120], own = isOwnSkill(rec.id), again = () => { c.touch(); c.showBoard(); c.side(); };
  const folder = () => rec.words?.name?.trim() || `Monster skill ${rec.id}`, slots = () => e.looks, users = () => c.mobSkillUsers();
  const line = () => describeMobSkill(rec.id, t, (n) => names.get(`mob:${n}`) || `monster ${n}`).replace(/^[^:]*: /, '');
  const framesAt = (k) => framesOf(atPath(t, lookPath(t, k)));
  const parts = () => ['what', 'when', ...(e.box || t.lt ? ['reach'] : []), ...(type === 200 ? ['calls'] : []), 'also', 'looks', 'users'];
  const LABEL = { what: 'what it does', when: 'when it is used', reach: 'how far it reaches', calls: 'who it calls', also: 'what else it does', looks: 'looks', users: 'who uses it' };
  const list = (ids, kind, none) => (ids.length ? h('ul', { class: 'nb-list' }, ids.slice(0, 5).map((id) => h('li', null, nameOf(kind, id))), ids.length > 5 ? h('li', { class: 'muted' }, `and ${ids.length - 5} more`) : null) : h('span', { class: 'muted' }, none));
  const box = (label, color, body) => ({ label, color, ins: [{ name: 'in', accepts: ['x'] }], body });
  const types = {
    skill: { label: 'Monster skill', color: '#c2410c', outs: () => parts().map((k) => ({ name: k, label: LABEL[k], kind: 'x' })), body: () => [h('span', null, rec.words?.name || '(no name)'), h('span', { class: 'muted' }, e.name)] },
    what: box('What it does', '#7a5af5', () => [h('span', null, e.name), h('span', { class: 'nb-text' }, line())]),
    when: box('When it is used', '#d97706', () => h('div', { class: 'nb-facts' }, h('span', null, t.interval ? `every ${t.interval} s` : 'at any time'), h('span', null, Number(t.hp ?? 100) < 100 ? `from ${t.hp}% HP` : 'at any HP'), h('span', null, `${t.prop ?? 100}%`))),
    reach: box('How far it reaches', '#dc2626', () => (t.lt && t.rb ? h('span', null, `${t.rb[0] - t.lt[0]} × ${t.rb[1] - t.lt[1]} around it`) : h('span', { class: 'bad-text' }, 'none'))),
    calls: box('Who it calls', '#16a34a', () => list(calledBy(t), 'mob', 'nobody yet')),
    also: box('What else it does', '#db2777', () => list(alsoOf(t).map((a) => skillId(a.skill, a.level)), 'mobskill', 'nothing')),
    looks: { ...box('Looks', '#0891b2', () => h('span', { class: 'muted' }, 'what is seen of it')), outs: () => slots().map((k) => ({ name: k, label: LOOKS[k][0].toLowerCase(), kind: 'x' })) },
    slot: { ...box('Animation', '#0e7490', (n) => (framesAt(n.data.slot).length ? c.thumbs(c.flat(), lookPath(t, n.data.slot), 'mobskill', 6) : h('span', { class: 'muted' }, 'nothing yet'))) },
    users: box('Who uses it', '#2a78d6', () => { const u = users(); return !u ? h('span', { class: 'muted' }, 'looking...') : u.length ? h('ul', { class: 'nb-list' }, u.slice(0, 5).map((x) => h('li', null, x.name || x.id))) : h('span', { class: 'muted' }, 'none of yours yet'); }),
  };
  function build() {
    const all = parts(), nodes = [{ id: 'skill', type: 'skill', title: String(rec.id) }, ...all.map((k) => ({ id: k, type: k }))], wires = all.map((k) => ({ from: ['skill', k], to: [k, 'in'], fixed: true }));
    for (const k of slots()) { nodes.push({ id: `pose:${lookPath(t, k)}`, type: 'slot', title: LOOKS[k][0], data: { slot: k } }); wires.push({ from: ['looks', k], to: [`pose:${lookPath(t, k)}`, 'in'], fixed: true }); }
    return { nodes, wires };
  }
  const defaults = () => ({ skill: [0, 160], ...Object.fromEntries(parts().map((k, i) => [k, [280, i * 120]])), ...Object.fromEntries(slots().map((k, i) => [`pose:${lookPath(t, k)}`, [560, 380 + i * 140]])) });

  /** A value of its own, as [label, title, least, most, choices] says. */
  function row(k, [label, title, lo, hi, choices]) {
    const set = (v) => { t[k] = v; again(); };
    if (choices) return h('label', { class: 'field', title }, h('span', null, label), h('select', { onchange: (ev) => set(Number(ev.target.value)) }, Object.entries({ ...choices, ...(t[k] in choices ? {} : { [t[k]]: `way ${t[k]}` }) }).map(([v, n]) => h('option', { value: v, selected: Number(v) === Number(t[k]) }, n))));
    return h('label', { class: 'field', title }, h('span', null, label), h('input', { type: 'number', min: lo, max: hi, value: t[k] ?? '', placeholder: k === 'hp' || k === 'prop' ? '100' : '', onchange: (ev) => { const v = Math.trunc(Number(ev.target.value)); if (ev.target.value === '' || !Number.isFinite(v)) { ev.target.value = t[k] ?? ''; return; } set(Math.max(lo, Math.min(hi, v))); } }));
  }
  const note = (s) => h('p', { class: 'muted' }, s);
  const panels = {
    what: () => [h('h3', null, 'What it does'),
      own ? h('label', { class: 'field' }, h('span', null, 'It is'), typeSelect(type, (v) => c.retype(v))) : note(`${e.name}. This is the game’s own, number ${level} of it, so what it is stays. To have one that is something else, make one of your own.`),
      h('p', null, e.hint), Object.entries(e.values).filter(([, f]) => f).map(([k, f]) => row(k, f)),
      type === 129 ? note('Where they are sent is set on each monster that uses it: open the monster, then its Skills box.') : null,
      isCurse(type) ? note('A monster can use it as a skill of its own, or give it with a blow: both are set on the monster’s board.') : null,
      e.group === 'guard' ? note('While it has this, the other kind of protection does nothing on it.') : null],
    when: () => [h('h3', null, 'When it is used'), note('A monster picks one of its skills by chance now and then, among those that can be used at that moment.'), Object.entries(WHEN).map(([k, f]) => row(k, f))],
    reach: () => {
      const set = (key, i, sign) => (ev) => { const v = Math.trunc(Number(ev.target.value)); if (!Number.isFinite(v)) return; t[key] = [...t[key]]; t[key][i] = v * sign; again(); };
      const side = (label, key, i, sign) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'number', value: t[key][i] * sign, onchange: set(key, i, sign) }));
      return [h('h3', null, 'How far it reaches'), c.preview?.el, note(`In pixels from the monster’s feet, whichever way it faces. ${e.aims === 'mobs' ? 'Monsters in it get it too.' : e.aims === 'ground' ? 'The cloud fills it.' : 'Players in it are who it works on.'}`),
        t.lt && t.rb ? [side('Left', 'lt', 0, -1), side('Right', 'rb', 0, 1), side('Up', 'lt', 1, -1), side('Down', 'rb', 1, 1)] : h('button', { type: 'button', class: 'primary', onclick: () => { t.lt = [-300, -150]; t.rb = [300, 100]; again(); } }, 'Give it a reach')];
    },
    calls: () => {
      const l = calledBy(t), set = (x) => { setCalled(t, x); again(); };
      return [h('h3', null, 'Who it calls'), note('Each time, it calls as many of these as there is room for. The same one can be there more than once.'),
        h('div', { class: 'line-list' }, l.map((id, i) => h('div', { class: 'line-row' }, h('div', null, h('strong', null, nameOf('mob', id)), h('span', { class: 'muted' }, `  ${id}`)), h('div', { class: 'line-buttons' }, h('button', { type: 'button', title: 'Call one more of it', onclick: () => set([...l.slice(0, i + 1), id, ...l.slice(i + 1)]), disabled: l.length >= MOST_SUMMONS }, '+1'), h('button', { type: 'button', class: 'quiet danger', 'aria-label': 'Don’t call it', onclick: () => set(l.filter((_, j) => j !== i)) }, '×'))))),
        h('button', { type: 'button', class: l.length ? null : 'primary', disabled: l.length >= MOST_SUMMONS, onclick: async () => { const id = await pickMob('Which monster does it call?'); if (id) set([...calledBy(t), id]); } }, 'Add a monster...'),
        row('limit', e.values.limit),
        h('label', { class: 'field' }, h('span', null, 'They appear'), h('select', { onchange: (ev) => { t.summonEffect = Number(ev.target.value); again(); } }, ARRIVALS.map((n) => h('option', { value: n, selected: n === Number(t.summonEffect || 0) }, n ? `in the game’s way ${n}` : 'at once')))), c.preview?.el];
    },
    also: () => {
      const l = alsoOf(t);
      return [h('h3', null, 'What else it does'), note('Other skills it does at the same moment, each with its own reach and chance. That is how one skill can curse in two ways, or curse and call monsters.'),
        h('div', { class: 'line-list' }, l.map((a, i) => { const id = skillId(a.skill, a.level); return h('div', { class: 'line-row' }, h('div', null, h('strong', null, nameOf('mobskill', id)), h('span', { class: 'muted' }, `  ${id}`)), h('div', { class: 'line-buttons' }, h('button', { type: 'button', onclick: () => c.openHere('mobskill', id) }, 'Open'), h('button', { type: 'button', class: 'quiet danger', 'aria-label': 'Don’t do it as well', onclick: () => { setAlso(t, l.filter((_, j) => j !== i)); again(); } }, '×'))); })),
        h('button', { type: 'button', disabled: l.length >= MOST_ALSO, onclick: async () => { const have = new Set([rec.id, ...alsoOf(t).map((a) => skillId(a.skill, a.level))]), id = await pickMobSkill('What else does it do?', (n) => !have.has(n) && canMake(partsOfSkill(n).type)); if (id) { const p = partsOfSkill(id); setAlso(t, [...alsoOf(t), { skill: p.type, level: p.level }]); again(); } } }, 'Add a skill...'),
        note('Their own “when it is used” counts for nothing here: this skill’s does.')];
    },
    users: () => {
      const u = users();
      return [h('h3', null, 'Who uses it'), !u ? note('Looking...') : u.length ? h('div', { class: 'line-list' }, u.map((x) => h('div', { class: 'line-row' }, h('div', null, h('strong', null, x.name || String(x.id)), h('span', { class: 'muted' }, `  ${x.kind === 'mobskill' ? 'skill ' : ''}${x.id}`)), h('div', { class: 'line-buttons' }, h('button', { type: 'button', onclick: () => c.openHere(x.kind, x.id) }, 'Open'))))) : note(own ? 'None of your monsters yet.' : 'None of your monsters. The game’s own that use it aren’t listed.'),
        h('button', { type: 'button', class: u?.length ? null : 'primary', onclick: async () => { const id = await pickMob('Which monster gets it?'); if (id) c.giveTo(id); } }, 'Give it to a monster...'), note('The monster is saved as your draft with it, to publish when you like. How it looks as it uses it, and when, is set there.')];
    },
  };
  const clearLook = (k) => { for (const l of mobSkillLooks(t)) if (l.path.split('/')[0] === k) for (const f of framesOf(atPath(t, l.path))) c.dropEdit(f); };
  function slotPanel(p) {
    const k = p.split('/')[0], g = t[k], frames = framesOf(atPath(t, p)), all = frames.reduce((s, f) => s + (Number(f.delay) || 100), 0), many = k === 'tile' ? mobSkillLooks(t).filter((l) => l.path.startsWith('tile')) : [];
    /** New frames in place of these; what else is said about them (where they go) stays. */
    const put = (next, at = p) => {
      const list = Object.fromEntries(framesOf(next).map((f, i) => [i, f]));
      if (k === 'tile') { const n = at.split('/')[1] ?? '0'; t.tile = { ...(many.length && !many.some((l) => l.path === 'tile') ? t.tile : {}), [n]: list }; delete t.tile._order; again(); return; }
      clearLook(k); const rest = Object.fromEntries(Object.entries(g || {}).filter(([x]) => !/^\d+$/.test(x) && !x.startsWith('_') && x !== 'icon')); t[k] = { ...rest, ...list }; again();
    };
    const make = async (at) => { const next = await makeAnimation({ slot: k, id: rec.id, kind: 'mobskill', folder: folder(), title: LOOKS[k][0], where: LOOKS[k][1], motion: DEFAULT_MOTION[k], ms: k === 'tile' ? 1500 : 800, backdrop: k === 'affected' ? standing() : null }); if (next) put(next, at); };
    const fromSkill = async () => { try { const s = await pickGameSkill('Take it from which of the players’ skills?'); if (!s) return; const from = s.looks[k] || Object.keys(SKILL_LOOKS).map((x) => s.looks[x]).find(Boolean); if (from) put(structuredClone(from)); else toast(`${s.name} has no pictures.`, true); } catch (err) { toast(err.message, true); } };
    const fromMob = async () => { try { const id = await pickMobSkill('Take it from which skill?'); if (!id) return; const s = await api(`/c/mobskill/${id}`), g2 = s.tree[k] || Object.keys(LOOKS).map((x) => s.tree[x]).find(Boolean); if (!g2) { toast('That one has no pictures.', true); return; } if (k === 'tile' && s.tree.tile) { clearLook(k); t.tile = structuredClone(g2); again(); } else { const l = mobSkillLooks(s.tree).find((x) => s.tree[k] ? x.path.split('/')[0] === k : true); if (l) { put(structuredClone(atPath(s.tree, l.path))); if (s.tree[k]?.icon) t[k].icon = 1; if (s.tree[k]?.pos !== undefined) t[k].pos = s.tree[k].pos; again(); } } } catch (err) { toast(err.message, true); } };
    const place = k === 'affected' ? h('label', { class: 'field' }, h('span', null, 'Its point is at their'), h('select', { onchange: (ev) => { t.affected.pos = Number(ev.target.value); again(); } }, [[0, 'feet'], [1, 'head']].map(([v, n]) => h('option', { value: v, selected: (Number(g?.pos) === 1 ? 1 : 0) === v }, n)))) : k === 'mob' ? h('label', { class: 'check', title: 'As the small arrows and shields the game shows over a monster: icons stand beside each other when it has several' }, h('input', { type: 'checkbox', checked: !!Number(g?.icon), onchange: (ev) => { if (ev.target.checked) t.mob.icon = 1; else delete t.mob.icon; again(); } }), 'It is a small icon, still') : null;
    return [h('h3', null, LOOKS[k][0]), c.preview?.el, h('p', { class: 'muted' }, LOOKS[k][1]),
      many.length > 1 ? h('p', null, `This is one of its ${many.length} clouds. `, many.map((l, i) => h('button', { type: 'button', class: l.path === p ? 'on' : 'quiet', onclick: () => c.select(`pose:${l.path}`) }, i + 1))) : null,
      frames.length ? [c.animateButton(p, 'Animate: move, turn, paint'), c.thumbs(c.flat(), p, 'mobskill', 40), h('p', null, `${plural(frames.length, 'frame')}, ${all} ms.`)] : null,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: frames.length ? null : 'primary', onclick: () => make(p) }, frames.length ? 'Make another...' : 'Make an animation...'), h('button', { type: 'button', onclick: fromMob }, 'From a monster skill...'), h('button', { type: 'button', onclick: fromSkill }, 'From a player’s skill...'),
        k === 'tile' && many.length && many.length < 12 ? h('button', { type: 'button', title: 'They are mixed by chance over the ground', onclick: () => make(`tile/${Math.max(...numbers(t.tile).map(Number)) + 1}`) }, 'Another kind of cloud...') : null),
      frames.length ? h('div', { class: 'fields' }, h('label', { class: 'field' }, h('span', null, 'It takes (ms)'), h('input', { type: 'number', min: 10, value: all, onchange: (ev) => { const v = Number(ev.target.value); if (v >= 10) { for (const f of frames) f.delay = Math.max(10, Math.round(((Number(f.delay) || 100) * v) / all)); again(); } } })), place,
        h('button', { type: 'button', class: 'quiet danger', onclick: () => {
          if (k === 'tile' && many.length > 1) { for (const f of frames) c.dropEdit(f); delete t.tile[p.split('/')[1]]; const l = numbers(t.tile).map((n) => t.tile[n]); t.tile = Object.fromEntries(l.map((x, i) => [i, x])); c.select('pose:tile/0'); again(); return; }
          clearLook(k); delete t[k]; again();
        } }, 'Take it off')) : null];
  }
  return {
    types, build, defaults, addable: [], connect: () => false, disconnect: () => false, remove: () => false, problems: () => mobSkillProblems(rec).stop,
    inspect(id) {
      if (panels[id]) return panels[id]();
      if (id?.startsWith('pose:') && LOOKS[id.slice(5).split('/')[0]]) return slotPanel(id.slice(5));
      const { stop, note: notes } = mobSkillProblems(rec);
      return [h('h3', null, 'The skill'), c.preview?.el, own ? c.wordsPanel() : h('p', null, `${EFFECTS[type]?.name || 'A skill'}, number ${level}: one of the game’s own. Changed, it is changed for every monster that uses it.`), h('h4', null, 'Check'), problemList(stop), notes.length ? h('ul', { class: 'problems' }, notes.map((n) => h('li', null, n))) : null,
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => c.copySkill() }, 'Make one of mine from it...'), own ? h('button', { type: 'button', onclick: () => c.changeNumber() }, 'Change number...') : null), note('Pick a box on the board to change that part of it. Give it to a monster under Who uses it, or on the monster’s own board.')];
    },
  };
}

// ---------------------------------------------------------------- the skills a monster has
const skillsOf = (t) => numbers(t.info?.skill).map((k) => ({ key: k, s: t.info.skill[k] })).filter(({ s }) => isObj(s));
const close = (list) => Object.fromEntries(list.map((s, i) => [String(i), s]));
/** The poses a monster can take as it uses one: skill1, skill2... */
const castPoses = (t) => Object.keys(t).filter((k) => /^skill\d+$/.test(k) && numbers(t[k]).length).map((k) => Number(k.slice(5))).sort((a, b) => a - b);
/** Gives a monster a skill (`rec`: its record, changed), in a pose it has; a pose for it is made from its attack or its standing when it has none. */
export function giveSkill(rec, id, ownFrames) {
  const t = rec.tree, info = (t.info ??= {}), { type, level } = partsOfSkill(id), used = new Set(skillsOf(t).map(({ s }) => Number(s.action) || 1));
  let made = false;
  if (!castPoses(t).length && info.link === undefined) { const from = t.attack1 && numbers(t.attack1).length ? 'attack1' : numbers(t.stand).length ? 'stand' : numbers(t.fly).length ? 'fly' : null; if (from) { const f = ownFrames ? ownFrames(t, from) : structuredClone(Object.fromEntries(numbers(t[from]).map((k) => [k, t[from][k]]))); t.skill1 = f; made = true; } }
  const poses = castPoses(t), action = poses.find((p) => !used.has(p)) || poses[0] || 1;
  info.skill = close([...skillsOf(t).map(({ s }) => s), { skill: type, action, level, effectAfter: 0 }]);
  if (!(Number(info.maxMP) > 0)) info.maxMP = 100;   // (one without MP uses none)
  return made;
}
export function mobSkillsBody(t) {
  const l = skillsOf(t);
  return l.length ? h('ul', { class: 'nb-list' }, l.slice(0, 6).map(({ s }) => h('li', null, nameOf('mobskill', skillId(s.skill, s.level))))) : h('span', { class: 'muted' }, 'none');
}
/** What is beside the board for a monster's skills. */
export function mobSkillsPanel(c) {
  const { rec } = c, t = rec.tree, l = skillsOf(t), again = () => { c.touch(); c.showBoard(); c.side(); }, poses = castPoses(t), set = (list) => { if (list.length) t.info.skill = close(list); else delete t.info.skill; again(); };
  const give = (id) => { if (giveSkill(rec, id, c.ownFrames)) toast('It had no pose for using a skill, so it got one (skill1), a copy of another. Change it like any pose.'); again(); };
  const saveNew = async () => {
    const made = await newMobSkillRecord();
    if (!made) return;
    try { await api(`/c/mobskill/${made.id}`, { method: 'PUT', body: { tree: made.tree, words: made.words } }); names.set(`mobskill:${made.id}`, made.words.name); give(made.id); toast(`${made.words.name} is made and saved as a draft. Open it to change what it does and looks like.`); } catch (e) { toast(e.message, true); }
  };
  const bans = l.some(({ s }) => Number(s.skill) === 129) || Number(t.info?.ban?.banType) === 1;
  return [h('h3', null, 'Skills'), h('p', { class: 'muted' }, 'What it does besides walking and attacking. Now and then it picks one that can be used at that moment.'),
    l.map(({ s }, i) => {
      const id = skillId(s.skill, s.level), all = l.map((x) => x.s), drop = () => set(all.filter((_, j) => j !== i));
      return h('div', { class: 'frame-card drop-card' }, h('div', { class: 'npc-row' }, h('strong', null, nameOf('mobskill', id)), h('span', { class: 'muted' }, ` ${id}`)),
        h('label', { class: 'field', title: 'The pose it takes while it uses it' }, h('span', null, 'In the pose'), h('select', { onchange: (e) => { s.action = Number(e.target.value); c.touch(); } }, [...new Set([...poses, Number(s.action) || 1])].map((p) => h('option', { value: p, selected: p === (Number(s.action) || 1) }, `skill${p}`)))),
        h('label', { class: 'field', title: 'How long after it begins what is seen on the monster plays' }, h('span', null, 'It is seen after (ms)'), h('input', { type: 'number', min: 0, max: 20000, value: s.effectAfter ?? 0, onchange: (e) => { s.effectAfter = Math.max(0, Math.min(20000, Math.trunc(Number(e.target.value)) || 0)); c.touch(); } })),
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: () => c.openHere('mobskill', id) }, 'Open'), h('button', { type: 'button', onclick: async () => { const n = await pickMobSkill('Which instead?', (x) => canMake(partsOfSkill(x).type)); if (n) { const p = partsOfSkill(n); s.skill = p.type; s.level = p.level; again(); } } }, 'Another...'), h('button', { type: 'button', class: 'quiet danger', onclick: drop }, 'Take it off')));
    }),
    h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: l.length ? null : 'primary', onclick: async () => { const id = await pickMobSkill('Which skill does it get?', (x) => canMake(partsOfSkill(x).type)); if (id) give(id); } }, 'Give it a skill...'), h('button', { type: 'button', onclick: saveNew }, 'A new skill for it...')),
    l.length && !(Number(t.info?.maxMP) > 0) ? h('p', { class: 'bad-text' }, 'It has no MP, so it can’t use those that take some. Give it Max MP under Stats.') : null,
    l.length && !poses.length && t.info?.link === undefined ? h('p', { class: 'bad-text' }, 'It has no skill pose. Add one (Add, A pose..., skill1).') : null,
    bans ? banFields(t, again) : null];
}
/** Where a monster that banishes sends players, and what it says. */
function banFields(t, again) {
  const ban = isObj(t.info.ban) ? t.info.ban : null, to = ban?.banMap?.[0];
  if (!to) return [h('h4', null, 'Where Banish sends players'), h('p', { class: 'bad-text' }, 'Nowhere yet, so Banish does nothing.'), h('button', { type: 'button', class: 'primary', onclick: () => { t.info.ban = { ...(ban || {}), banMsg: ban?.banMsg || 'You were sent away.', banMap: { 0: { field: 100000000, portal: 'sp' } } }; again(); } }, 'Say where')];
  return [h('h4', null, 'Where Banish sends players'), h('label', { class: 'field' }, h('span', null, 'Map'), h('input', { type: 'number', min: 0, max: 999999999, value: to.field, onchange: (e) => { to.field = Math.trunc(Number(e.target.value)) || 0; again(); } })), h('label', { class: 'field', title: 'sp is where people start on a map' }, h('span', null, 'Portal'), h('input', { type: 'text', maxLength: 40, value: to.portal || 'sp', onchange: (e) => { to.portal = e.target.value.trim() || 'sp'; again(); } })),
    h('label', { class: 'field' }, h('span', null, 'It says'), h('input', { type: 'text', maxLength: 200, value: ban.banMsg || '', onchange: (e) => { ban.banMsg = e.target.value; again(); } }))];
}
/** What a blow of a monster's attack also gives (its attack pose picked on the board). */
export function cursePanel(c, pose) {
  const t = c.rec.tree;
  if (!/^attack\d/.test(pose) || !isObj(t[pose])) return null;
  const info = t[pose].info, id = info?.disease ? skillId(info.disease, info.level || 1) : 0, again = () => { c.touch(); c.showBoard(); c.side(); };
  const pick = async () => { const n = await pickMobSkill('Which curse does its blow give?', (x) => isCurse(partsOfSkill(x).type)); if (!n) return; const p = partsOfSkill(n); Object.assign((t[pose].info ??= {}), { disease: p.type, level: p.level }); again(); };
  return [h('h4', null, 'Its blow also gives'), id ? h('div', { class: 'line-row' }, h('div', null, h('strong', null, nameOf('mobskill', id)), h('span', { class: 'muted' }, `  ${id}`)), h('div', { class: 'line-buttons' }, h('button', { type: 'button', onclick: () => c.openHere('mobskill', id) }, 'Open'), h('button', { type: 'button', class: 'quiet danger', 'aria-label': 'Give nothing', onclick: () => { delete info.disease; delete info.level; again(); } }, '×'))) : h('p', { class: 'muted' }, 'Nothing but damage.'),
    h('button', { type: 'button', onclick: pick }, id ? 'Another curse...' : 'Give it a curse...'), h('p', { class: 'muted' }, 'As often as that skill says it works, on who the blow hits.')];
}
/** The skills of yours a monster (or a skill, with what else it does) uses that aren't in the game as they are now: [{ id, name }]. */
export async function skillsToPublish(rec) {
  const seen = new Map(), look = async (list) => {
    for (const r of list) {
      if (r.kind !== 'mobskill' || seen.has(r.id) || (rec.kind === 'mobskill' && r.id === rec.id)) continue;
      seen.set(r.id, null);
      const s = await api(`/c/mobskill/${r.id}/state`).catch(() => null);
      if (!s || (!s.draft && !s.live)) continue;
      const full = await api(`/c/mobskill/${r.id}`);
      if (s.waits) seen.set(r.id, { id: r.id, name: full.words?.name || '' });
      await look(refs('mobskill', full));
    }
  };
  await look(refs(rec.kind, rec));
  return [...seen.values()].filter(Boolean);
}
