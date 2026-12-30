/**
 * The Cash Shop tab: the shop as players have it, tab by tab, to change: what is on sale and where, prices, how long
 * things last, marks and packages, and items of your own put in it.
 *
 * Every change is kept as a draft at once and can be undone (Undo, Redo); nothing reaches players until Publish, which
 * shows first what will change. What an entry is, and what publishing writes, is in shop.js; the shop as the game shows
 * it is drawn by shopview.js; the windows it opens are in shopdialogs.js.
 */
import { topBar } from './topbar.js';
import { noneWords, whosePick } from './whose.js';
import { draftsDialog } from './shopdrafts.js';
import { h, fill, toast, settled, openOnTab, askedToOpen } from './ui.js';
import { api } from './api.js';
import { filesMoved } from './filebar.js';
import { filesOfRecord } from './files.js';
import { editJson } from './jsonedit.js';
import { exportShop } from './import.js';
import { shopView } from './shopview.js';
import { addDialog, contentsDialog, packageDialog, publishDialog } from './shopdialogs.js';
import {
  GENDERS, MARKS, MESO, PACKAGE, TABS, cleanEntry, contentsOf, entryName, inOrder, isEquip, isMakeable, isMeso, isPackage, isPet,
  itemKind, movedTo, packageOf, periodWords, placeOf, placed, problemsOf, sameEntry, twinKey,
} from './shop.js';

const SHOW = 240;   // (cards shown at once, before "Show more")
const DAYS = [[1, '1 day'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [90, '90 days'], [180, '180 days'], [365, '1 year'], [-1, 'Never runs out']];
const VIEWS = [['on', 'On sale'], ['off', 'Not on sale'], ['all', 'Everything'], ['look', 'To look at']];
export const FIELD = { ItemId: 'Item', Count: 'How many', Price: 'Price', Period: 'Lasts', Priority: 'Priority', Gender: 'For', OnSale: 'On sale', Class: 'Mark', Category: 'Tab', Order: 'Place', Name: 'Name', Package: 'Contents', Removed: 'In the list' };
const num = (n) => Number(n).toLocaleString('en-US');
export const priceWords = (sn, t) => `${num(t.Price)} ${isMeso(sn) ? 'mesos' : 'NX'}`;

/** The shop's data and what is changed in it; the page and its windows work on this. */
export function shopModel() {
  const m = { items: new Map(), names: {}, own: {}, tabs: [], icons: new Map(), undone: [], done: [], ready: false };
  let saving = Promise.resolve();
  const asked = new Map();
  m.nameOf = (id) => m.names[id] || '';
  m.at = (sn) => m.items.get(sn)?.now || null;
  m.is = (id) => (m.own[id] ? m.own[id].is : id in m.names ? 'game' : null);
  m.subs = (cat, sub) => m.tabs.some((t) => t.cat === cat && t.sub === sub);
  m.name = (sn, t = m.at(sn)) => (t ? entryName(t, m.nameOf, m.at) || `Item ${t.ItemId}` : `SN ${sn}`);
  m.tabName = (cat, sub) => (cat === MESO ? 'For mesos' : `${TABS[cat] || `Tab ${cat}`} › ${m.tabs.find((t) => t.cat === cat && t.sub === sub)?.name || `${sub}, not shown`}`);
  m.publishedOf = (e) => e.live || e.game;
  m.changed = () => [...m.items.values()].filter((e) => e.draft);
  m.load = async () => {
    const d = await api('/shop');
    m.tabs = d.tabs.filter((t) => t.cat !== MESO); m.names = d.names; m.own = d.own; m.file = d.file;
    m.items = new Map(d.items.map(([sn, game, draft, live, came]) => [sn, { sn, game, draft, live, came: !!came, now: draft || live || game }]));
    m.ready = true; m.count();
  };
  /** Which are twice on a tab, counted again after each change. */
  m.count = () => {
    m.twins = new Map();
    for (const { sn, now: t } of m.items.values()) if (t.OnSale && !t.Removed) { const k = twinKey(sn, t); (m.twins.get(k) || m.twins.set(k, []).get(k)).push(sn); }
  };
  m.problems = (sn, t = m.at(sn)) => {
    const twin = t.OnSale ? m.twins.get(twinKey(sn, t))?.find((n) => n !== sn) : null;
    return problemsOf(sn, t, { is: m.is, at: m.at, subs: m.subs, twin, cash: m.own[t.ItemId]?.cash !== false });
  };
  const put = (sn, tree) => {
    const e = m.items.get(sn) || { sn, game: null, live: null };
    const base = m.publishedOf(e);
    e.draft = tree && !sameEntry(tree, base) && !(tree.Removed && !e.live) ? cleanEntry(tree) : null;
    e.now = e.draft || base;
    if (e.now) m.items.set(sn, e); else m.items.delete(sn);
  };
  /** Sends what is given ({ SN: tree }), one sending after another. */
  const send = (entries) => { saving = saving.then(() => api('/shop', { method: 'PUT', body: { entries } })).catch(async (e) => { toast(`It could not be saved: ${e.message}`, true); await m.load(); m.moved?.(); }); return saving; };
  const gone = (t) => ({ ...t, Removed: 1 });
  /** Changes entries (Map sn -> tree), says what was done (`words`), and can take it back. */
  m.change = (map, words) => {
    const step = { words, was: [], is: [] };
    for (const [sn, tree] of map) {
      const was = m.at(sn), is = cleanEntry(tree);
      if (was && sameEntry(was, is)) continue;
      step.was.push([sn, was || gone(is)]); step.is.push([sn, is]);
    }
    if (!step.is.length) return false;
    m.done.push(step); if (m.done.length > 200) m.done.shift();
    m.undone = [];
    apply(step.is);
    return true;
  };
  const apply = (list) => { for (const [sn, t] of list) put(sn, t); m.count(); send(Object.fromEntries(list)); m.moved?.(); };
  m.undo = () => { const s = m.done.pop(); if (!s) return; m.undone.push(s); apply(s.was); toast(`Undone: ${s.words}`); };
  m.redo = () => { const s = m.undone.pop(); if (!s) return; m.done.push(s); apply(s.is); toast(`Done again: ${s.words}`); };
  m.saved = () => saving;
  /** Takes in an item the shop hasn't had yet: its name, and whether it is yours. */
  m.learn = async (id) => { const i = await api(`/shop/item/${id}`); if (i.is) m.names[id] = i.name; if (i.is && i.is !== 'game') m.own[id] = i; return i; };
  m.learnRow = (r) => { m.names[r.id] = r.name; };
  /** The pictures of these items, those not known asked for; tells `then` when there are more. */
  m.want = async (ids, then = () => {}) => {
    const all = [...new Set(ids)].filter((id) => !m.icons.has(id)), list = all.filter((id) => !asked.has(id)), parts = [];
    for (let i = 0; i < list.length; i += 40) parts.push(list.slice(i, i + 40));
    let lane = [null, null, null];
    parts.forEach((part, i) => {   // (three at a time; what is asked for already is waited for, not asked again)
      const p = Promise.resolve(lane[i % 3]).then(async () => {
        for (let tries = 1; ; tries++) {
          try { for (const [id, icon] of Object.entries(await api('/shop/icons', { method: 'POST', body: { ids: part } }))) m.icons.set(Number(id), icon); break; } catch { if (tries > 2) break; await new Promise((r) => setTimeout(r, 700 * tries)); }
        }
        for (const id of part) asked.delete(id);
      });
      lane = lane.with(i % 3, p);
      for (const id of part) asked.set(id, p);
    });
    await Promise.all([...new Set(all.map((id) => asked.get(id)))].map((p) => p?.then(() => then())));
  };
  m.forgetIcons = () => { for (const id of Object.keys(m.own)) { m.icons.delete(Number(id)); asked.delete(Number(id)); } };
  /** A new entry's number on a tab. */
  m.free = async (cat, sub) => { await saving; let { sn } = await api(`/shop/free?cat=${cat}&sub=${sub}`); while (m.items.has(sn)) sn++; return sn; };
  return m;
}

/** An item's picture, filled in when it comes. */
export function iconOf(m, id, big = false) {
  const el = h('span', { class: `cs-icon${big ? ' big' : ''}` }); el.dataset.item = id;
  drawIcon(m, el);
  return el;
}
function drawIcon(m, el) {
  const id = Number(el.dataset.item), i = m.icons.get(id), k = el.classList.contains('big') ? 2 : 1;
  el.classList.toggle('waits', !m.icons.has(id) || !!i);
  if (i) {
    const img = h('img', { src: i.src, alt: '', draggable: false, width: i.w * k, height: i.h * k });
    let tries = 0;
    img.onload = () => el.classList.remove('waits');
    // (one that didn't come is asked for again)
    img.onerror = () => { if (++tries < 4) setTimeout(() => { img.src = `${i.src}?again=${tries}`; }, 600 * tries); else { el.classList.remove('waits'); fill(el, h('span', { class: 'muted', title: 'Its picture could not be read' }, '?')); } };
    fill(el, img);
  } else if (m.icons.has(id)) fill(el, h('span', { class: 'muted', title: 'It has no picture' }, '?'));
}
/** Asks for the pictures of what is in `root`, and puts them in as they come. */
export function fillIcons(m, root) {
  const els = [...root.querySelectorAll('.cs-icon')], put = () => { for (const e of els) if (!e.firstElementChild) drawIcon(m, e); };
  put();
  m.want(els.map((e) => Number(e.dataset.item)), put);
}

/** What changed between two trees, in words: [[what, before, after]]. */
export function differences(m, sn, a, b) {
  const say = (t, k) => {
    if (!t) return '';
    if (k === 'Category') return m.tabName(...placeOf(sn, t));
    if (k === 'OnSale') return t.OnSale ? 'yes' : 'no';
    if (k === 'Price') return priceWords(sn, t);
    if (k === 'Period') return periodWords(t);
    if (k === 'Class') return MARKS[t.Class] || `mark ${t.Class}`;
    if (k === 'Gender') return GENDERS[t.Gender] || 'Anyone';
    if (k === 'ItemId') return `${m.nameOf(t.ItemId)} (${t.ItemId})`;
    if (k === 'Package') return contentsOf(t).map((n) => m.name(n)).join(', ') || 'nothing';
    if (k === 'Order') return t.Order === undefined ? 'by its number' : 'moved';
    return String(t[k] ?? '');
  };
  return Object.keys(FIELD).filter((k) => k !== 'Removed' && (k === 'Category' ? placeOf(sn, a || b).join() !== placeOf(sn, b || a).join() : JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]))).map((k) => [FIELD[k], say(a, k), say(b, k)]);
}

