/**
 * A new beauty parlour (New... on Player > Beauty parlours): an NPC made for it on the spot, looking like another or
 * from a picture, or an NPC that is there already, the game's or yours. Which of your styles it offers comes after.
 */
import { h, fill, dialog, settled } from './ui.js';
import { api } from './api.js';
import { picturesWindow } from './pictures.js';

/** An NPC's look with nothing of what it does: neither its script nor what it says by itself. */
async function looksOf(id) {
  let { tree } = await api(`/c/npc/${id}`);
  for (let i = 0; i < 4 && !tree.stand && Number(tree.info?.link); i++) ({ tree } = await api(`/c/npc/${Number(tree.info.link)}`));   // (one drawn as another)
  tree = structuredClone(tree);
  tree.info = { ...tree.info };
  for (const k of ['script', 'speak', 'link', 'shop', 'quest']) delete tree.info[k];
  return tree;
}

/**
 * Asks which NPC it is and makes it when it is a new one (a draft: it is published with the parlour).
 * games: the game's own salons, [{ id, name }]. Resolves to { id, name, made } or nothing.
 */
export function newSalon(games) {
  return dialog('A new beauty parlour', (close) => {
    let isNew = true, like = null, picture = null, list = [];
    const btn = (label, onclick, more = {}) => h('button', { type: 'button', onclick, ...more }, label);
    const ways = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which NPC' }), body = h('div', { class: 'form' });
    const rows = h('div', { class: 'pick-list ns-list' }), find = h('input', { type: 'search', placeholder: 'Any NPC, by number or name', 'aria-label': 'Find an NPC' });
    const name = h('input', { type: 'text', maxlength: 60, required: true, placeholder: 'Its name over its head' }), func = h('input', { type: 'text', maxlength: 60, value: 'Beauty Parlour' }), id = h('input', { type: 'number', required: true, min: 1, max: 9999999 }), note = h('p', { class: 'error', role: 'alert' });
    const fromPicture = btn('From a picture...', async () => { const p = await picturesWindow('npc', { pick: true, folder: null }); if (!p) return; picture = p; like = null; fromPicture.textContent = `The picture ${p.label || p.name}`; mark(); });
    const mark = () => { for (const b of rows.querySelectorAll('button')) { const on = isNew && Number(b.dataset.id) === like?.id; b.classList.toggle('on', on); if (isNew) b.setAttribute('aria-pressed', on); } if (like) fromPicture.textContent = 'From a picture...'; };
    const pick = (r) => { if (!isNew) { close({ id: r.id, name: r.name || '' }); return; } like = r; picture = null; mark(); };
    const search = settled(async (q) => {
      const mine = q ? [] : await api('/c/npc?own=1').catch(() => []);
      list = q ? await api(`/c/npc?q=${encodeURIComponent(q)}`).catch(() => []) : [...mine, ...games.filter((g) => !mine.some((m) => m.id === g.id))];
      const shown = list.slice(0, 120), one = (r) => { const pic = h('span', { class: 'ns-pic' }); return btn([pic, h('span', null, h('strong', null, r.name || 'No name'), h('small', { class: 'muted' }, `${r.id}${r.sub ? ` · ${r.sub}` : ''}${r.draft || r.live ? ' · yours' : ''}`))], () => pick(r), { 'data-id': r.id }); };
      fill(rows, shown.length ? shown.map(one) : h('p', { class: 'empty' }, 'No NPC by that number or name.')); mark();
      for (let i = 0; i < shown.length; i += 60) {
        const now = list, got = await api('/thumbs/npc', { method: 'POST', body: { ids: shown.slice(i, i + 60).map((r) => r.id) } }).catch(() => ({}));
        if (now !== list) return;
        for (const [n, src] of Object.entries(got)) { const at = src && rows.querySelector(`[data-id="${n}"] .ns-pic`); if (at) fill(at, h('img', { src: `/assets/${src}`, alt: '', onerror: (e) => e.target.remove() })); }
      }
    });
    find.addEventListener('input', () => search(find.value.trim()));
    async function make(e) {
      e.preventDefault(); note.textContent = '';
      const n = Number(id.value), called = name.value.trim(), go = e.submitter;
      if (!called) { note.textContent = 'Give it a name.'; return; }
      if (!like && !picture) { note.textContent = 'Say what it looks like: an NPC from the list, or a picture.'; return; }
      if (go) go.disabled = true;
      try {
        const there = await api(`/c/npc/${n}/state`);
        if (there.assets || there.draft || there.live) { note.textContent = `NPC ${n} is there already. Take a free number, or pick that one under An NPC that is there.`; return; }
        const tree = like ? await looksOf(like.id) : { info: {}, stand: { 0: { origin: [Math.round(picture.w / 2), picture.h], _w: picture.w, _h: picture.h, _canvas: `_custom/npc/${picture.name}.png`, z: 0, delay: 200 } } };
        await api(`/c/npc/${n}`, { method: 'PUT', body: { tree, words: { name: called, func: func.value.trim() } } });
        close({ id: n, name: called, made: true });
      } catch (err) { note.textContent = err.message; } finally { if (go) go.disabled = false; }
    }
    function draw() {
      fill(ways, [[true, 'A new NPC'], [false, 'An NPC that is there']].map(([v, label]) => btn(label, () => { isNew = v; draw(); }, { class: v === isNew ? 'on' : null, 'aria-pressed': v === isNew })));
      fill(body, isNew ? h('form', { class: 'form', onsubmit: make }, h('label', null, 'Name', name), h('label', null, 'What it is (under its name)', func), h('strong', null, 'It looks like'), find, rows, h('div', { class: 'side-buttons' }, fromPicture),
        h('label', null, 'Number', id), note, h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it')))
        : [h('p', { class: 'muted' }, 'Whatever it does already stays: players are asked what they want. Yours and the game’s salons are listed; type to find any other.'), find, rows]);
      mark();
    }
    api('/free/npc').then((r) => { id.value ||= r.id; }, () => { /* one is typed */ });
    draw(); search('');
    return [ways, body];
  });
}
