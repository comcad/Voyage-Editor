/** The tools for the Cash Shop: seeing what is sold, and changing it. */
import { api, str, int, num, bool, one, arr, obj, wrong, itemOf, called, draftsNamed, RESTART, SHOP_NEXT as NEXT } from '../kit.mjs';
import { publish } from './general.mjs';
import { GENDERS, MARKS, MESO, TABS, cleanEntry, contentsOf, entryName, freeSN, inOrder, isMakeable, isPackage, itemKind, movedTo, packageOf, periodWords, placeOf, placed, problemsOf, twinKey } from '../../src/editor/shop.js';
import { shopPaint } from '../../src/editor/shopview.js';
import { canvasOf } from '../draw.mjs';

const MARK = { none: -1, new: 0, sale: 1, hot: 2, event: 3 }, GENDER = { anyone: 2, male: 0, female: 1 };
const clean = (s) => String(s ?? '').trim().toLowerCase();

/** The shop as it is with the drafts in it, and what is asked of it. */
async function theShop() {
  const s = await api('/shop'), rows = new Map(s.items.map(([sn, game, draft, live]) => [sn, { sn, game, live, draft, now: draft || live || game }]));
  const at = (sn) => rows.get(sn)?.now || null, itemName = (id) => s.names[id] || '', is = (id) => (id in s.own ? s.own[id].is : id in s.names ? 'game' : null);
  const name = (sn) => entryName(at(sn), itemName, at), tab = (cat, sub) => s.tabs.find((t) => t.cat === cat && t.sub === sub);
  const on = (cat, sub) => [...rows.values()].filter((r) => { const [c, b] = placeOf(r.sn, r.now); return !r.now.Removed && c === cat && b === sub; }).map((r) => [r.sn, r.now]).sort(inOrder);
  /** Those on sale by what tells two of the same: each of them says who else is like it. */
  const alike = () => { const m = new Map(); for (const { sn, now } of rows.values()) if (now.OnSale && !now.Removed) { const k = twinKey(sn, now); if (m.has(k)) m.get(k).push(sn); else m.set(k, [sn]); } return m; };
  let twins = null;
  const problems = (sn) => {
    const t = at(sn), twin = t.OnSale ? (twins ??= alike()).get(twinKey(sn, t))?.find((n) => n !== sn) ?? null : null;
    return problemsOf(sn, t, { is, at, subs: (c, b) => !!tab(c, b), twin, cash: s.own[t.ItemId]?.cash !== false });
  };
  const line = (sn) => {
    const t = at(sn), r = rows.get(sn), [c, b] = placeOf(sn, t), inside = contentsOf(t);
    return `SN ${sn}: ${name(sn) || '(no name)'} (item ${t.ItemId})${t.Count > 1 ? ` x${t.Count}` : ''}, ${t.Price} ${c === MESO ? 'mesos' : 'NX'}, ${periodWords(t)}, ${TABS[c] || c} > ${tab(c, b)?.name || b}, ${t.OnSale ? 'on sale' : 'not on sale'}${t.Gender !== 2 ? `, ${GENDERS[t.Gender]}` : ''}${MARKS[t.Class] && t.Class >= 0 ? `, marked ${MARKS[t.Class]}` : ''}${inside.length ? `, holds SN ${inside.join(', ')}` : ''}${r.draft ? ' [changed, not published]' : r.live ? ' [the person’s, published]' : ''}${t.Removed ? ' [goes out when published]' : ''}`;
  };
  return { ...s, changed: () => { twins = null; }, rows, at, is, name, tab, on, problems, line };
}
/** A sub-tab from its words ("Hat", "Equip > Hat") or numbers ("2/0"): [cat, sub]. */
function tabFrom(s, v) {
  const m = /^(\d)\s*[/>]\s*(\d{1,2})$/.exec(String(v).trim());
  if (m) return [Number(m[1]), Number(m[2])];
  const w = String(v).split('>').map(clean), sub = w[w.length - 1], hits = s.tabs.filter((t) => clean(t.name) === sub && (w.length < 2 || clean(TABS[t.cat]) === w[0]));
  if (hits.length !== 1) wrong(`${hits.length ? `“${v}” is on more than one tab: say which, as` : `There is no sub-tab “${v}”. There are`} ${(hits.length ? hits : s.tabs).map((t) => `${TABS[t.cat] || t.cat} > ${t.name}`).join(', ')}.`);
  return [hits[0].cat, hits[0].sub];
}

