/**
 * Maps: the map editor. Open a map of the game's (or start one of your own), change what is on it, save it (a draft
 * only this page sees) and publish it: it is written into the assets' customs folder, where the client and the server
 * read it in place of the assets' own. The canvas is mapview.js, the map itself mapdoc.js; this is the bar above
 * them, the panel beside them and the windows that pick things.
 */
import { WAYS } from './reactordata.js';
import { h, fill, toast, dialog, settled, restartNotice, askedToOpen, savedElsewhere, openOnTab } from './ui.js';
import { filesMoved } from './filebar.js';
import { topActions } from './topbar.js';
import { noneWords, whosePick } from './whose.js';
import { filesOfRecord } from './files.js';
import { api } from './api.js';
import { MapDoc, blankMap, KINDS, FIELDS, HINTS, LABELS, FLAGS, PORTAL_TYPES, PORTAL_NOTES, NO_MAP, isWord } from './mapdoc.js';
import { MapView } from './mapview.js';
import { mapPlay } from './mapplay.js';
import { SIZES } from './lookplay.js';
import { musicList, musicPanel, importTrack, preview, playButton, trackLength } from './music.js';
import { exportRecord } from './import.js';
import { picturesWindow } from './pictures.js';
import { editJson } from './jsonedit.js';
import { config } from '../config.js';
import { isCanvas, frames } from '../assets.js';
import { renumber } from './refs.js';

const mapLabel = (m) => `${m.id}  ${[m.sub, m.name].filter(Boolean).join(' : ') || '(no name)'}`;

