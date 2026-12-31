/**
 * Make a pack, on the Import/Export tab: any of your things, of every kind, picked together and saved as one zip with
 * everything of yours they need. It is a zip like any other (pack.js): the same tab opens it again, asks about numbers
 * that are taken, and brings it all in.
 */
import { h, fill, toast, settled } from './ui.js';
import { api } from './api.js';
import { KIND_NAMES } from './pack.js';
import { exportRecord } from './import.js';

/** What can be picked, in the order of the tabs: [kind, what several are called]. */
const KINDS = [['login', 'Login screens'], ['map', 'Maps'], ['worldmap', 'World map pages'], ['item', 'Items'], ['equip', 'Equips'], ['pet', 'Pets'], ['npc', 'NPCs'], ['job', 'Classes'], ['skill', 'Skills'], ['gjob', 'Game jobs, changed'], ['gskill', 'Game skills, changed'], ['mob', 'Monsters'], ['mobskill', 'Monster skills'], ['reactor', 'Reactors'],
  ['hair', 'Hair'], ['face', 'Faces'], ['skin', 'Skin colours'], ['salon', 'Beauty parlours'], ['emote', 'Expressions, changed'], ['hits', 'Hit numbers, changed'], ['ui', 'UI looks'], ['quest', 'Quests'], ['cash', 'Cash Shop entries'], ['locale', 'Languages']];
const IMPORTED = ['item', 'equip', 'pet'], KEPT = 'voyage-editor-pack', MOST = 1000;
const say = (e) => toast(e.message, true), plural = (n, one) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;