/** The shop's window with a sub-tab open, drawn as the page's "As in the game" draws it. */
async function drawShop(s, [cat, sub], page, a) {
  const icons = new Map(), c = canvasOf(1600, 1200), m = {
    tabs: s.tabs, items: s.rows, icons, at: s.at, name: s.name, problems: s.problems,
    want: async (ids) => { const l = [...new Set(ids)].filter((id) => !icons.has(id)); if (l.length) for (const [id, i] of Object.entries(await api('/shop/icons', { method: 'POST', body: { ids: l } }))) icons.set(Number(id), i); },
  };
  const v = shopPaint(c, m, cat, sub, { picked: () => new Set(), pick() {}, go() {}, turn() {} }, () => {});
  if (page > v.pages) wrong(`That tab has ${v.pages} page${v.pages === 1 ? '' : 's'}.`);
  v.p.page = page - 1;
  await v.load; await v.want(); v.draw();
  for (let i = 0; i < 100 && v.pics().length; i++) { await new Promise((r) => setTimeout(r, 40)); v.draw(); }
  const half = canvasOf(800, 600); half.getContext('2d').drawImage(c, 0, 0, 800, 600);
  a.line(`${TABS[cat] || cat} > ${s.tab(cat, sub)?.name || sub}, page ${page} of ${v.pages}: ${v.count} for sale there, as players see them once everything is published. The character and the bag aren’t drawn.`).show(half);
}