export function cashShopTab(host) {
  const m = shopModel();
  let view = 'on', from4 = 'all', tab = { cat: 1, sub: 0 }, q = '', most = SHOW, shown = [], last = null, game = null, shownGame = false;
  const picked = new Set();
  const side = h('aside', { class: 'thing-side cs-side' }), head = h('div', { class: 'cs-head' }), grid = h('div', { class: 'cs-grid', role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': 'What is for sale' }), inspect = h('aside', { class: 'cs-inspect' }), stage = h('div', { class: 'cs-main' }, head, h('div', { class: 'cs-body' }, grid, inspect));
  fill(host, h('div', { class: 'things' }, side, stage));

  // ---------------------------------------------------------------- what is listed
  const inView = (e) => {
    const own = !!(e.draft || e.live);
    if (from4 === 'mine' ? !own || e.came : from4 === 'pack' ? !e.came : e.now.Removed || (from4 === 'game' && own)) return false;
    if (view === 'on') return !!e.now.OnSale;
    if (view === 'off') return !e.now.OnSale;
    if (view === 'look') return (e.now.OnSale || e.draft || e.live) && m.problems(e.sn).length > 0;
    return true;
  };
  const words = () => q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (e, ws) => { const text = `${m.name(e.sn)} ${e.sn} ${e.now.ItemId}`.toLowerCase(); return ws.every((w) => text.includes(w)); };
  const onTab = (e) => { if (!tab) return true; const [c, s] = placeOf(e.sn, e.now); return c === tab.cat && (tab.sub === null || s === tab.sub); };
  /** One sub-tab in its own order: the only list that can be dragged into another. */
  const canOrder = () => !!tab && tab.sub !== null && tab.cat !== MESO && !q && (view === 'on' || view === 'all');
  function list() {
    const ws = words(), out = [...m.items.values()].filter((e) => inView(e) && (ws.length ? matches(e, ws) : onTab(e)));
    return out.sort((a, b) => { const [ac, as] = placeOf(a.sn, a.now), [bc, bs] = placeOf(b.sn, b.now); return ac - bc || as - bs || inOrder([a.sn, a.now], [b.sn, b.now]); });
  }

  // ---------------------------------------------------------------- the side: finding, and the shop's tabs
  const find = h('input', { type: 'search', placeholder: 'Search the whole shop: name or number', 'aria-label': 'Search the shop', oninput: settled((e) => { q = e.target.value; most = SHOW; draw(); }, 160) });
  const pickView = h('select', { 'aria-label': 'Which to show', onchange: (e) => { view = e.target.value; most = SHOW; if (view === 'look') tab = null; else tab ??= { cat: 1, sub: 0 }; draw(); } });
  const pickWhose = whosePick((v) => { from4 = v; most = SHOW; if (v === 'mine' || v === 'pack') { view = 'all'; tab = null; } draw(); });
  const tree = h('div', { class: 'cs-tabs' });
  fill(side, h('div', { class: 'cs-adds' }, h('button', { type: 'button', class: 'primary', onclick: () => add() }, 'Add an item...'), h('button', { type: 'button', onclick: () => addPackage() }, 'New package...'), h('button', { type: 'button', title: 'Whole shops kept side by side: imported ones and your own. Publish the one you want', onclick: () => openDrafts() }, 'Drafts of the shop...')), pickWhose.el, find, pickView, tree);

  function drawSide() {
    const counts = new Map(), n = { on: 0, off: 0, all: 0, look: 0 }, was = view;
    for (const e of m.items.values()) for (const [v] of VIEWS) { view = v; if (inView(e)) n[v]++; }
    view = was;
    for (const e of m.items.values()) if (inView(e)) { const [c, s] = placeOf(e.sn, e.now); for (const k of [`${c}`, `${c}:${s}`]) counts.set(k, (counts.get(k) || 0) + 1); }
    fill(pickView, VIEWS.map(([v, name]) => h('option', { value: v, selected: v === view }, `${name} (${num(n[v])})`)));
    const row = (cat, sub, name, k) => {
      const on = !q && tab && tab.cat === cat && tab.sub === sub;
      const b = h('button', { type: 'button', class: `cs-tab${sub === null ? ' top-tab' : ''}${on ? ' on' : ''}`, 'aria-current': on ? 'true' : null, onclick: () => { tab = { cat, sub }; q = find.value = ''; most = SHOW; picked.clear(); draw(); grid.scrollTop = 0; } }, h('span', null, name), h('span', { class: 'muted num' }, num(counts.get(k) || 0)));
      if (sub !== null && cat !== MESO) dropOn(b, () => moveTo(cat, sub));
      return b;
    };
    const cats = [...new Set(m.tabs.map((t) => t.cat))], hidden = [...new Set([...m.items.values()].filter((e) => { const [c, s] = placeOf(e.sn, e.now); return inView(e) && c !== MESO && !m.subs(c, s); }).map((e) => placeOf(e.sn, e.now).join(':')))].sort();
    fill(tree,
      h('button', { type: 'button', class: `cs-tab top-tab${!q && !tab ? ' on' : ''}`, onclick: () => { tab = null; q = find.value = ''; most = SHOW; draw(); } }, h('span', null, 'Every tab'), h('span', { class: 'muted num' }, num(n[view]))),
      cats.map((c) => { const subs = m.tabs.filter((t) => t.cat === c); return subs.length === 1 ? row(c, subs[0].sub, TABS[c], `${c}`) : [row(c, null, TABS[c], `${c}`), subs.map((t) => row(c, t.sub, t.name, `${c}:${t.sub}`))]; }),
      row(MESO, null, 'For mesos', `${MESO}`),
      hidden.length ? [h('p', { class: 'cs-note muted' }, 'On tabs players can’t open:'), hidden.map((k) => { const [c, s] = k.split(':').map(Number); return row(c, s, `${TABS[c] || c}, ${s}`, k); })] : null);
    // (one sub-tab of its own row takes things dropped on it; a tab with several doesn't)
  }

  // ---------------------------------------------------------------- the bar over the list
  function drawHead() {
    const changes = m.changed(), step = m.done[m.done.length - 1], back = m.undone[m.undone.length - 1];
    const title = q ? `“${q}”` : !tab ? VIEWS.find(([v]) => v === view)[1] : tab.cat === MESO ? 'For mesos' : tab.sub === null ? TABS[tab.cat] : m.tabName(tab.cat, tab.sub);
    const all = [...m.items.values()], mine = all.filter((e) => e.draft || e.live), some = [...picked].filter((sn) => m.items.has(sn));
    topBar(head, { name: title, undo: { can: !!step, run: m.undo, title: step ? `Undo: ${step.words}` : 'Nothing to undo' }, redo: { can: !!back, run: m.redo, title: back ? `Redo: ${back.words}` : 'Nothing to redo' },
      about: [h('div', { class: 'segmented', role: 'group', 'aria-label': 'What to show' }, [[false, 'List', 'What is for sale, to change it'], [true, 'As in the game', 'The shop as players will see it, with your changes in it']].map(([v, n, t]) => h('button', { type: 'button', title: t, class: v === shownGame ? 'on' : null, 'aria-pressed': v === shownGame, disabled: v && (!tab || tab.cat === MESO), onclick: () => { if (v !== shownGame) { shownGame = v; draw(); } } }, n))),
        h('span', { class: `chip${changes.length ? ' warn' : ''}` }, changes.length ? `${num(changes.length)} change${changes.length === 1 ? '' : 's'} to publish` : 'Everything is published'), h('span', { class: 'muted' }, `${num(shown.length)} ${shown.length === 1 ? 'entry' : 'entries'}`)],
      exportZip: some.length || mine.length ? () => exportThem(some.length ? some : mine.map((e) => e.sn)) : null, json: () => jsonOfAll(), publish: changes.length ? () => publish() : null,
      titles: { exportZip: some.length ? 'Save what is selected as a zip to keep or pass on' : 'Save all your changes to the shop as a zip to keep or pass on', json: 'Your changes to the shop, as JSON' },
      why: { pictures: 'What is sold has its pictures on its own tab', gif: 'Nothing here moves', save: 'Every change here is saved by itself', publish: 'Everything is published', exportZip: 'You have changed nothing yet' },
      more: () => { const drafts = m.changed(); return [['Select everything listed', () => { for (const e of shown) picked.add(e.sn); drawPicked(); }, !shown.length], [`Export my changes (${num(mine.length)})...`, () => exportThem(mine.map((e) => e.sn)), !mine.length], ['Drafts of the shop...', () => openDrafts()], ['Import a zip...', () => { location.hash = '#import'; }],
        [`Throw away the changes not published (${num(drafts.length)})`, () => discard(drafts), !drafts.length], ['Back to the game’s own shop...', () => backToGame(mine), !mine.length]]; } });
  }

  // ---------------------------------------------------------------- the list
  function card(e) {
    const { sn, now: t } = e, own = m.own[t.ItemId], wrong = m.problems(sn), on = picked.has(sn), mark = MARKS[t.Class];
    const el = h('div', {
      class: `cs-card${on ? ' on' : ''}${t.OnSale && !t.Removed ? '' : ' off'}`, role: 'option', 'aria-selected': on, tabIndex: 0, draggable: !t.Removed,
      onclick: (ev) => pick(sn, ev), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(sn, ev); } else arrows(ev, el); },
    },
    iconOf(m, t.ItemId, true),
    h('div', { class: 'cs-what' },
      h('strong', { title: m.name(sn) }, m.name(sn)),
      h('span', { class: 'cs-price' }, priceWords(sn, t), t.Count > 1 ? h('span', { class: 'muted' }, ` for ${t.Count}`) : null),
      h('span', { class: 'muted cs-small' }, isPackage(t.ItemId) ? `${contentsOf(t).length} in it` : isMeso(sn) ? 'for good' : periodWords(t), t.Gender === 0 || t.Gender === 1 ? `, ${GENDERS[t.Gender].toLowerCase()}` : '', q || !tab || tab.sub === null ? ` · ${m.tabName(...placeOf(sn, t))}` : '')),
    h('div', { class: 'cs-chips' },
      mark && t.Class >= 0 ? h('span', { class: `cs-mark m${t.Class}` }, mark) : null,
      t.Removed ? h('span', { class: 'chip warn' }, 'goes out') : !t.OnSale ? h('span', { class: 'chip off' }, 'not on sale') : null,
      own ? h('span', { class: `chip${own.is === 'live' ? ' on' : ' warn'}` }, own.is === 'live' ? 'yours' : 'yours, not published') : null,
      e.draft ? h('span', { class: 'chip', title: 'Changed since it was published' }, !e.live && !e.game ? 'new' : 'changed') : null,
      wrong.length ? h('span', { class: `cs-warn${wrong.some((w) => w.bad) ? ' bad' : ''}`, title: wrong.map((w) => w.text).join('\n'), 'aria-label': wrong.map((w) => w.text).join(' ') }, '!') : null));
    el.dataset.sn = sn;
    el.addEventListener('dragstart', (ev) => { if (!picked.has(sn)) { picked.clear(); picked.add(sn); drawPicked(); } dragging = true; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(sn)); host.classList.add('cs-dragging'); });
    el.addEventListener('dragend', () => { dragging = false; host.classList.remove('cs-dragging'); for (const x of host.querySelectorAll('.over, .over-after')) x.classList.remove('over', 'over-after'); });
    if (canOrder()) {
      const after = (ev) => { const r = el.getBoundingClientRect(); return ev.clientX > r.left + r.width / 2; };
      el.addEventListener('dragover', (ev) => { if (!dragging) return; ev.preventDefault(); const a = after(ev); el.classList.toggle('over', !a); el.classList.toggle('over-after', a); });
      el.addEventListener('dragleave', () => el.classList.remove('over', 'over-after'));
      el.addEventListener('drop', (ev) => { if (!dragging) return; ev.preventDefault(); el.classList.remove('over', 'over-after'); reorder(sn, after(ev)); });
    }
    return el;
  }
  let dragging = false;
  function dropOn(el, fn) {
    el.addEventListener('dragover', (ev) => { if (dragging) { ev.preventDefault(); el.classList.add('over'); } });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', (ev) => { if (!dragging) return; ev.preventDefault(); el.classList.remove('over'); fn(); });
  }
  function arrows(ev, el) {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 'down', ArrowUp: 'up' }[ev.key];
    if (!by) return;
    ev.preventDefault();
    const cards = [...grid.querySelectorAll('.cs-card')], i = cards.indexOf(el), across = cards.filter((c) => c.offsetTop === cards[0].offsetTop).length;
    cards[i + (by === 'down' ? across : by === 'up' ? -across : by)]?.focus();
  }
  function pick(sn, ev) {
    if (ev.shiftKey && last !== null) {
      const a = shown.findIndex((e) => e.sn === last), b = shown.findIndex((e) => e.sn === sn);
      if (a >= 0 && b >= 0) for (const e of shown.slice(Math.min(a, b), Math.max(a, b) + 1)) picked.add(e.sn);
    } else if (ev.ctrlKey || ev.metaKey) { if (picked.has(sn)) picked.delete(sn); else picked.add(sn); last = sn; } else { picked.clear(); picked.add(sn); last = sn; }
    drawPicked();
  }
  function drawPicked() {
    for (const el of grid.querySelectorAll('.cs-card')) { const on = picked.has(Number(el.dataset.sn)); el.classList.toggle('on', on); el.setAttribute('aria-selected', on); }
    drawInspect(); filesMoved();
  }
  function drawGrid() {
    game?.stop(); game = null;
    if (shownGame && tab && tab.cat !== MESO) {
      const sub = tab.sub ?? m.tabs.find((t) => t.cat === tab.cat).sub;
      game = shopView(m, tab.cat, sub, { pick: (sn) => { picked.clear(); picked.add(sn); last = sn; drawPicked(); }, picked: () => picked, go: (cat, s) => { tab = { cat, sub: s }; q = find.value = ''; draw(); } });
      grid.className = 'cs-game'; fill(grid, game.el);
      return;
    }
    grid.className = 'cs-grid';
    if (!shown.length) {
      fill(grid, h('div', { class: 'thing-empty' }, h('p', null, q ? 'Nothing in the shop by that name or number.' : from4 !== 'all' ? noneWords(from4) || 'You have changed nothing here yet.' : view === 'look' ? 'There is nothing to look at: all is well.' : 'There is nothing here.'),
        q || view === 'on' ? h('p', null, h('button', { type: 'button', onclick: () => add(q) }, q ? 'Look for it among all items...' : 'Put something here...')) : null,
        q && view === 'on' ? h('p', null, h('button', { type: 'button', class: 'link', onclick: () => { view = 'all'; draw(); } }, 'Search what isn’t on sale too')) : null));
      return;
    }
    fill(grid, shown.slice(0, most).map(card), shown.length > most ? h('button', { type: 'button', class: 'cs-more', onclick: () => { most += SHOW * 2; const at = grid.scrollTop; drawGrid(); grid.scrollTop = at; } }, `Show more (${num(shown.length - most)} left)`) : null);
    fillIcons(m, grid);
  }

  // ---------------------------------------------------------------- changing
  const entries = () => [...picked].map((sn) => m.items.get(sn)).filter(Boolean);
  const nameThem = (list) => (list.length === 1 ? m.name(list[0].sn) : `${num(list.length)} entries`);
  /** Changes each selected one by fn(tree, entry). */
  function each(fn, what, list = entries()) {
    if (!m.change(new Map(list.filter((e) => !e.now.Removed).map((e) => [e.sn, fn({ ...e.now }, e)])), `${nameThem(list)}: ${what}`)) drawInspect();
  }
  function moveTo(cat, sub) {
    const list = entries().filter((e) => !isMeso(e.sn));
    if (!list.length) { toast('What is sold for mesos has no tab of its own: the shop puts it anywhere.', true); return; }
    each((t, e) => movedTo(e.sn, t, cat, sub), `to ${m.tabName(cat, sub)}`, list);
  }
  /** The entries of one sub-tab, on sale or not as listed, in order: [sn, tree]. */
  const row = () => list().filter((e) => !e.now.Removed).map((e) => [e.sn, e.now]);
  function put(rest, moving, at) { m.change(placed(rest, moving, at), `${moving.length === 1 ? m.name(moving[0][0]) : `${moving.length} entries`}: another place`); }
  function reorder(target, after) {
    const all = row(), moving = all.filter(([sn]) => picked.has(sn)), rest = all.filter(([sn]) => !picked.has(sn));
    if (!moving.length || picked.has(target)) return;
    put(rest, moving, rest.findIndex(([sn]) => sn === target) + (after ? 1 : 0));
  }
  function step(by) {
    const all = row(), moving = all.filter(([sn]) => picked.has(sn)), rest = all.filter(([sn]) => !picked.has(sn)), first = all.findIndex(([sn]) => picked.has(sn));
    if (!moving.length) return;
    put(rest, moving, by === 'first' ? 0 : by === 'last' ? rest.length : Math.max(0, Math.min(rest.length, first + by)));
  }
  function original(list = entries()) {
    const map = new Map();
    for (const e of list) map.set(e.sn, e.game || { ...e.now, Removed: 1 });
    m.change(map, `${nameThem(list)}: back to the original`);
  }
  /** Out of the shop: the game's own can only go off sale, one you added goes altogether. */
  function remove(list = entries()) {
    const out = list.filter((e) => !e.now.Removed && (e.now.OnSale || !e.game));
    if (!m.change(new Map(out.map((e) => [e.sn, e.game ? { ...e.now, OnSale: 0 } : { ...e.now, Removed: 1 }])), `${nameThem(out)}: removed from the shop`)) return;
    picked.clear(); draw();
    toast(`${out.length === 1 ? m.name(out[0].sn, out[0].now) : `${num(out.length)} entries`} removed. Players see it when you publish; Undo brings ${out.length === 1 ? 'it' : 'them'} back.`);
  }
  /** Everything on sale that is the same item. */
  const alike = (e) => [...m.items.values()].filter((x) => x.now.ItemId === e.now.ItemId && x.now.OnSale && !x.now.Removed);
  const canGo = (e) => !e.now.Removed && (e.now.OnSale || !e.game);
  function discard(list) { m.change(new Map(list.map((e) => [e.sn, m.publishedOf(e) || { ...e.now, Removed: 1 }])), `${nameThem(list)}: changes thrown away`); }
  async function backToGame(list) {
    const yours = list.filter((e) => !e.game).length;
    if (!confirm(`Put the whole shop back as the game has it?\n\n${num(list.length)} ${list.length === 1 ? 'entry goes' : 'entries go'} back${yours ? `, and ${num(yours)} of them ${yours === 1 ? 'is one' : 'are ones'} you added, which ${yours === 1 ? 'goes' : 'go'} out` : ''}. Players see it when you publish, and Undo brings it all back.`)) return;
    original(list);
  }
  async function make(id, more = {}, at = null) {
    const place = at || (tab && tab.sub !== null && tab.cat !== MESO ? [tab.cat, tab.sub] : guess(id)), like = [...m.items.values()].filter((e) => e.now.ItemId === id && !isMeso(e.sn)).sort((a, b) => b.now.OnSale - a.now.OnSale)[0]?.now;
    const sn = await m.free(...place), first = row0(...place);
    m.change(new Map([[sn, { ItemId: id, Count: 1, Price: like?.Price || 1000, Period: like?.Period ?? 90, Priority: first?.Priority ?? 9, Gender: 2, OnSale: 1, Class: 0, ...more }]]), `${m.nameOf(id) || id}: added`);
    return sn;
  }
  const row0 = (cat, sub) => [...m.items.values()].filter((e) => e.now.OnSale && placeOf(e.sn, e.now).join() === `${cat},${sub}`).map((e) => [e.sn, e.now]).sort(inOrder)[0]?.[1];
  /** The tab most of the game's entries of this kind of item are on. */
  function guess(id) {
    if (isPackage(id)) return [PACKAGE, 0];
    const by = (f) => { const n = new Map(); for (const e of m.items.values()) { const p = placeOf(e.sn, e.now); if (e.game && f(e.now.ItemId) && p[0] !== MESO && p[0] !== 1 && m.subs(...p)) n.set(p.join(), (n.get(p.join()) || 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0]?.[0].split(',').map(Number); };
    return by((x) => x === id) || by((x) => Math.floor(x / 10000) === Math.floor(id / 10000)) || by((x) => Math.floor(x / 100000) === Math.floor(id / 100000)) || [1, 0];
  }
  /** Shows an entry: its tab, with it selected. */
  function goTo(sn, keep = false) {
    const e = m.items.get(sn);
    if (!e) return;
    const [cat, sub] = placeOf(sn, e.now);
    if (!keep) { q = find.value = ''; tab = { cat, sub: cat === MESO ? null : sub }; if (!e.now.OnSale && view === 'on') view = 'all'; if (view === 'off' && e.now.OnSale) view = 'on'; if (view === 'look') view = 'all'; if (from4 !== 'all' && from4 !== (e.came ? 'pack' : e.draft || e.live ? 'mine' : 'game')) from4 = pickWhose.set('all'); shownGame = false; }
    picked.clear(); picked.add(sn); last = sn; draw();
    const el = grid.querySelector(`[data-sn="${sn}"]`);
    if (el) el.scrollIntoView({ block: 'center' }); else if (shown.findIndex((x) => x.sn === sn) >= most) { most = shown.length; drawGrid(); grid.querySelector(`[data-sn="${sn}"]`)?.scrollIntoView({ block: 'center' }); }
  }
  async function add(with2 = '') {
    const got = await addDialog(m, with2, tab && tab.sub !== null && tab.cat !== MESO ? m.tabName(tab.cat, tab.sub) : null);
    if (!got) return;
    if (got.sn) { const e = m.items.get(got.sn); m.change(new Map([[got.sn, { ...e.now, OnSale: 1 }]]), `${m.name(got.sn)}: on sale`); goTo(got.sn); return; }
    try { await m.learn(got.id); goTo(await make(got.id)); } catch (e) { toast(e.message, true); }
  }
  async function addPackage() {
    const at = tab && tab.sub !== null && (tab.cat === 1 || tab.cat === PACKAGE) ? [tab.cat, tab.sub] : [PACKAGE, 0], got = await packageDialog(m, m.tabName(...at));
    if (!got) return;
    try { m.names[got.id] ??= ''; goTo(await make(got.id, { Name: got.name, Package: packageOf(got.sns), Price: got.price }, at)); } catch (e) { toast(e.message, true); }
  }
  /** Entries for items that aren't in the shop yet, off sale: what a package can hold. */
  m.makeInside = async (id) => { await m.learn(id); return make(id, { OnSale: 0, Class: -1 }, guess(id)); };

  // ---------------------------------------------------------------- what is selected
  function drawInspect() {
    const list = entries(), at = document.activeElement?.closest?.('.cs-inspect') ? document.activeElement.dataset.f : null;
    fill(inspect, !m.ready ? null : !list.length ? about() : list.length === 1 ? one(list[0]) : many(list));
    fillIcons(m, inspect);
    if (at) inspect.querySelector(`[data-f="${at}"]`)?.focus();
  }
  function about() {
    const look = [...m.items.values()].filter((e) => (e.now.OnSale || e.draft || e.live) && m.problems(e.sn).length).length;
    return [h('h3', null, 'The Cash Shop'),
      h('ol', { class: 'how' }, h('li', null, 'Pick a tab on the left, or search the whole shop.'), h('li', null, 'Click something to change it. Ctrl or Shift and a click select several, to change them together.'), h('li', null, 'Drag to another place, or onto another tab.'), h('li', null, 'Publish. Players have it the next time they open the shop, without a restart.')),
      look ? h('p', null, h('button', { type: 'button', class: 'link', onclick: () => { view = 'look'; tab = null; q = find.value = ''; draw(); } }, `${num(look)} ${look === 1 ? 'entry' : 'entries'} to look at`)) : null];
  }
  const labelled = (name, ...kids) => h('label', { class: 'cs-field' }, h('span', null, name), ...kids);
  const number = (f, value, set, { min = 0, max = 999999999 } = {}) => {
    const el = h('input', { type: 'number', min, max, step: 1, value: value === null ? '' : String(value), placeholder: value === null ? 'several' : '', onchange: () => { if (el.value === '') { drawInspect(); return; } set(Math.min(max, Math.max(min, Math.round(Number(el.value) || 0)))); }, onkeydown: (e) => { if (e.key === 'Enter') el.blur(); } });
    el.dataset.f = f; return el;
  };
  const choose = (f, value, options, set) => { const el = h('select', { onchange: () => set(el.value) }, value === null ? h('option', { value: '', selected: true, disabled: true }, 'several') : null, options.map(([v, name]) => h('option', { value: String(v), selected: value !== null && String(v) === String(value) }, name))); el.dataset.f = f; return el; };
  const common = (list, f) => { const v = f(list[0]); return list.every((e) => f(e) === v) ? v : null; };
  const tabOptions = () => m.tabs.map((t) => [`${t.cat}:${t.sub}`, `${TABS[t.cat]} › ${t.name}`]);
  function fields(list) {
    const cash = list.filter((e) => !isMeso(e.sn)), lasts = common(list, (e) => (e.now.Period === 0 ? 90 : e.now.Period)), packs = list.some((e) => isPackage(e.now.ItemId));
    const single = list.every((e) => isEquip(e.now.ItemId) || isPet(e.now.ItemId) || isPackage(e.now.ItemId) || isMeso(e.sn)), place = cash.length ? common(cash, (e) => placeOf(e.sn, e.now).join(':')) : null;
    const sale = common(list, (e) => e.now.OnSale);
    const days = DAYS.some(([d]) => d === lasts) || lasts === null ? DAYS : [...DAYS, [lasts, `${lasts} days`]].sort((a, b) => (a[0] < 0) - (b[0] < 0) || a[0] - b[0]);
    return h('div', { class: 'cs-fields' },
      h('div', { class: 'segmented cs-sale', role: 'group', 'aria-label': 'On sale' }, [[1, 'On sale'], [0, 'Not on sale']].map(([v, name]) => h('button', { type: 'button', class: sale === v ? 'on' : null, 'aria-pressed': sale === v, onclick: () => each((t) => ({ ...t, OnSale: v }), name.toLowerCase(), list) }, name))),
      labelled(`Price (${cash.length === list.length ? 'NX' : cash.length ? 'NX or mesos' : 'mesos'})`, number('Price', common(list, (e) => e.now.Price), (v) => each((t) => ({ ...t, Price: v }), `price ${num(v)}`, list))),
      packs || !cash.length ? null : labelled('Lasts', choose('Period', lasts, [...days, ['other', 'Another number of days...']], (v) => {
        const n = v === 'other' ? Math.round(Number(prompt('How many days?', lasts > 0 ? lasts : 30))) : Number(v);
        if (v === 'other' && !(n > 0 && n <= 3650)) { drawInspect(); return; }
        each((t) => ({ ...t, Period: n }), `lasts ${n < 0 ? 'for good' : `${n} days`}`, list);
      })),
      single ? null : labelled('How many', number('Count', common(list, (e) => e.now.Count), (v) => each((t) => ({ ...t, Count: v }), `${v} of it`, list), { min: 1, max: 1000 })),
      labelled('Mark', choose('Class', common(list, (e) => (MARKS[e.now.Class] ? e.now.Class : -1)), [[-1, 'None'], [0, 'New'], [1, 'Sale'], [2, 'Hot'], [3, 'Event']], (v) => each((t) => ({ ...t, Class: Number(v) }), `marked ${MARKS[v]}`, list))),
      labelled('For', choose('Gender', common(list, (e) => (e.now.Gender < 0 ? 2 : e.now.Gender)), Object.entries(GENDERS).sort(([a], [b]) => b - a), (v) => each((t) => ({ ...t, Gender: Number(v) }), `for ${GENDERS[v].toLowerCase()}`, list))),
      cash.length ? labelled('On tab', choose('Tab', place, m.subs(...String(place).split(':').map(Number)) || place === null ? tabOptions() : [[place, m.tabName(...place.split(':').map(Number))], ...tabOptions()], (v) => moveTo(...v.split(':').map(Number)))) : null);
  }
  function places() {
    if (!canOrder() || shownGame) return null;
    const b = (name, by, title) => h('button', { type: 'button', title, onclick: () => step(by) }, name);
    return h('div', { class: 'cs-place' }, h('span', { class: 'muted' }, 'Its place'), b('First', 'first'), b('Earlier', -1), b('Later', 1), b('Last', 'last'));
  }
  function one(e) {
    const { sn, now: t } = e, own = m.own[t.ItemId], wrong = m.problems(sn), pack = isPackage(t.ItemId), base = e.game, now = m.publishedOf(e);
    const diff = base ? differences(m, sn, base, t) : [], wait = e.draft && now ? differences(m, sn, now, t) : [];
    const kids = [
      h('div', { class: 'cs-one' }, iconOf(m, t.ItemId, true), h('div', null, h('h3', null, m.name(sn)), h('p', { class: 'muted cs-small' }, `Item ${t.ItemId} · SN ${sn}`),
        isMakeable(t.ItemId) ? h('button', { type: 'button', class: 'link cs-small', onclick: () => openOnTab(itemKind(t.ItemId), t.ItemId) }, own ? 'Open your item' : 'Open the item') : null)),
      wrong.map((w) => h('p', { class: `cs-problem${w.bad ? ' bad' : ''}` }, w.text)),
      t.Removed ? h('div', { class: 'cs-problem' }, h('p', null, 'This goes out of the shop when you publish.'), h('button', { type: 'button', onclick: () => m.change(new Map([[sn, { ...t, Removed: undefined }]]), `${m.name(sn)}: kept`) }, 'Keep it')) : [
        fields([e]), pack ? inside(e) : null, places(),
        own ? h('p', { class: 'muted cs-small' }, own.is === 'live' ? 'This item is yours. If you unpublish it, the shop takes this off sale by itself, and has it again when the item is back.' : 'This item is yours and players don’t have it yet. Publishing the shop offers to publish it too.') : null,
      ],
    ];
    if (wait.length || (e.draft && !now)) kids.push(h('div', { class: 'cs-diff' }, h('h4', null, now ? 'Not published yet' : 'New, not published yet'), diffTable(wait)));
    if (diff.length && !(wait.length && !e.live)) kids.push(h('div', { class: 'cs-diff' }, h('h4', null, 'Changed from the game’s own'), diffTable(diff)));
    kids.push(h('div', { class: 'cs-actions' },
      e.draft && now ? h('button', { type: 'button', onclick: () => discard([e]) }, 'Throw away this change') : null,
      base && diff.length && (e.live || !e.draft) ? h('button', { type: 'button', onclick: () => original([e]) }, 'Back to the original') : null,
      t.Removed || isMeso(sn) ? null : h('button', { type: 'button', title: 'The same once more: for another number of days, or on another tab', onclick: async () => { try { goTo(await make(t.ItemId, { ...t }, placeOf(sn, t))); } catch (err) { toast(err.message, true); } } }, 'Copy'),
      canGo(e) ? h('button', { type: 'button', class: 'danger', title: base ? 'Players don’t see it any more. It stays under Not on sale, to put back' : 'You added this one: it goes out altogether', onclick: () => remove([e]) }, 'Remove from the shop') : null,
      t.OnSale && !pack && alike(e).length > 1 ? h('button', { type: 'button', class: 'danger', title: 'This item is on sale more than once: for other days, or on other tabs', onclick: () => remove(alike(e)) }, `Remove everywhere (${num(alike(e).length)})`) : null,
      h('button', { type: 'button', onclick: () => exportThem([sn]) }, 'Export zip'),
      h('button', { type: 'button', onclick: () => jsonOf(e) }, 'JSON...')));
    return kids;
  }
  const diffTable = (rows) => h('dl', { class: 'cs-changes' }, rows.map(([what, a, b]) => [h('dt', null, what), h('dd', null, h('del', null, a || 'none'), ' → ', h('ins', null, b || 'none'))]));
  function inside(e) {
    const { sn, now: t } = e, sns = contentsOf(t), sum = sns.reduce((n, s) => n + (m.at(s)?.Price || 0), 0), set = (list, what) => each((x) => ({ ...x, Package: packageOf(list) }), what, [e]);
    const name = h('input', { type: 'text', maxLength: 60, value: t.Name || '', placeholder: m.name(sn, { ...t, Name: undefined }), onchange: () => each((x) => ({ ...x, Name: name.value.trim() || undefined }), 'another name', [e]) });
    name.dataset.f = 'Name';
    return h('div', { class: 'cs-inside' }, labelled('Name', name), h('h4', null, `In the package (${sns.length})`),
      sns.map((s, i) => { const x = m.at(s); return h('div', { class: 'cs-in' }, x ? iconOf(m, x.ItemId) : null, h('button', { type: 'button', class: 'link', onclick: () => goTo(s) }, m.name(s)), h('span', { class: 'muted cs-small' }, x ? `${num(x.Price)} NX, ${periodWords(x)}${x.Count > 1 ? `, ${x.Count}` : ''}` : 'gone'), h('button', { type: 'button', class: 'quiet', 'aria-label': `Take ${m.name(s)} out`, onclick: () => set(sns.filter((_, j) => j !== i), 'one item less') }, '×')); }),
      h('div', { class: 'cs-place' }, h('button', { type: 'button', disabled: sns.length >= 30, onclick: async () => { const got = await contentsDialog(m); if (got?.length) set([...sns, ...got], `${got.length} more in it`); } }, 'Add to it...')),
      sum ? h('p', { class: 'muted cs-small' }, `One by one: ${num(sum)} NX. `, t.Price && t.Price < sum ? `The package saves ${Math.round(((sum - t.Price) * 100) / sum)}%.` : t.Price > sum ? 'The package costs more than that.' : '') : null);
  }
  function many(list) {
    const by = h('input', { type: 'number', value: '-20', step: 5, min: -100, max: 900, 'aria-label': 'By how many percent' }), round = h('select', { 'aria-label': 'Round to' }, [[1, 'to 1'], [10, 'to 10'], [100, 'to 100']].map(([v, n]) => h('option', { value: v, selected: v === 100 }, n))), mark = h('input', { type: 'checkbox' });
    const drafts = list.filter((e) => e.draft), other = list.filter((e) => e.game && !sameEntry(e.game, e.now)), goes = list.filter(canGo);
    return [h('h3', null, `${num(list.length)} selected`), h('p', { class: 'muted cs-small' }, 'What you set here is set for all of them.'),
      fields(list),
      h('div', { class: 'cs-inside' }, h('h4', null, 'All prices by a percentage'),
        h('div', { class: 'cs-place' }, by, '%', round, h('button', { type: 'button', onclick: () => {
          const p = Number(by.value), r = Number(round.value);
          if (!Number.isFinite(p) || p < -100 || !p) { toast('Give a percentage: -20 takes a fifth off.', true); return; }
          each((t) => ({ ...t, Price: t.Price ? Math.max(p === -100 ? 0 : 1, Math.round((t.Price * (100 + p)) / 100 / r) * r) : 0, ...(mark.checked ? { Class: 1 } : {}) }), `prices ${p > 0 ? '+' : ''}${p}%`, list);
        } }, 'Set')), h('label', { class: 'check' }, mark, 'and mark them Sale')),
      places(),
      h('div', { class: 'cs-actions' },
        drafts.length ? h('button', { type: 'button', onclick: () => discard(drafts) }, `Throw away ${num(drafts.length)} change${drafts.length === 1 ? '' : 's'}`) : null,
        other.length ? h('button', { type: 'button', onclick: () => original(other) }, 'Back to the original') : null,
        goes.length ? h('button', { type: 'button', class: 'danger', onclick: () => remove(goes) }, `Remove ${goes.length === list.length ? 'them' : num(goes.length)} from the shop`) : null,
        h('button', { type: 'button', onclick: () => exportThem(list.map((e) => e.sn)) }, 'Export zip'),
        h('button', { type: 'button', onclick: () => { picked.clear(); drawPicked(); } }, 'Select none'))];
  }

  // ---------------------------------------------------------------- publishing, zips, JSON
  async function publish() {
    await m.saved();
    if (await publishDialog(m, goTo)) { m.forgetIcons(); await reload(); }
  }
  /** The drafts of the whole shop; one can be put among the changes here, as one step to undo. */
  async function openDrafts() {
    await m.saved();
    const load = (name, got) => {
      const map = new Map(got);
      for (const e of m.items.values()) if ((e.draft || e.live) && !map.has(e.sn)) map.set(e.sn, e.game || { ...e.now, Removed: 1 });
      if (!m.change(map, `the draft ${name} put on the page`)) { toast('The shop on the page is just like it already.'); return false; }
      from4 = pickWhose.set('mine'); view = 'all'; tab = null; q = find.value = ''; picked.clear(); draw();
      toast(`${name} is on the page now. Undo takes it back.`);
      return true;
    };
    if (await draftsDialog(m, { load })) await reload();
  }
  async function exportThem(sns) { await m.saved(); try { await exportShop(sns); } catch (e) { toast(`It could not be exported: ${e.message}`, true); } }
  async function jsonOf(e) {
    await m.saved();
    const rec = await api(`/c/cash/${e.sn}`);
    editJson(`The JSON of ${m.name(e.sn)}, SN ${e.sn}`, rec, async (values) => { const next = values.tree ?? rec.tree; if (next.ItemId !== e.now.ItemId) await m.learn(next.ItemId); m.change(new Map([[e.sn, next]]), `${m.name(e.sn)}: by its JSON`); goTo(e.sn, true); });
  }
  /** All that is changed, as one text: { SN: { ... } }. One left out goes back to the original. */
  async function jsonOfAll() {
    await m.saved();
    const mine = [...m.items.values()].filter((e) => (e.draft || e.live) && !e.now.Removed && !sameEntry(e.now, e.game)), tree = Object.fromEntries(mine.map((e) => [e.sn, structuredClone(e.now)]));
    editJson('The JSON of your changes to the shop', { kind: 'cash', id: 0, tree, all: true }, async (values) => {
      const next = values.tree ?? tree, map = new Map();
      for (const [sn, t] of Object.entries(next)) { if (!(t.ItemId in m.names)) await m.learn(t.ItemId); map.set(Number(sn), t); }
      for (const e of mine) if (!(e.sn in next)) map.set(e.sn, e.game || { ...e.now, Removed: 1 });
      m.change(map, 'the shop by its JSON');
    });
  }

  // ---------------------------------------------------------------- the whole
  function draw() {
    if (!m.ready) return;
    for (const sn of [...picked]) if (!m.items.has(sn)) picked.delete(sn);
    shown = list();
    const at = grid.scrollTop, focus = document.activeElement?.closest?.('.cs-card')?.dataset.sn;
    drawSide(); drawHead(); drawGrid(); drawInspect(); filesMoved();
    grid.scrollTop = at;
    if (focus) grid.querySelector(`[data-sn="${focus}"]`)?.focus({ preventScroll: true });
  }
  m.moved = draw;
  async function reload() { try { await m.load(); draw(); } catch (e) { fill(grid, h('p', { class: 'empty' }, e.message)); } }
  const keys = (e) => {
    if (host.hidden || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (k === 'delete' && picked.size && !shownGame) { e.preventDefault(); remove(); return; }
    if (ctrl && k === 'z') { e.preventDefault(); if (e.shiftKey) m.redo(); else m.undo(); } else if (ctrl && k === 'y') { e.preventDefault(); m.redo(); } else if (ctrl && k === 'a') { e.preventDefault(); for (const x of shown) picked.add(x.sn); drawPicked(); } else if (e.key === 'Escape' && picked.size) { picked.clear(); drawPicked(); }
  };
  addEventListener('keydown', keys);
  addEventListener('voyage-saved', (e) => { if (e.detail?.kind === 'cash' && !host.hidden) reload(); });
  fill(grid, h('p', { class: 'empty' }, 'Reading the shop...'));
  let first = true;
  const asked2 = () => { const a = askedToOpen(['cash']); if (a && m.ready) goTo(a.id); };
  addEventListener('voyage-open', () => { if (!host.hidden) asked2(); });
  return {
    /** (read again each time: an item of yours may have been published, or changed, on another tab) */
    async show() { await m.saved(); m.forgetIcons(); await reload(); if (first) { first = false; if (!m.items.size) toast('The assets have no Cash Shop.', true); } asked2(); },
    hide() { game?.stop(); game = null; },
    files() {
      const list = entries();
      if (list.length !== 1) return { files: [{ what: 'What you changed of the shop', at: [], game: null, own: `voyage-assets/customs/${m.file || 'Etc/CustomCashShop.img.json'}` }, { what: 'What is for sale', at: [], game: 'voyage-assets/Etc/Commodity.img.json', own: null }, { what: 'What is in the packages', at: [], game: 'voyage-assets/Etc/CashPackage.img.json', own: null }, { what: 'The names of the tabs', at: [], game: 'voyage-assets/Etc/Category.img.json', own: null }], name: 'the Cash Shop' };
      const e = list[0];
      return { files: filesOfRecord({ kind: 'cash', id: e.sn, tree: e.now, state: { assets: !!e.game } }), name: m.name(e.sn) };
    },
  };
}
