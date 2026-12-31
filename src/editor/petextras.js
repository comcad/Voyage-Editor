/**
 * Beside a pet's board: where players get it, or something for it (the Cash Shop, a monster, an NPC, a quest), what it wears
 * (clothes put on it from a picture: petfit.js), and an animation of it as a GIF.
 */
import { h, toast, dialog, pickFromList, openOnTab, savedElsewhere } from './ui.js';
import { api } from './api.js';
import { loadCanvas } from './picedit.js';
import { fitDialog } from './petfit.js';
import { gifWriter } from './gif.js';
import { hasFrames, numbered, petPoses, PET_POSES } from './pets.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
/** A frame of a pet's animation, links put through, or null. */
export function petPicture(t, pose, f) {
  let v = t[pose]?.[f];
  for (let i = 0; i < 4 && typeof v?._uol === 'string'; i++) { const m = /^\.\.\/([^/]+)\/(\d+)$/.exec(v._uol); v = m ? t[m[1]]?.[m[2]] : null; }
  return isPic(v) ? v : null;
}

// ---------------------------------------------------------------- where players get it
/** `sell`: how the Cash Shop has it: its place there (null: not at all), a price to begin with, and what it is called; `npc`: a shop's price and the most at once; `count`: how many a monster or a quest gives. */
export function sellPanel(c, sell = { shop: 'cat=6&sub=0', price: 4900, what: 'pet' }) {
  const { rec } = c, find = (kind, title) => pickFromList(title, async (q) => (await api(`/c/${kind}?q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })));
  const ready = async () => { if (rec.state?.draft && !c.changed()) return true; return c.save(); };   // (what gives it needs it to be there)
  /** Changes one of the things that can give it, kept as a draft of that thing. */
  const change = async (kind, id, fn, what) => {
    try {
      const { kind: k, id: n, state, ...r } = await api(`/c/${kind}/${id}`);
      if (await fn(r) === false) return;
      await api(`/c/${kind}/${id}`, { method: 'PUT', body: r });
      savedElsewhere(kind, id);
      if (confirm(`${what}\n\nIt is saved as your draft of it, to publish there once the ${sell.what} is published. Open it now?`)) openOnTab(kind, id);
    } catch (e) { toast(e.message, true); }
  };
  async function shop() {
    if (!(await ready())) return;
    const price = h('input', { type: 'number', min: 0, max: 999999999, value: sell.price, required: true }), days = h('input', { type: 'number', min: 1, max: 3650, value: 90 }), ever = h('input', { type: 'checkbox', onchange: () => { days.disabled = ever.checked; } }), note = h('p', { class: 'error', role: 'alert' });
    const sn = await dialog('Sell it in the Cash Shop', (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      try {
        const { sn: n } = await api(`/shop/free?${sell.shop}`);
        await api('/shop', { method: 'PUT', body: { entries: { [n]: { ItemId: rec.id, Count: 1, Price: Math.round(Number(price.value)), Period: ever.checked ? -1 : Math.round(Number(days.value)) || 90, Priority: 9, Gender: 2, OnSale: 1, Class: 0 } } } });
        close(n);
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'Price (NX)', price), h('label', null, sell.what === 'pet' ? 'It lives (days)' : 'It lasts (days)', days), h('label', { class: 'check' }, ever, 'For ever: it never runs out'), note,
    h('p', { class: 'muted' }, `It goes on the shop’s ${sell.tab || 'Pet'} tab as a draft. Publish the ` + sell.what + ' first, then the shop.'), h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Put it in the shop'))));
    if (!sn) return;
    savedElsewhere('cash', sn);
    openOnTab('cash', sn);
  }
  async function monster() {
    if (!(await ready())) return;
    const r = await find('mob', 'Which monster drops it?');
    if (r) await change('mob', r.id, (m) => {
      if (!Array.isArray(m.drops)) { if (!confirm(`${r.label} drops what the game server has for it. With a list of its own it drops only what is on that list: this ${sell.what}, and what you add. Go on?`)) return false; m.drops = []; }
      if (!m.drops.some((d) => d.item === rec.id)) m.drops.push({ item: rec.id, chance: 1000, min: 1, max: sell.count || 1, quest: 0 });
      return true;
    }, `${r.label} drops it, 0.1% of the time.`);
  }
  async function seller() {
    if (!(await ready())) return;
    const r = await find('npc', 'Which NPC sells it?'), [price, many] = sell.npc || [1000000, 1];
    if (r) await change('npc', r.id, (n) => { n.shop = isObj(n.shop) ? n.shop : { sells: [], buys: [], wish: false, closed: false }; if (!n.shop.sells.some((s) => s.item === rec.id)) n.shop.sells.push({ item: rec.id, price, max: many, off: false }); return true; }, `${r.label} sells it for ${price.toLocaleString('en')} mesos.`);
  }
  async function quest() {
    if (!(await ready())) return;
    const r = await find('quest', 'Which quest gives it?');
    if (r) await change('quest', r.id, (q) => {
      const act = (q.tree.Act ??= {}), end = (act[1] = isObj(act[1]) ? act[1] : {}), items = (end.item = isObj(end.item) ? end.item : {});
      if (!Object.values(items).some((x) => x?.id === rec.id)) items[numbered(items).reduce((m, k) => Math.max(m, Number(k) + 1), 0)] = { id: rec.id, count: sell.count || 1 };
      return true;
    }, `Quest ${r.id} gives it when it is finished.`);
  }
  return h('div', { class: 'form-group' }, h('h4', null, 'Where players get it'), h('div', { class: 'side-buttons' }, [...(sell.shop ? [['The Cash Shop...', shop]] : []), ['A monster drops it...', monster], ['An NPC sells it...', seller], ['A quest gives it...', quest]].map(([label, run]) => h('button', { type: 'button', onclick: run }, label))));
}

// ---------------------------------------------------------------- clothes
/** A picture put on the pet, on every frame it has (petfit.js). */
async function putOn(c, equip, name) {
  const { rec } = c, t = rec.tree;
  if (!petPicture(t, 'stand0', numbered(t.stand0)[0])) { toast('It needs pictures of its own first: how it stands, at least.', true); return false; }
  try {
    const worn = await fitDialog({ title: `Put ${name} on`, kind: 'pet', folder: rec.words?.name || `Pet ${rec.id}`, base: `${rec.id}-w${equip}`, pets: [rec.id], many: false, dress: { id: rec.id, name: rec.words?.name || 'it', tree: t, src: c.picSrc, like: rec.state?.assets ? rec.id : rec.pet.like || rec.id } });
    if (!worn) return false;
    rec.pet.clothes[equip] = worn.get(rec.id);
    return true;
  } catch (e) { toast(`It couldn’t be put on: ${e.message}`, true); return false; }
}
export function clothesPanel(c, redo) {
  const { rec } = c, p = rec.pet, things = c.things(), named = (id) => things.equips.find((e) => e.id === Number(id))?.name || `Equip ${id}`, of = rec.state?.assets ? rec.id : p.like;
  const may = (e) => !e?.only || e.only.includes(rec.id), left = (id) => !may(things.equips.find((e) => e.id === Number(id)));
  const game = of ? things.equips.filter((e) => e.pets.includes(of) && !e.own && !p.clothes[e.id]) : [], mine = things.equips.filter((e) => e.own && !p.clothes[e.id] && (e.pets.includes(rec.id) || e.pets.includes(of)));
  return [h('h3', null, 'Clothes'), h('p', { class: 'muted' }, 'Pet equips (hats, scarves, capes) are drawn for each pet apart: one nobody drew for it can be worn, but doesn’t show.'),
    rec.state?.assets ? null : h('div', { class: 'form-group' }, h('strong', null, 'Those of one of the game’s pets'), h('p', { class: 'muted' }, 'For a pet with the same shape and the same frames, as a copy of it has.'),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { const r = await pickFromList('Whose clothes fit it?', async (q) => (await api(`/c/pet?q=${encodeURIComponent(q || '5000')}`)).filter((x) => x.id < 5000200).map((x) => ({ id: x.id, label: x.name || '(no name)' }))); if (r) { p.like = r.id; redo(); } } }, p.like ? `Those of pet ${p.like}` : 'Whose...'),
        p.like ? h('button', { type: 'button', class: 'quiet', onclick: () => { p.like = 0; redo(); } }, 'None') : null)),
    game.length ? h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, `${game.length} of the game’s fit it`)), h('p', { class: 'muted' }, game.map((e) => e.name || e.id).join(', '))) : null,
    mine.length ? h('div', { class: 'form-group' }, h('strong', null, 'Of your pet equips'), h('div', { class: 'side-buttons' }, mine.map((e) => h('button', { type: 'button', title: 'Open it: it is changed there', onclick: () => openOnTab('equip', e.id) }, `${e.name || e.id}${may(e) ? '' : ' (not for it)'}`)))) : null,
    h('h4', null, 'Drawn for it'),
    ...Object.entries(p.clothes).map(([equip, acts]) => h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, named(equip)), h('span', { class: 'muted' }, `${Object.keys(acts).length} animations`)), left(equip) ? h('p', { class: 'muted' }, 'It can’t use this one: which pets can is set on its page under Pet equips. ', h('button', { type: 'button', class: 'link', onclick: () => openOnTab('equip', Number(equip)) }, 'Open it')) : null,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => { if (await putOn(c, equip, named(equip))) redo(); } }, 'Put it on anew...'), h('button', { type: 'button', class: 'quiet danger', onclick: () => { delete p.clothes[equip]; redo(); } }, 'Take it off')),
      petPoses(rec.tree).filter((x) => acts[x]).map((pose) => h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, pose)), numbered(acts[pose]).map((f) => { const n = acts[pose][f]; return h('div', { class: 'tool-row' }, h('span', { class: 'muted' }, `Frame ${f}`), ['x', 'y'].map((a, i) => h('label', { class: 'mini' }, a, h('input', { type: 'number', class: 'deg', value: -(n.origin?.[i] ?? 0), title: 'Where its corner is, from the point the pet stands on', onchange: (e) => { n.origin = [...(n.origin || [0, 0])]; n.origin[i] = -(Math.round(Number(e.target.value)) || 0); redo(); } })))); }))))),
    h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: async () => {
      const r = await pickFromList('Which pet equip?', async (q) => things.equips.filter((e) => !q || `${e.name} ${e.id}`.toLowerCase().includes(q.toLowerCase())).slice(0, 80).map((e) => ({ id: e.id, label: `${e.name || '(no name)'}${e.own ? '  (yours)' : ''}` })));
      if (r && await putOn(c, r.id, r.label)) redo();
    } }, 'Dress it in one, from a picture...')), h('p', { class: 'muted' }, 'One of your own, for this pet or for many, is made under Pet equips.')];
}

// ---------------------------------------------------------------- a GIF
export async function petGif(c, first = 'stand0') {
  const { rec } = c, t = rec.tree, list = petPoses(t).filter((p) => hasFrames(t, p));
  if (!list.length) { toast('It has no pictures yet.', true); return; }
  const pose = h('select', null, list.map((p) => h('option', { value: p, selected: p === first }, PET_POSES[p] ? `${p}  ${PET_POSES[p]}` : p))), scale = h('select', null, [1, 2, 3, 4].map((n) => h('option', { value: n, selected: n === 2 }, `${n} times as large`))), back = h('input', { type: 'color', value: '#ffffff' });
  const go = await dialog('Download GIF', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(true); } }, h('label', null, 'Which animation', pose), h('label', null, 'Size', scale), h('label', null, 'Behind it', back), h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Download'))));
  if (!go) return;
  try {
    const frames = [];
    for (const f of numbered(t[pose.value])) { const n = petPicture(t, pose.value, f); if (n) frames.push({ n, img: await loadCanvas(c.picSrc(n)), o: n.origin || [0, 0] }); }
    const l = Math.max(...frames.map((f) => f.o[0])) + 4, up = Math.max(...frames.map((f) => f.o[1])) + 4, w = l + Math.max(...frames.map((f) => f.img.width - f.o[0])) + 4, hh = up + Math.max(...frames.map((f) => f.img.height - f.o[1])) + 4;
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: hh }), x = cv.getContext('2d', { willReadFrequently: true }), out = gifWriter(w, hh, Number(scale.value));
    for (const f of frames) { x.fillStyle = back.value; x.fillRect(0, 0, w, hh); x.drawImage(f.img, l - f.o[0], up - f.o[1]); out.add(x.getImageData(0, 0, w, hh).data, Math.abs(Number(f.n.delay)) || 120); }
    const url = URL.createObjectURL(out.done());
    h('a', { href: url, download: `${(rec.words?.name || `${rec.kind} ${rec.id}`).replace(/[^\w -]+/g, '') || rec.kind} ${pose.value}.gif` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) { toast(`It couldn’t be made: ${e.message}`, true); }
}