export default [
  {
    name: 'read_shop', title: 'Look in the Cash Shop', readOnly: true,
    description: 'What the Cash Shop sells: its sub-tabs with how much is on each, or the entries of one in the order players see them, or a search through all of it (also what is not on sale). Each entry has its SN (the number edit_shop takes), item, price, days, tab and marks. Changes not published yet are in it and said so.',
    input: obj({ tab: str('One sub-tab: "Equip > Hat"'), query: str('Words of a name, or the start of an SN or an item’s number'), show: one(['on_sale', 'off_sale', 'changed', 'problems', 'all'], 'Which ones; on_sale when left out (all in a search)'), from: int('Go on from this one', { minimum: 0 }), picture: bool('With tab: a picture of the shop’s own window with it open, as players will see it, changes that wait included'), page: int('Which page of it (1); ten are on each', { minimum: 1 }) }),
    async run({ tab, query, show, from = 0, picture, page = 1 }, a) {
      const s = await theShop();
      if (picture) { await drawShop(s, tabFrom(s, tab || wrong('Say which tab: "Equip > Hat".')), page, a); return; }
      const q = clean(query), which = show || (q ? 'all' : 'on_sale');
      if (!tab && !q && (!show || show === 'on_sale')) {
        const n = [...s.rows.values()].filter((r) => r.draft).length;
        a.line(...s.tabs.map((t) => { const l = s.on(t.cat, t.sub); return `${TABS[t.cat] || t.cat} > ${t.name}: ${l.filter(([, x]) => x.OnSale).length} on sale, ${l.length} in all`; }), n ? `${n} changed and not published yet (show: changed).` : 'Nothing waits to be published.');
        return;
      }
      let list = tab ? s.on(...tabFrom(s, tab)) : [...s.rows.values()].map((r) => [r.sn, r.now]).sort(([x], [y]) => x - y);
      if (q) list = list.filter(([sn, t]) => String(sn).startsWith(q) || String(t.ItemId).startsWith(q) || clean(s.name(sn)).includes(q));
      if (which === 'on_sale') list = list.filter(([, t]) => t.OnSale);
      if (which === 'off_sale') list = list.filter(([, t]) => !t.OnSale);
      if (which === 'changed') list = list.filter(([sn]) => s.rows.get(sn).draft || s.rows.get(sn).live);
      if (which === 'problems') list = list.filter(([sn, t]) => (t.OnSale || s.rows.get(sn).draft) && s.problems(sn).length);
      const part = list.slice(from, from + 100);
      a.line(`${list.length} entries${list.length > part.length ? `, ${from} to ${from + part.length - 1} here` : ''}.${from + 100 < list.length ? ` More: from ${from + 100}.` : ''}`, ...part.map(([sn]) => `${s.line(sn)}${which === 'problems' ? `: ${s.problems(sn).map((p) => p.text).join(' ')}` : ''}`));
    },
  },
  {
    name: 'edit_shop', title: 'Change the Cash Shop', idempotent: false,
    description: `Changes what the Cash Shop sells, many entries at once: prices, on or off sale, days, count, who it is for, marks, tab, place, a package’s contents; and puts new things in it: any item of the game’s or the person’s (item with tab), or a package (contents with name). All of it is saved as changes that wait, or none; publish puts them in the game. ${NEXT} An item of the person’s has to be published too: it is published along.`,
    input: obj({
      entries: arr(obj({
        sn: int('The entry to change, from read_shop; left out: a new one'), item: str('What it sells: an item’s number or name'), tab: str('The sub-tab it is on: "Equip > Hat". Needed for a new one'),
        price: int('In NX (mesos on the tab For mesos)', { minimum: 0 }), price_percent: num('Its price as a percentage of what it is now: 80 takes a fifth off', { minimum: 1, maximum: 1000 }), on_sale: bool('Whether players can buy it'),
        days: int('How many days it lasts; -1 never runs out. For a new one 90 when left out', { minimum: -1, maximum: 9999 }), count: int('How many they get', { minimum: 1 }), gender: one(Object.keys(GENDER), 'Who can buy it'), mark: one(Object.keys(MARK), 'The sticker on it'),
        place: int('Where on its sub-tab, 1 first', { minimum: 1 }), name: str('A package’s name'), contents: arr(int('An SN'), 'What is in a package, by SN', { maxItems: 30 }), look: int('A package’s picture: the number of a package of the game’s (9100000 and on)'),
        revert: bool('Back to the game’s own entry; one of the person’s goes out of the shop'),
      }), 'What to change', { minItems: 1, maxItems: 500 }),
      publish: bool('Put it in the game too'),
    }, ['entries']),
    async run({ entries, publish: pub }, a) {
      const s = await theShop(), saved = new Map(), put = (sn, t) => { const c = cleanEntry(t), r = s.rows.get(sn) || { sn, game: null, live: null }; s.rows.set(sn, { ...r, draft: c, now: c }); saved.set(sn, c); s.changed(); };
      const told = [];
      for (const e of entries) {
        let sn = e.sn ?? null, t = sn === null ? null : s.at(sn);
        if (sn !== null && !t) wrong(`There is no entry with SN ${sn}. read_shop finds them.`);
        if (e.revert) { if (!t) wrong('revert needs an sn.'); const g = s.rows.get(sn).game; put(sn, g || { ...t, Removed: 1 }); told.push(sn); continue; }
        const goes = e.tab === undefined ? null : tabFrom(s, e.tab);
        if (!t) {
          if (!goes) wrong('A new entry needs its tab, as "Equip > Hat".');
          if (e.item === undefined && !e.contents) wrong('A new entry needs its item, or contents for a package.');
          if (e.price === undefined) wrong('A new entry needs its price.');
          sn = freeSN(...goes, (n) => s.rows.has(n));
          if (!sn) wrong('There is no number left on that tab.');
          t = { ItemId: e.contents ? e.look || 9101001 : 0, Count: 1, Price: 0, Period: 90, Priority: 9, Gender: 2, OnSale: 1, Class: -1 };
        } else { t = { ...t }; delete t.Removed; }
        if (e.item !== undefined) {
          const id = /^\d+$/.test(e.item.trim()) ? Number(e.item) : (await itemOf(e.item, a)).id, it = await api(`/shop/item/${id}`);
          if (!it.is) wrong(`There is no item ${id}.`);
          t.ItemId = id; s.names[id] = it.name; if (it.is !== 'game') s.own[id] = it;
        }
        if (e.contents || e.name !== undefined || e.look) {
          if (e.look) t.ItemId = e.look;
          if (!isPackage(t.ItemId)) wrong(`SN ${sn} isn’t a package: name, contents and look are for packages.`);
          if (e.contents) { for (const n of e.contents) if (!s.at(n)) wrong(`There is no entry with SN ${n} to put in the package.`); t.Package = packageOf(e.contents); }
          if (e.name !== undefined) t.Name = e.name;
        }
        if (e.price !== undefined) t.Price = e.price;
        if (e.price_percent !== undefined) t.Price = Math.max(1, Math.round((t.Price * e.price_percent) / 100));
        if (e.on_sale !== undefined) t.OnSale = e.on_sale ? 1 : 0;
        if (e.days !== undefined) t.Period = e.days;
        if (e.count !== undefined) t.Count = e.count;
        if (e.gender) t.Gender = GENDER[e.gender];
        if (e.mark) t.Class = MARK[e.mark];
        if (goes) { if ((goes[0] === MESO) !== (placeOf(sn, null)[0] === MESO)) wrong('What is sold for mesos can’t be moved to or from the other tabs: make a new entry there.'); if (String(placeOf(sn, t)) !== String(goes)) t = movedTo(sn, t, ...goes); }
        put(sn, t);
        if (e.place !== undefined) { const rest = s.on(...placeOf(sn, s.at(sn))).filter(([n]) => n !== sn); for (const [n, x] of placed(rest, [[sn, s.at(sn)]], Math.min(e.place - 1, rest.length))) put(n, x); }
        told.push(sn);
      }
      await api('/shop', { method: 'PUT', body: { entries: Object.fromEntries(saved) } });
      a.did(`changed ${told.length === 1 ? `the Cash Shop entry ${told[0]} “${s.name(told[0])}”` : `${told.length} entries of the Cash Shop`}`).line(`Saved ${told.length} as changes that wait to be published:`, ...told.slice(0, 60).map((sn) => `- ${s.line(sn)}`), told.length > 60 && `and ${told.length - 60} more.`);
      const odd = told.flatMap((sn) => s.problems(sn).map((p) => `SN ${sn}: ${p.text}`));
      if (pub) {
        if (!a.may.publish) { a.note('This key may not publish, so the changes wait: the person publishes them on the editor’s Cash Shop tab.'); return; }
        const along = [];
        for (const sn of saved.keys()) { const t = s.at(sn); if (!t.Removed && isMakeable(t.ItemId)) for (const x of await draftsNamed('cash', { tree: t })) if (x.kind !== 'cash' && !along.some((y) => y.kind === x.kind && y.id === x.id)) along.push(x); }
        const seen = new Set(), items = [];
        for (const x of along) items.push(...await publish(x.kind, x.id, a, { seen }));
        await api('/shop/publish', { method: 'POST', body: { sns: [...saved.keys()] } });
        a.did(`published ${told.length} of the Cash Shop`).line(`Published. ${NEXT}`, items.length && `Published with it: ${items.join(', ')}. ${RESTART}`);
      } else if (odd.length) a.line('To look at:', ...odd.slice(0, 20).map((x) => `- ${x}`));
    },
  },
  {
    name: 'shop_drafts', title: 'Whole drafts of the Cash Shop', idempotent: false,
    description: 'Drafts of the whole Cash Shop, kept side by side: each zip brought in with import_zip is one. list says which there are; look what one has; keep makes one of the shop as it is now, with its changes; publish puts one in the game, in place of what is published (which is kept as a draft first) or, with add, beside it; rename and delete; load puts what one has among the changes that wait in the shop now, to change it further.',
    input: obj({ do: one(['list', 'look', 'keep', 'load', 'publish', 'rename', 'delete'], 'What to do'), draft: str('Which one: its name or its id'), name: str('For keep and rename'), add: bool('With publish: keep what is published now too') }, ['do']),
    async run({ do: what, draft, name, add }, a) {
      const all = await api('/shop/kept');
      if (what === 'list') { a.line(...all.map((k) => `“${k.name}” (${k.id}): ${k.count} entries${k.live ? ', in the game now' : ''}`), !all.length && 'There are none.'); return; }
      const s = await theShop();
      if (what === 'keep') {
        const mine = [...s.rows.values()].filter((r) => (r.draft || r.live) && !r.now.Removed);
        if (!mine.length) wrong('Nothing in the shop is changed, so there is nothing to keep.');
        const k = await api('/shop/kept', { method: 'POST', body: { name: name || '', entries: Object.fromEntries(mine.map((r) => [r.sn, r.now])) } });
        a.did(`kept the Cash Shop as the draft “${k.name}”`).line(k.had ? `It is there already, as “${k.name}”.` : `Kept as “${k.name}” (${k.id}), ${mine.length} entries.`); return;
      }
      const k = all.find((x) => x.id === draft) || all.find((x) => clean(x.name) === clean(draft)) || wrong(`There is no draft of the shop “${draft ?? ''}”. There are: ${all.map((x) => x.name).join(', ') || 'none'}.`);
      if (what === 'rename') { const r = await api(`/shop/kept/${k.id}`, { method: 'PUT', body: { name: name || '' } }); a.did(`renamed a draft of the Cash Shop to “${r.name}”`).line(`It is called “${r.name}” now.`); return; }
      if (what === 'delete') { await api(`/shop/kept/${k.id}`, { method: 'DELETE' }); a.did(`deleted the draft “${k.name}” of the Cash Shop`).line(`Deleted “${k.name}”. What players have stays.`); return; }
      const { entries } = await api(`/shop/kept/${k.id}`), ids = new Set();
      if (what === 'load') { await api('/shop', { method: 'PUT', body: { entries } }); a.did(`put the draft “${k.name}” among the changes of the Cash Shop`).line(`${Object.keys(entries).length} entries of “${k.name}” are among the changes that wait now, over what was changed of the same ones. edit_shop changes them further; other changes stay as they are.`); return; }
      for (const [sn, t] of Object.entries(entries)) { const r = s.rows.get(Number(sn)) || { sn: Number(sn), game: null, live: null }; s.rows.set(Number(sn), { ...r, draft: null, live: null, now: t }); }
      for (const t of Object.values(entries)) if (t.OnSale) for (const id of [t.ItemId, ...contentsOf(t).map((sn) => s.at(sn)?.ItemId)]) if (id && isMakeable(id)) ids.add(id);
      const items = await Promise.all([...new Set([...ids, ...Object.values(entries).map((t) => t.ItemId)])].filter((id) => !(id in s.names) || id in s.own).map((id) => api(`/shop/item/${id}`).then((i) => { s.names[id] = i.name; return { id, ...i }; })));
      const lost = items.filter((i) => !i.is).map((i) => i.id);
      if (lost.length) a.note(`There is no item ${lost.join(', ')} here: what sells it stays off sale.`);
      if (what === 'look') { a.line(`“${k.name}”, ${k.count} entries:`, ...Object.keys(entries).slice(0, 200).map((sn) => `- ${s.line(Number(sn))}`), k.count > 200 && `and ${k.count - 200} more.`); return; }
      if (!a.may.publish) wrong('This key may not publish. The person can publish it on the editor’s Cash Shop tab, or let this key publish on the AI tab.');
      const seen = new Set(), along = [];
      for (const i of items) if (i.is === 'draft' && ids.has(i.id)) along.push(...await publish(itemKind(i.id), i.id, a, { seen }));
      const r = await api(`/shop/kept/${k.id}/publish`, { method: 'POST', body: { add: !!add } });
      a.did(`published the draft “${k.name}” of the Cash Shop`).line(`Published “${k.name}”. ${NEXT}`, r.before && `What was published before is the draft “${r.before.name}”.`, along.length && `Published with it: ${along.join(', ')}. ${RESTART}`);
    },
  },
];