export function packMaker() {
  const picked = new Map();   // "kind:id" -> { kind, id, name }
  let kind = 'item', imported = false, rows = [], counts = {}, packs = {}, all = 0, asked = 0, busy = false, last = null;
  const name = h('input', { type: 'text', maxLength: 60, placeholder: 'My pack', oninput: () => keep() }), about = h('textarea', { rows: 2, maxLength: 500, placeholder: 'What is in it (whoever imports it sees this)', oninput: () => keep() });
  // (what is picked is kept in this browser, so a reload doesn't lose it)
  const keep = settled(() => { try { localStorage.setItem(KEPT, JSON.stringify({ name: name.value, about: about.value, picked: [...picked.values()] })); } catch { /* no room, or not allowed: it is only kept while the page is open */ } }, 300);
  try { const was = JSON.parse(localStorage.getItem(KEPT)); name.value = was?.name || ''; about.value = was?.about || ''; for (const t of Array.isArray(was?.picked) ? was.picked : []) if (KIND_NAMES[t?.kind] && Number.isInteger(t.id)) picked.set(`${t.kind}:${t.id}`, { kind: t.kind, id: t.id, name: String(t.name || '') }); } catch { /* none kept */ }

  const kinds = h('select', { 'aria-label': 'What to pick from', onchange: () => { kind = kinds.value; imported = false; find.value = ''; look(); } });
  const whose = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Whose' }, [[false, 'Mine'], [true, 'Imported']].map(([v, text]) => h('button', { type: 'button', onclick: () => { imported = v; look(); } }, text)));
  const find = h('input', { type: 'search', placeholder: 'Number or name', oninput: () => soon() });
  const list = h('div', { class: 'pm-list', role: 'group', 'aria-label': 'To pick from' }), chosen = h('div', { class: 'pm-list' }), head = h('h4'), foot = h('p', { class: 'muted' });
  const everyone = h('button', { type: 'button', onclick: () => { const on = rows.some((r) => !picked.has(`${kind}:${r.id}`)); for (const r of rows) if (on) add(r); else picked.delete(`${kind}:${r.id}`); draw(); } });
  const clear = h('button', { type: 'button', onclick: () => { last = new Map(picked); picked.clear(); draw(); } }, 'Take all out'), back = h('button', { type: 'button', onclick: () => { for (const [k, t] of last) picked.set(k, t); last = null; draw(); } }, 'Put them back');
  const go = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Export pack...');
  const add = (r) => { last = null; picked.set(`${kind}:${r.id}`, { kind, id: r.id, name: r.name || '' }); };

  const soon = settled(() => look(), 200);
  /** Lists what can be picked: your own of the kind, or what was imported of it. */
  async function look() {
    const mine = ++asked, q = encodeURIComponent(find.value);
    try {
      const got = imported ? await api(`/packs/${kind}?q=${q}`) : await api(`/c/${kind}?own=1&q=${q}`);
      if (mine !== asked) return;
      rows = imported ? got.rows : got; all = imported ? got.all : got.length;
      draw();
    } catch (e) { say(e); }
  }
  function draw() {
    fill(kinds, KINDS.map(([k, text]) => h('option', { value: k }, `${text}${counts[k] ? ` (${counts[k]})` : ''}`))); kinds.value = kind;
    whose.hidden = !IMPORTED.includes(kind) || !packs[kind];
    for (const [i, b] of [...whose.children].entries()) { b.classList.toggle('on', !!i === imported); b.setAttribute('aria-pressed', !!i === imported); }
    const at = list.scrollTop;
    fill(list, rows.length ? rows.map((r) => { const k = `${kind}:${r.id}`; return h('label', { class: 'pm-row' }, h('input', { type: 'checkbox', checked: picked.has(k), onchange: (e) => { if (e.target.checked) add(r); else picked.delete(k); draw(); } }),
      r.icon ? h('img', { src: `/assets/${r.icon}`, alt: '', loading: 'lazy' }) : null, h('span', null, h('strong', null, r.id), ` ${r.name || '(no name)'}`), r.live ? h('span', { class: 'chip on' }, 'published') : null, r.draft && !r.live ? h('span', { class: 'chip' }, 'draft') : null); })
      : h('p', { class: 'empty' }, find.value ? 'None of yours by that number or name.' : 'You have none of these yet.'));
    list.scrollTop = at;
    foot.textContent = all > rows.length ? `The first ${rows.length} of ${all.toLocaleString('en')}. Type a name or a number to find the others.` : '';
    everyone.disabled = !rows.length; everyone.textContent = rows.length && rows.every((r) => picked.has(`${kind}:${r.id}`)) ? 'Untick these' : 'Tick all of these';
    head.textContent = `In the pack: ${plural(picked.size, 'thing')}`;
    fill(chosen, picked.size ? KINDS.flatMap(([k, text]) => { const of = [...picked.values()].filter((t) => t.kind === k); return of.length ? [h('p', { class: 'pm-kind' }, `${text} (${of.length})`), ...of.map((t) => h('div', { class: 'pm-row' }, h('span', null, h('strong', null, t.id), ` ${t.name || '(no name)'}`), h('button', { type: 'button', class: 'link', 'aria-label': `Take out ${KIND_NAMES[k]} ${t.id}`, onclick: () => { picked.delete(`${k}:${t.id}`); draw(); } }, 'Take out')))] : []; })
      : h('p', { class: 'empty' }, 'Nothing yet. Tick things on the left, from as many kinds as you like.'));
    clear.hidden = !picked.size; back.hidden = !last || !!picked.size; go.disabled = busy || !picked.size;
    keep();
  }
  async function save() {
    if (picked.size > MOST) { toast(`A pack can have up to ${MOST.toLocaleString('en')} things. Make two of them.`, true); return; }
    busy = true; draw(); go.textContent = 'Looking up what they need...';
    try {
      // (one that isn't here any more is taken out, and told of)
      const keys = [...picked.keys()], here = {}, gone = [];
      Object.assign(here, await api('/here', { method: 'POST', body: { keys } }));
      for (const k of keys) if (!['own', 'hand'].includes(here[k]?.here)) { gone.push(`${KIND_NAMES[picked.get(k).kind]} ${picked.get(k).id}`); picked.delete(k); }
      if (gone.length) toast(`No longer here, so left out: ${gone.slice(0, 5).join(', ')}${gone.length > 5 ? ` and ${gone.length - 5} more` : ''}.`, true);
      const [first, ...rest] = picked.values();
      if (!first) return;
      const called = name.value.trim() || 'My pack', file = `pack-${called.normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'voyage'}.zip`;
      await exportRecord({ ...await api(`/c/${first.kind}/${first.id}`), kind: first.kind }, { more: rest.map((t) => [t.kind, t.id]), title: `Export ${called}`, file, pack: { name: called, about: about.value.trim() } });
    } catch (e) { say(e); } finally { busy = false; go.textContent = 'Export pack...'; draw(); }
  }
  const el = h('div', { class: 'pack-maker' },
    h('p', { class: 'muted' }, 'Pick any of your things, of every kind, and save them as one file. What they need (pictures, music, scripts, a map’s monsters...) goes with them. Whoever gets the pack opens it under Import, here.'),
    h('div', { class: 'pm-name' }, h('label', null, 'Name', name), h('label', null, 'About it', about)),
    h('div', { class: 'pm-cols' },
      h('section', null, h('div', { class: 'pm-bar' }, kinds, whose), find, list, foot, h('div', { class: 'side-buttons' }, everyone)),
      h('section', null, head, chosen, h('div', { class: 'side-buttons' }, clear, back))),
    h('div', { class: 'dialog-foot' }, go));
  return { el, show() {
    look();
    api('/own-counts').then((c) => { counts = c; draw(); }, () => { /* only the numbers beside the kinds */ });
    api('/packs').then((c) => { packs = c; draw(); }, () => { /* none */ });
  } };
}