export function mapsTab(host, kinds = () => null) {
  let doc = null, state = { assets: false, draft: false, live: false }, view = null, strings = {};
  const canvas = h('canvas', { class: 'map-canvas', tabindex: 0, 'aria-label': 'The map. Drag to move things or the view; the wheel zooms.' });
  const side = h('aside', { class: 'map-side' });
  const status = { state: h('span'), hint: h('span', { class: 'map-hint' }), at: h('span', { class: 'map-at' }) };
  const bar = h('div', { class: 'map-bar' });
  const at = { x: 0, y: 0, zoom: 100 }, where = () => { status.at.textContent = `${at.x}, ${at.y}   ${at.zoom}%`; };
  const mine = h('div', { class: 'map-mine' });
  const empty = h('div', { class: 'map-empty' }, h('div', { class: 'welcome' }, h('h2', null, 'Map editor'), h('p', null, 'Change any of the game’s maps, or make one of your own.'),
    h('ol', { class: 'how' },
      h('li', null, h('strong', null, 'Open one'), h('span', null, 'Pick one below, or type its number or name in the box at the top left. New... starts one.')),
      h('li', null, h('strong', null, 'Change it'), h('span', null, 'Click things to pick and drag them; Add puts in NPCs, monsters, portals, ground and scenery.')),
      h('li', null, h('strong', null, 'Save, then Publish'), h('span', null, 'Save keeps it as your draft. Publish puts it in the game, after a restart.'))),
    mine));
  /** A list of maps with whose to list over it: on the start page, and under the box they are found with. */
  let from4 = 'all';
  function mapList(run) {
    const rows = h('div', { class: 'thing-list' }), pick = whosePick((v) => { from4 = v; show(now); }), el = h('div', { class: 'map-browse' }, pick.el, rows);
    let seq = 0, now = '';
    async function show(q, from = 0) {
      const mine = ++seq; now = q; pick.set(from4);
      let got; try { got = await api(`/browse/map?whose=${from4}&q=${encodeURIComponent(q)}&from=${from}`); } catch (e) { toast(e.message, true); return; }
      if (mine !== seq) return;
      const left = got.all - from - got.rows.length, list = got.rows.map((r) => h('button', { type: 'button', 'data-id': r.id, onclick: () => run(r.id) }, h('span', { class: 'pack-pic' }), h('span', { class: 'pk-name' }, h('span', { class: 'pk-words' }, [r.sub, r.name].filter(Boolean).join(' : ') || '(no name)'),
        h('span', { class: 'pk-under' }, h('span', { class: 'pk-id' }, r.id), r.live ? h('span', { class: 'chip on' }, 'published') : null, r.draft ? h('span', { class: 'chip' }, 'draft') : null))));
      const more = left > 0 ? h('button', { type: 'button', class: 'pack-more', onclick: () => { more.disabled = true; show(q, from + got.rows.length); } }, `Show more (${left.toLocaleString('en')} left)`) : null;
      if (from) { rows.querySelector('.pack-more')?.remove(); rows.append(...list, ...(more ? [more] : [])); }
      else { fill(rows, list.length ? [h('p', { class: 'list-count' }, `${got.all.toLocaleString('en')} ${got.all === 1 ? 'map' : 'maps'}`), list, more] : h('p', { class: 'empty' }, q ? 'No map has that number or name.' : noneWords(from4) || 'You have no maps of your own yet.')); rows.scrollTop = 0; }
      for (let i = 0; i < got.rows.length && mine === seq; i += 20) {
        let pics; try { pics = await api('/thumbs/map', { method: 'POST', body: { ids: got.rows.slice(i, i + 20).map((r) => r.id) } }); } catch { return; }
        for (const [id, src] of Object.entries(pics)) { const at = rows.querySelector(`[data-id="${id}"] .pack-pic`); if (src && at) fill(at, h('img', { src: `/assets/${src}`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() })); }
      }
    }
    return { el, show };
  }
  const start = mapList((id) => openMap(id));
  mine.append(start.el);
  const listMine = () => start.show('');
  listMine();

  // ---------------------------------------------------------------- finding and opening
  const results = h('div', { class: 'map-results', hidden: true });
  let asking = 0;
  const found = mapList((id) => { asking++; results.hidden = true; find.value = ''; openMap(id); });
  results.append(found.el);
  const lookup = settled(async (q) => {
    const mine = ++asking;
    await found.show(q);
    if (mine === asking && document.activeElement === find) results.hidden = false;
  });
  const find = h('input', { type: 'search', placeholder: 'Find a map: number or name', class: 'map-find', oninput: (e) => lookup(e.target.value), onfocus: (e) => lookup(e.target.value),
    onkeydown: (e) => { if (e.key === 'Escape') results.hidden = true; if (e.key === 'Enter' && /^\d{1,9}$/.test(e.target.value.trim())) { asking++; results.hidden = true; openMap(Number(e.target.value.trim())); e.target.value = ''; e.target.blur(); } } });
  document.addEventListener('pointerdown', (e) => { if (!results.contains(e.target) && e.target !== find) results.hidden = true; });

  const leave = () => !doc?.changed || confirm('This map has changes that aren’t saved. Leave them?');
  async function openMap(id) {
    preview.stop();
    if (!leave()) return;
    try {
      const m = await api(`/c/map/${id}`);
      await show(Object.assign(new MapDoc({ id: m.id, tree: m.tree, name: m.words }), { files: m.files }), m.state);
      status.hint.textContent = m.from === 'draft' ? 'Opened your draft.' : m.from === 'live' ? 'Opened the published map.' : 'Opened the map as the assets have it.';
    } catch (e) { toast(e.message, true); }
  }
  async function show(next, st) {
    doc = next; state = st;
    if (!view) {
      config.sheets = false;   // (the editor's own server packs nothing)
      view = new MapView(canvas, {
        onPick: (it, moving) => { if (it && using) edit(); if (!moving) inspect(it); else moveFields(it); }, onChange: () => refresh(), onView: () => { at.zoom = Math.round(view.zoom * 100); where(); },
        onMouse: (x, y) => { at.x = x; at.y = y; where(); },
        onTool: (t) => { status.hint.textContent = t?.hint || ''; refreshView(); }, onUndo: (again) => undo(again), onSave: () => save(),
      });
    }
    empty.hidden = true; canvas.hidden = false; side.hidden = false;
    view.doc = doc; view.listItems(); view.picked = null;
    refresh(); inspect(null);
    if (using) { using = false; play.show(false); }
    refreshView();
    await view.open(doc);
    was = seen();
    for (const kind of ['Npc', 'Mob']) strings[kind] ??= await view.assets.json(`String/${kind}.img`);
    inspect(view.item());
    if (doc.tree.info?.link) toast(`This map takes everything but its info from map ${doc.tree.info.link} (info/link): edit that one for what is on it.`);
  }

  // ---------------------------------------------------------------- saving, publishing
  const body = () => ({ tree: doc.tree, words: doc.name });
  async function save() {
    if (!doc) return;
    try { state = await api(`/c/map/${doc.id}`, { method: 'PUT', body: body() }); doc.changed = false; refresh(); toast('Saved as a draft.'); } catch (e) { toast(e.message, true); }
  }
  /** The map's problems in a window; resolves true to go on. `then` names what going on does. */
  function check(then) {
    const list = doc.problems();
    if (!list.length && then) return Promise.resolve(true);
    return dialog(list.length ? 'What would go wrong on this map' : 'Nothing wrong found', (close) => [
      list.length ? h('ul', { class: 'problems' }, list.map((p) => h('li', { class: p.bad ? 'bad' : null },
        h('strong', null, p.bad ? 'Must fix: ' : 'Worth a look: '), p.text, p.path ? h('button', { type: 'button', class: 'link', onclick: () => { close(false); view.mode = p.path[0] === 'foothold' || p.path.length === 2 ? 'data' : view.mode; view.goTo(p.path); refreshView(); } }, 'show') : null)))
        : h('p', null, 'The map has ground, a place to arrive, and everything stands on something.'),
      h('div', { class: 'dialog-foot' }, then ? h('button', { type: 'button', class: 'primary', onclick: () => close(true) }, `${then} anyway`) : null, h('button', { type: 'button', onclick: () => close(false) }, then ? 'Go back' : 'Close')),
    ]).then((v) => !!v);
  }
  async function publish() {
    if (!doc || !(await check('Publish'))) return;
    try {
      state = await api(`/c/map/${doc.id}/publish`, { method: 'POST', body: body() }); doc.changed = false; refresh();
      restartNotice(`Map ${doc.id} is published to the customs folder.`);
    } catch (e) { toast(e.message, true); }
  }
  async function discard() {
    if (!doc || !confirm(state.draft ? 'Throw away your draft of this map? What is published stays.' : 'Throw away the changes made since it was opened?')) return;
    try { if (state.draft) await api(`/c/map/${doc.id}/draft`, { method: 'DELETE' }); doc.changed = false; const id = doc.id, has = state.assets || state.live; doc = null; if (has) await openMap(id); else closeMap(); } catch (e) { toast(e.message, true); }
  }
  async function unpublish() {
    if (!doc || !confirm(state.assets ? 'Stop publishing this map? Players get the assets’ own again.' : 'Stop publishing this map? Players will no longer have it.')) return;
    try {
      state = await api(`/c/map/${doc.id}/live`, { method: 'DELETE' });
      // with no draft and nothing unsaved, what players now get is opened: the game's own, or nothing
      if (!state.draft && !doc.changed) {
        const id = doc.id;
        doc = null;
        if (state.assets) { await openMap(id); restartNotice(`Map ${id} is no longer published: players get the map as the game has it, which is what is open now.`); } else { closeMap(); restartNotice(`Map ${id} is no longer published: players no longer have it.`); }
        return;
      }
      refresh(); restartNotice(`Map ${doc.id} is no longer published. Your draft is still open here: throw it away to see the map as the game has it.`);
    } catch (e) { toast(e.message, true); }
  }
  function closeMap() { preview.stop(); doc = null; play.stop(); canvas.hidden = true; side.hidden = true; empty.hidden = false; refresh(); listMine(); }
  function undo(again) {
    if (!doc || !(again ? doc.redo() : doc.undo())) return;
    relist(); view.rebuild();
  }
  /** The bar and the panel again, for a tree put in the place of the one there was. */
  function relist() {
    view.listItems();
    if (view.picked && !view.item()) view.picked = null;
    refresh(); inspect(view.item());
  }
  /** The map's JSON, to change by hand: applied, it is a change like any other, to undo or to save. */
  function openJson() {
    if (!doc) return;
    editJson(`The JSON of map ${doc.id}`, { kind: 'map', tree: doc.tree, words: doc.name, files: doc.files }, (values) => {
      const { changed } = doc;
      doc.mark();
      if (values.tree) doc.tree = values.tree;
      if (values.words) doc.name = { ...doc.name, ...values.words };
      try { doc.problems(); relist(); } catch (e) {
        doc.undo(); doc.future.length = 0; doc.changed = changed; relist();
        throw new Error(`The map can’t be shown like that, so it was left as it was (${e.message}).`);
      }
      view.rebuild();
    });
  }

  /** Saves the map as it is here, with everything of yours it needs, as a zip (the Import tab opens it again). */
  async function exportZip() {
    if (!doc) return;
    try { await exportRecord({ kind: 'map', id: doc.id, tree: doc.tree, words: doc.name }); } catch (e) { toast(`The map could not be exported: ${e.message}`, true); }
  }
  // ---------------------------------------------------------------- pictures and music of your own
  /** The set made of your pictures read again, after some came or went. */
  function newPictures() {
    if (!view) return;
    for (const f of ['Map/Obj/custom.img', 'Map/Tile/custom.img', 'Map/Back/custom.img']) view.assets.jsonCache.delete(f);
    for (const k of [...view.asked]) if (/^(obj|tile)\/custom\//.test(k)) { view.asked.delete(k); view.sizes.delete(k); }
    if (doc) view.rebuild(); }
  async function openPictures() { await picturesWindow('map'); newPictures(); }
  async function openMusic() {
    const music = musicPanel();
    music.refresh().catch((e) => toast(e.message, true));
    await dialog('Your music for maps', () => music.panel, { wide: true });
    preview.stop();
    if (view) inspect(view.item());
  }

  // ---------------------------------------------------------------- a new map
  function newMap() {
    if (!leave()) return;
    const id = h('input', { type: 'number', min: 0, max: 999999999, required: true, placeholder: 'e.g. 910000100' });
    const street = h('input', { type: 'text', maxLength: 100 }), name = h('input', { type: 'text', maxLength: 100, required: true });
    const from = h('input', { type: 'number', min: 0, max: 999999999, placeholder: 'a map’s number' });
    const w = h('input', { type: 'number', value: 1600, min: 400, max: 20000 }), ht = h('input', { type: 'number', value: 800, min: 300, max: 20000 });
    const kind = { blank: h('input', { type: 'radio', name: 'start', checked: true }), copy: h('input', { type: 'radio', name: 'start' }) };
    const note = h('p', { class: 'error', role: 'alert' });
    dialog('A new map', (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      const n = Number(id.value);
      try {
        const there = await api(`/c/map/${n}/state`);
        if (there.assets || there.draft || there.live) { note.textContent = `Map ${n} is there already. Pick a free number, or open that map to change it.`; return; }
        let tree;
        if (kind.copy.checked) { tree = (await api(`/c/map/${Number(from.value)}`)).tree; if (tree.info) tree.info.returnMap = tree.info.returnMap ?? n; }
        else tree = blankMap(n, Number(w.value) || 1600, Number(ht.value) || 800);
        close({ id: n, tree, name: { streetName: street.value.trim(), mapName: name.value.trim() } });
      } catch (err) { note.textContent = err.message; }
    } },
    h('label', null, 'Number', id), h('p', { class: 'muted' }, 'Up to nine digits, one no map has. Its first digit decides which Map folder it is kept in.'),
    h('label', null, 'Street name', street), h('label', null, 'Map name', name),
    h('label', { class: 'check' }, kind.blank, 'Start empty, ', w, ' wide and ', ht, ' high'),
    h('label', { class: 'check' }, kind.copy, 'Start as a copy of map ', from),
    note, h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it')))).then(async (made) => {
      if (!made) return;
      const d = new MapDoc(made); d.changed = true;
      await show(d, { assets: false, draft: false, live: false });
      status.hint.textContent = 'A new map. Save it to keep it.';
    });
  }

  /** Gives the map another number. What of yours leads to it goes along, when asked to. */
  async function changeNumber() {
    if (!doc) return;
    const was = doc.id, kept = state.draft || state.live, game = state.assets;
    const to = h('input', { type: 'number', min: 0, max: 999999998, required: true, placeholder: 'e.g. 910000100' }), links = h('input', { type: 'checkbox', checked: !game }), note = h('p', { class: 'error', role: 'alert' });
    const go = h('button', { class: 'primary', type: 'submit' }, 'Change it');
    setTimeout(() => to.focus(), 0);
    const done = await dialog(`Another number for map ${was}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      const n = Number(to.value);
      note.textContent = ''; go.disabled = true;
      try {
        if (n === was) throw new Error(`It is map ${was} already.`);
        const there = await api(`/c/map/${n}/state`);
        if (there.assets || there.draft || there.live) throw new Error(`Map ${n} is there already. Pick a free number.`);
        // (one that was never saved is only here: it is named anew here)
        if (!kept && !game) { close({ id: n }); return; }
        close(await api(`/c/map/${was}/number`, { method: 'POST', body: { to: n, links: links.checked, ...(doc.changed || !kept ? body() : {}) } }));
      } catch (err) { note.textContent = err.message; } finally { go.disabled = false; }
    } },
    h('label', null, 'New number', to), h('p', { class: 'muted' }, 'Up to nine digits, one no map has.'),
    kept || game ? h('label', { class: 'check' }, links, h('span', { style: { flex: '1' } }, `Point everything of yours that leads to map ${was} at the new number`)) : null,
    game ? h('p', { class: 'muted' }, `Map ${was} is one of the game’s. The game keeps it as it was, and your version becomes a map of its own.`) : null,
    state.live ? h('p', { class: 'muted' }, `It is published, so it changes in the game too, after a restart.${game ? '' : ' Players who left the game on it are moved to Henesys when they come back.'}`) : null,
    doc.changed && (kept || game) ? h('p', { class: 'muted' }, 'Your unsaved changes are saved with it.') : null,
    note, h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(null) }, 'Cancel'), go)));
    if (!done) return;
    if (!done.state) {
      doc.mark(); renumber('map', { id: done.id, tree: doc.tree }, (k, id) => (k === 'map' && id === was ? done.id : id));
      doc.id = done.id; doc.past.length = doc.future.length = 0; doc.changed = true;
      refresh(); inspect(null); toast(`It is map ${done.id} now. Save it to keep it.`);
      return;
    }
    doc.changed = false;
    await openMap(done.id);
    for (const l of done.links) savedElsewhere(l.kind, l.id);
    const KIND = { map: 'Map', npc: 'NPC', mob: 'Monster', item: 'Item', equip: 'Equip', quest: 'Quest' };
    await dialog(`It is map ${done.id} now`, (close) => [
      done.links.length ? [h('p', null, 'These of yours led to it, and lead to the new number now:'), h('ul', { class: 'problems' }, done.links.map((l) => h('li', null, `${KIND[l.kind] || l.kind} ${l.id}${l.name ? `, ${l.name}` : ''}`)))] : h('p', null, links.checked ? 'Nothing else of yours led to it.' : `What led to map ${was} still does.`),
      done.scripts.length ? [h('p', null, h('strong', null, 'Change these by hand: '), `scripts you wrote yourself that say ${was}. They were left as they are.`), h('ul', { class: 'problems' }, done.scripts.map((s) => h('li', null, `customs/${s}`)))] : null,
      done.live ? h('p', null, h('strong', null, 'Restart Voyage-Server and Voyage-Client'), ' for the change to take effect in the game.') : null,
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', class: 'primary', onclick: () => close(true) }, 'OK')),
    ]);
  }

  // ---------------------------------------------------------------- picking things to add
  /** A window with a search box and a list; resolves with the row picked. */
  function pickRow(title, search, hint) {
    return dialog(title, (close) => {
      const list = h('div', { class: 'pick-list' });
      const run = settled(async (q) => {
        let rows = [];
        try { rows = await search(q); } catch (e) { toast(e.message, true); }
        fill(list, rows.length ? rows.map((r) => h('button', { type: 'button', onclick: () => close(r) }, h('strong', null, r.id), ' ', r.label)) : h('p', { class: 'empty' }, 'Nothing by that number or name.'));
      });
      const box = h('input', { type: 'search', placeholder: hint, oninput: (e) => run(e.target.value) });
      setTimeout(() => { box.focus(); run(''); }, 0);
      return [box, list];
    });
  }
  const pickLife = (kind) => pickRow(kind === 'npc' ? 'Which NPC?' : 'Which monster?', async (q) => (await api(`${kind === 'npc' ? '/c/npc' : '/names/mob'}?q=${encodeURIComponent(q)}`)).map((r) => ({ id: r.id, label: r.name || '(no name)' })), 'number or name');
  const pickReactor = () => dialog('Which reactor?', (close) => {
    const grid = h('div', { class: 'pick-grid' }, h('p', { class: 'empty' }, 'Loading...'));
    let all = [];
    const show = (q) => { const l = all.filter((r) => `${r.id} ${r.name} ${r.code || ''}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 300); fill(grid, l.length ? l.map((r) => h('button', { type: 'button', title: `${r.name || ''}  ${r.moves.map((m) => WAYS[m]?.does || m).join(', ')}`.trim(), onclick: () => close(r) }, r.pic ? h('img', { alt: '', loading: 'lazy', src: `/assets/Reactor/${r.pic}` }) : h('span', null, 'not seen'), h('span', null, `${r.id}${r.own && r.name ? ` ${r.name}` : ''}`))) : h('p', { class: 'empty' }, 'Nothing by that number or name.')); };
    const box = h('input', { type: 'search', placeholder: 'number or name', oninput: (e) => show(e.target.value) });
    api('/reactors').then((l) => { all = l; show(box.value); box.focus(); }, (e) => fill(grid, h('p', { class: 'error' }, e.message)));
    return [box, h('p', { class: 'muted' }, 'Yours first, then the game’s. Make one of your own on the Mobs tab, under Reactors.'), grid];
  }, { wide: true });
  const pickMap = (title) => pickRow(title, async (q) => (await api(`/c/map?q=${encodeURIComponent(q)}`)).map((m) => ({ id: m.id, label: [m.sub, m.name].filter(Boolean).join(' : ') || '(no name)' })), 'a map’s number or name');
  /** A window of pictures from one of the game's sets (objects, tiles, backgrounds); resolves with the one picked. */
  function pickArt(title, kind, list, start, rowsOf, note = null) {
    return dialog(title, (close) => {
      const grid = h('div', { class: 'pick-grid' });
      const sets = h('select', { onchange: () => load() }, list.map((s) => h('option', { value: s, selected: s === start }, s)));
      const load = async () => {
        fill(grid, h('p', { class: 'empty' }, 'Loading...'));
        const set = await view.assets.json(`Map/${kind}/${sets.value}.img`).catch(() => null);
        const rows = set ? rowsOf(set, sets.value) : [];
        fill(grid, rows.length ? rows.slice(0, 600).map((r) => h('button', { type: 'button', title: r.label, onclick: () => close(r) },
          h('img', { loading: 'lazy', alt: '', src: `/assets/${r.node._canvas}` }), h('span', null, r.label))) : h('p', { class: 'empty' }, 'This set has no pictures.'));
      };
      setTimeout(load, 0);
      // (your own pictures, by their folders; one picked is the object, the tile or the background made of it)
      const mine = async () => {
        const p = await picturesWindow('map', { pick: true });
        newPictures();
        if (p) close({ pick: kind === 'Obj' ? { oS: 'custom', l0: 'pictures', l1: p.name, l2: '0' } : kind === 'Tile' ? { tS: 'custom', u: p.name, no: '0' } : { bS: 'custom', no: String(p.no) }, node: { origin: kind === 'Obj' ? [Math.round(p.w / 2), p.h] : [0, 0], z: 0, _w: p.w, _h: p.h, _canvas: `Map/_custom/maps/${p.name}.png` }, label: p.label });
      };
      return [h('div', { class: 'side-buttons' }, h('label', null, 'Set', sets), h('button', { type: 'button', onclick: mine }, 'Your pictures...')), note ? h('p', { class: 'muted' }, note) : null, grid];
    }, { wide: true });
  }
  const objRows = (set, oS) => {
    const rows = [];
    for (const [l0, a] of Object.entries(set)) if (a && typeof a === 'object') for (const [l1, b] of Object.entries(a)) if (b && typeof b === 'object') for (const [l2, c] of Object.entries(b)) {
      const node = isCanvas(c) ? c : frames(c)[0];
      if (isCanvas(node)) rows.push({ pick: { oS, l0, l1, l2 }, node, label: `${l0} / ${l1} / ${l2}` });
    }
    return rows;
  };
  const tileRows = (set, tS) => {
    const rows = [];
    for (const [u, a] of Object.entries(set)) if (u !== 'info' && a && typeof a === 'object') for (const [no, node] of Object.entries(a)) if (isCanvas(node)) rows.push({ pick: { tS, u, no }, node, label: tS === 'custom' ? u : `${u} ${no}` });
    return rows;
  };
  const backRows = (set, bS) => Object.entries(set.back || {}).filter(([, n]) => isCanvas(n)).map(([no, node]) => ({ pick: { bS, no }, node, label: `${no}` }));
  const layerOf = () => (view.layer >= 0 ? view.layer : 0);

  const ADD = [
    ['NPC...', async () => { const r = await pickLife('npc'); if (r) tool({ what: 'npc', id: r.id, hint: `Click where ${r.label} stands. It drops onto the ground under it.` }, 'data'); }],
    ['Monster...', async () => { const r = await pickLife('mob'); if (r) tool({ what: 'mob', id: r.id, again: true, hint: `Click where ${r.label} comes out. Click again for more; Select when done.` }, 'data'); }],
    ['Portal', () => tool({ what: 'portal', hint: 'Click where the portal goes. Then say where it leads, in the panel.' }, 'data')],
    ['Place to arrive (sp)', () => tool({ what: 'spawn', hint: 'Click where players arrive.' }, 'data')],
    ['Ground (footholds)', () => tool({ kind: 'footholds', layer: layerOf(), points: [], hint: 'Click along the ground from left to right, point by point. Double-click or Enter to finish, Escape to give up.' }, 'data')],
    ['Rope', () => tool({ kind: 'rope', ladder: false, page: layerOf(), hint: 'Drag from the rope’s top to its bottom.' }, 'data')],
    ['Ladder', () => tool({ kind: 'rope', ladder: true, page: layerOf(), hint: 'Drag from the ladder’s top to its bottom.' }, 'data')],
    ['Seat', () => tool({ what: 'seat', again: true, hint: 'Click where the seat is. Click again for more; Select when done.' }, 'data')],
    ['Reactor...', async () => { const r = await pickReactor(); if (r) tool({ what: 'reactor', id: r.id, back: r.back, hint: 'Click where the reactor goes.' }, 'data'); }],
    ['Object...', async () => {
      const used = Object.values(doc.tree[layerOf()]?.obj || {}).find((o) => o?.oS)?.oS, r = await pickArt(`An object for layer ${layerOf()}`, 'Obj', await api('/sets/obj'), used, objRows);
      if (r) { view.assets.preload([r.node]); tool({ what: 'obj', layer: layerOf(), pick: r.pick, node: r.node, again: true, hint: `Click to put it on layer ${layerOf()}. Click again for more; Select when done.` }, 'scenery'); }
    }],
    ['Tile...', async () => {
      const l = layerOf(), has = Object.keys(doc.tree[l]?.tile || {}).some((k) => !k.startsWith('_')), tS = doc.tree[l]?.info?.tS;
      // a layer's tiles all come from one set: one from another set goes on the nearest layer that can have it
      const r = await pickArt(`A tile for layer ${l}`, 'Tile', await api('/sets/tile'), tS, tileRows, has && tS ? `Layer ${l}’s tiles are from ${tS}, and a layer’s tiles all come from one set. One from another set, or a picture of yours, goes on the nearest layer that can have it.` : null);
      if (!r) return;
      const to = doc.tileLayer(l, r.pick.tS), own = r.pick.tS === 'custom';
      if (to === null) { toast('Every layer has tiles of other sets already, and a layer’s tiles all come from one. Add it as an object instead, or clear a layer’s tiles.', true); return; }
      if (to !== l && view.layer >= 0) { view.layer = to; parts.layer.value = String(to); }
      view.assets.preload([r.node]);
      tool({ what: 'tile', layer: to, pick: r.pick, node: r.node, again: true, hint: `Click to put it on layer ${to}${to !== l ? ` (layer ${l} has another set’s tiles)` : ''}. Click again for more; Select when done.${own ? ' Its edges catch on the tiles beside it; hold Shift to place it freely.' : ''}` }, 'scenery');
    }],
    ['Background...', async () => {
      const r = await pickArt('A background', 'Back', await api('/sets/back'), Object.values(doc.tree.back || {}).find((b) => b?.bS)?.bS, backRows);
      if (r) { doc.mark(); view.changed(doc.addBack(r.pick.bS, r.pick.no)); }
    }],
  ];
  async function tool(t, mode) { if (using) await edit(); if (using) return; if (view.mode !== 'all') view.mode = mode; view.setTool({ kind: 'place', ...t }); refreshView(); canvas.focus(); }

  // ---------------------------------------------------------------- wiring a portal to another map
  async function wire(it) {
    const target = await pickMap('Which map does it lead to?');
    if (!target) return;
    let there;
    try { there = await api(`/c/map/${target.id}`); } catch (e) { toast(e.message, true); return; }
    const portals = Object.entries(there.tree.portal || {}).filter(([, p]) => p && p.pt !== 0 && p.pt !== 6 && p.pn);
    const here = it.n.pn, back = h('input', { type: 'checkbox', checked: true });
    const to = h('select', null, h('option', { value: '' }, 'where players arrive (sp)'), portals.map(([, p]) => h('option', { value: p.pn }, `${p.pn}${p.tm !== NO_MAP ? `  (now leads to ${p.tm}${p.tn ? ` ${p.tn}` : ''})` : ''}`)));
    const ok = await dialog(`To ${target.id} ${target.label}`, (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(true); } },
      h('label', null, 'Come out at', to),
      h('label', { class: 'check' }, back, `Make that portal lead back here (to ${here} on this map)`),
      h('p', { class: 'muted' }, 'The way back is saved as a draft of that map: open it and publish it as well.'),
      h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Wire it'))));
    if (!ok) return;
    doc.mark();
    it.n.tm = target.id; it.n.tn = to.value;
    view.changed(it.path);
    if (back.checked && to.value && target.id !== doc.id) {
      try {
        const [, p] = portals.find(([, q]) => q.pn === to.value);
        p.tm = doc.id; p.tn = here;
        await api(`/c/map/${target.id}`, { method: 'PUT', body: { tree: there.tree, words: there.words } });
        toast(`Map ${target.id} has a draft with the way back. Open it and publish it too.`);
      } catch (e) { toast(`The way back could not be saved: ${e.message}`, true); }
    } else if (back.checked && to.value) {
      const other = view.items.find((x) => x.kind === 'portal' && x.n.pn === to.value);
      if (other) { other.n.tm = doc.id; other.n.tn = here; view.changed(it.path); }
    }
  }

  // ---------------------------------------------------------------- the panel beside the canvas
  const lifeName = (n) => strings[n.type === 'm' ? 'Mob' : 'Npc']?.[Number(n.id)]?.name || '';
  /** Rows to change a node's own values; `kind` says which more it may be given. */
  function fields(node, kind, path) {
    const set = (k, v) => { doc.mark(); node[k] = v; view.changed(path); };
    const rows = [];
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('_') || (v !== null && typeof v === 'object')) continue;
      let input;
      if (k === 'pt') input = h('select', { onchange: (e) => set(k, Number(e.target.value)) }, PORTAL_TYPES.map((name, i) => h('option', { value: i, selected: i === v }, `${i}  ${name}${PORTAL_NOTES[i] ? `  (${PORTAL_NOTES[i]})` : ''}`)));
      else if (k === 'type' && kind === 'life') input = h('select', { onchange: (e) => set(k, e.target.value) }, [['n', 'n  (an NPC)'], ['m', 'm  (a monster)']].map(([val, name]) => h('option', { value: val, selected: val === v }, name)));
      else if (FLAGS.has(k) && (v === 0 || v === 1) && !(k === 'f' && kind !== 'life')) input = h('input', { type: 'checkbox', checked: v === 1, onchange: (e) => set(k, e.target.checked ? 1 : 0) });
      else if (typeof v === 'number') input = h('input', { type: 'number', step: 'any', value: v, 'data-field': k, onchange: (e) => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) set(k, n); else e.target.value = node[k]; } });
      else input = h('input', { type: 'text', value: v, 'data-field': k, onchange: (e) => set(k, e.target.value) });
      const drop = FIELDS[kind]?.more.includes(k) ? h('button', { type: 'button', class: 'quiet', title: `Take ${k} off`, 'aria-label': `Take ${k} off`, onclick: () => { doc.mark(); delete node[k]; view.changed(path); } }, '×') : null;
      rows.push(h('label', { class: 'field', title: HINTS[k] || null }, h('span', null, LABELS[k] || k, LABELS[k] ? h('small', { class: 'key' }, ` ${k}`) : null), input, drop));
    }
    const more = (FIELDS[kind]?.more || []).filter((k) => !(k in node));
    const adder = more.length ? h('select', { class: 'adder', 'aria-label': 'Add a field', onchange: (e) => { const k = e.target.value; if (!k) return; doc.mark(); node[k] = isWord(k) ? '' : 0; view.changed(path); } },
      h('option', { value: '' }, 'Add a setting...'), more.map((k) => h('option', { value: k }, LABELS[k] ? `${LABELS[k]}  (${k})` : k))) : null;
    const groups = Object.entries(node).filter(([k, v]) => !k.startsWith('_') && v !== null && typeof v === 'object' && !Array.isArray(v)).map(([k]) => k);
    return [rows, adder, groups.length ? h('p', { class: 'muted' }, `Also has ${groups.join(', ')} (kept as it is; not changed here).`) : null];
  }
  /** The map's music (info/bgm): the game's tracks and your own, a preview, and an MP3 brought in for it. */
  function musicRow(t) {
    if (!t.info) return h('p', { class: 'muted' }, 'Give the map settings first (below).');
    const setBgm = (v) => { if (v === t.info.bgm) { inspect(null); return; } doc.mark(); t.info.bgm = v; view.changed(null); };
    const box = h('div', { class: 'music-row' }, h('p', { class: 'muted' }, 'Reading the music...'));
    musicList().then((m) => {
      const cur = t.info.bgm || '';
      const known = new Set([...m.tracks.map((tr) => `${m.own}/${tr.name}`), ...m.sets.flatMap((s) => s.names.map((n) => `${s.set}/${n}`))]);
      const sel = h('select', { 'aria-label': 'The map’s music', onchange: () => { play.label(); setBgm(sel.value); } },
        !cur ? h('option', { value: '' }, '(none)') : null,
        cur && !known.has(cur) ? h('option', { value: cur }, `${cur}  (not found)`) : null,
        m.tracks.length ? h('optgroup', { label: 'Your music' }, m.tracks.map((tr) => h('option', { value: `${m.own}/${tr.name}` }, `${tr.name}${tr.ms ? `  (${trackLength(tr.ms)})` : ''}`))) : null,
        m.sets.map((s) => h('optgroup', { label: s.set }, s.names.map((n) => h('option', { value: `${s.set}/${n}` }, n)))));
      sel.value = cur;
      const play = playButton(() => sel.value);
      const input = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
          const name = await importTrack(file);
          toast(`${name} brought in and set as this map’s music. Publish the map for players to hear it.`);
          setBgm(`${m.own}/${name}`);
        } catch (err) { toast(`${file.name} was not brought in: ${err.message}.`, true); }
      } });
      fill(box, sel, h('div', { class: 'side-buttons' }, play, h('button', { type: 'button', onclick: () => input.click() }, 'Import MP3...')), input);
    }, (e) => fill(box, h('p', { class: 'muted' }, `The music could not be listed: ${e.message}`)));
    return box;
  }
  /** While something is dragged, only its numbers change: write them into the boxes that are there. */
  function moveFields(it) {
    if (!it) return;
    for (const el of side.querySelectorAll('input[data-field]')) { const v = it.n[el.dataset.field]; if (v !== undefined && document.activeElement !== el) el.value = v; }
  }
  /**
   * The layer it is drawn in, to change: an object's or a tile's own; a foothold's is its whole run's (and so that of
   * all who stand on it); an NPC's or a monster's is its ground's, so another layer stands it on that layer's floor
   * where it is. Null for the rest (a rope's is its own Layer box; a reactor's, a portal's and a background's are told).
   */
  function layerRow(it) {
    const n = it.n, ALL = [0, 1, 2, 3, 4, 5, 6, 7], plural = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
    const row = (cur, opts, pick, hint) => [
      h('label', { class: 'field', title: hint }, h('span', null, 'Layer'), h('select', { 'aria-label': 'Layer', onchange: (e) => pick(Number(e.target.value)) },
        opts.map(([l, text, off]) => h('option', { value: l, selected: l === cur, disabled: !!off }, text)))),
      h('p', { class: 'muted small' }, hint)];
    // (with one layer shown in the bar, it goes along: what was just moved stays clear and can be picked)
    const follow = (l) => { if (view.layer >= 0) { view.layer = l; parts.layer.value = String(l); } };
    if (it.kind === 'obj' || it.kind === 'tile') {
      const t = doc.tree, tS = t[it.layer]?.info?.tS;
      const other = (l) => it.kind === 'tile' && l !== it.layer && Object.keys(t[l]?.tile || {}).some((k) => !k.startsWith('_')) && t[l]?.info?.tS !== tS;
      return row(it.layer, ALL.map((l) => [l, other(l) ? `${l}  (its tiles are from ${t[l].info?.tS || 'another set'})` : String(l), other(l)]), (l) => {
        doc.mark();
        const path = doc.toLayer(it, l);
        if (!path) { doc.unmark(); toast(`Layer ${l}’s tiles are from another set: a layer’s tiles all come from one.`, true); inspect(it); return; }
        follow(l); view.changed(path);
      }, `A higher layer is drawn over a lower one. NPCs and monsters are drawn in the layer of the ground they stand on, over its tiles and objects.${it.kind === 'tile' ? ' A layer’s tiles all come from one set.' : ''}`);
    }
    if (it.kind === 'foothold') {
      const [, layer, group] = it.path, run = Object.keys(doc.tree.foothold[layer][group]).filter((k) => !k.startsWith('_')).map(Number), ids = new Set(run);
      const on = Object.entries(doc.tree.life || {}).filter(([k, v]) => !k.startsWith('_') && v && typeof v === 'object' && ids.has(Number(v.fh))).length;
      return row(Number(layer), ALL.map((l) => [l, String(l)]), (l) => { doc.mark(); view.changed(doc.runToLayer(it, l)); },
        `Moves its whole run (${plural(run.length, 'piece')}). Players, NPCs and monsters standing on it are drawn in its layer${on ? `: ${plural(on, 'NPC or monster', 'NPCs and monsters')} on this map stand${on === 1 ? 's' : ''} on it` : ''}.`);
    }
    if (it.kind === 'life') {
      const cur = doc.lifeLayer(n), x = Number(n.x) || 0, cy = Number(n.cy ?? n.y) || 0;
      const opts = ALL.map((l) => {
        if (l === cur) return [l, String(l)];
        const g = doc.groundOnLayer(x, cy, l), dy = g ? g.y - cy : 0;
        return [l, !g ? `${l}  (no ground here)` : Math.abs(dy) > 2 ? `${l}  (its ground here is ${Math.abs(dy)} px ${dy > 0 ? 'lower' : 'higher'})` : String(l), !g];
      });
      if (cur < 0) opts.unshift([-1, 'none: over every layer (it stands on no ground)', true]);
      return row(cur, opts, (l) => {
        doc.mark();
        if (!doc.standOnLayer(n, l)) { doc.unmark(); toast(`Layer ${l} has no ground where it stands.`, true); inspect(it); return; }
        view.changed(it.path);
      }, `The game draws ${n.type === 'm' ? 'a monster' : 'an NPC'} in the layer of the ground it stands on: over that layer’s tiles and objects, under the layers above. Picking a layer stands it on that layer’s ground here; one with no ground here can’t be picked (pick the ground and change its layer, or draw ground on that layer).${n.type === 'm' ? ' A monster that walks onto other ground is drawn in that ground’s layer.' : ''}`);
    }
    return null;
  }
  function inspect(it) {
    if (!doc) return;
    if (!it) {
      const count = (k) => view.items.filter((x) => x.kind === k).length, t = doc.tree;
      const nameBox = (key, label) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'text', value: doc.name[key], maxLength: 100, onchange: (e) => { doc.mark(); doc.name[key] = e.target.value; refresh(); } }));
      const backs = view.items.filter((x) => x.kind === 'back');
      fill(side,
        h('div', { class: 'map-number' }, h('h3', null, `Map ${doc.id}`), h('button', { type: 'button', class: 'link', onclick: changeNumber }, 'Change number...')), nameBox('streetName', 'Street'), nameBox('mapName', 'Name'),
        h('p', { class: 'muted' }, `${count('life')} NPCs and monsters, ${count('portal')} portals, ${count('foothold')} footholds, ${count('rope')} ropes and ladders, ${count('obj')} objects, ${count('tile')} tiles.`),
        h('button', { type: 'button', onclick: () => check(null) }, 'Check the map'),
        h('h3', null, 'Music'), musicRow(t),
        h('h3', null, 'Settings'), t.info ? fields(t.info, 'info', null) : h('button', { type: 'button', onclick: () => { doc.mark(); t.info = blankMap(doc.id).info; view.changed(null); } }, 'Give it settings'),
        h('h3', null, 'Backgrounds'), backs.length ? h('div', { class: 'back-list' }, backs.map((b) => h('button', { type: 'button', onclick: () => view.pick(b.path) }, `${b.path[1]}  ${b.n.bS || '(none)'} ${b.n.no}${b.n.front ? '  (in front)' : ''}`))) : h('p', { class: 'muted' }, 'None. Add one from the Add menu.'));
      return;
    }
    const n = it.n, title = it.kind === 'life' ? `${n.type === 'm' ? 'Monster' : 'NPC'} ${n.id}${lifeName(n) ? `: ${lifeName(n)}` : ''}` : it.kind === 'foothold' ? `Foothold ${it.path[3]}` : `${KINDS[it.kind]} ${it.path[it.path.length - 1]}`;
    const where = it.kind === 'foothold' ? `Run ${it.path[2]}. Drag an end to reshape it; what joins it comes along.` : it.kind === 'life' ? 'Dragged, it drops onto the ground under it (hold Shift to leave it in the air).'
      : it.kind === 'reactor' ? `Drawn in layer ${doc.reactorLayer(it.x, it.y)}, the layer of the ground nearest it: move it to change that.` : it.kind === 'portal' ? 'Portals are drawn over every layer.'
      : it.kind === 'back' ? 'Drawn behind every layer, or over all of them with “In front of everything” ticked.' : '';
    const extra = [];
    if (it.kind === 'portal') extra.push(h('button', { type: 'button', class: 'primary', onclick: () => wire(it) }, 'Lead to a map...'),
      n.tm !== NO_MAP && n.tm !== undefined ? h('button', { type: 'button', onclick: () => openMap(n.tm) }, `Open map ${n.tm}`) : null);
    if (it.kind === 'life') extra.push(h('button', { type: 'button', onclick: async () => { const r = await pickLife(n.type === 'm' ? 'mob' : 'npc'); if (r) { doc.mark(); n.id = String(r.id); view.changed(it.path); } } }, 'Another one...'),
      h('button', { type: 'button', onclick: () => { doc.mark(); if (!doc.settle(n)) toast('There is no ground under it.', true); view.changed(it.path); } }, 'Stand it on the ground'));
    const seat = it.kind === 'seat' ? ['x', 'y'].map((label, i) => h('label', { class: 'field' }, h('span', null, label), h('input', { type: 'number', value: n[i], onchange: (e) => { doc.mark(); n[i] = Number(e.target.value) || 0; view.changed(it.path); } }))) : null;
    fill(side,
      h('h3', null, title), where ? h('p', { class: 'muted' }, where) : null,
      extra.length ? h('div', { class: 'side-buttons' }, extra) : null,
      layerRow(it),
      seat || fields(n, it.kind, it.path),
      h('div', { class: 'side-buttons' },
        it.kind === 'foothold' ? null : h('button', { type: 'button', onclick: () => view.duplicate() }, 'Copy'),
        h('button', { type: 'button', class: 'danger', onclick: () => view.remove() }, 'Delete'),
        h('button', { type: 'button', class: 'quiet', onclick: () => view.pick(null) }, 'Done')));
  }

  // ---------------------------------------------------------------- trying it
  let using = false, was = null;   // using: the game runs on the map; was: what was seen as Edit began
  const play = mapPlay({ doc: () => doc, moved: (id) => { if (using && doc) status.hint.textContent = id === doc.id ? HOW : `The game is on map ${id} now: Edit opens it.`; } });
  const HOW = 'Arrows walk, Alt jumps, Ctrl attacks, Up goes through a portal. Edit changes what you see.';
  const seen = () => JSON.stringify([view.cam, view.zoom]);
  function tryIt() {
    if (!view || !doc) return;
    const from = !using && was && was !== seen() ? view.middle() : null;
    view.selecting(); using = true; view.pick(null);
    status.hint.textContent = HOW; refresh(); play.show(true, from);
  }
  /** Takes what the game shows to be edited: the map it is on, at the same place and size. */
  async function edit() {
    if (!using) return;
    const w = play.el.hidden ? null : await play.where();
    if (!using) return;
    if (w && w.id !== doc?.id) { if (!leave()) return; if (doc) doc.changed = false; using = false; await openMap(w.id); if (doc?.id !== w.id) { tryIt(); return; } }
    using = false; play.show(false);
    if (w) view.see(w.cam, w.wide);
    was = seen(); status.hint.textContent = 'Click anything to pick it, drag to move it. Drag where nothing is, or with the right button, to look around.';
    refresh(); canvas.focus();
  }
  // ---------------------------------------------------------------- the bar
  const button = (label, fn, cls = null, title = null) => h('button', { type: 'button', class: cls, title, onclick: fn }, label);
  const menu = (label, rows) => {
    const list = h('div', { class: 'menu-list', hidden: true }, rows.map(([name, fn]) => h('button', { type: 'button', onclick: () => { list.hidden = true; fn(); } }, name)));
    const wrap = h('div', { class: 'menu' }, h('button', { type: 'button', 'aria-haspopup': 'true', onclick: () => { list.hidden = !list.hidden; } }, `${label} ▾`), list);
    document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) list.hidden = true; });
    return wrap;
  };
  const SHOW = [['backs', 'Backgrounds'], ['scenery', 'Tiles and objects'], ['life', 'NPCs and monsters'], ['footholds', 'Footholds'], ['ropes', 'Ropes and ladders'], ['portals', 'Portals'], ['seats', 'Seats'], ['reactors', 'Reactors']];
  const parts = {};
  function buildBar() {
    parts.mode = h('div', { class: 'segmented', role: 'group', 'aria-label': 'What the mouse picks' }, [['all', 'Everything'], ['data', 'Game data'], ['scenery', 'Scenery']].map(([m, name]) => h('button', { type: 'button', 'data-mode': m, onclick: () => { view.selecting(); view.mode = m; view.pick(null); refreshView(); } }, name)));
    parts.layer = h('select', { 'aria-label': 'Layer', onchange: (e) => { view.layer = Number(e.target.value); view.redraw(); } }, h('option', { value: -1 }, 'All layers'), [0, 1, 2, 3, 4, 5, 6, 7].map((l) => h('option', { value: l }, `Layer ${l}`)));
    parts.show = h('div', { class: 'menu' });
    const showList = h('div', { class: 'menu-list checks', hidden: true }, SHOW.map(([k, name]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { view.show[k] = e.target.checked; view.redraw(); } }), name)),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { view.animate = e.target.checked; view.redraw(); } }), 'Animate the scenery'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { view.snap = e.target.checked; } }), 'Scenery snaps to 30 pixels'));
    parts.show.append(h('button', { type: 'button', 'aria-haspopup': 'true', onclick: () => { showList.hidden = !showList.hidden; } }, 'Show ▾'), showList);
    document.addEventListener('pointerdown', (e) => { if (!parts.show.contains(e.target)) showList.hidden = true; });
    parts.add = menu('+ Add', ADD);
    parts.select = button('Select', () => { view.selecting(); canvas.focus(); }, 'select-tool', 'Stop adding: click things on the map to pick and move them (V, or Escape)');
    parts.uses = h('div', { class: 'segmented look-uses', role: 'group', 'aria-label': 'Try it or edit it' }, [['use', 'Try it', 'The map with the game running on it, as players get it', tryIt], ['edit', 'Edit', 'Change what you see', edit]].map(([m, name, title, fn]) => h('button', { type: 'button', 'data-use': m, title, onclick: fn }, name)));
    parts.trying = h('div', { class: 'map-tools' }, h('select', { 'aria-label': 'The player’s window', title: 'How large the player’s window is', onchange: (e) => { play.size = e.target.value; } }, SIZES.map(([v, name]) => h('option', { value: v }, name))),
      button('Start again', () => play.again(), null, 'From where players arrive, everyone back in their places'));
    parts.editing = h('div', { class: 'map-tools' }, parts.select, parts.mode, parts.layer, parts.show,
      h('span', { class: 'sep' }), button('−', () => view.zoomAt(view.w / 2, view.h / 2, 1 / 1.25), null, 'Zoom out'), button('+', () => view.zoomAt(view.w / 2, view.h / 2, 1.25), null, 'Zoom in'), button('Fit', () => view.fit(), null, 'The whole map (F)'));
    parts.tools = h('div', { class: 'map-tools' }, parts.uses, parts.add, parts.trying, parts.editing);
    parts.top = h('div', { class: 'map-top' });
    fill(bar, h('div', { class: 'top-bar' }, h('div', { class: 'top-name' }, button('New...', newMap), kinds(), h('div', { class: 'map-open' }, find, results)), parts.top), parts.tools);
    drawTop();
  }
  /** The buttons every tab has, in the places every tab has them. */
  function drawTop() {
    fill(parts.top, topActions({ open: !!doc, pictures: openPictures, music: openMusic, why: { gif: 'Not for a whole map' }, ...(doc ? { undo: { can: doc.past.length, run: () => undo(false) }, redo: { can: doc.future.length, run: () => undo(true), title: 'Redo (Ctrl+Shift+Z)' }, exportZip, json: openJson, save, publish,
      more: [['Check the map', () => check(null)], ['Put it on the world map...', () => openOnTab('worldmap', 1)], ['Unpublish', unpublish, !state.live, state.live ? 'Take it out of the game again' : 'It isn’t published'], ['Throw my draft away', discard], ['Close the map', () => { if (leave()) closeMap(); }]] } : {}) }));
  }
  function refreshView() {
    if (!view || !parts.mode) return;
    const adding = !!view.tool;
    parts.select.classList.toggle('on', !adding); parts.select.setAttribute('aria-pressed', !adding); parts.add.classList.toggle('on', adding);
    parts.trying.hidden = !using; parts.editing.hidden = using;
    for (const b of parts.uses.children) { const on = (b.dataset.use === 'use') === using; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const b of parts.mode.children) { const on = b.dataset.mode === view.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  }
  function refresh() {
    filesMoved();
    if (doc) play.touched();
    refreshView();
    parts.tools.hidden = !doc; drawTop();
    if (!doc) { fill(status.state, ''); status.hint.textContent = ''; status.at.textContent = ''; return; }
    fill(status.state, h('strong', null, `${doc.id} ${[doc.name.streetName, doc.name.mapName].filter(Boolean).join(' : ')}`),
      h('span', { class: `chip${doc.changed ? ' warn' : ''}` }, doc.changed ? 'Unsaved changes' : state.draft ? 'Draft saved' : 'No changes'),
      h('span', { class: `chip${state.live ? ' on' : ''}` }, state.live ? 'Published' : state.assets ? 'Game’s own in play' : 'Not in the game yet'));
    refreshView();
  }

  buildBar();
  canvas.hidden = true; side.hidden = true;
  fill(host, bar, h('div', { class: 'map-main' }, h('div', { class: 'map-stage' }, empty, canvas, play.el), side), h('div', { class: 'map-status' }, status.state, status.hint, status.at));
  refresh();
  /** A map another tab asked to open, and one saved from another tab (imported) while it is open here. */
  const take = () => { const asked = askedToOpen(['map']); if (asked) openMap(asked.id); };
  window.addEventListener('voyage-open', take);
  window.addEventListener('voyage-saved', (e) => {
    if (e.detail.kind !== 'map') return;
    if (!doc) { listMine(); return; }
    if (doc.id !== e.detail.id) return;
    if (doc.changed) toast(`Map ${doc.id} was changed and saved elsewhere. Save yours and that change is lost; throw yours away to get it.`, true); else openMap(doc.id);
  });
  host.editor = { play, get using() { return using; }, get view() { return view; }, get doc() { return doc; } };   // (for looking at it from the browser's console)
  return {
    unsaved: () => !!doc?.changed,
    files: () => doc && { name: `map ${doc.id}`, files: filesOfRecord({ kind: 'map', id: doc.id, tree: doc.tree, state }) },
    show() {
      take();
      if (!view) return;
      for (const file of [...view.assets.jsonCache.keys()]) if (/^(?:(?:String\/)?(?:Npc|Mob)\b|String\/Map|Map\/(?:Obj|Back)\/custom)/.test(file)) view.assets.jsonCache.delete(file);
      strings = {};
      if (doc) view.rebuild().then(async () => { for (const kind of ['Npc', 'Mob']) strings[kind] ??= await view.assets.json(`String/${kind}.img`); inspect(view.item()); });
    },
  };
}
