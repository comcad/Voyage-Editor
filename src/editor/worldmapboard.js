/**
 * Maps > World map: the pages of the world map, with a dot for every place. Open one, put dots on it for maps of yours (or any), move
 * them, say what they are called and how they look, and draw areas that open other pages, which can be yours too. A page is one record
 * (worldmaps.js), saved and published like a map: in the game it takes the place of the game's own, which stays as it is.
 */
import { h, fill, toast, dialog, settled, restartNotice, askedToOpen, openOnTab } from './ui.js';
import { topBar } from './topbar.js';
import { filesMoved } from './filebar.js';
import { whosePick, noneWords } from './whose.js';
import { filesOfRecord } from './files.js';
import { api, sendPicture } from './api.js';
import { picturesWindow } from './pictures.js';
import { exportRecord } from './import.js';
import { editJson } from './jsonedit.js';
import { asker } from './pack.js';
import { PAGE_W, PAGE_H, TOP_PAGE, isOwnPage, pageId, pageName, pageProblem, rowsOf, addRow, dropRow, newPage } from './worldmaps.js';

const srcOf = (n) => `/assets/Map/${n._canvas}`, CX = PAGE_W / 2, CY = PAGE_H / 2, REACH = 11, FOLDER = 'World map';
const DOTS = [[0, 'A town'], [1, 'A field'], [2, 'A dungeon'], [3, 'A small place']];
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh });

