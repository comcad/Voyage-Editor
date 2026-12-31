/** Who can wear an equip, and what a class of yours can wear, to tick in the side panels; the rule is wearrule.js. */
import { h } from './ui.js';
import { api } from './api.js';
import { GAME_WEARERS, NOBODY, ALL, bitsOf, named, usualWears, classWears, classCan, setWearers } from './wearrule.js';

let known = null, asked = 0;
/** Your classes, asked for again every few seconds at most: [{ id, name, live, wears }]. */
async function classes() {
  if (known && performance.now() - asked < 5000) return known;
  asked = performance.now();
  known = ((await api('/made')).classes || []).map(({ id, name, live, wears }) => ({ id, name: name || `Class ${id}`, live, wears }));
  return known;
}
const tick = (name, on, write, title = null) => h('label', { class: 'check', title }, h('input', { type: 'checkbox', checked: on, onchange: (e) => write(e.target.checked) }), name);

/** The section of an equip's side panel; `touch()`: it was changed. */
export function wearersSide(info, touch) {
  const box = h('div', { class: 'wearers' });
  let list = known || [];
  function draw() {
    const bits = bitsOf(info), own = named(info), all = (Number(info.reqJob) || 0) === 0, can = (c) => classCan(info, c);
    const set = (b, l) => { setWearers(info, b, l); touch(); draw(); }, now = () => list.filter(can).map((c) => c.id);
    box.replaceChildren(
      tick('Everyone', all, (on) => (on ? set(ALL, 'all') : set(0, []))),
      h('div', { class: 'wearers-list' },
        Object.entries(GAME_WEARERS).sort(([a], [b]) => (a === '32' ? -1 : b === '32' ? 1 : a - b)).map(([b, n]) => tick(n, !!(bits & b), (on) => set(on ? bits | b : bits & ~b, own || (all ? list.map((c) => c.id) : null)))),
        list.map((c) => tick(c.live ? c.name : `${c.name} (not published)`, can(c), (on) => set(bits, on ? [...now(), c.id] : now().filter((id) => id !== c.id)), `Your class ${c.id}`))),
      list.length ? h('p', { class: 'muted' }, all ? 'Take the tick off Everyone to choose.' : own ? 'Of your classes, only the ones ticked here.' : 'Your classes go by what each can wear (on the class, in Jobs), until you tick one here.') : null,
      own && !all && list.length ? h('button', { type: 'button', onclick: () => set(bits, null) }, 'Let my classes go by what they can wear') : null);
  }
  draw();
  classes().then((l) => { if (JSON.stringify(l) !== JSON.stringify(list)) { list = l; draw(); } }, () => {});
  return [h('h3', null, 'Who can wear it'), box];
}

/** The section of a class: which of the game's equips it can wear. */
export function wearsSide(rec, touch) {
  const box = h('div', { class: 'wearers-list' }), t = rec.tree;
  const draw = () => box.replaceChildren(...Object.entries(GAME_WEARERS).sort(([a], [b]) => (a === '32' ? -1 : b === '32' ? 1 : a - b)).map(([b, n]) => tick(n, !!(classWears({ id: rec.id, wears: t.wears }) & b), (on) => {
    const v = classWears({ id: rec.id, wears: t.wears }), to = on ? v | b : v & ~b;
    if (to === usualWears(rec.id)) delete t.wears; else t.wears = to || NOBODY;
    touch(); draw();
  })));
  draw();
  return [h('h4', null, 'Equips it can wear'), box, h('p', { class: 'muted' }, 'Everything that is for everyone, and the equips for these jobs. An equip of yours can name the class itself, under Who can wear it.')];
}