/** `kinds()`: the buttons that turn between maps and this. */
export function worldMapTab(host, kinds) {
  let rec = null, changed = false, pages = [], picked = null, over = null, drag = null, adding = null, whose = 'all', helper = null, k = 1;
  const past = [], future = [], images = new Map(), names = new Map(), known = asker();
  const list = h('div', { class: 'thing-list' }), head = h('div', { class: 'thing-head' }), tools = h('div', { class: 'look-bar' }), side = h('aside', { class: 'look-side world-side' }), under = h('div', { class: 'look-stage world-stage' });
  const stage = h('canvas', { class: 'world-canvas', tabindex: 0, 'aria-label': 'The page of the world map. Drag a dot to move it.' }), main = h('div', { class: 'world-main' }), says = h('p', { class: 'muted world-says', role: 'status' });
  under.append(stage);
  const btn = (label, fn, more = {}) => h('button', { type: 'button', onclick: fn, ...more }, label), shown = () => host.isConnected && !host.closest('[hidden]');
  const image = (n) => {
    if (!n?._canvas) return null;
    let i = images.get(n._canvas);
    if (!i) { i = new Image(); i.onload = () => draw(); i.src = srcOf(n); images.set(n._canvas, i); }
    return i.complete && i.naturalWidth ? i : null;
  };
  const pageOf = (id) => pages.find((p) => p.id === id), called = (id) => pageOf(id)?.name || pageName(id), title = () => rec.words?.name || called(rec.id);
  const place = (n, x, y) => { const o = n.origin || [0, 0]; return { x: Math.round(x - o[0]), y: Math.round(y - o[1]), w: n._w, h: n._h }; };
  const dots = () => rowsOf(rec.tree.MapList).filter(([, s]) => Array.isArray(s.spot)), areas = () => rowsOf(rec.tree.MapLink).filter(([, l]) => l.link?.linkImg);
  const row = () => (picked ? rec.tree[picked.list]?.[picked.key] : null), looks = (s) => s.icon || helper?.mapImage?.[s.type];
  const mapsOf = (s) => Object.values(s.mapNo || {}).map(Number),   // (the game's files have one or two as text)
    nameOfMap = (id) => names.get(id) ?? '';
  const nameOfDot = (s) => s.title || nameOfMap(mapsOf(s)[0]) || (mapsOf(s).length ? `Map ${mapsOf(s)[0]}` : 'A dot with no map');

  // ---------------------------------------------------------------- keeping, saving, publishing
  function keep() { past.push(JSON.stringify([rec.tree, rec.words])); if (past.length > 100) past.shift(); future.length = 0; changed = true; }
  const change = (fn, quiet = false) => { keep(); fn(); learn(); drawHead(); draw(); if (!quiet) drawSide(); };
  function step(from, to) { if (!from.length) return; to.push(JSON.stringify([rec.tree, rec.words])); [rec.tree, rec.words] = JSON.parse(from.pop()); changed = true; if (picked && !row()) picked = null; learn(); drawAll(); }
  const leave = () => !changed || confirm('This page has changes that aren’t saved. Leave them?'), body = () => ({ tree: rec.tree, words: rec.words, origin: rec.origin });
  async function save(quiet = false) { if (!rec) return false; try { rec.state = await api(`/c/worldmap/${rec.id}`, { method: 'PUT', body: body() }); changed = false; drawHead(); await lookup(); if (!quiet) toast('Saved as a draft.'); return true; } catch (e) { toast(e.message, true); return false; } }
  async function publish() {
    const all = [...new Set(dots().flatMap(([, s]) => mapsOf(s)))], here = await known(all.map((n) => `map:${n}`)), not = all.filter((n) => here.get(`map:${n}`)?.here === 'own' && !here.get(`map:${n}`).game).filter((n) => !mine.find((m) => m.id === n)?.live);
    const lone = isOwnPage(rec.id) && !pages.some((p) => p.id !== rec.id && p.opens.includes(rec.id));
    const why = [not.length ? `${not.length === 1 ? 'A map of yours on it isn’t' : `${not.length} maps of yours on it aren’t`} published yet: ${not.slice(0, 5).map((n) => nameOfMap(n) || n).join(', ')}. The dot shows, but nobody can be there.` : '', lone ? 'No other page opens this one yet: put an area on one (+ Area) that does.' : ''].filter(Boolean);
    if (why.length && !confirm(`${why.join('\n\n')}\n\nPublish it anyway?`)) return;
    try { rec.state = await api(`/c/worldmap/${rec.id}/publish`, { method: 'POST', body: body() }); changed = false; drawHead(); lookup(); restartNotice(`“${title()}” is published to the customs folder.`, 'Voyage-Client'); } catch (e) { toast(e.message, true); }
  }
  async function unpublish() {
    if (!confirm(isOwnPage(rec.id) ? 'Take this page out of the game?' : 'Stop publishing this page? Players get the game’s own again.')) return;
    try { rec.state = await api(`/c/worldmap/${rec.id}/live`, { method: 'DELETE' }); if (!rec.state.draft && !changed && rec.state.assets) await reopen(); else drawHead(); lookup(); restartNotice(`“${title()}” is no longer published.`, 'Voyage-Client'); } catch (e) { toast(e.message, true); }
  }
  async function discard() {
    if (!confirm(rec.state.live ? 'Throw your draft of this page away? What is published stays.' : isOwnPage(rec.id) ? 'Delete this page?' : 'Throw your changes to this page away? It is the game’s own again.')) return;
    try { if (rec.state.draft) await api(`/c/worldmap/${rec.id}/draft`, { method: 'DELETE' }); changed = false; if (rec.state.live || rec.state.assets) await reopen(); else { rec = null; await lookup(); await open(TOP_PAGE); } lookup(); } catch (e) { toast(e.message, true); }
  }
  const reopen = async () => { const { id } = rec; rec = null; await open(id); };
  function openJson() { editJson(`The JSON of “${title()}”`, { kind: 'worldmap', id: rec.id, tree: rec.tree, words: rec.words }, (v) => { const why = v.tree && pageProblem(v.tree); if (why) throw new Error(why); change(() => { if (v.tree) rec.tree = v.tree; if (v.words) rec.words = { ...rec.words, ...v.words }; picked = null; }); }); }
  async function exportZip() { try { await exportRecord({ kind: 'worldmap', id: rec.id, tree: structuredClone(rec.tree), words: rec.words }); } catch (e) { toast(`It could not be exported: ${e.message}`, true); } }

  // ---------------------------------------------------------------- opening
  let mine = [];   // your maps
  async function lookup() {
    [pages, mine] = await Promise.all([api('/world-pages'), api('/c/map?q=')]);
    for (const m of mine) names.set(m.id, m.name || '');
    drawList(); if (rec && !picked) drawSide();
  }
  function drawList() {
    const some = pages.filter((p) => whose === 'all' || (whose === 'game' ? p.game && !p.draft && !p.live : whose === 'pack' ? p.came : (p.draft || p.live) && !p.came));
    const deep = (p) => { let n = 0; for (let b = p.back; b !== null && b !== undefined && n < 4; b = pageOf(b)?.back) n++; return n; };
    // (each under the page it goes back to)
    const out = [], done = new Set(), walk = (p) => { if (done.has(p.id)) return; done.add(p.id); if (some.includes(p)) out.push(p); for (const c of pages) if (c.back === p.id) walk(c); };
    for (const p of pages) if (p.back === null || !pageOf(p.back)) walk(p);
    for (const p of some) if (!done.has(p.id)) out.push(p);
    fill(list, out.length ? out.map((p) => h('button', { type: 'button', class: rec?.id === p.id ? 'on' : null, 'data-page': p.id, style: { paddingLeft: `${8 + deep(p) * 14}px` }, title: pageName(p.id), onclick: () => open(p.id) }, h('span', { class: 'name' }, p.name || pageName(p.id)), p.live ? h('span', { class: 'chip on' }, 'published') : p.draft ? h('span', { class: 'chip' }, 'draft') : null))
      : h('p', { class: 'empty' }, noneWords(whose) || 'You have no pages of your own yet, and changed none of the game’s.'));
  }
  async function open(id) {
    if (rec?.id === id || (rec && !leave())) return;
    try {
      helper ??= (await (await fetch('/assets/Map/MapHelper.img.json')).json()).worldMap;
      rec = await api(`/c/worldmap/${id}`); rec.words ||= {}; changed = false; picked = over = adding = null; past.length = future.length = 0;
      learn(); drawAll(); drawList();
    } catch (e) { toast(e.message, true); }
  }
  /** What the maps on it are called. */
  async function learn() {
    const ask = [...new Set(dots().flatMap(([, s]) => mapsOf(s)))].filter((n) => !names.has(n));
    if (!ask.length) return;
    for (const n of ask) names.set(n, '');
    const got = await known(ask.map((n) => `map:${n}`));
    for (const n of ask) names.set(n, String(got.get(`map:${n}`)?.name || '').split(' : ').pop());
    if (rec) { drawSide(); draw(); }
  }
  function newOne() {
    if (rec && !leave()) return;
    const name = h('input', { type: 'text', maxLength: 60, required: true, placeholder: 'e.g. The Shattered Isles' }), from = h('select', null, pages.map((p) => h('option', { value: p.id, selected: p.id === (rec?.id || TOP_PAGE) }, p.name || pageName(p.id))));
    const blank = h('input', { type: 'radio', name: 'how', checked: true }), copy = h('input', { type: 'radio', name: 'how' }), note = h('p', { class: 'error', role: 'alert' });
    dialog('A new page of the world map', (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      try {
        const parent = Number(from.value), { id } = await api('/free/worldmap');
        let tree;
        if (copy.checked) { tree = structuredClone((await api(`/c/worldmap/${parent}`)).tree); tree.info = { ...tree.info, parentMap: pageName(parent) }; tree.MapList = {}; tree.MapLink = {}; } else tree = newPage(await blankPicture(), parent);
        close({ id, tree, words: { name: name.value.trim() }, state: { assets: false, draft: false, live: false } });
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'What it is called', name), h('label', null, 'A right click goes back to', from), h('label', { class: 'check' }, blank, 'Start on plain sea: give it a picture of yours after'), h('label', { class: 'check' }, copy, 'Start on the picture of that page, with no dots'), note,
    h('div', { class: 'dialog-foot' }, h('button', { type: 'submit', class: 'primary' }, 'Make it')))).then((made) => { if (!made) return; rec = made; changed = true; picked = over = null; past.length = future.length = 0; drawAll(); toast('A new page. Save it to keep it, and put an area on another page that opens it.'); });
  }

  // ---------------------------------------------------------------- pictures
  const pngOf = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
  async function send(name, c, label) { await sendPicture(`/pictures/map/${name}?folder=${encodeURIComponent(FOLDER)}&label=${encodeURIComponent(label)}`, await pngOf(c)); images.delete(`_custom/maps/${name}.png`); return { _canvas: `_custom/maps/${name}.png`, _w: c.width, _h: c.height }; }
  async function blankPicture() {
    const c = canvasOf(PAGE_W, PAGE_H), g = c.getContext('2d'), sea = g.createLinearGradient(0, 0, 0, PAGE_H);
    sea.addColorStop(0, '#8fc4dc'); sea.addColorStop(1, '#5c9dbf'); g.fillStyle = sea; g.fillRect(0, 0, PAGE_W, PAGE_H);
    return send('world_sea', c, 'Plain_sea');
  }
  /** One of your pictures, or null. */
  const pickPicture = async () => { const p = await picturesWindow('map', { pick: true }); return p ? { _canvas: `_custom/maps/${p.name}.png`, _w: p.w, _h: p.h } : null; };
  async function ground() {
    const n = await pickPicture();
    if (!n) return;
    try {
      // (the window shows 640 by 470: a picture of another size is made to fill it)
      let f = n;
      if (n._w !== PAGE_W || n._h !== PAGE_H) { const i = new Image(); i.src = srcOf(n); await i.decode(); const c = canvasOf(PAGE_W, PAGE_H), s = Math.max(PAGE_W / n._w, PAGE_H / n._h); c.getContext('2d').drawImage(i, (PAGE_W - n._w * s) / 2, (PAGE_H - n._h * s) / 2, n._w * s, n._h * s); f = await send(`world_${n._canvas.slice(13, -4)}`.slice(0, 40), c, `Page_${n._canvas.slice(13, -4)}`.slice(0, 40)); }
      change(() => { rec.tree.BaseImg = { 0: { ...f, origin: [CX, CY], z: 0 } }; });
    } catch (e) { toast(`That picture could not be used: ${e.message}`, true); }
  }
  /** The light over an area, so large. */
  async function light(w, hh) {
    const c = canvasOf(w, hh), g = c.getContext('2d');
    g.beginPath(); g.roundRect(1.5, 1.5, w - 3, hh - 3, Math.min(18, w / 4, hh / 4)); g.fillStyle = 'rgba(255, 255, 255, 0.35)'; g.fill(); g.strokeStyle = 'rgba(255, 255, 255, 0.95)'; g.lineWidth = 2; g.stroke();
    return send(`world_area_${w}x${hh}`, c, `Area_${w}x${hh}`);
  }

  // ---------------------------------------------------------------- dots and areas
  function pickMap(why) {
    return dialog(why, (close) => {
      const rows = h('div', { class: 'pick-list' }), one = (m) => h('button', { type: 'button', onclick: () => { names.set(m.id, m.name || ''); close(m.id); } }, h('strong', null, m.id), ' ', [m.sub, m.name].filter(Boolean).join(' : ') || '(no name)');
      const run = settled(async (q) => { let got = []; try { got = await api(`/c/map?q=${encodeURIComponent(q)}`); } catch (e) { toast(e.message, true); } fill(rows, got.length ? [q.trim() ? null : h('p', { class: 'muted' }, 'Yours:'), got.map(one)] : h('p', { class: 'empty' }, q.trim() ? 'No map has that number or name.' : 'You have no maps of your own yet. Type a name or a number to find one of the game’s.')); });
      const box = h('input', { type: 'search', placeholder: 'a map’s number or name', oninput: (e) => run(e.target.value) });
      setTimeout(() => { box.focus(); run(''); }, 0);
      return [box, rows];
    });
  }
  function hold(what, hint) { adding = what; picked = null; says.textContent = hint; stage.style.cursor = 'crosshair'; drawSide(); draw(); }
  async function addDot(id = null) { id ??= await pickMap('Which map is the dot for?'); if (id === null || id === undefined || id === false) return; hold({ dot: id }, `Click where the dot for ${nameOfMap(id) || `map ${id}`} goes. Escape leaves it.`); }
  function addArea() { hold({ area: true }, 'Drag a box where the area is. Pointed at it lights up, and a click opens the page you choose. Escape leaves it.'); }
  function drop() { if (!picked) return; const p = picked; picked = null; change(() => dropRow(rec.tree, p.list, p.key)); }
  function pick(p) { picked = p; drawSide(); draw(); }
  function nudge(dx, dy) { const s = row(); if (!s) return; change(() => shift(s, dx, dy)); }
  function shift(s, dx, dy) { if (picked.list === 'MapList') s.spot = [s.spot[0] + dx, s.spot[1] + dy]; else { const n = s.link.linkImg, o = n.origin || [0, 0]; n.origin = [o[0] - dx, o[1] - dy]; } }

  // ---------------------------------------------------------------- the canvas
  function under2(x, y) {
    let best = null, far = REACH * REACH;
    for (const [key, s] of dots()) { const d = (x - CX - s.spot[0]) ** 2 + (y - CY - s.spot[1]) ** 2; if (d < far) { far = d; best = { list: 'MapList', key }; } }
    if (best) return best;
    let size = Infinity;
    for (const [key, l] of areas()) { const b = place(l.link.linkImg, CX, CY); if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h && b.w * b.h < size) { size = b.w * b.h; best = { list: 'MapLink', key }; } }
    return best;
  }
  const where = (e) => { const b = stage.getBoundingClientRect(); return [(e.clientX - b.left) * PAGE_W / b.width, (e.clientY - b.top) * PAGE_H / b.height]; }, same = (a, b) => a?.list === b?.list && a?.key === b?.key;
  const saysOf = (p) => { const s = rec.tree[p.list][p.key]; return p.list === 'MapList' ? [nameOfDot(s), s.desc].filter(Boolean).join(': ') : `Opens ${called(pageId(s.link.linkMap))}`; };
  function fit() { const w = under.clientWidth - 24, hh = under.clientHeight - 24; if (w < 50) return; k = Math.max(0.5, Math.min(2, w / PAGE_W, hh / PAGE_H)); if (k > 1 && k < 1.25) k = 1; stage.style.width = `${Math.round(PAGE_W * k)}px`; stage.style.height = `${Math.round(PAGE_H * k)}px`; draw(); }
  new ResizeObserver(() => { if (rec) fit(); }).observe(under);
  function draw() {
    if (!rec) return;
    const r = (devicePixelRatio || 1) * k, g = stage.getContext('2d');
    stage.width = Math.round(PAGE_W * r); stage.height = Math.round(PAGE_H * r); g.scale(r, r); g.imageSmoothingEnabled = r % 1 !== 0;
    const put = (n) => { const i = image(n); if (i) { const b = place(n, CX, CY); g.drawImage(i, b.x, b.y); } };
    put(rec.tree.BaseImg?.[0]);
    for (const [key, l] of areas()) { const at = { list: 'MapLink', key }, on = same(at, picked) || same(at, over); g.globalAlpha = on ? 1 : 0.25; put(l.link.linkImg); g.globalAlpha = 1; }
    const lit = over?.list === 'MapList' && rec.tree.MapList[over.key]; if (lit?.path) put(lit.path);
    for (const [, s] of dots()) { const n = looks(s), i = image(n); if (i) { const b = place(n, CX + s.spot[0], CY + s.spot[1]); g.drawImage(i, b.x, b.y); } }
    const ring = (b, strong) => { g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); g.strokeStyle = strong ? '#d6246e' : '#1f66bd'; g.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4); };
    const boxOf = (p) => { const s = rec.tree[p.list]?.[p.key]; if (!s) return null; if (p.list === 'MapLink') return place(s.link.linkImg, CX, CY); const n = looks(s); return n ? place(n, CX + s.spot[0], CY + s.spot[1]) : { x: CX + s.spot[0] - 6, y: CY + s.spot[1] - 6, w: 12, h: 12 }; };
    for (const [p, strong] of [[over, false], [picked, true]]) { const b = p && boxOf(p); if (b) ring(b, strong); }
    if (adding?.box) { g.fillStyle = 'rgba(31, 102, 189, 0.25)'; g.strokeStyle = '#1f66bd'; g.fillRect(...adding.box); g.strokeRect(...adding.box); }
    // (what it is called, by the mouse, as in the game)
    if (over && !drag) { const s = saysOf(over), b = boxOf(over); g.font = '12px Arial'; const w = g.measureText(s).width + 12, x = Math.max(2, Math.min(PAGE_W - w - 2, b.x + b.w / 2 - w / 2)), y = b.y > 28 ? b.y - 25 : b.y + b.h + 6; g.fillStyle = 'rgba(20, 24, 36, 0.88)'; g.fillRect(x, y, w, 19); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(s, x + 6, y + 10); }
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    stage.focus({ preventScroll: true });
    const [x, y] = where(e);
    if (adding?.dot !== undefined) { const id = adding.dot; done(); change(() => { picked = { list: 'MapList', key: addRow(rec.tree, 'MapList', { spot: [Math.round(x - CX), Math.round(y - CY)], type: 1, mapNo: { 0: id } }) }; }); return; }
    stage.setPointerCapture(e.pointerId);
    if (adding) { adding = { ...adding, from: [x, y], box: [x, y, 0, 0] }; return; }
    pick(under2(x, y)); if (picked) drag = { x, y, dx: 0, dy: 0, kept: false };
  });
  function done() { adding = null; says.textContent = HELP; stage.style.cursor = ''; }
  stage.addEventListener('pointermove', (e) => {
    const [x, y] = where(e);
    if (adding?.from) { const [a, b] = adding.from; adding.box = [Math.min(a, x), Math.min(b, y), Math.abs(x - a), Math.abs(y - b)]; draw(); return; }
    if (adding) return;
    if (drag) {
      const dx = Math.round(x - drag.x), dy = Math.round(y - drag.y);
      if (!drag.kept && Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!drag.kept) { keep(); drag.kept = true; }
      shift(row(), dx - drag.dx, dy - drag.dy); drag.dx = dx; drag.dy = dy; draw(); return;
    }
    const o = under2(x, y);
    if (!same(o, over)) { over = o; stage.style.cursor = o ? 'pointer' : ''; draw(); }
  });
  stage.addEventListener('pointerup', async () => {
    if (adding?.from) {
      const [x, y, w, hh] = (adding.box || [0, 0, 0, 0]).map(Math.round);
      if (w < 12 || hh < 12) { adding = { area: true }; draw(); return; }
      done();
      const to = await pickPage('Which page does it open?'); if (!to) { draw(); return; }
      try { const n = await light(w, hh); change(() => { picked = { list: 'MapLink', key: addRow(rec.tree, 'MapLink', { toolTip: called(to), link: { linkMap: pageName(to), linkImg: { ...n, origin: [CX - x, CY - y], z: 1 } } }) }; }); } catch (e) { toast(e.message, true); }
      return;
    }
    if (drag?.kept) { drawHead(); drawSide(); }
    drag = null;
  });
  stage.addEventListener('pointerleave', () => { if (over && !drag) { over = null; draw(); } });
  stage.addEventListener('dblclick', (e) => { const p = under2(...where(e)); if (p?.list === 'MapLink') { const id = pageId(rec.tree.MapLink[p.key].link.linkMap); if (id !== null) open(id); } });
  const pickPage = (why) => dialog(why, (close) => h('div', { class: 'pick-list' }, pages.filter((p) => p.id !== rec.id).sort((a, b) => isOwnPage(b.id) - isOwnPage(a.id)).map((p) => h('button', { type: 'button', onclick: () => close(p.id) }, h('strong', null, p.name || pageName(p.id)), isOwnPage(p.id) ? h('span', { class: 'chip' }, 'yours') : null)), h('p', { class: 'muted' }, 'New... at the top left makes a page of your own.')));

  // ---------------------------------------------------------------- around it
  const HELP = 'Drag a dot to move it. Click one to change it, or press Delete to take it away.';
  const number = (label, v, set) => h('label', null, label, h('input', { type: 'number', value: v, onchange: (e) => set(Math.trunc(Number(e.target.value)) || 0) })), text = (label, v, set, long = false) => h('label', { class: 'world-text' }, label, h(long ? 'textarea' : 'input', { ...(long ? { rows: 3 } : { type: 'text' }), maxLength: 500, value: v || '', onchange: (e) => set(e.target.value.trim()) }));
  function dotSide(s) {
    const maps = Object.entries(s.mapNo || {}), again = (all) => { s.mapNo = Object.fromEntries(all.map((n, i) => [i, n])); };
    return h('section', { class: 'group' }, h('h3', null, nameOfDot(s)),
      h('h4', null, maps.length === 1 ? 'Its map' : 'Its maps'), h('div', { class: 'world-maps' }, maps.map(([i, n]) => h('div', { class: 'world-map' }, btn(`${nameOfMap(n) || '(no name)'}`, () => openOnTab('map', n), { class: 'link', title: `Open map ${n}` }), h('span', { class: 'muted' }, n), btn('×', () => change(() => again(maps.filter(([x]) => x !== i).map(([, v]) => v))), { class: 'quiet', title: 'Take this map off the dot', 'aria-label': `Take ${n} off` })))),
      h('div', { class: 'side-buttons' }, btn('+ Another map', async () => { const id = await pickMap('Which other map is it for?'); if (id) change(() => { if (!mapsOf(s).includes(id)) again([...mapsOf(s), id]); }); }, { title: 'A dot can stand for several maps: whoever is on one of them is shown there' })),
      text('Name', s.title, (v) => change(() => { if (v) s.title = v; else delete s.title; })), s.title ? null : h('p', { class: 'muted' }, 'Empty, it is called what its map is called.'), text('What is said of it', s.desc, (v) => change(() => { if (v) s.desc = v; else delete s.desc; }), true),
      h('h4', null, 'How it looks'), h('div', { class: 'world-looks', role: 'group', 'aria-label': 'How it looks' }, DOTS.map(([t, name]) => { const n = helper?.mapImage?.[t], on = !s.icon && Number(s.type) === t; return n ? h('button', { type: 'button', class: on ? 'on' : null, 'aria-pressed': on, title: name, onclick: () => change(() => { s.type = t; delete s.icon; }) }, h('img', { src: srcOf(n), alt: name })) : null; }), s.icon ? h('button', { type: 'button', class: 'on', 'aria-pressed': true, title: 'Your picture' }, h('img', { src: srcOf(s.icon), alt: 'Your picture' })) : null,
        btn('Your picture...', async () => { const n = await pickPicture(); if (n) change(() => { s.icon = { ...n, origin: [Math.round(n._w / 2), Math.round(n._h / 2)] }; }); })),
      h('div', { class: 'look-move' }, number('Right', s.spot[0] + CX, (v) => change(() => { s.spot = [v - CX, s.spot[1]]; })), number('down', s.spot[1] + CY, (v) => change(() => { s.spot = [s.spot[0], v - CY]; }))),
      h('div', { class: 'side-buttons' }, btn('Delete', drop, { class: 'danger' })));
  }
  function areaSide(l) {
    const n = l.link.linkImg, b = place(n, CX, CY), made = /^_custom\/maps\/world_area_/.test(n._canvas), to = pageId(l.link.linkMap), size = async (w, hh) => { try { const p = await light(Math.max(12, Math.min(PAGE_W, w)), Math.max(12, Math.min(PAGE_H, hh))); change(() => { l.link.linkImg = { ...p, origin: n.origin, z: 1 }; }); } catch (e) { toast(e.message, true); } };
    return h('section', { class: 'group' }, h('h3', null, l.toolTip || 'An area'), h('p', { class: 'muted' }, 'Pointed at it lights up; a click opens another page.'),
      h('label', { class: 'world-text' }, 'It opens', h('select', { onchange: (e) => change(() => { const was = called(to); l.link.linkMap = pageName(Number(e.target.value)); if (!l.toolTip || l.toolTip === was) l.toolTip = called(Number(e.target.value)); }) }, pages.filter((p) => p.id !== rec.id).map((p) => h('option', { value: p.id, selected: p.id === to }, p.name || pageName(p.id))))),
      to !== null && pageOf(to) ? h('div', { class: 'side-buttons' }, btn('Go to that page', () => open(to))) : null, text('Its name', l.toolTip, (v) => change(() => { l.toolTip = v; })),
      h('div', { class: 'look-move' }, number('Right', b.x, (v) => nudge(v - b.x, 0)), number('down', b.y, (v) => nudge(0, v - b.y))),
      made ? h('div', { class: 'look-move' }, number('Width', b.w, (v) => size(v, b.h)), number('height', b.h, (v) => size(b.w, v))) : null,
      h('div', { class: 'side-buttons' }, btn('Your picture...', async () => { const p = await pickPicture(); if (p) change(() => { l.link.linkImg = { ...p, origin: [...(n.origin || [0, 0])], z: 1 }; }); }, { title: 'What lights up, in the shape you want' }), btn('Delete', drop, { class: 'danger' })));
  }
  function pageSide() {
    const on = new Set(pages.flatMap((p) => (p.id === rec.id ? [] : p.maps)).concat(dots().flatMap(([, s]) => mapsOf(s)))), left = mine.filter((m) => !on.has(m.id)), back = pageId(rec.tree.info?.parentMap);
    return [h('section', { class: 'group' }, h('h3', null, 'Your maps'),
      left.length ? [h('p', { class: 'muted' }, 'Not on the world map yet. Click one, then where it goes:'), h('div', { class: 'login-items' }, left.slice(0, 60).map((m) => btn(m.name || `Map ${m.id}`, () => addDot(m.id), { class: 'chip', title: `Map ${m.id}` })))] : h('p', { class: 'muted' }, mine.length ? 'All of your maps are on the world map.' : 'You have no maps of your own yet.')),
    h('section', { class: 'group' }, h('h3', null, 'This page'), text('What it is called', title(), (v) => change(() => { rec.words = { ...rec.words, name: v }; })),
      rec.id === TOP_PAGE ? null : h('label', { class: 'world-text' }, 'A right click goes back to', h('select', { onchange: (e) => change(() => { rec.tree.info = { ...rec.tree.info, parentMap: pageName(Number(e.target.value)) }; }) }, pages.filter((p) => p.id !== rec.id).map((p) => h('option', { value: p.id, selected: p.id === back }, p.name || pageName(p.id))))),
      h('div', { class: 'side-buttons' }, btn('Change its picture...', ground, { title: 'One of yours. The window shows 640 by 470.' })), h('p', { class: 'muted' }, `${dots().length} dots, ${areas().length} areas that open another page.`))];
  }
  function drawSide() { if (!rec) return; const s = row(); fill(side, s ? (picked.list === 'MapList' ? dotSide(s) : areaSide(s)) : pageSide()); }
  function drawHead() {
    filesMoved();
    const pictures = async () => { await picturesWindow('map'); images.clear(); draw(); }, gif = 'Not for the world map';
    if (!rec) { topBar(head, { open: false, pictures }); return; }
    topBar(head, { name: title(), undo: { can: past.length, run: () => step(past, future) }, redo: { can: future.length, run: () => step(future, past) }, pictures, exportZip, json: openJson, save: () => save(), publish, why: { gif },
      about: [h('span', { class: `chip${changed ? ' warn' : ''}` }, changed ? 'Unsaved changes' : rec.state.draft ? 'Draft saved' : 'No changes'), h('span', { class: `chip${rec.state.live ? ' on' : ''}` }, rec.state.live ? 'Published' : rec.state.assets ? 'Game’s own in play' : 'Not in the game yet')],
      more: [['Unpublish', unpublish, !rec.state.live, rec.state.live ? '' : 'It isn’t published'], [rec.state.live ? 'Throw my draft away' : isOwnPage(rec.id) ? 'Delete' : 'Throw my changes away', discard, !rec.state.draft && !changed, '', isOwnPage(rec.id) && !rec.state.live ? 'danger' : null]] });
  }
  function drawAll() {
    drawHead();
    fill(tools, btn('+ Dot', () => addDot(), { class: 'look-add', title: 'A dot for a map of yours, or for any' }), btn('+ Area', addArea, { class: 'look-add', title: 'A part of the page that opens another page' }), says);
    if (!adding) says.textContent = HELP;
    fill(main, tools, h('div', { class: 'world-body' }, under, side)); drawSide(); fit();
  }
  addEventListener('keydown', (e) => {
    if (!rec || !shown() || document.querySelector('dialog[open]')) return;
    const typing = /^(input|textarea|select)$/i.test(e.target.tagName), key = e.key.toLowerCase(), by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if ((e.ctrlKey || e.metaKey) && key === 's') { e.preventDefault(); save(); return; }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) { e.preventDefault(); if (key === 'y' || e.shiftKey) step(future, past); else step(past, future); } else if (e.key === 'Escape') { if (adding) { done(); drawSide(); draw(); } else pick(null); } else if (picked && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); drop(); } else if (picked && by) { e.preventDefault(); const n = e.shiftKey ? 10 : 1; nudge(by[0] * n, by[1] * n); }
  });
  const who = whosePick((v) => { whose = v; drawList(); });
  fill(host, h('div', { class: 'things worlds' }, h('aside', { class: 'thing-side' }, h('div', { class: 'side-buttons' }, btn('New...', newOne)), kinds(), h('div', { class: 'thing-find' }, who.el), list), h('div', { class: 'thing-main' }, head, main)));
  drawHead();
  const take = async () => { const asked = askedToOpen(['worldmap']); if (asked) await open(asked.id); };
  addEventListener('voyage-open', take);
  addEventListener('voyage-saved', (e) => { if (e.detail.kind === 'map' || e.detail.kind === 'worldmap') { if (shown()) lookup().catch(() => {}); if (e.detail.kind === 'worldmap' && rec?.id === e.detail.id && !changed) reopen(); } });
  return {
    unsaved: () => changed, files: () => rec && { name: `“${title()}”`, files: filesOfRecord({ kind: 'worldmap', id: rec.id, tree: rec.tree, state: rec.state }) },
    async show() { try { await lookup(); await take(); if (!rec) await open(TOP_PAGE); else fit(); } catch (e) { toast(e.message, true); } },
  };
}
