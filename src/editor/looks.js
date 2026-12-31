/**
 * The UI tab: looks for the game's whole UI. A look is what you change of it, on top of the game's own (uilook.js):
 * pictures, where buttons are, and colours of text. The windows are shown as the game draws them (ui-screens.json
 * says which picture goes where in each), so a piece is changed by clicking it in its window; what no window here
 * shows is under All the pictures. The phone's UI has screens of its own (looksphone.js). One look at a time is in the
 * game. With no look open, it is the game's own UI, to look through: what is changed there begins a look.
 */
import { menuGrown } from './loginart.js';
import { petScreen } from './lookspots.js';
import { h, fill, toast, dialog, settled, restartNotice, askedToOpen, openOnTab, download } from './ui.js';
import { filesMoved } from './filebar.js';
import { topBar } from './topbar.js';
import { isWhose, noneWords, whosePick } from './whose.js';
import { filesOfRecord, filesOfPiece } from './files.js';
import { api, sendPicture, sendLookPictures } from './api.js';
import { loadCanvas } from './picedit.js';
import { boardWith, pixelEditor } from './drawboard.js';
import { picturesWindow } from './pictures.js';
import { exportRecord } from './import.js';
import { editJson } from './jsonedit.js';
import { makeZip, readZip } from './zip.js';
import { isObj } from './refs.js';
import { COLOURS, LOGIN, filesOfLook } from './uilook.js';
import { phoneUi } from './looksphone.js';
import { lookPlay, SIZES, PHONES } from './lookplay.js';
import { windowUi } from './lookpieces.js';
import { shelf, SHELF } from './lookshelf.js';
import { isGround, wordsFor } from './lookrules.js';
import { opens, textItem, picturesOf, boxPicture, placedOn } from './lookcopy.js';
import { LookArt, placeOf as anyPlaceOf, nameOf, putAt, takeAt, canvasOf, recolour, recolourText, partsOfColour, withAlpha, stateFrom, sized, PLAIN, PRESETS, isPlain } from './uiart.js';

const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const pngName = (path) => `${path.replace(/\//g, '~')}.png`;
/** The parts of the UI "everything" can take in, each the files it is in. */
const UI_GROUPS = [
  ['Windows, buttons, tabs and scroll bars', ['UI/UIWindow.img', 'UI/Basic.img', 'UI/GuildBBS.img', 'UI/MapleTV.img'], true], ['The main bar', ['UI/StatusBar.img', 'UI/Voyage.img'], true], ['Cash Shop and MTS', ['UI/CashShop.img', 'UI/ITC.img'], true],
  ['Chat balloons', ['UI/ChatBalloon.img'], false], ['Name tags', ['UI/NameTag.img'], false],
  ['Buff icons', ['UI/BuffIcon.img'], false], ['Guild marks', ['UI/GuildMark.img'], false],
];
const LOGIN_GROUPS = [['Windows and buttons', ['UI/Login.img'], true], ['Logo, signs and scenery', ['Map/Obj/login.img'], true], ['Sky and background', ['Map/Back/login.img'], true]];
/** A few at a time, in order. */
async function each(list, fn, at = 8) { let i = 0; await Promise.all(Array.from({ length: at }, async () => { while (i < list.length) await fn(list[i++]); })); }

/** The UI tab, or (`kind` login) the Login Screens tab, which has the same tools and those of loginscreens.js. */
export function looksTab(host, kind = 'ui') {
  const LOG = kind === 'login', FILES = filesOfLook(kind), EXTRA = LOG ? LOGIN : COLOURS, GROUPS = LOG ? LOGIN_GROUPS : UI_GROUPS, WHAT = LOG ? 'login screen' : 'look', THEIRS = LOG ? 'the game’s own login screen' : 'the game’s own UI', MINE = LOG ? 'My login screen' : 'My look';
  /** A picture's file and its way in it; null for one this tab doesn't change. */
  const placeOf = (path) => { const p = anyPlaceOf(path); return p && Object.hasOwn(FILES, p[0]) ? p : null; };
  let rec = null, changed = false, screens = null, screen = null, gallery = null, piece = null, part = null, theirs = false, mode = kind === 'login' ? 'pick' : 'move', zoom = kind === 'login' ? 0 : 1, everyWindow = false, shared = false, copied = null;
  let over = null, down = false, marquee = null, drag = null, filter = { ...PLAIN }, scope = 'piece', lastHit = null, busy = false, onPhone = false, opened = false;
  const undo = [], redo = [], sent = new Set(), users = new Map();   // (users: piece -> the windows it is in)
  const redraw = (() => { let queued = false; return () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }; })();
  const art = new LookArt(redraw, Object.keys(FILES));
  const kinds = h('div', { class: 'segmented look-kind', role: 'group', 'aria-label': 'Which UI' }), list = h('div', { class: 'thing-list look-list' }), places = h('div', { class: 'thing-list look-places' }), head = h('div', { class: 'thing-head' }), main = h('div', { class: 'look-main' });
  const stage = h('canvas', { class: 'look-canvas', tabindex: 0, 'aria-label': 'The window as the game draws it: click a piece to change it' }), bar = h('div', { class: 'look-bar' }), under = h('div', { class: 'look-stage' }), side = h('aside', { class: 'thing-inspect look-side' });

  // ---------------------------------------------------------------- opening, saving
  let from4 = 'all';
  const pickWhose = whosePick((v) => { from4 = v; lookup(); });
  const lookup = async () => {
    let rows = [];
    try { rows = await api(`/c/${kind}`); } catch (e) { toast(e.message, true); }
    // the first time, what players see now: the look that is published, else the game's own
    if (!opened) { opened = true; const live = rows.find((r) => r.live); if (!rec) { if (live) open(live.id); else plain(); } }
    fill(list, from4 === 'mine' || from4 === 'pack' ? null : h('button', { type: 'button', class: rec && !rec.id ? 'on' : null, onclick: () => plain() }, h('span', null, 'The game’s own'), rows.some((r) => r.live) ? null : h('span', { class: 'chip on', title: 'What players see (after a restart)' }, 'in use')), rows.filter((r) => isWhose(r, from4)).map((r) => h('button', { type: 'button', class: rec?.id === r.id ? 'on' : null, onclick: () => open(r.id) }, h('span', null, r.name || `Look ${r.id}`), r.live ? h('span', { class: 'chip on', title: 'What players see (after a restart)' }, 'in use') : h('span', { class: 'chip' }, 'draft'))), /^(mine|pack)$/.test(from4) && !rows.some((r) => isWhose(r, from4)) ? h('p', { class: 'empty' }, noneWords(from4) || 'You have none yet. Make one with New...') : null);
  };
  const leave = () => !changed || confirm('It has changes that aren’t saved. Leave them?');
  /** The game's own UI, to look through. A change made to it begins a look of your own. */
  async function plain() {
    if ((rec && !rec.id && !changed) || !leave()) return;
    try { await show({ id: null, kind, tree: {}, words: {}, state: { assets: false, draft: false, live: false } }); changed = false; draw(); lookup(); } catch (e) { toast(e.message, true); }
  }
  /** Gives a look begun from the game's own its number, before it is kept. */
  async function number() { if (!rec.id) { rec.id = (await api(`/free/${kind}?from=1`)).id; if (!rec.words?.name) rec.words = { ...rec.words, name: MINE }; } }
  async function open(id) {
    if (rec?.id === id || !leave()) return;
    try { await show(await api(`/c/${kind}/${id}`)); changed = false; draw(); lookup(); } catch (e) { toast(e.message, true); }
  }
  /** Puts a look in the editor. */
  async function show(next) {
    if (!screens) await ready();
    rec = next; rec.tree = isObj(rec.tree) ? rec.tree : {}; undo.length = 0; redo.length = 0; art.live = null; filter = { ...PLAIN };
    art.wear(rec.tree); part = null; piece = null;
    if (!screen && !gallery) screen = screens[0];
  }
  async function ready() {
    const r = await fetch('/ui-screens.json');
    if (!r.ok) throw new Error('The windows could not be read.');
    const [data] = await Promise.all([r.json(), art.loadAll(), phone.load()]);
    screens = data.screens.filter((s) => (s.cls === 'Login') === LOG).map((s) => ({ ...s, ops: s.ops.map((o) => (o[0] === 'i' ? { k: 'i', p: data.pics[o[1]], x: o[2], y: o[3], w: o[4], h: o[5], o: o[6], a: o[7] ?? 1, s: o[8] || null, ...(o[9] ? { group: o[9] } : null), ...(o[10] ? { mirror: true } : null) } : o[0] === 't' ? { k: 't', t: o[1], x: o[2], y: o[3], c: o[4], f: o[5], al: o[6], b: o[7], ...(o[8] ? { group: o[8] } : null) } : { k: o[0], x: o[1], y: o[2], w: o[3], h: o[4], c: o[5], ...(o[6] ? { group: o[6] } : null) })) }));
    { const i = screens.findIndex((s) => s.id === 'equip'); if (i >= 0) screens.splice(i + 1, 0, { ...screens[i], id: 'equip.pets', name: 'Equipment: the pets', ops: [], pets: petScreen(screens[i]) }); if (i >= 0) { const p = screens[i + 1]; p.ops = p.pets.panel; p.w = 352; } }
    art.wear({});
    own?.prepare(screens);
    for (const s of screens) for (const e of art.piecesOf(s.ops.filter((o) => o.k === 'i' && placeOf(o.p)).map((o) => o.p))) { if (!users.has(e.base)) users.set(e.base, []); users.get(e.base).push(s); }
  }
  const body = () => ({ tree: rec.tree, words: rec.words, origin: rec.origin });
  /** Sends the new pictures the look uses, then runs fn. */
  async function sendArt() {
    const some = art.toSend(rec.tree, sent);
    if (!some.length) return;
    const says = some.length > 200 ? working('Saving the pictures', false) : null;
    try { await sendLookPictures(some, (n, all) => says?.say(n, all)); for (const p of some) sent.add(p.name); } finally { says?.close(); }
  }
  async function save(quiet = false) {
    if (busy) return false;
    busy = true;
    try { await sendArt(); await number(); rec.state = await api(`/c/${kind}/${rec.id}`, { method: 'PUT', body: body() }); changed = false; drawHead(); lookup(); if (!quiet) toast('Saved as a draft.'); return true; }
    catch (e) { toast(e.message, true); return false; } finally { busy = false; }
  }
  async function publish() {
    if (!(await save(true))) return;
    const says = changedNow().size > 300 ? working('Publishing', false) : null;
    try {
      const { instead, ...state } = await api(`/c/${kind}/${rec.id}/publish`, { method: 'POST', body: {} });
      rec.state = state; drawHead(); lookup();
      restartNotice(`${title()} is published to the customs folder${instead ? `, in place of ${instead} (which is kept as a draft)` : ''}. The game’s own files are as they were.`, 'Voyage-Client', ' Players see it when they next load the game.');
    } catch (e) { toast(e.message, true); } finally { says?.close(); }
  }
  async function unpublish() {
    if (!rec.state.live || !confirm('Take it out of the game? Players get the game’s own again. Yours is kept here.')) return;
    try { rec.state = await api(`/c/${kind}/${rec.id}/live`, { method: 'DELETE' }); drawHead(); lookup(); restartNotice(`${title()} is no longer published: players get ${THEIRS}.`, 'Voyage-Client', ''); } catch (e) { toast(e.message, true); }
  }
  async function discard() {
    const { id, state } = rec;
    if (!confirm(state.live ? 'Go back to it as it is in the game? Your changes since are lost.' : state.draft ? 'Delete it? It can’t be brought back (export it first to keep it).' : 'Throw it away?')) return;
    try { if (state.draft) await api(`/c/${kind}/${id}/draft`, { method: 'DELETE' }); changed = false; rec = null; if (state.live) await open(id); else await plain(); } catch (e) { toast(e.message, true); }
  }
  async function exportZip() {
    let says = null;
    try { await sendArt(); await number(); if (changedNow().size > 300) says = working('Making the zip', false); await exportRecord({ ...rec, tree: structuredClone(rec.tree), kind }); } catch (e) { toast(`It could not be exported: ${e.message}`, true); } finally { says?.close(); }
  }
  async function openJson() {
    editJson(`The JSON of ${title()}`, { ...rec, kind }, (values) => { keep(); if (values.tree) rec.tree = values.tree; if (values.words) rec.words = values.words; touched(); draw(); });
  }
  const title = () => rec.words?.name || (rec.id ? `${WHAT[0].toUpperCase()}${WHAT.slice(1)} ${rec.id}` : changed ? MINE : THEIRS[0].toUpperCase() + THEIRS.slice(1));
  async function newOne() {
    if (!leave()) return;
    let rows = [];
    try { rows = await api(`/c/${kind}`); } catch (e) { toast(e.message, true); return; }
    const made = await dialog(`A new ${WHAT}`, (close) => {
      const name = h('input', { type: 'text', maxLength: 100, required: true, placeholder: 'Dark blue' }), from = h('select', null, h('option', { value: '' }, 'The game’s own'), rows.map((r) => h('option', { value: r.id }, `A copy of ${r.name || `${WHAT} ${r.id}`}`))), note = h('p', { class: 'error', role: 'alert' });
      setTimeout(() => name.focus(), 0);
      return h('form', { class: 'form', onsubmit: async (e) => {
        e.preventDefault();
        try {
          const { id } = await api(`/free/${kind}?from=1`), src = from.value ? await api(`/c/${kind}/${from.value}`) : null;
          close({ id, kind, tree: src?.tree || {}, words: { name: name.value.trim(), desc: src?.words?.desc || '' }, state: { assets: false, draft: false, live: false } });
        } catch (err) { note.textContent = err.message; }
      } }, h('label', null, 'What it is called', name), h('label', null, 'Start from', from), note, h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it')));
    });
    if (!made) return;
    try { await show(made); changed = true; draw(); lookup(); toast(LOG ? 'A new login screen. Give it a background, or click a piece to change it.' : 'A new look. Click a piece of a window to change it.'); } catch (e) { toast(e.message, true); }
  }

  // ---------------------------------------------------------------- changing it
  /** Keeps the look as it is now, to undo back to. */
  function keep() { undo.push(JSON.stringify([rec.tree, rec.words])); if (undo.length > 80) undo.shift(); redo.length = 0; }
  function touched() { art.live = null; art.wear(rec.tree); if (piece) { piece = art.piece(piece.parts.some((x) => x.path === part) ? part : piece.parts[0].path); } if (!changed) { changed = true; if (!rec.id) { rec.words = { ...rec.words, name: rec.words?.name || MINE }; toast('This is one of your own now. Name it below, and Save keeps it.'); } } drawHead(); drawBar(); if (onPhone) phone.refresh(); play?.touched(); drawSide(); if (win && screen) fit(); redraw(); marks(); if (gallery) drawGallery(); }
  function step(from, to) {
    const was = from.pop();
    if (!was) return;
    to.push(JSON.stringify([rec.tree, rec.words]));
    [rec.tree, rec.words] = JSON.parse(was);
    touched();
    if (own && screen) { fit(); redraw(); }
  }
  /** Puts new pictures in: [[place, canvas or the value of a picture of yours]]. */
  async function setAll(rows, at = 8, says = null) {
    const done = [];
    let n = 0;
    await each(rows, async ([path, c]) => { if (says?.stopped) return; const v = typeof c === 'function' ? await c() : c; if (v) done.push([path, v instanceof HTMLCanvasElement ? await art.keep(v, rows.length > 60) : v]); if (says && ++n % 25 === 0) says.say(n, rows.length); }, at);
    if (says?.stopped || !done.length) return 0;
    keep();
    for (const [path, v] of done) putAt(rec.tree, path, v);
    touched();
    return done.length;
  }
  /** A window that says how far something long is, with Stop. */
  function working(what, stops = true) {
    const p = h('progress', stops ? { max: 1, value: 0 } : {}), text = h('p', { class: 'muted' }, stops ? 'Starting...' : 'A moment: it has a lot of pictures.'), says = { stopped: false, say(n, all) { p.max = all; p.value = n; text.textContent = `${n.toLocaleString('en-US')} of ${all.toLocaleString('en-US')}`; } };
    let end = null;
    dialog(what, (close) => { end = close; return [p, text, stops ? h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close() }, 'Stop')) : null].filter(Boolean); }).then(() => { says.stopped = !says.over; });
    says.close = () => { says.over = true; end(); };
    return says;
  }
  function back(paths) {
    const has = new Set(art.changed()), some = paths.filter((p) => has.has(p));
    if (!some.length) return;
    keep(); for (const p of some) takeAt(rec.tree, p); touched();
  }
  const isChanged = (e) => { const c = changedNow(); return e.parts.some((x) => c.has(x.path)); };
  let changedFor = null, changedSet = null;
  function changedNow() { if (changedFor !== art.worn || !changedSet || changedSet.of !== rec.tree || changedSet.n !== undo.length + redo.length * 1000) { changedFor = art.worn; changedSet = new Set(art.changed()); changedSet.of = rec.tree; changedSet.n = undo.length + redo.length * 1000; } return changedSet; }
  /** Puts a picture (a canvas, and the value of the picture of yours it is when it is one as it stands) in a place, asking what to do when its size isn't the game's. */
  async function replace(path, canvas, value = null) {
    const was = art.node(path, true) || art.node(path), e = art.piece(path), at = e.parts.find((x) => x.path === path), frames = LOG && e.kind === 'set' && path.startsWith('Map/'), others = (e.kind === 'button' && at?.state === 'normal') || frames ? e.parts.filter((x) => x.path !== path) : [];
    const same = (canvas.width === was._w && canvas.height === was._h) || (LOG && /Common\/frame$/.test(path) && !own.view().plain);   // (a sized login's frame is drawn over all of it, whatever its own size)
    let how = { size: same ? 'same' : 'fit', states: true };
    if (!same || others.length) {
      how = await dialog('Use this picture', (close) => {
        const pick = { size: same ? 'same' : 'fit', states: others.length > 0 };
        const option = (v, text) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'look-size', checked: pick.size === v, onchange: () => { pick.size = v; } }), text);
        return h('div', { class: 'form' }, h('div', { class: 'look-pair' }, shown(canvas, 'Yours'), shown(await0(path), 'As it is now')),
          same ? null : [h('p', { class: 'muted' }, `Yours is ${canvas.width} by ${canvas.height}, the game’s ${was._w} by ${was._h}. The game puts everything in its place by the size of its own pictures.`), option('fit', `Make it ${was._w} by ${was._h}, as the game’s (safest)`), option('keep', 'Keep its own size')],
          others.length ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (ev) => { pick.states = ev.target.checked; } }), frames ? `Use it for all ${e.parts.length} of its pictures (it goes from one to the next in the game)` : 'Make the button’s other states from it too (lighter under the mouse, darker pressed, grey when off)') : null,
          h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(null) }, 'Cancel'), h('button', { type: 'button', class: 'primary', onclick: () => close(pick) }, 'Use it')));
      });
      if (!how) return;
    }
    const c = how.size === 'fit' ? sized(canvas, was._w, was._h) : canvas, rows = [[path, c === canvas && value ? value : c]];
    if (how.states) for (const o of others) { const n = frames && how.size !== 'keep' && art.node(o.path, true); rows.push([o.path, !frames ? stateFrom(c, o.state) : n && (n._w !== canvas.width || n._h !== canvas.height) ? sized(canvas, n._w, n._h) : value || canvas]); }
    await setAll(rows);
  }
  const await0 = (path) => { const c = canvasOf(1, 1); art.pixels(path).then((p) => { if (p) { c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); } }); return c; };
  const shown = (canvas, name) => h('figure', { class: 'look-fig' }, h('div', { class: 'look-thumb big' }, canvas), h('figcaption', null, name));
  async function fromPictures(path) {
    const p = await picturesWindow('ui', { pick: true, folder: null });
    if (!p) return;
    try { await replace(path, await loadCanvas(`/assets/UI/_custom/ui/${p.name}.png?t=${p.at}`), { _canvas: `_custom/ui/${p.name}.png`, _w: p.w, _h: p.h }); } catch (e) { toast(`That picture could not be read (${e.message}).`, true); }
  }
  /** Keeps a file of the computer with your pictures, in a folder called after the look: { canvas, value }. */
  async function bring(file) {
    const bmp = await createImageBitmap(file), c = canvasOf(bmp.width, bmp.height, bmp), blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 30) || 'picture', folder = (rec.id || changed ? title() : MINE).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40);
    const p = await sendPicture(`/pictures/ui/${name}?folder=${encodeURIComponent(folder)}`, blob);
    art.images.delete(`/assets/UI/_custom/ui/${p.name}.png`);
    return { canvas: c, value: { _canvas: `_custom/ui/${p.name}.png`, _w: p.w, _h: p.h } };
  }
  async function fromFile(path, file) { try { const { canvas, value } = await bring(file); await replace(path, canvas, value); } catch (e) { toast(`${file.name} could not be used: ${e.message}`, true); } }
  const pictureOf = (p) => ({ _canvas: `_custom/ui/${p.name}.png`, _w: p.w, _h: p.h });
  const own = windowUi({ login: LOG, asClass: (job) => play?.asClass(job), rec: () => rec, theirs: () => theirs, keep: () => keep(), touched: () => touched(), redraw: () => redraw(), side: () => drawSide(), hidden: () => !stage.isConnected || !!host.closest('[hidden]') || document.hidden,
    picked: () => { piece = null; part = null; drawSide(); redraw(); }, resized: (light) => { fit(); redraw(); if (!light) drawSide(); },
    keysOf: (pic) => { const rel = anyPlaceOf(pic)?.[0]; return rel ? art.paths(rel).filter((x) => x === pic || x.startsWith(`${pic}/`)) : [pic]; }, isButton: (pic) => [true, false].some((t) => art.node(`${pic}/normal`, t) || art.node(`${pic}/normal/0`, t)), isPiece: (path) => !!placeOf(path), sizeOf: (path) => { const n = art.node(path, false) || art.node(path, true); return n ? [n._w, n._h] : null; }, hotOf: (i) => (mode === 'try' && over?.item === i ? (down ? 'down' : 'over') : null), grownBy: (path) => { const a = art.node(path, true), b = art.node(path, false); return a && b ? [b._w - a._w, b._h - a._h] : [0, 0]; }, pieceOf, isSet, sized: () => { zoom = 0; piece = part = null; drawBar(); fit(); redraw(); drawSide(); marks(); }, nameOf: (pic) => { if (isSet(pic)) return nameOf(pic); const x = placeOf(pic) ? art.paths(placeOf(pic)[0]).find((y) => y === pic || y.startsWith(`${pic}/`)) : null; return x ? art.piece(x).name : 'Icon'; },
    picPicked: () => (piece && part ? pieceOf(part) : null), thumbOf: (p) => { const n = art.node(p, theirs); return n ? h('img', { src: art.urlOf(p, n), alt: '', loading: 'lazy', draggable: false }) : null; }, pointAt: (o) => { over = o; redraw(); },
    pickPic: (pic) => { if (!pic) { piece = part = null; return; } const o = screen?.ops.find((x) => x.k === 'i' && placeOf(x.p) && pieceOf(x.p) === pic); if (o) pick(o.p); else toast('It isn’t on the page that is open here.'); }, windowName: (cls) => screens.find((s) => s.cls === cls)?.name || cls, image: (url) => art.image(url), settled: (url) => art.settled(url), urlOf: (n) => (n ? art.urlOf('UI/', n) : ''), pixels: (p) => art.pixels(p), canPlace: (p) => !!placeOf(p), fitted: () => { fit(); redraw(); }, several: (list) => { const was = win.many; pick(null); win.selectAll([...was, ...list.slice(0, -1)], false); win.selectAll(list.slice(-1), true, true); toMove(); drawSide(); redraw(); }, toMove: () => toMove(), copy: () => copyPicked(), paged: () => { pick(null); drawBar(); fit(); redraw(); drawSide(); }, keepCanvas: (c) => art.keep(c, true),
    pickPicture: async () => { const p = await picturesWindow('ui', { pick: true, folder: null }); return p ? pictureOf(p) : null; }, bringFile: async (file) => (await bring(file)).value });
  /** Whether moving a piece is for this window alone: what others have too, what has no place of its own in the files, and all of the bar's (each version has its own). */
  function byRule(e) { return isShared(e) || !moves(e) || own.isBar(); }
  /** A box is made of nine small pictures (its corners, edges and middle): to a window they are one thing, told by where they are. */
  function isSet(pic) { const rel = anyPlaceOf(pic)?.[0]; return !!rel && ['nw', 'ne', 'sw', 'se'].every((k) => art.node(`${pic}/${k}`, true)); }
  function pieceOf(path) { if (!placeOf(path)) return path; const up = path.slice(0, path.lastIndexOf('/')); return /\/(nw|n|ne|w|c|e|sw|s|se)$/.test(path) && isSet(up) ? up : art.piece(path).base; }
  const win = own;   // (what can be done to the things of one window: lookpieces.js)
  const phone = LOG ? { load: async () => {}, changes: () => [], colours: () => 0, screens: [] } : phoneUi({ rec: () => rec, theirs: () => theirs, zoom: () => zoom, mode: () => mode, keep: () => keep(), touched: () => touched(), redraw: () => { drawSide(); if (onPhone) phone.marks(); },
    pickPicture: async () => { const p = await picturesWindow('ui', { pick: true, folder: null }); return p ? { _canvas: `_custom/ui/${p.name}.png`, _w: p.w, _h: p.h } : null; },
    bringFile: async (file) => { try { return (await bring(file)).value; } catch (e) { toast(`${file.name} could not be used: ${e.message}`, true); return null; } },
    urlOf: (pic) => `/assets/UI/${pic}` });
  async function paintOn(path) {
    const px = await art.pixels(path);
    if (!px) return;
    let room = 0;
    const ok = await dialog(`Draw: ${art.piece(path).name}`, (close) => {
      const ed = pixelEditor(px, { onChange() {}, onRoom(n) { room += n; }, big: true });
      return [boardWith(ed), h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { type: 'button', class: 'primary', onclick: () => { ed.finish(); close(true); } }, 'Use it'))];
    }, { wide: true, look: 'draw' });
    if (!ok) return;
    const o = art.node(path)?.origin || [0, 0];
    await setAll([[path, async () => ({ ...(await art.keep(px)), ...(room ? { origin: [o[0] + room, o[1] + room] } : {}) })]]);
  }
  /** Moves a piece by so many pixels: its point, in every one of its pictures. */
  function moveBy(e, dx, dy) {
    if (!dx && !dy) return;
    const board = own?.boardOf(e.base) || (e.parts[0] && own?.boardOf(e.parts[0].path));
    if (board) { own.shiftBox(board, dx, dy); return; }
    if (byRule(e)) { win.move({ pic: pieceOf(e.base) }, dx, dy); return; }
    keep();
    for (const x of e.parts) { const n = art.node(x.path); if (n) putAt(rec.tree, x.path, { origin: [(n.origin?.[0] || 0) - dx, (n.origin?.[1] || 0) - dy] }); }
    touched();
  }
  const moves = (e) => !!screen && screen.ops.some((o) => o.k === 'i' && o.o && art.piece(o.p)?.base === e.base);

  // ---------------------------------------------------------------- the head and the lists
  function drawHead() {
    filesMoved();
    if (!rec) { topBar(head, { open: false, pictures }); return; }
    const undos = { undo: { can: undo.length, run: () => step(undo, redo) }, redo: { can: redo.length, run: () => step(redo, undo) } }, gif = 'Nothing here to make one of';
    if (!rec.id && !changed) { topBar(head, { name: title(), ...undos, pictures, open: false, about: h('span', { class: 'muted' }, LOG ? 'Click any piece to look at it. Give it a background or change something, and it becomes one of your own.' : 'Click any piece to look at it. Change something, and it becomes a look of your own.'), why: Object.fromEntries(['exportZip', 'json', 'save', 'publish', 'more'].map((k) => [k, 'It is the game’s own: change something first'])) }); return; }
    topBar(head, { name: title(), ...undos, pictures, exportZip, json: openJson, save: () => save(), publish, why: { gif },
      about: [h('span', { class: `chip${changed ? ' warn' : ''}` }, changed ? 'Unsaved changes' : rec.state.draft ? 'Draft saved' : 'No changes'), h('span', { class: `chip${rec.state.live ? ' on' : ''}`, title: rec.state.live ? 'Players get this one (after a restart)' : `Players get ${THEIRS}, or the one that is published` }, rec.state.live ? 'Published' : 'Not in the game yet')],
      more: [['Unpublish', unpublish, !rec.state.live, rec.state.live ? 'Players get the game’s own again' : 'It isn’t published'], [rec.state.live ? 'Throw my draft away' : 'Delete', discard, false, '', rec.state.live ? null : 'danger']] });
  }
  async function pictures() { await picturesWindow('ui'); for (const url of [...art.images.keys()]) if (url.startsWith('/assets/UI/_custom/')) art.images.delete(url); redraw(); }
  const find = h('input', { type: 'search', placeholder: LOG ? 'Find a screen or a piece' : 'Find a window or a piece', oninput: settled(() => drawPlaces()) });
  /** The parts of UIWindow, and the other files, for All the pictures. */
  const GALLERIES = () => [...Object.entries(FILES).filter(([rel]) => rel !== 'UI/UIWindow.img' && Object.keys(art.base.get(rel) || {}).length).map(([rel, name]) => ({ rel, under: null, name })),
    ...Object.keys(art.base.get('UI/UIWindow.img') || {}).filter((k) => !k.startsWith('_')).map((k) => ({ rel: 'UI/UIWindow.img', under: k, name: nameOf(`UI/UIWindow.img/${k}`) }))];
  function drawPlaces() {
    if (!rec) { fill(places); return; }
    const q = find.value.trim().toLowerCase(), hit = (...s) => !q || s.some((x) => x.toLowerCase().includes(q)), rows = [];
    let group = null;
    if (!LOG) fill(kinds, [[false, 'Computer'], [true, 'Phone']].map(([v, name]) => h('button', { type: 'button', class: v === onPhone ? 'on' : null, 'aria-pressed': v === onPhone, title: v ? 'MOBILE UI, as phones have it' : 'The windows and the bar, as computers have them', onclick: () => { if (v !== onPhone) { onPhone = v; piece = null; part = null; gallery = v ? null : gallery; if (!v && !screen && !gallery) screen = screens[0]; draw(); } } }, name)));
    if (onPhone) {
      for (const s of phone.screens) {
        if (!hit(s.name, s.group)) continue;
        if (s.group !== group) rows.push(h('h4', null, group = s.group));
        rows.push(h('button', { type: 'button', class: s === phone.screen ? 'on' : null, 'data-phone': s.id, onclick: () => { fill(under, phone.show(s)); phone.size(); drawPlaces(); drawSide(); } }, h('span', null, s.name), h('span', { class: 'look-mark' })));
      }
      fill(places, rows, rows.length ? null : h('p', { class: 'empty' }, 'Nothing by that name.'));
      marks();
      return;
    }
    for (const s of screens) {
      if (!hit(s.name, s.group)) continue;
      if (s.group !== group) rows.push(h('h4', null, group = s.group));
      rows.push(h('button', { type: 'button', class: s === screen ? 'on' : null, 'data-screen': s.id, onclick: () => go(s) }, h('span', null, s.name), h('span', { class: 'look-mark' })));
    }
    const g = GALLERIES().filter((x) => hit(x.name, x.under || '', x.rel));
    if (g.length) rows.push(h('h4', null, 'All the pictures'), g.map((x) => h('button', { type: 'button', class: gallery?.rel === x.rel && gallery.under === x.under ? 'on' : null, onclick: () => goGallery(x) }, h('span', null, x.name))));
    if (q) {   // pieces by name too
      const some = [];
      for (const rel of Object.keys(FILES)) { if (rel === 'UI/GuildMark.img') continue; for (const e of art.piecesOf(art.paths(rel))) { if (some.length >= 40) break; if (e.name.toLowerCase().includes(q) || e.base.toLowerCase().includes(q)) some.push(e); } }
      if (some.length) rows.push(h('h4', null, 'Pieces'), some.map((e) => h('button', { type: 'button', title: e.base, onclick: () => jump(e) }, h('span', null, e.name, h('span', { class: 'muted' }, `  ${placeOf(e.base)[1].slice(0, -1).join(' / ')}`)))));
    }
    fill(places, rows, rows.length ? null : h('p', { class: 'empty' }, 'Nothing by that name.'));
    marks();
  }
  /** Marks the windows that have something changed in them. */
  function marks() {
    if (!rec) return;
    if (onPhone) { for (const b of places.querySelectorAll('[data-phone]')) { const on = phone.changedIn(phone.screens.find((x) => x.id === b.dataset.phone)); b.lastChild.textContent = on ? '●' : ''; b.lastChild.title = on ? 'Changed' : ''; } return; }
    const has = new Set([...changedNow()].map((p) => art.piece(p)?.base)), in2 = new Set([...has].flatMap((b) => users.get(b) || [])), c = rec.tree[EXTRA]?.windows || {};
    for (const b of places.querySelectorAll('[data-screen]')) { const s = screens.find((x) => x.id === b.dataset.screen), on = in2.has(s) || !!Object.keys(c[s.cls] || {}).length || !!own?.changedIn(s); b.lastChild.textContent = on ? '●' : ''; b.lastChild.title = on ? 'Changed' : ''; }
  }
  function go(s) { own?.pick(null); screen = s; gallery = null; piece = null; part = null; art.live = null; if (scope === 'piece' && !isPlain(filter)) filter = { ...PLAIN }; if (using && picking) { using = picking = false; } if (using) play.open(LOG ? stepIn(s) : s.id); drawPlaces(); drawMain(); }
  function goGallery(g) { using = picking = false; own?.pick(null); gallery = g; screen = null; piece = null; part = null; art.live = null; drawPlaces(); drawMain(); }
  /** Shows a piece where it is: in a window that has it, else among all the pictures. */
  function jump(e) {
    using = picking = false;
    const s = users.get(e.base)?.[0], [rel, segs] = placeOf(e.base);
    if (s) go(s); else goGallery({ rel, under: rel === 'UI/UIWindow.img' ? segs[0] : null });
    pick(e.parts[0].path);
    if (gallery) main.querySelector('.look-tile.on')?.scrollIntoView({ block: 'center' });
  }
  function pick(path) { own?.pick(null); piece = path ? art.piece(path) : null; part = path; filter = scope === 'piece' ? { ...PLAIN } : filter; art.live = null; drawSide(); redraw(); if (gallery) for (const t of main.querySelectorAll('.look-tile')) t.classList.toggle('on', t.dataset.base === piece?.base); }

  // ---------------------------------------------------------------- the window
  function draw() {
    drawHead(); drawPlaces();
    if (!rec) {
      fill(main, h('div', { class: 'thing-empty' }, h('h3', null, LOG ? 'Make a login screen of your own' : 'Give the game’s UI a look of your own'),
        h('p', null, 'Make a look with New..., then click any piece of a window to change it: its picture, its colours, where a button is, the colour of the text. Or recolour everything at once.'),
        h('p', null, 'The game’s own files are never changed. Publishing puts your look in the customs folder, one look at a time, and Unpublish brings the game’s own back.')));
      return;
    }
    drawMain();
  }
  function drawMain() {
    if (!rec) return;
    // (the running interface stays where it is: a frame that is moved starts again)
    if (work.parentNode !== main || side.parentNode !== main) fill(main, work, side);
    const playing = using;
    main.classList.toggle('using', playing); under.hidden = playing;
    drawBar();
    if (play) play.show(playing && !main.closest('[hidden]'), onPhone);
    if (playing) { play.pick(picking); return; }
    under.classList.toggle('phone', onPhone);
    if (onPhone) { under.classList.remove('full'); fill(under, phone.show()); phone.size(); } else if (screen) { fill(under, stage); fit(); redraw(); } else drawGallery();
    drawSide();
  }
  // ---------------------------------------------------------------- the interface working
  let using = true, picking = false;   // using: the game's own interface runs here; picking: a click in it says what to edit
  let gameAt = null;
  /** Where the running login begins to show this screen: those further in are reached from the characters. */
  const stepIn = (s) => (['title', 'world'].includes(s?.step) ? s.step : 'char');
  const play = lookPlay({ art, login: LOG,
    step: (id) => { if (!using || !LOG || screen?.step === id) return; const s = screens?.find((x) => x.step === id); if (s) { screen = s; drawPlaces(); } },
    address: () => gameAt || `${location.protocol}//${location.hostname}:3000`, tree: () => (theirs || !rec ? {} : rec.tree), picked: (m) => editPicked(m),
    failed: (id) => { const s = screens.find((x) => x.id === id); if (using && s && s === screen) { toast(`${s.name} can’t be opened by itself in the running interface: here it is to edit.`); edit(); } } });
  api('/session').then((v) => { gameAt = v.game || null; }, () => {});
  const work = h('div', { class: 'look-work' }, bar, under, play?.el);
  function edit() { using = false; picking = false; drawPlaces(); drawMain(); }
  /** Which of the windows in the list this is, for what the running interface says is open. */
  function screenOf(m, has = () => false) {
    const step = LOG && screens.find((s) => s.id === m.id)?.step, all = screens.filter((s) => s.cls === m.cls).sort((a, b) => (b.step === step) - (a.step === step));   // (on the login: those of the same step first)
    const TABS = { UserListWin: ['userlist.friend', 'userlist.party', 'userlist.guild', 'userlist.alliance', 'userlist.blacklist'], QuestWin: ['quest', 'quest.1'] };
    const want = m.cls === 'StatusBar' ? (m.menu === 'GameMenu' ? 'bar.menu' : m.menu === 'ShortCut' ? 'bar.shortcut' : m.target ? 'bar.target' : 'bar.main')
      : m.cls === 'EquipWin' ? (m.part === 'pet' ? 'equip.pets' : 'equip') : m.cls === 'InventoryWin' ? (m.full ? 'inventory.full' : 'inventory') : m.cls === 'StatWin' ? (m.detail ? 'stat.detail' : 'stat') : m.cls === 'SkillWin' ? (m.macro ? 'skill.macro' : 'skill') : TABS[m.cls]?.[m.tab] || m.id;
    const first = all.find((s) => s.id === want) || all[0] || null;
    return first && has(first) ? first : all.find(has) || first;
  }
  /** A piece clicked in the running interface: its window, taken apart, with the piece picked. */
  function editPicked(m) {
    const key = (m.key || '').replace(/#\d+$/, ''), shows = (path) => { const n = art.node(path); return !!n && `${path.split('/')[0]}/${n._canvas}` === key; };
    const isIt = (o) => o.k === 'i' && !!placeOf(o.p) && art.piece(o.p).parts.some((x) => shows(x.path)), far = (o) => Math.hypot(o.x + (o.w || 0) / 2 - m.dx, o.y + (o.h || 0) / 2 - m.dy), nearest = (l) => l.sort((a, b) => far(a) - far(b))[0];
    const mine = (s) => { own.at(s); return own.sequence(s).filter((o) => o.key && o.item && [o.item.frames, o.item.over, o.item.down, o.item.on].some((f) => Object.values(f || {}).some((n) => `UI/${n?._canvas}` === key))); };
    if (m.cls === 'StatusBar' && m.size) win.sizeBar(m.size);   // (the bar for screens of the size it runs at)
    const s = screenOf(m, (x) => !!key && (x.ops.some(isIt) || !!mine(x).length));
    if (!s) { toast('That can’t be edited here.'); return; }
    using = false; picking = false;
    go(s); fit();
    if (key) {
      const o = nearest(s.ops.filter(isIt));
      if (o) { pick(o.p); return; }
      const it = mine(s)[0];
      if (it) { own.pick(it); drawSide(); redraw(); return; }
      const path = key.startsWith('UI/') ? Object.keys(FILES).flatMap((rel) => art.paths(rel)).find(shows) : null;
      if (path && users.get(art.piece(path)?.base)?.length) { jump(art.piece(path)); return; }
      if (path) { jump(art.piece(path)); return; }
      toast('That isn’t part of the interface (an item, a character): here is the window it is on.');
      return;
    }
    own.at(s);
    const said = own.sequence(s).find((x) => x.key && x.item?.text !== undefined && String(x.item.text).split('\n').includes(m.text));
    if (said) { own.pick(said); drawSide(); redraw(); return; }
    const words = s.ops.filter((o) => o.k === 't'), o = nearest(words.filter((x) => x.t === m.text)) || nearest(words.filter((x) => Math.hypot(x.x - m.dx, x.y - m.dy) < 40));
    if (o && win.can()) choose(o);
  }
  /** Where the piece picked is: what is added goes on the middle of it. */
  function middle() {
    if (own.sel?.key) { const o = own.sequence(screen).find((x) => x.key === own.sel.key), d = o && own.boxAt(o); if (d) return [d.x + d.w / 2, d.y + d.h / 2]; }
    const o = piece && screen?.ops.find((x) => x.k === 'i' && placeOf(x.p) && art.piece(x.p)?.base === piece.base), d = o && placed(o), t = o && putOf(o);
    return d ? [(d.x + d.w / 2) * t.kx + t.x, (d.y + d.h / 2) * t.ky + t.y] : null;
  }
  /** From trying it to editing it: the window, or the step of the login, that is open there. */
  async function editOpen() { const m = await play.top(); if (!using) return; if (m?.size) win.sizeBar(m.size); const s = (m && screenOf(m)) || screen || screens[0]; using = false; picking = false; go(s); fit(); }
  async function addOne() {
    if (using) await editOpen();
    if (!screen || onPhone) return;
    if (theirs) { theirs = false; drawBar(); redraw(); }
    const at = middle(), on = piece ? `${screen.name}, on ${piece.name}` : own.sel?.key ? `${screen.name}, on ${own.nameOf(own.sequence(screen).find((x) => x.key === own.sel.key) || own.sel)}` : screen.name;
    if (own.can && !own.can()) { toast('Nothing can be added to this one: it is as large as what is in it.'); return; }
    await dialog(`Add to ${on}`, (close) => h('div', { class: 'pick-list add-list' }, own.addList(at).map(([name, about, fn]) => h('button', { type: 'button', onclick: () => { close(true); pick(null); fn(); } }, h('strong', null, name), about ? h('span', { class: 'muted' }, about) : null))));
  }
  // (what was being typed is only done when the press on another button begins: the buttons stay the ones pressed until it is over)
  let pressing = false, waits = false;
  bar.addEventListener('pointerdown', () => { pressing = true; }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (!pressing) return; pressing = false; if (waits) setTimeout(() => { if (waits) drawBar(); }); }, true);
  function drawBar() {
    waits = pressing;
    if (pressing) return;
    const uses = h('div', { class: 'segmented look-uses', role: 'group', 'aria-label': 'Try it or edit it' }, [['use', 'Try it', LOG ? 'The login working, from the title to the characters' : 'The interface working, as players have it'], ['edit', 'Edit', using && !LOG ? 'Then click the piece you want to change' : `One ${LOG ? 'screen' : 'window'} taken apart, to change its pieces`]].map(([m, name, tip]) => { const on = using ? (picking ? m === 'edit' : m === 'use') : m === 'edit'; return h('button', { type: 'button', class: on ? 'on' : null, 'aria-pressed': on, title: tip, onclick: () => {
      if (m === 'use') { const was = using; using = true; picking = false; if (!was && gallery) { gallery = null; screen = screens[0]; } if (!was && !onPhone) play.open(LOG ? stepIn(screen) : screen.id); drawPlaces(); drawMain(); } else if (using && LOG) editOpen(); else if (using && !onPhone) { picking = true; drawBar(); play.pick(true); } else if (using) edit();
    } }, name); }));
    if (!using) { drawBar2(uses); return; }
    fill(bar, uses, onPhone ? null : h('button', { type: 'button', class: 'look-add', onclick: addOne, title: LOG ? 'A picture or text on the screen that is open' : 'A picture, text, a button that opens something, a bar: on the window that is open' }, '+ Add'),
      picking ? h('span', { class: 'chip on' }, 'Click the piece you want to change') : null,
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which look to show' }, [[false, 'Yours'], [true, 'The game’s']].map(([v, name]) => h('button', { type: 'button', class: v === theirs ? 'on' : null, 'aria-pressed': v === theirs, onclick: () => { theirs = v; drawBar(); play.touched(); } }, name))),
      h('select', { 'aria-label': 'The player’s window', title: 'How large the player’s window is', onchange: (e) => { play.size = e.target.value; } }, (onPhone ? PHONES : SIZES).map(([v, name]) => h('option', { value: v, selected: v === play.size }, name))),
      h('span', { class: 'spacer' }), LOG ? h('button', { type: 'button', onclick: () => play.again(), title: 'From the title, with the first characters again' }, 'Start again') : [win && !onPhone ? win.classBar?.(screen) : null, h('button', { type: 'button', onclick: () => play.closeAll() }, 'Close all windows')]);
  }
  function drawBar2(uses) {
    const screened = screen || onPhone, modes = [['pick', 'Pick', 'Click a piece to change it'], ['move', 'Move', 'Drag anything to another place, or across the background to take in all that is there']];
    fill(bar, uses, screen && !onPhone ? h('button', { type: 'button', class: 'look-add', onclick: addOne, title: LOG ? 'A picture or text on this screen' : 'A picture, text, a button that opens something, a bar: on this window, on the piece that is picked' }, '+ Add') : null,
      screened && LOG ? h('div', { class: 'segmented', role: 'group', 'aria-label': 'What the mouse does' }, modes.map(([m, name, tip]) => h('button', { type: 'button', class: m === mode ? 'on' : null, 'aria-pressed': m === mode, title: tip, onclick: () => { if (m === 'select' && mode !== m) pick(null); mode = m; over = null; drawBar(); redraw(); if (win) drawSide(); if (onPhone) phone.marks(); } }, name))) : screened ? null : h('strong', null, gallery ? `${gallery.under ? nameOf(`${gallery.rel}/${gallery.under}`) : FILES[gallery.rel]}` : ''),
      win && screen && !onPhone ? [win.classBar?.(screen), win.pageBar?.()] : null,
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which look to show' }, [[false, 'Yours'], [true, 'The game’s']].map(([v, name]) => h('button', { type: 'button', class: v === theirs ? 'on' : null, 'aria-pressed': v === theirs, title: v ? 'As it is without your changes, to compare' : 'With your changes', onclick: () => { theirs = v; drawBar(); redraw(); drawSide(); if (onPhone) phone.dress(); else if (gallery) drawGallery(); } }, name))),
      win && screen && !onPhone && !LOG ? h('div', { class: 'look-clip' }, copyBtn, pasteBtn) : null,
      screened ? h('select', { 'aria-label': 'Size', title: 'How large it is shown here', onchange: (e) => { zoom = Number(e.target.value); if (onPhone) phone.size(); else { fit(); redraw(); } } }, (LOG ? [0, 1, 2] : [0, 1, 2, 3]).map((z) => h('option', { value: z, selected: z === zoom }, z ? `${z}×` : 'Fit'))) : null,
      h('span', { class: 'spacer' }),
      null);
  }
  let box = { x: 0, y: 0, w: 1, h: 1 }, big = 1, skyArt = null;   // big: how many of the page's pixels one of the screen's is
  new ResizeObserver(() => { if (screen && !zoom && stage.isConnected) { fit(); redraw(); } }).observe(under);
  const SAME = { x: 0, y: 0, kx: 1, ky: 1 }, putOf = (o) => (own ? own.putOf(o) : SAME);
  function fit() {
    if (own) own.at(screen);
    const all = win?.sequence(screen);   // (also has it read what the window's size and pieces are now)
    const full = screen.w >= 790;   // (the bar, the Cash Shop, the login: the whole view)
    let x0 = 0, y0 = 0, x1 = screen.w, y1 = screen.h;
    if (!full) for (const o of screen.ops) if (o.k === 'i' && placeOf(o.p)) { x0 = Math.min(x0, o.x); y0 = Math.min(y0, o.y); x1 = Math.max(x1, o.x + o.w); y1 = Math.max(y1, o.y + o.h); }
    // (what is yours or was moved can be off the window: it is shown there too)
    if (win && !full && !theirs) for (const o of all) { const d = o.key ? own.boxAt(o) : o.k === 'i' ? placed(o) : win.ruleOf(o) ? win.rectOf(o) : null; if (d) { x0 = Math.min(x0, Math.max(-400, d.x)); y0 = Math.min(y0, Math.max(-400, d.y)); x1 = Math.max(x1, Math.min(screen.w + 400, d.x + d.w)); y1 = Math.max(y1, Math.min(screen.h + 400, d.y + d.h)); } }
    if (win?.spotsNow && !full && !theirs) for (const { target: t, name } of win.spotsNow()) { const b = win.spotBox(name); if (b.x !== t.at[0] || b.y !== t.at[1]) { x0 = Math.min(x0, Math.max(-400, b.x)); y0 = Math.min(y0, Math.max(-400, b.y)); x1 = Math.max(x1, Math.min(screen.w + 400, b.x + b.w)); y1 = Math.max(y1, Math.min(screen.h + 400, b.y + b.h)); } }
    if (screen.cls === 'StatusBar') y0 = Math.max(0, Math.min(...screen.ops.map((o) => o.y), ...(theirs ? [] : all.map((o) => (o.key ? own.boxAt(o)?.y : (win.ruleOf(o)?.dy || 0) < 0 && !win.ruleOf(o).hide ? (o.k === 'i' ? placed(o) : win.rectOf(o))?.y : null) ?? 600))) - 12);
    const m = full ? 0 : 8;
    under.classList.toggle('full', full);
    box = { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
    { const v = own.canvas(); if (v) box = { x: 0, y: v.h === 600 && v.w === 800 ? y0 : 0, w: v.w, h: v.h === 600 && v.w === 800 ? 600 - y0 : v.h }; }
    if (LOG) { const v = own.view(); box = { x: 0, y: 0, w: v.w, h: v.h }; }
    const r = devicePixelRatio || 1;
    big = (win?.scale() || 1) * zoom || Math.min(1, (under.clientWidth || box.w) / box.w, (under.clientHeight || box.h) / box.h);
    stage.width = Math.round(box.w * big * r); stage.height = Math.round(box.h * big * r);
    stage.style.width = `${box.w * big}px`; stage.style.height = `${box.h * big}px`;
  }
  const colourMap = () => { const c = rec.tree[EXTRA] || {}; return theirs ? {} : LOG ? c.colours || {} : { ...c.every, ...c.windows?.[screen.cls] }; };
  /** Where and what a drawing of the window is now: { path, node, x, y, w, h, crop } or null. */
  function placed(o) {
    if (o.key) return own.boxAt(o);
    const [sx, sy] = own?.shift(o) || [0, 0];
    const p = placeOf(o.p);
    if (!p) return ruled(o, { url: `/assets/${o.p}.png`, x: o.x + sx, y: o.y + sy, w: o.w, h: o.h, crop: o.s });
    const b = art.node(o.p, true);
    let path = o.p;
    if (mode === 'try' && over === o && !theirs) path = stateOf(o, down ? 'pressed' : 'mouseOver'); else if (mode === 'try' && over === o) path = stateOf(o, down ? 'pressed' : 'mouseOver');
    const n = art.node(path, theirs);
    if (!n || !b) return null;
    let { x, y } = o;
    if (o.o || path !== o.p) { x += (b.origin?.[0] || 0) - (n.origin?.[0] || 0); y += (b.origin?.[1] || 0) - (n.origin?.[1] || 0); }
    x += sx; y += sy;
    if (drag?.on && !drag.own && o.o && art.piece(o.p)?.base === piece?.base) { x += drag.dx; y += drag.dy; }
    if (o.on === 'frame' && !own.view().plain) return ruled(o, { path, node: n, url: art.urlOf(path, n), x: 0, y: 0, w: o.w, h: o.h, crop: null });
    const rx = n._w / b._w, ry = n._h / b._h, s = o.s;
    return ruled(o, { path, node: n, url: art.urlOf(path, n), x, y, w: (s ? o.w === s[2] : o.w === b._w) ? o.w * rx : o.w, h: s ? (o.h === s[3] ? o.h * ry : o.h) : o.h - (o.more || 0) === b._h ? b._h * ry + (o.more || 0) : o.h, crop: s ? [s[0] * rx, s[1] * ry, s[2] * rx, s[3] * ry] : null });
  }
  /** A picture with what this window does to it: moved, larger, turned round. */
  function ruled(o, d) {
    const r = win.ruleOf(o, d);
    if (o.mirror) d.flip = true;
    if (!r) return d;
    return { ...d, x: d.x + r.dx - (d.w * (r.size - 1)) / 2, y: d.y + r.dy - (d.h * (r.size - 1)) / 2, w: d.w * r.size, h: d.h * r.size, see: r.see, flip: !!r.flip !== !!o.mirror, hide: r.hide };
  }
  function stateOf(o, state) { const e = art.piece(o.p); return e?.kind === 'button' && e.parts.some((x) => x.path === o.p && x.state === 'normal') ? e.parts.find((x) => x.state === state)?.path || o.p : o.p; }
  function paint() {
    if (!rec || !screen || onPhone || !stage.isConnected) return;
    const g = stage.getContext('2d'), r = (devicePixelRatio || 1) * big, map = colourMap(), col = (c) => map[c] || c;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, stage.width, stage.height);
    g.setTransform(r, 0, 0, r, -box.x * r, -box.y * r); g.imageSmoothingEnabled = LOG ? big < 1 : big % 1 !== 0;
    const sel = [], all1 = win ? win.seeAll() : 1;   // (how solid the window is as a whole)
    const all = own ? own.sequence(screen) : screen.ops;
    // (the sky of a login of another size is put together at its own size and then made larger, as the game does)
    const wide = LOG && !own.view().plain ? (skyArt ??= canvasOf(800, 600)).getContext('2d') : null, main = g, moved = wide || own.isBar();
    let sky = null;
    const putSky = () => { if (!sky) return; main.save(); main.translate(sky.x, sky.y); main.scale(sky.kx, sky.ky); main.imageSmoothingEnabled = true; main.drawImage(skyArt, 0, 0); main.restore(); sky = null; };
    for (const o of all) drawOne(o);
    putSky();
    function drawOne(o) {
      const put = putOf(o);
      if (o.key) { putSky(); main.save(); main.translate(put.x, put.y); main.scale(put.kx, put.ky); own.paint(main, o); main.restore(); return; }
      let g = main;
      if (wide && o.on === 'sky') { if (!sky) { sky = put; wide.clearRect(0, 0, 800, 600); } g = wide; g.save(); } else { putSky(); g.save(); if (moved) { g.translate(put.x, put.y); g.scale(put.kx, put.ky); g.imageSmoothingEnabled = big < 1 || put.kx % 1 !== 0 || o.on === 'frame'; } }
      drawOp(g, o, put);
      g.restore();
    }
    function drawOp(g, o, put) {
      if (o.k === 'i') {
        const d = placed(o);
        if (!d) return;
        let img = (!theirs && d.path && art.live?.get(d.path)) || art.image(d.url);
        if (img && !d.hide) {
          g.globalAlpha = o.a * (d.see ?? 1) * all1;
          let { x, y } = d;
          if (o.more && !d.crop) img = menuGrown(img, o.more);
          if (d.flip) { g.save(); g.translate(x + d.w, y); g.scale(-1, 1); x = 0; y = 0; }
          if (d.crop) g.drawImage(img, ...d.crop, x, y, d.w, d.h); else g.drawImage(img, x, y, d.w, d.h);
          if (d.flip) g.restore();
          g.globalAlpha = 1;
        }
        if (piece && mode !== 'try' && d.path && art.piece(o.p)?.base === piece.base) sel.push([seen(d, put), o.p === part || piece.kind === 'button']);
      } else if (o.k === 't') {
        const r = win.ruleOf(o), [mx, my] = own.shift(o), sx = mx + (r?.dx || 0), sy = my + (r?.dy || 0), says = wordsFor(o.t, r);
        if (r?.hide) return;
        g.font = win ? win.fontOf(o, r) : o.f; g.textAlign = r?.align || o.al; g.textBaseline = o.b; g.globalAlpha = (r?.see ?? 1) * all1;
        if (r?.edge) { g.strokeStyle = r.edge; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(says, o.x + sx, o.y + sy); }
        g.fillStyle = r?.ink || r?.tint?.[solid(col(o.c))] || col(o.c); g.fillText(says, o.x + sx, o.y + sy); g.globalAlpha = 1;
      } else if (win) {
        const r = win.ruleOf(o), b = win.rectOf(o);
        if (r?.hide) return;
        g.globalAlpha = (r?.see ?? 1) * all1;
        if (o.k === 'r') { g.fillStyle = r?.ink || r?.tint?.[solid(col(o.c))] || col(o.c); g.fillRect(b.x, b.y, b.w, b.h); } else { g.strokeStyle = r?.ink || o.c; g.strokeRect(b.x, b.y, b.w, b.h); }
        g.globalAlpha = 1;
      }
      else if (o.k === 'r') { g.fillStyle = col(o.c); g.fillRect(o.x, o.y, o.w, o.h); } else { g.strokeStyle = o.c; g.strokeRect(o.x, o.y, o.w, o.h); }
    }
    g.lineWidth = 1 / big;
    const dash = (d, strong) => { for (const [c, off] of [['#fff', 0], ['#d6246e', 3]]) { g.strokeStyle = c; g.setLineDash([3, 3]); g.lineDashOffset = off; g.globalAlpha = strong ? 1 : 0.55; g.strokeRect(d.x - 0.5, d.y - 0.5, d.w + 1, d.h + 1); } g.setLineDash([]); g.globalAlpha = 1; };
    for (const [d, strong] of sel) dash(d, strong);
    if (win?.sel?.thing) for (const d of win.selRects()) dash(d, true);
    // (pieces with nothing on them to see: a line around where they are)
    if (win?.spotsNow && mode === 'move' && screen) for (const s of win.spotsNow()) { const on = spotOver && s.name === spotOver; g.strokeStyle = on ? '#1f66bd' : 'rgba(31, 102, 189, 0.55)'; g.setLineDash(on ? [] : [2, 2]); g.strokeRect(s.box.x + 0.5, s.box.y + 0.5, s.box.w - 1, s.box.h - 1); g.setLineDash([]); if (on) { g.fillStyle = 'rgba(31, 102, 189, 0.16)'; g.fillRect(s.box.x, s.box.y, s.box.w, s.box.h); } }
    if (win?.many.length && mode !== 'try') { const all = manyRects(); for (const d of all) dash(d, false); const b = around(all); if (b) { g.strokeStyle = '#1f66bd'; g.strokeRect(b.x - 2.5, b.y - 2.5, b.w + 5, b.h + 5); } }
    if (marquee) dash(marquee, true);
    if (!LOG && !theirs && screen && onChatLine()) { const t = putOf({ on: 'stage' }), b = own.chatLine(); g.save(); g.translate(t.x, t.y); g.scale(t.kx, t.ky); g.font = '12px Arial'; g.textBaseline = 'middle'; g.fillStyle = typedNow().now; g.fillText('What players type', b[0] + 90, b[1] + b[3] / 2); g.restore(); }   // (nobody types here: how it will look)
    if (own?.sel && mode !== 'try') { const e = all.find((o) => o.key === own.sel.key), d = e && own.boxAt(e); if (d) dash(seen(d, putOf(e)), true); }
    if (mode !== 'try' && over) { const at = over.key || over.k === 'i' ? placed(over) : win.rectOf(over), d = at && seen(at, putOf(over)); if (d) { g.strokeStyle = 'rgba(31, 102, 189, 0.9)'; g.fillStyle = 'rgba(31, 102, 189, 0.16)'; g.fillRect(d.x, d.y, d.w, d.h); g.strokeRect(d.x - 0.5, d.y - 0.5, d.w + 1, d.h + 1); } }
  }
  /** Where a drawing is on the canvas, null when there is nothing of it to see. */
  function rectSeen(o) { if (o.item?.hide || (!o.key && win.ruleOf(o)?.hide)) return null; const d = o.key ? own.boxAt(o) : o.k === 'i' ? placed(o) : win.rectOf(o); return d && !d.hide ? seen(d, putOf(o)) : null; }
  /** Where all that is selected is (Select), and the box around it. */
  const manyRects = () => { const all = own.sequence(screen); return win.many.flatMap((m) => (m.t?.kind === 'spot' || m.t?.kind === 'bar' ? [win.spotRect(m.t)] : m.t?.group ? [rectSeen(win.groupOp(m.t.group))] : all.filter((o) => win.goesWith(m, o)).map(rectSeen))).filter(Boolean); };
  const around = (all) => { if (!all.length) return null; const x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y)); return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y }; };
  function manyBox() { const b = around(manyRects()), t = putOf({ on: 'stage' }); return b && { x: (b.x - t.x) / t.kx, y: (b.y - t.y) / t.ky }; }
  const where = (e) => { const r = stage.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * box.w + box.x, ((e.clientY - r.top) / r.height) * box.h + box.y]; };
  /** A place on the login's own 800x600, on the screen as it is sized. */
  const seen = (d, t) => ({ x: d.x * t.kx + t.x, y: d.y * t.ky + t.y, w: d.w * t.kx, h: d.h * t.ky });
  const probe = canvasOf(1, 1).getContext('2d', { willReadFrequently: true });
  /** A colour as the game's canvas says it, which a rule's tint goes by. */
  function solid(c) { probe.fillStyle = '#000'; probe.fillStyle = c; return probe.fillStyle; }
  /** The pieces under a point, the one on top first; one that is see-through there comes after those that aren't. */
  function under2(sx, sy) {
    const solid = [], clear = [], add = (list, o) => { if (o.group) { const g = win.groupOp(o.group); if (!solid.includes(g)) list.push(g); } if (o.k !== 'i' || placeOf(o.p)) list.push(o); };   // (a character comes before the pieces it is of)
    const all = own ? own.sequence(screen) : screen.ops;
    for (let i = all.length - 1; i >= 0; i--) {
      const o = all[i], t = putOf(o), x = (sx - t.x) / t.kx, y = (sy - t.y) / t.ky;
      if (win?.asleep?.(o)) continue;   // (one that isn't to be seen as the window is now is not in the way)
      if (o.key) { const b = o.k !== 'behind' && !(o.item?.at === 'sky' && o.item.name === 'Moving background') && own.boxAt(o); if (b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h && !o.item?.hide) (o.name === 'check' ? clear : solid).push(o); continue; }
      if (win && o.k !== 'i') { if (win.can()) { const b = win.rectOf(o), r = win.ruleOf(o); if (!r?.hide && x >= b.x - 1 && y >= b.y - 1 && x < b.x + b.w + 1 && y < b.y + b.h + 1) add(o.k === 't' || Math.min(o.w, o.h) > 2 ? solid : clear, o); } continue; }
      if (o.k !== 'i' || (!placeOf(o.p) && !o.group)) continue;
      const d = placed(o);
      if (!d || d.hide || x < d.x || y < d.y || x >= d.x + d.w || y >= d.y + d.h) continue;
      if (!d.node) { if (o.group && sx >= d.x && sy >= d.y && sx < d.x + d.w && sy < d.y + d.h) add(solid, o); continue; }   // (a picture of the game's that isn't of the UI: a character's, an NPC's, a map's)
      const img = art.image(d.url), c = d.crop || [0, 0, d.node._w, d.node._h];
      let a = 0;
      if (img) { probe.clearRect(0, 0, 1, 1); probe.drawImage(img, c[0] + Math.floor(((x - d.x) / d.w) * c[2]), c[1] + Math.floor(((y - d.y) / d.h) * c[3]), 1, 1, 0, 0, 1, 1); a = probe.getImageData(0, 0, 1, 1).data[3]; }
      if (a <= 10 && LOG && o.w >= 790) continue;   // (the frame around the login: got at by its edges)
      add(a > 10 ? solid : clear, o);
    }
    return [...solid, ...clear.filter((o) => !solid.includes(o))];
  }
  /** The slot or tab at a point, unless a button or something of yours is over it. */
  let spotOver = null;
  function spotHere(x, y) { const t = win.can() ? win.spotUnder(x, y) : null, top = t && under2(x, y)[0]; return t && !(top?.key || (top && win.isFrame(top)) || (top?.k === 'i' && /\/Bt[^/]*\//.test(top.p))) ? t : null; }
  stage.addEventListener('pointermove', (e) => {
    if (!rec || !screen) return;
    const [x, y] = where(e);
    if (marquee) { marquee = { ...marquee, x: Math.min(x, marquee.x0), y: Math.min(y, marquee.y0), w: Math.abs(x - marquee.x0), h: Math.abs(y - marquee.y0) }; redraw(); return; }
    if (drag) { drag.dx = Math.round((x - drag.x) / (drag.k || 1)); drag.dy = Math.round((y - drag.y) / (drag.k || 1)); drag.on ||= Math.abs(drag.dx) + Math.abs(drag.dy) > 1; if (drag.on && theirs) { theirs = false; drawBar(); drawSide(); } if (drag.own) own.drag = drag.on ? { ...drag.own, dx: drag.dx, dy: drag.dy } : null; redraw(); return; }
    if (mode !== 'try' && !theirs && !e.shiftKey && inSelection(x, y)) { if (over || spotOver) { over = null; spotOver = null; redraw(); } stage.style.cursor = 'move'; stage.title = 'All that is selected: drag it'; return; }
    const spot = mode === 'move' && win?.spotUnder && !theirs ? spotHere(x, y) : null, spotName = spot && win.nameOf2(spot);
    if ((spotName || null) !== spotOver) { spotOver = spotName || null; redraw(); }
    if (spot) { if (over) { over = null; redraw(); } stage.style.cursor = 'move'; stage.title = spotName; return; }
    const all = under2(x, y), hit = mode === 'select' ? all.find((o) => canDrag(o)) : mode === 'try' ? all.find((o) => (o.key ? !!o.item?.does : o.k === 'i' && stateOf(o, 'mouseOver') !== o.p)) : mode === 'move' ? all.find((o) => canDrag(o)) : all[0];
    if (hit !== over) { over = hit || null; stage.style.cursor = hit ? (LOG && (mode === 'move' || hit.key) ? 'move' : 'pointer') : ''; stage.title = hit && mode !== 'try' ? (hit.key || hit.k !== 'i' ? own.nameOf(hit) : art.piece(hit.p).name) : ''; redraw(); }
  });
  stage.addEventListener('pointerleave', () => { if (!drag) { over = null; redraw(); } });
  stage.addEventListener('pointerdown', (e) => {
    if (!rec || !screen || e.button) return;
    stage.focus({ preventScroll: true });
    if (mode === 'try') { down = true; redraw(); return; }
    const [x, y] = where(e), all = under2(x, y);
    // (what is yours, and the boxes, can be dragged while picking too; a board takes what is on it along)
    const grab = (d) => { drag = { x, y, dx: 0, dy: 0, own: d, k: d.name || d.target || own.isBar() ? own.view().z : 1 }; stage.setPointerCapture(e.pointerId); }, mine = (o) => { pick(null); own.pick(o); drawSide(); redraw(); grab(o.name ? { name: o.name } : { key: o.key }); };
    if (e.shiftKey || !e.isTrusted) lastHit = null;
    if (win && win.can() && win.many.length && !theirs || (win && !LOG && win.can() && e.shiftKey)) {
      const on = !e.shiftKey && inSelection(x, y);
      if (on) { grab({ target: { many: true } }); return; }
      if (e.shiftKey) { marquee = { x0: x, y0: y, x, y, w: 0, h: 0, add: e.shiftKey, all }; stage.setPointerCapture(e.pointerId); return; }
    }
    // (the one picked is what is dragged, whatever is over it; clicked and not dragged, what is there is picked as ever)
    if (win?.sel?.thing && win.selRects().some((b) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h)) { grab({ target: win.sel }); drag.click = () => pickAt(x, y, all, null); return; }
    if (win && mode === 'move' && win.can()) {
      // (what is picked is what is dragged, also from under something else; clicked again in the same place, what is under it is picked)
      const mineHere = own.sel?.key && all.find((v) => v.key === own.sel.key), hereToo = piece && all.find((o) => o.k === 'i' && art.piece(o.p).base === piece.base && canDrag(o));
      if (mineHere) { grab({ key: mineHere.key }); drag.click = () => pickAt(x, y, all, null); return; }
      if (hereToo && !own.boardOf(hereToo.p)) { if (byRule(piece)) grab({ target: { pic: pieceOf(hereToo.p) } }); else { drag = { x, y, dx: 0, dy: 0, k: putOf(hereToo).kx }; stage.setPointerCapture(e.pointerId); } drag.click = () => pickAt(x, y, all, null); return; }
      lastHit = { x, y };
      const spot = win.spotUnder && !theirs ? spotHere(x, y) : null;
      if (spot) { pick(null); win.pickThing(spot); drawSide(); redraw(); grab({ target: spot }); return; }
      const o = all.find((v) => canDrag(v));
      if (o?.key) { mine(o); return; }
      if (o && win.isFrame(o)) { pick(null); win.selectAll([win.thingOf(o)], false); drawSide(); redraw(); grab({ target: { many: true } }); return; }   // (a menu is moved with all that is in it)
      if (o && o.k !== 'i') { choose(o); grab({ target: win.targetOf(o) }); return; }
      if (o && own.boardOf(o.p)) { pick(o.p); grab({ name: own.boardOf(o.p) }); return; }
      if (o) { pick(o.p); const e2 = art.piece(o.p); if (byRule(e2)) grab({ target: { pic: pieceOf(o.p) } }); else { drag = { x, y, dx: 0, dy: 0, k: putOf(o).kx }; stage.setPointerCapture(e.pointerId); } return; }
      // (dragged across what the window is on: all that is in there is selected; clicked, what it is on is picked)
      pick(null); marquee = { x0: x, y0: y, x, y, w: 0, h: 0, all: LOG ? undefined : all, one: !LOG }; stage.setPointerCapture(e.pointerId); return;
    }
    const held = own?.sel && !own.sel.thing && all.find((v) => v.key === own.sel.key);
    if (held) { grab(held.name ? { name: held.name } : { key: held.key }); if (mode !== 'move') drag.click = () => pickAt(x, y, all, null); return; }
    if (mode === 'move') { const o = all.find((v) => v.o || v.key); if (o?.key) { mine(o); return; } pick(o?.p || null); if (o && own?.boardOf(o.p)) { grab({ name: own.boardOf(o.p) }); return; } if (o) { drag = { x, y, dx: 0, dy: 0, k: putOf(o).kx }; stage.setPointerCapture(e.pointerId); } return; }
    pickAt(x, y, all, mine);
  });
  /** One clicked with Select: it alone, or with Shift one more (or one less). */
  function clickMany(all, add) { const o = all.find((v) => canDrag(v) && win.thingOf(v)); if (o || !add) win.selectAll(o ? [win.thingOf(o)] : [], add, add); toMove(); drawSide(); redraw(); }
  /** Something was selected: what comes next is to move it. */
  function toMove() { if (win.many.length && mode !== 'move') { mode = 'move'; over = null; drawBar(); } }
  /** Whether a point is in the box around all that is selected: anywhere in it takes hold of all of it. */
  function inSelection(x, y) { const b = win?.many.length ? around(manyRects()) : null; return !!b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h; }
  function pickAt(x, y, all, mine) {
    // (clicked again in the same place, what is under it is picked)
    const uniq = all.filter((o, i) => all.findIndex((v) => baseOf(v) === baseOf(o)) === i), again = lastHit && Math.hypot(lastHit.x - x, lastHit.y - y) < 3 ? uniq.findIndex((o) => (win?.sel?.thing ? win.isPicked(o) : baseOf(o) === (own?.sel?.key || piece?.base))) : -1;
    const o = uniq.length ? uniq[(again + 1) % uniq.length] : null;
    lastHit = { x, y };
    if (o?.key) { if (mine) mine(o); else { pick(null); own.pick(o); drawSide(); redraw(); } return; }
    if (o && o.k !== 'i') { choose(o); return; }
    pick(o?.p || null);
  }
  /** Picks a text or a box of the window. */
  function choose(o) { pick(null); win.pickThing(win.targetOf(o)); drawSide(); redraw(); }
  /** What Move takes hold of: anything but what the window is on (which is moved once it is picked). */
  function canDrag(o) { if (LOG && !o.key && (o.on === 'sky' || o.on === 'frame')) return o.k === 'i' && art.piece(o.p).base === piece?.base; return o.key || o.k !== 'i' || o.o || !isGround(screen, o.w, o.h) || (LOG && art.piece(o.p).base === piece?.base); }
  stage.addEventListener('pointerup', () => { if (marquee) { const m = marquee; marquee = null; if (m.all) { if (m.w > 4 || m.h > 4) { win.selectAll(win.within(m, (o) => (canDrag(o) && !win.asleep?.(o) ? rectSeen(o) : null)), m.add); toMove(); drawSide(); redraw(); } else if (m.one) { lastHit = null; pickAt(m.x0, m.y0, m.all, null); } else clickMany(m.all, m.add); return; } if (m.w > 4 && m.h > 4) { const t = putOf({ on: 'stage' }); win.pickThing({ kind: 'area', at: win.whole([(m.x - t.x) / t.kx, (m.y - t.y) / t.ky, m.w / t.kx, m.h / t.ky].map(Math.round)) }); } drawSide(); redraw(); return; } down = false; const d = drag; drag = null; if (own) own.drag = null; if (d?.on && d.own) { if (d.own.target?.many) win.moveMany(d.dx, d.dy); else if (d.own.target) win.move(d.own.target, d.dx, d.dy); else if (d.own.name) own.shiftBox(d.own.name, d.dx, d.dy); else own.moveBy(d.dx, d.dy); } else if (d?.on && piece) moveBy(piece, d.dx, d.dy); else if (d?.click) d.click(); else redraw(); if (d?.on && own?.isBar()) { fit(); redraw(); } });
  stage.addEventListener('pointercancel', () => { down = false; marquee = null; drag = null; if (own) own.drag = null; redraw(); });
  stage.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (by && (own?.sel || win?.many.length)) { e.preventDefault(); const k = e.shiftKey ? 10 : 1; own.moveBy(by[0] * k, by[1] * k); if (own.isBar()) { fit(); redraw(); } return; }
    if ((own?.sel || win?.many.length) && e.key === 'Escape') { pick(null); return; }
    if (by && piece && moves(piece) && mode === 'move') { e.preventDefault(); const k = e.shiftKey ? 10 : 1; moveBy(piece, by[0] * k, by[1] * k); }
    if (e.key === 'Escape' && piece) pick(null);
  });
  // a picture dropped on a piece goes in its place
  stage.addEventListener('dragover', (e) => { if (!e.dataTransfer.types.includes('Files') && !(pics.held() && !LOG)) return; e.preventDefault(); const [x, y] = where(e), o = (pics.held() ? under2(x, y).find((v) => canDrag(v) && (v.key ? own.pictureOn(v.key) : v.k === 'i')) : under2(x, y)[0]) || null; if (o !== over) { over = o; redraw(); } });
  stage.addEventListener('dragleave', () => { over = null; redraw(); });
  stage.addEventListener('drop', (e) => {
    const p = !LOG && e.dataTransfer.types.includes(SHELF) && pics.held();
    if (!p) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [x, y] = where(e), o = under2(x, y).find((v) => canDrag(v) && (v.key ? own.pictureOn(v.key) : v.k === 'i'));
    over = null;
    if (theirs) { theirs = false; drawBar(); }
    if (o?.key) { const name = own.pictureOn(o.key); own.swap(o.key, p); toast(`In place of ${name}. Undo brings the one before back.`); } else if (o) { pick(o.p); putIn(o.p, p); toast(`In place of ${art.piece(o.p).name}. Undo brings the one before back.`); } else own.addPicture(p, x, y);
    stage.focus({ preventScroll: true });
  });
  stage.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); const [x, y] = where(e), o = under2(x, y)[0]; over = null; if (own && f.type.startsWith('image/')) { const at = o?.p ? art.piece(o.p) : null; own.dropped(f, x, y, at, () => { pick(o.p); fromFile(o.p, f); }); return; } if (o && f.type.startsWith('image/')) { pick(o.p); fromFile(o.p, f); } });
  const baseOf = (o) => o.key || (o.k === 'i' ? art.piece(o.p).base : JSON.stringify(win.targetOf(o)));

  function thumb(path, cls = '') {
    const n = art.node(path, theirs);
    return h('div', { class: `look-thumb ${cls}` }, n ? h('img', { src: art.urlOf(path, n), alt: '', loading: 'lazy', draggable: false }) : null);
  }
  function drawGallery() {
    const at = under.scrollTop, some = art.piecesOf(art.paths(gallery.rel, gallery.under)), c = changedNow();
    fill(under, h('div', { class: 'look-grid' }, some.map((e) => h('button', { type: 'button', class: `look-tile${piece?.base === e.base ? ' on' : ''}`, 'data-base': e.base, title: e.base, onclick: () => pick(e.parts[0].path) },
      thumb(e.parts[0].path), h('span', null, e.name, e.parts.length > 1 && e.kind === 'set' ? h('span', { class: 'muted' }, ` ×${e.parts.length}`) : null, e.parts.some((x) => c.has(x.path)) ? h('span', { class: 'look-mark' }, ' ●') : null)))));
    under.scrollTop = at;
  }

  // ---------------------------------------------------------------- copy and paste (lookcopy.js)
  let clip = null, pasted = new Map();   // (it stays when another window or another look is opened)
  const copyBtn = h('button', { type: 'button', onclick: () => copyPicked(), title: 'Copy what is selected, in yours or in the game’s look (Ctrl and C)' }, 'Copy'), pasteBtn = h('button', { type: 'button', onclick: () => pasteHere(), title: 'Put what was copied on this window of yours (Ctrl and V)' }, 'Paste');
  const canCopy = () => !LOG && !!win && !!screen && win.can() && !!(win.many.length || own.sel || piece);
  function clipState() { copyBtn.disabled = !canCopy(); pasteBtn.disabled = !clip || !screen || !win?.can(); }
  /** Everything selected, as things of your own; what a slot or a tab of the window is stays where it is. */
  async function copyPicked() {
    if (!canCopy()) return;
    const all = own.sequence(screen), of = screen, look = theirs, base = piece?.base, sel = own.sel, picked = win.many.length ? [...win.many] : sel ? [sel.key === 'thing' ? { t: sel } : { key: sel.key }] : null, things = [], seen = new Set();
    let left = 0, still = 0;
    const colour = (c, r) => r?.ink || r?.tint?.[c] || c;
    const take = async (o) => {
      if (seen.has(o)) return;
      seen.add(o);
      const r = o.k === 'i' ? null : win.ruleOf(o), see = (o.k === 'i' ? 1 : r?.see) ?? 1;
      if (o.k === 't') { if (r?.hide || !String(o.t).trim()) return; const b = win.rectOf(o), [sx, sy] = own.shift(o); things.push({ item: { ...textItem(of.cls, o, [o.x + sx + (r?.dx || 0), o.y + sy + (r?.dy || 0)], r, win.fontOf(o, r), wordsFor(o.t, r)), ...(see < 1 ? { see } : null) }, x: b.x, y: b.y, w: b.w, h: b.h }); return; }
      if (o.k !== 'i') { const b = win.rectOf(o); if (r?.hide || b.w * b.h < 4) return; things.push({ item: { name: 'Box', x: Math.round(b.x), y: Math.round(b.y), at: 'front', ...(see < 1 ? { see } : null) }, art: { frames: boxPicture(o, b, colour(o.c, r)) }, x: b.x, y: b.y, w: b.w, h: b.h }); return; }
      const d = placed(o), e = d?.path && art.piece(o.p);
      if (!d || d.hide || !e) return;
      const button = e.kind === 'button' && !d.crop, path = (s) => e.parts.find((x) => x.state === s)?.path, from = async (p) => { const px = p && await art.pixels(p, look); return px ? { px, origin: art.node(p, look)?.origin || [0, 0] } : null; };
      const states = { frames: await from(button && path('normal') || o.p) };
      if (!states.frames) return;
      if (o.more && !d.crop) states.frames.px = menuGrown(states.frames.px, o.more);
      if (button) { states.over = await from(path('mouseOver')); states.down = await from(path('pressed')); }
      const { x, y, ...pics } = picturesOf(states, d), does = button ? opens(e.base) : null, solidity = Math.round((d.see ?? 1) * (o.a ?? 1) * 100) / 100;
      if (button && !does) still++;
      things.push({ item: { name: e.name.slice(0, 40), x, y, at: 'front', ...(does ? { does } : null), ...(solidity < 1 ? { see: solidity } : null) }, art: pics, x, y, w: pics.frames.width, h: pics.frames.height });
    };
    if (!picked) for (const o of all) { if (o.k === 'i' && placeOf(o.p) && art.piece(o.p).base === base) await take(o); }
    // (in the order they are drawn, so that what is over what stays so)
    else for (const o of all) for (const m of picked) {
      if (m.key ? o.key !== m.key : o.key || m.t.kind === 'spot' || m.t.kind === 'bar' || !win.goesWith(m, o)) continue;
      if (m.key) { for (const { key, ...t } of own.toCopy(m.key)) if (!seen.has(key)) { seen.add(key); things.push(t); } } else await take(o);
      break;
    }
    left = picked ? picked.filter((m) => m.t?.kind === 'spot' || m.t?.kind === 'bar').length : 0;
    if (!things.length) { toast(left ? 'A slot is part of its window: it can be moved there, not copied to another.' : 'There is nothing in it to copy.', true); return; }
    clip = { cls: of.cls, theirs: look, things };
    pasted = new Map();
    clipState();
    toast([`${things.length === 1 ? 'Copied' : `${things.length} things copied`}. Paste puts ${things.length === 1 ? 'it' : 'them'} on your look, on this window or another.`, still ? `${still === 1 ? 'One button does' : `${still} buttons do`} something only its window can do: choose what ${still === 1 ? 'it does' : 'they do'} once pasted.` : '', left ? 'Slots stay with their window.' : ''].filter(Boolean).join(' '));
  }
  let pasting = false;
  async function pasteHere() {
    if (!clip || pasting || !rec || !screen || LOG || !win?.can()) return;
    pasting = true;
    const from = clip, to = screen, V = own.view(), id = `${own.keyOf(screen)}`, n = pasted.get(id) || 0;
    try {
      for (const t of from.things) if (t.art) { for (const [k, c] of Object.entries(t.art)) t.item[k] = { 0: await art.keep(c, true) }; delete t.art; }
      if (screen !== to) return;
      if (theirs) { theirs = false; drawBar(); }
      const keys = own.addAll(placedOn(from, { cls: to.cls, w: V.w, h: V.h, bar: own.isBar() }, n).map((i) => structuredClone(i)));
      pasted.set(id, n + 1);
      pick(null); win.selectAll(keys.map((key) => ({ key })), false); toMove(); fit(); drawSide(); redraw(); stage.focus({ preventScroll: true });   // (the arrow keys move it now)
      toast(`${keys.length === 1 ? 'Pasted' : `${keys.length} things pasted`}, and selected: drag ${keys.length === 1 ? 'it' : 'them'} to where ${keys.length === 1 ? 'it' : 'they'} should be.`);
    } catch (e) { toast(`It could not be pasted: ${e.message}`, true); } finally { pasting = false; clipState(); }
  }

  // ---------------------------------------------------------------- beside it: the piece, the window, the whole look
  // ---- the panel of a window: what is picked, the layers, the window, the look
  let pane = 'piece', lastPane = 'piece', wasPicked = '', fromSide = false;
  side.addEventListener('pointerdown', () => { fromSide = true; }, true); side.addEventListener('keydown', () => { fromSide = true; }, true); stage.addEventListener('pointerdown', () => { fromSide = false; }, true);
  const pickedKey = () => (win?.many?.length ? `many${win.many.length}` : own?.sel ? own.sel.key || JSON.stringify(own.sel.at || own.sel.pic || own.sel.group || own.sel.kind) : piece ? piece.base : '');
  const PANES = [['piece', 'Picked'], ['layers', 'Layers'], ['pics', 'Pictures'], ['window', 'Window'], ['look', 'Look']];
  const sideTabs = () => h('div', { class: 'segmented side-tabs', role: 'tablist', 'aria-label': 'What to change' }, PANES.map(([k, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === pane, class: k === pane ? 'on' : null, onclick: () => { pane = k; drawSide(); } }, name)));
  const groundOf = () => { const o = screen?.ops.find((v) => v.k === 'i' && isGround(screen, v.w, v.h) && placeOf(v.p)); return o ? o.p : null; };
  const putIn = async (path, f) => { try { await replace(path, await loadCanvas(`/assets/UI/${f._canvas}`), f); } catch (e) { toast(`That picture could not be used: ${e.message}`, true); } };
  const pics = shelf({ redraw: () => { if (pane === 'pics' && !onPhone) drawSide(); }, urlOf: (f) => `/assets/UI/${f._canvas}`, ground: () => !!screen && !!groundOf(), background: (f) => putIn(groundOf(), f),
    replaceName: () => (own.sel?.key ? own.pictureOn(own.sel.key) : piece ? piece.name : null), replace: (f) => (own.sel?.key ? own.swap(own.sel.key, f) : putIn(part, f)), add: (f) => own.addPicture(f) });
  function paneSide() {
    if (pane === 'pics') return [pics.node()];
    if (pane === 'layers') return [win.layersSide() || h('p', { class: 'muted' }, 'A tooltip is as large as what is in it: it has no layers.')];
    if (pane === 'window') return [own.isBar() ? own.sizeSide() : null, win.windowSide(), win.spotSide?.() || null, own.isBar() ? null : [own.sizeSide(), own.screenSide()], windowSide()].flat();
    if (pane === 'look') return [wholeSide()];
    if (win.can() && win.many.length) return [win.manySide(manyBox())];
    if (!own.sel && !piece) return [startSide()];
    return [onChatLine() ? h('section', { class: 'group look-typed' }, h('h3', null, 'What players type'), typedRow(false, 'Its colour')) : null, own.sel ? own.pieceSide() : piece ? pieceSide() : h('p', { class: 'muted' }, screen ? LOG ? 'Click a piece to change it. Click again in the same place to get at what is under it. A picture can be dropped right on it.' : 'Click a piece of the window to change it. Click again in the same place to get at what is under it. A picture can be dropped right on a piece.' : 'Click a picture to change it.'), win && screen && piece ? win.doesSide({ pic: pieceOf(part) }, statesOf(piece)) : null, win && screen && piece ? h('section', { class: 'group' }, h('h3', null, LOG ? 'On this screen' : 'In this window', isSet(pieceOf(part)) ? h('span', { class: 'muted' }, ' (the whole box)') : null), win.can() ? win.tools({ pic: pieceOf(part) }, { moves: !own.boardOf(piece.base) && !own.boardOf(part) && byRule(piece) }) : h('p', { class: 'muted' }, 'A tooltip’s pieces go where what is in it puts them.')) : null];
  }
  /** Whether what is picked is the line the chat is typed in, or something on it. */
  let pressedAt = null;
  stage.addEventListener('pointerdown', (e) => { pressedAt = where(e); }, true);
  function onChatLine() {
    if (LOG || !screen || !own.isBar() || !(own.sel || piece)) return false;
    if (own.sel?.thing && own.sel.kind === 'bar') return own.sel.part === 'chat';
    if (fromSide || !pressedAt) return !!own.sel?.key && own.onLine?.(own.sel.key);
    const t = putOf({ on: 'stage' }), x = (pressedAt[0] - t.x) / t.kx, y = (pressedAt[1] - t.y) / t.ky, b = own.chatLine();
    return x >= b[0] && x < b[0] + b[2] && y >= b[1] - 2 && y < b[1] + b[3] + 2;
  }
  const typedNow = (all = false) => { const c = rec.tree[EXTRA] || {}, m = all ? c.every || {} : c.windows?.[screen.cls] || {}; return { own: m.typed, now: m.typed || (!all && c.every?.typed) || m['#000000'] || (!all && c.every?.['#000000']) || '#000000' }; };
  /** The colour of what is typed: in this window, or in all of them. */
  function typedRow(all, says) {
    let kept = false;
    const t = typedNow(all), set = (v) => { const m = colourPlace(all ? null : screen.cls); if (v) m.typed = v; else delete m.typed; tidyColours(); redraw(); };
    return h('div', { class: 'look-colour' }, h('span', { class: 'look-dot', style: { background: '#000000' }, title: 'The game’s: #000000' }), h('input', { type: 'color', value: partsOfColour(t.now).hex, 'aria-label': 'What players type', oninput: (e) => { if (!kept) { keep(); kept = true; } set(e.target.value); }, onchange: () => touched() }),
      h('span', null, says), t.own ? btn('×', () => { keep(); set(null); touched(); }, { class: 'quiet', title: 'Back to the game’s', 'aria-label': 'Back to the game’s' }) : null);
  }
  /** Nothing is picked: what there is to do here. */
  function startSide() {
    const ground = screen.ops.find((o) => o.k === 'i' && isGround(screen, o.w, o.h) && placeOf(o.p));
    return h('section', { class: 'group look-start' }, h('h3', null, screen.name),
      h('ul', null, h('li', null, 'Click a piece to change it'), h('li', null, 'Drag it to move it'), h('li', null, 'Drag over the background to take several'), h('li', null, 'Drop a picture on a piece to replace it')),
      h('div', { class: 'start-buttons' }, h('button', { type: 'button', class: 'primary', onclick: addOne }, 'Add something...'), screen?.cls === 'WorldMapWin' ? btn('Dots for your maps...', () => openOnTab('worldmap', 1), { title: 'The pages of the world map: dots for maps of yours, and pages of your own (Maps > World map)' }) : null, ground ? btn('Change the background...', () => pick(ground.p)) : null, btn('Import pictures...', () => { pane = 'pics'; drawSide(); })));
  }
  function drawSide() {
    filesMoved();
    if (!rec) return;
    own?.at(screen);
    clipState();
    const at = side.scrollTop;
    const now2 = pickedKey();
    if (now2 && now2 !== wasPicked && !fromSide) pane = 'piece';
    wasPicked = now2;
    if (!onPhone && !LOG && win && screen) { fill(side, sideTabs(), ...paneSide().flat()); side.scrollTop = pane === lastPane ? at : 0; lastPane = pane; return; }
    if (onPhone) fill(side, phone.side(), wholeSide()); else fill(side, win && screen ? win.layersSide() : null, win && screen && !LOG && win.can() && (mode === 'select' || win.many.length) ? win.manySide(manyBox()) : own?.sel ? own.pieceSide() : piece ? pieceSide() : h('p', { class: 'muted' }, screen ? LOG ? 'Click a piece to change it. Click again in the same place to get at what is under it. A picture can be dropped right on it.' : 'Click a piece of the window to change it. Click again in the same place to get at what is under it. A picture can be dropped right on a piece.' : 'Click a picture to change it.'), win && screen && piece ? win.doesSide({ pic: pieceOf(part) }, statesOf(piece)) : null, win && screen && piece ? h('section', { class: 'group' }, h('h3', null, LOG ? 'On this screen' : 'In this window', isSet(pieceOf(part)) ? h('span', { class: 'muted' }, ' (the whole box)') : null), win.can() ? win.tools({ pic: pieceOf(part) }, { moves: !own.boardOf(piece.base) && !own.boardOf(part) && byRule(piece) }) : h('p', { class: 'muted' }, 'A tooltip’s pieces go where what is in it puts them.')) : null, screen && own.isBar() ? own.sizeSide() : null, screen ? win.windowSide() : null, screen && win?.spotSide ? win.spotSide() : null, screen && !own.isBar() ? [own.sizeSide(), own.screenSide()] : null, screen ? windowSide() : null, LOG ? own.wholeSide() : null, wholeSide());
    side.scrollTop = at;
  }
  const btn = (text, fn, props = {}) => h('button', { type: 'button', onclick: fn, ...props }, text);
  function pieceSide() {
    const e = piece, now = art.node(part), was = art.node(part, true), uses = (users.get(e.base) || []), can = !byRule(e), c = changedNow(), here = e.parts.find((x) => x.path === part) || e.parts[0];
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) fromFile(part, f); } });
    const board = own?.boardOf(part), shift = board ? own.boxShift(board) : [(was?.origin?.[0] || 0) - (now?.origin?.[0] || 0), (was?.origin?.[1] || 0) - (now?.origin?.[1] || 0)];
    const moveTo = (i) => (ev) => { const v = Math.trunc(Number(ev.target.value)) || 0, by = [0, 0]; by[i] = v - shift[i]; moveBy(e, ...by); };
    return h('section', { class: 'group look-piece' }, h('h3', null, e.name),
      h('p', { class: 'muted', title: part }, `${now ? `${now._w} by ${now._h}` : 'Not shown'}${uses.length > 1 ? `. In ${uses.length} windows: changing it changes it in all of them.` : '.'}`),
      e.parts.length > 1 ? h('div', { class: 'look-parts', role: 'group', 'aria-label': 'Which of its pictures' }, e.parts.slice(0, 60).map((x) => h('button', { type: 'button', class: x.path === part ? 'on' : null, 'aria-pressed': x.path === part, title: x.label, onclick: () => pick(x.path) }, thumb(x.path), h('span', null, x.label, c.has(x.path) ? ' ●' : '')))) : thumb(part, 'big'),
      h('div', { class: 'side-buttons' }, btn('Use a picture...', () => fromPictures(part), { class: 'primary', title: 'One of yours, or bring one in' }), btn('From a file...', () => file.click()), btn('Draw...', () => paintOn(part)), file),
      h('div', { class: 'side-buttons' }, btn('Back to the game’s', () => back(e.parts.map((x) => x.path)), { disabled: !isChanged(e) }), win && screen && win.can() ? win.deleter({ pic: pieceOf(part) }) : null),
      h('details', { class: 'more' }, h('summary', null, 'More'), h('div', { class: 'side-buttons' },
        btn('Copy its look', async () => { copied = { kind: e.kind, parts: await Promise.all(e.parts.map(async (x) => ({ ...x, px: await art.pixels(x.path) }))), at: e.parts.indexOf(here) }; toast('Its look is copied. Pick another piece and give it to that one.'); drawSide(); }, { title: 'Copy this piece as it looks now' }),
        btn('Give it the copied look', paste, { disabled: !copied, title: 'Give this piece the look of the one copied' }),
        e.kind === 'button' && e.parts.length > 1 ? btn('Other states from normal', () => statesFromNormal(e), { title: 'Lighter under the mouse, darker pressed, grey when off' }) : null,
        btn('Make see-through', () => setAll(e.parts.map((x) => [x.path, () => { const n = art.node(x.path); return n ? canvasOf(n._w, n._h) : null; }])), { title: 'Its picture empty, everywhere it is used; it is still there to click' }))),
      can ? h('div', { class: 'look-move' }, h('label', null, 'Moved right', h('input', { type: 'number', value: shift[0], onchange: moveTo(0) })), h('label', null, 'down', h('input', { type: 'number', value: shift[1], onchange: moveTo(1) })), h('span', { class: 'muted' }, board ? 'pixels, or drag it: what is on it goes along' : 'pixels, or drag it')) : screen && !win ? h('p', { class: 'muted' }, 'The game always draws this one here, so it can’t be moved.') : null);
  }
  /** The rows of a button's other pictures, for "What it does": under the mouse and pressed. */
  const statesOf = (e) => ['mouseOver', 'pressed'].map((state) => e.parts.find((x) => x.state === state)).filter(Boolean).map((x) => {
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) fromFile(x.path, f); } });
    return h('div', { class: 'phone-pic' }, h('span', null, x.state === 'pressed' ? 'Pressed' : 'Under the mouse'), thumb(x.path), btn('Use a picture...', () => fromPictures(x.path)), btn('From a file...', () => file.click()), file, isChanged({ parts: [x] }) ? btn('×', () => back([x.path]), { class: 'quiet', title: 'The game’s again', 'aria-label': 'The game’s again' }) : null);
  });
  async function statesFromNormal(e) { const from = e.parts.find((x) => x.state === 'normal'), px = await art.pixels(from.path); if (px) await setAll(e.parts.filter((x) => x.state !== 'normal').map((x) => [x.path, stateFrom(px, x.state)])); }
  /** The piece copied, given to the one picked: state for state, or its one picture for all; made the size each has. */
  async function paste() {
    const e = piece, to = e.kind === 'button' && copied.kind !== 'button' ? e.parts : e.parts.length > 1 && copied.parts.length > 1 ? e.parts : [e.parts.find((x) => x.path === part)];
    await setAll(to.map((x, i) => [x.path, () => {
      const n = art.node(x.path), src = copied.kind === 'button' && e.kind === 'button' ? copied.parts.find((y) => y.state === x.state) || copied.parts[0] : to.length > 1 && copied.parts.length > 1 ? copied.parts[i % copied.parts.length] : copied.parts[Math.max(0, copied.at)];
      if (!n || !src.px) return null;
      const c = sized(src.px, n._w, n._h);
      return e.kind === 'button' && copied.kind !== 'button' ? stateFrom(c, x.state) : c;
    }]));
  }

  // recolouring: a piece, the window, or the groups ticked
  const ticked = new Set(GROUPS.filter((g) => g[2]).map((g) => g[0]));
  const ownPieces = (s) => art.piecesOf(s.ops.filter((o) => o.k === 'i' && placeOf(o.p)).map((o) => o.p));
  const isShared = (e) => new Set((users.get(e.base) || []).map((s) => s.cls)).size > 1;
  function targets() {
    if (scope === 'part' && part) return [part];
    if (scope === 'piece' && piece) return piece.parts.map((x) => x.path);
    if (scope === 'window' && screen) return ownPieces(screen).filter((e) => shared || !isShared(e)).flatMap((e) => e.parts.map((x) => x.path));
    if (scope === 'all') return GROUPS.filter((g) => ticked.has(g[0])).flatMap((g) => g[1].flatMap((rel) => art.paths(rel)));
    return [];
  }
  /** Shows the colours on the window open here before they are kept. */
  let tries = 0;
  const tryOn = settled(async () => {
    const n = ++tries;
    if (isPlain(filter) || !screen) { art.live = null; redraw(); return; }
    const want = new Set(targets()), live = new Map();
    for (const path of new Set(screen.ops.filter((o) => o.k === 'i' && want.has(o.p)).map((o) => o.p))) { const px = await art.pixels(path); if (n !== tries) return; if (px) live.set(path, recolour(px, filter)); }
    art.live = live; redraw();
  }, 60);
  async function applyColours() {
    tries++;
    const paths = targets(), f = { ...filter }, says = paths.length > 150 ? working('Recolouring') : null, texts = scope === 'all' || scope === 'window';
    let n = 0;
    try {
      const rows = paths.length > 60 ? await art.recolourMany(paths, f, says) : await Promise.all(paths.map(async (p) => { const px = await art.pixels(p); return [p, px && await art.keep(recolour(px, f))]; }));
      if (rows) n = await setAll(rows);
    } catch (e) { toast(e.message, true); } finally { says?.close(); }
    if (!n) { art.live = null; redraw(); if (says?.stopped) toast('Stopped: nothing was changed.'); return; }
    // what is written on what was turned dark has to turn light with it, and the plain boxes behind it dark: in the same
    // step, each colour once (tooltips have a box of their own, which no picture is part of: they stay)
    if (texts && f.swap && withText) {
      const did = new Set(paths), seen = new Set();
      for (const s of scope === 'all' ? screens.filter((x) => x.cls !== 'Tip' && did.has(behind(x))) : screens.filter((x) => x.cls === screen.cls)) {
        const map = colourPlace(s.cls);
        for (const [c, k] of coloursOf(s)) { if (seen.has(s.cls + c) || (k === 'Box' && LOG)) continue; seen.add(s.cls + c); map[c] = recolourText(map[c] || c, f); if (map[c] === c) delete map[c]; }
      }
      tidyColours();
    }
    filter = { ...PLAIN }; touched();
    toast(`${count(n, 'picture')} recoloured.`);
  }
  /** The picture a window's text is on: the largest it draws. */
  const behind = (s) => s.ops.filter((o) => o.k === 'i').reduce((a, o) => (a && a.w * a.h >= o.w * o.h ? a : o), null)?.p;
  let withText = true;
  function colourBox() {
    const set = (k, v) => { filter[k] = v; apply.disabled = isPlain(filter) || !targets().length; tryOn(); };
    if (scope === 'part' || scope === 'piece') { if (!piece) scope = screen ? 'window' : 'all'; } else if (scope === 'window' && !screen) scope = piece ? 'piece' : 'all';
    const slide = (k, name, lo, hi) => { const out = h('output', null, String(filter[k])); return h('label', { class: 'look-slide' }, h('span', null, name), h('input', { type: 'range', min: lo, max: hi, value: filter[k], 'aria-label': name, oninput: (e) => { out.textContent = e.target.value; set(k, Number(e.target.value)); } }), out); };
    const scopes = [piece && ['piece', piece.kind === 'button' ? 'Button' : 'Piece'], piece && piece.parts.length > 1 && ['part', 'Picture'], screen && ['window', LOG ? 'This screen' : 'This window'], ['all', 'Everything']].filter(Boolean);
    const n = targets().length, sharedN = scope === 'window' ? ownPieces(screen).filter(isShared).length : 0;
    const apply = btn('Apply', applyColours, { class: 'primary', disabled: isPlain(filter) || !n });
    return h('details', { class: 'look-box', open: boxes.colour, ontoggle: (e) => { boxes.colour = e.target.open; } }, h('summary', null, 'Recolour'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'What to recolour' }, scopes.map(([v, name]) => h('button', { type: 'button', class: v === scope ? 'on' : null, 'aria-pressed': v === scope, onclick: () => { scope = v; drawSide(); tryOn(); } }, name))),
      scope === 'window' && sharedN ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: shared, onchange: (e) => { shared = e.target.checked; drawSide(); tryOn(); } }), `Also ${count(sharedN, 'piece')} other windows use too (buttons, tabs, scroll bars)`) : null,
      scope === 'all' ? h('div', { class: 'look-ticks' }, GROUPS.map(([name]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: ticked.has(name), onchange: (e) => { if (e.target.checked) ticked.add(name); else ticked.delete(name); drawSide(); tryOn(); } }), name))) : null,
      h('div', { class: 'look-presets' }, PRESETS.map(([name, f]) => btn(name, () => { filter = { ...PLAIN, ...f }; drawSide(); tryOn(); }))),
      slide('hue', 'Hue', -180, 180), slide('sat', 'Colourful', -100, 100), slide('light', 'Light', -100, 100),
      h('label', { class: 'look-slide' }, h('span', null, 'One colour'), h('input', { type: 'color', value: filter.tint, 'aria-label': 'The colour', oninput: (e) => { filter.tint = e.target.value; if (!filter.amount) { filter.amount = 70; drawSide(); } set('tint', e.target.value); } }), h('span')), slide('amount', 'How much', 0, 100),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filter.swap, onchange: (e) => { set('swap', e.target.checked); drawSide(); } }), 'Swap light and dark'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filter.spare, onchange: (e) => set('spare', e.target.checked) }), 'Leave white, grey and black alone'),
      filter.swap && (scope === 'window' || scope === 'all') ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: withText, onchange: (e) => { withText = e.target.checked; } }), 'Turn the text with it, so it can still be read') : null,
      h('div', { class: 'side-buttons' }, apply, btn('Reset', () => { filter = { ...PLAIN }; drawSide(); tryOn(); }, { disabled: isPlain(filter) }), h('span', { class: 'muted' }, count(n, 'picture'))));
  }
  const boxes = { colour: true, text: false, whole: false, window: false };

  // the colours of text and plain boxes
  /** The look's colours for a window (or for every one), to write in; made when there are none. */
  function colourPlace(cls) { const c = (rec.tree[EXTRA] ??= {}); if (LOG) return (c.colours ??= {}); return cls ? ((c.windows ??= {})[cls] ??= {}) : (c.every ??= {}); }
  /** The colours a window is written and filled with: colour -> Text or Box. */
  function coloursOf(s) { const out = new Map(); for (const o of s.ops) if (o.k === 't') out.set(o.c, 'Text'); else if (o.k === 'r' && !out.has(o.c)) out.set(o.c, 'Box'); return out; }
  function tidyColours() { const c = rec.tree[EXTRA]; if (!c) return; for (const [k, m] of Object.entries(c.windows || {})) if (!Object.keys(m).length) delete c.windows[k]; if (c.windows && !Object.keys(c.windows).length) delete c.windows; for (const k of ['every', 'colours']) if (c[k] && !Object.keys(c[k]).length) delete c[k]; if (!Object.keys(c).length) delete rec.tree[EXTRA]; }
  function textBox() {
    const all = new Map(), c = rec.tree[EXTRA] || {}, mine = LOG ? c.colours || {} : everyWindow ? c.every || {} : c.windows?.[screen.cls] || {};
    for (const s of screens) if (s.cls === screen.cls) for (const [k, v] of coloursOf(s)) if (v === 'Text' || !all.has(k)) all.set(k, v);
    const types = !LOG && (everyWindow || screen.cls === 'StatusBar');   // (what players type is no part of the picture: it has a colour of its own)
    const sample = (k) => screens.filter((s) => s.cls === screen.cls).flatMap((s) => s.ops).find((o) => o.k === 't' && o.c === k)?.t.trim().slice(0, 22) || 'A plain box';
    const put = (k, hex) => { const v = withAlpha(hex, partsOfColour(k).a), m = colourPlace(everyWindow ? null : screen.cls); if (v === k) delete m[k]; else m[k] = v; tidyColours(); art.wear(rec.tree); redraw(); };
    const rows = [...all].map(([k, what]) => { let kept = false; return h('div', { class: 'look-colour' }, h('span', { class: 'look-dot', style: { background: k }, title: `The game’s: ${k}` }),
      h('input', { type: 'color', value: partsOfColour(mine[k] || (!everyWindow && c.every?.[k]) || k).hex, 'aria-label': `${what} ${k}`, oninput: (e) => { if (!kept) { keep(); kept = true; } put(k, e.target.value); }, onchange: () => touched() }),
      h('span', null, what === 'Text' ? sample(k) : 'A plain box'), k in mine ? btn('×', () => { keep(); delete mine[k]; tidyColours(); touched(); }, { class: 'quiet', title: 'Back to the game’s', 'aria-label': 'Back to the game’s' }) : null); });
    if (types) {
      rows.unshift(typedRow(everyWindow, everyWindow ? 'What players type, in any window' : 'What players type in the chat bar'));
    }
    return h('details', { class: 'look-box', open: boxes.text, ontoggle: (e) => { boxes.text = e.target.open; } }, h('summary', null, 'Text colours'),
      rows.length ? [LOG ? null : h('div', { class: 'segmented', role: 'group', 'aria-label': 'Where' }, [[false, 'This window'], [true, 'Every window']].map(([v, name]) => h('button', { type: 'button', class: v === everyWindow ? 'on' : null, 'aria-pressed': v === everyWindow, onclick: () => { everyWindow = v; drawSide(); } }, name))),
        h('p', { class: 'muted' }, LOG ? 'The colours the login writes in, on all of its screens. Words that are part of a picture are changed with the picture.' : everyWindow ? 'What is written in one of these colours in any window is written in yours.' : 'The colours this window writes in. Text that is part of a picture is changed with the picture.'), rows] : h('p', { class: 'muted' }, 'Nothing is written in this one: its words are pictures.'));
  }
  function windowSide() {
    const e = ownPieces(screen), paths = e.flatMap((x) => x.parts.map((y) => y.path)), any = e.filter(isChanged).length;
    return h('section', { class: 'group' }, h('h3', null, screen.name), colourBox(), textBox(),
      h('div', { class: 'side-buttons' }, btn('Download its pictures', () => downloadArt(paths, screen.name), { title: 'As a zip of PNGs, to change in another program and bring back' }), btn(LOG ? 'From another...' : 'From another look...', () => fromLook(paths, screen)), btn('Back to the game’s', () => { if (confirm(`Bring back the game’s own ${screen.name}? What you changed in it goes (you can undo it).`)) { const c = rec.tree[EXTRA]?.windows, has = changedNow(); keep(); for (const p of paths) if (has.has(p)) takeAt(rec.tree, p); if (c) delete c[screen.cls]; if (LOG) { const all = rec.tree[EXTRA]?.screens; if (all) { delete all[own.stepOf(screen)]; if (!Object.keys(all).length) delete rec.tree[EXTRA].screens; } own.pick(null); } else { const all = rec.tree[EXTRA]?.places; if (all) { for (const k of own.versionsOf(screen.cls)) delete all[k]; if (!Object.keys(all).length) delete rec.tree[EXTRA].places; } own.pick(null); } tidyColours(); touched(); } }, { disabled: !any && !rec.tree[EXTRA]?.windows?.[screen.cls] && !win?.changedIn(screen) })));
  }
  function wholeSide() {
    const n = changedNow().size, phoneN = phone.changes().length + phone.colours(), inFile = h('input', { type: 'file', multiple: true, accept: '.zip,image/png', hidden: true, 'data-pick': 'art', onchange: (e) => { const f = [...e.target.files]; e.target.value = ''; bringArt(f); } });
    const word = (k, label, tag = 'input') => { let kept = false; return h('label', { class: 'look-word' }, label, h(tag, { value: rec.words?.[k] || '', maxLength: k === 'name' ? 100 : 600, rows: 2, oninput: (e) => { if (!kept) { keep(); kept = true; } rec.words = { ...rec.words, [k]: e.target.value }; changed = true; drawHead(); drawBar(); } })); };
    return h('section', { class: 'group' }, h('h3', null, LOG ? 'This login screen' : 'The whole look'), screen || onPhone ? null : colourBox(), h('p', { class: 'muted' }, n || phoneN ? `${[n && count(n, 'picture'), phoneN && `${count(phoneN, 'piece')} and colours of the phone’s UI`].filter(Boolean).join(' and ')} changed.` : own?.changes().length ? 'Yours: see what you changed below.' : 'Nothing changed yet: it is the game’s own.'),
      h('div', { class: 'side-buttons' }, btn('What I changed...', changes, { disabled: !n && !rec.tree[EXTRA] }), btn('Download pictures...', downloadAll), btn('Bring pictures back...', () => inFile.click(), { title: 'PNGs (or a zip of them) you downloaded here and changed: each goes back to its place by its name' }), btn(LOG ? 'From another...' : 'From another look...', () => fromLook(null, null)), inFile),
      word('name', 'Name'), word('desc', 'Notes for whoever you share it with', 'textarea'));
  }

  // ---------------------------------------------------------------- pictures out and back, other looks, what is changed
  async function downloadArt(paths, name) {
    const out = [], says = paths.length > 150 ? working('Reading the pictures') : null;
    let n = 0;
    await sendArt().catch(() => {});
    if (says) await art.stock(paths);
    await each([...new Set(paths)], async (p) => { if (says?.stopped) return; const node = art.node(p); if (!node) return; const blob = await art.blobOf(p); if (blob) out.push([pngName(p), new Uint8Array(await blob.arrayBuffer())]); if (says && ++n % 20 === 0) says.say(n, paths.length); });
    says?.close();
    if (says?.stopped || !out.length) return;
    out.sort(([a], [b]) => (a < b ? -1 : 1));
    download(await makeZip(out), `${title()} - ${name}`.replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/ +/g, '-') + '.zip');
    toast(`${count(out.length, 'picture')} downloaded. Keep their names, and bring them back with Bring pictures back.`);
  }
  async function downloadAll() {
    const pickd = new Set(GROUPS.filter((g) => g[2]).map((g) => g[0]));
    const go2 = await dialog('Download pictures', (close) => h('div', { class: 'form' }, h('p', null, 'As this look has them now, as PNGs in a zip. Change the ones you like in any paint program, keep their names, and bring them back: each goes to its place.'),
      GROUPS.map(([name]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: pickd.has(name), onchange: (e) => { if (e.target.checked) pickd.add(name); else pickd.delete(name); } }), name)),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', disabled: !changedNow().size, onclick: () => close('mine') }, 'Only what I changed'), h('button', { type: 'button', class: 'primary', onclick: () => close('all') }, 'Download'))));
    if (go2 === 'mine') downloadArt([...changedNow()], 'changed'); else if (go2 && pickd.size) downloadArt(GROUPS.filter((g) => pickd.has(g[0])).flatMap((g) => g[1].flatMap((rel) => art.paths(rel))), 'pictures');
  }
  async function bringArt(files) {
    const some = [], unknown = [];
    try { for (const f of files) { if (/\.zip$/i.test(f.name)) { for (const [n, bytes] of await readZip(f)) if (/\.png$/i.test(n)) some.push([n.split('/').pop(), new Blob([bytes], { type: 'image/png' })]); } else some.push([f.name, f]); } } catch (e) { toast(`That could not be read: ${e.message}`, true); return; }
    const says = some.length > 150 ? working('Looking at the pictures') : null, rows = [];
    let n = 0;
    await each(some, async ([name, blob]) => {
      if (says?.stopped) return;
      if (says && ++n % 20 === 0) says.say(n, some.length);
      const path = name.replace(/( \(\d+\))?\.png$/i, '').replace(/~/g, '/');
      if (!placeOf(path) || !art.node(path)) { unknown.push(name); return; }
      const bmp = await createImageBitmap(blob).catch(() => null);
      if (!bmp) { unknown.push(name); return; }
      const c = canvasOf(bmp.width, bmp.height, bmp), was = await art.pixels(path);
      if (was && same(c, was)) return;
      rows.push([path, c]);
    });
    says?.close();
    if (says?.stopped) return;
    const done = rows.length ? await setAll(rows) : 0;
    toast(`${done ? `${count(done, 'picture')} put in place.` : 'None of them differ from what is here.'}${unknown.length ? ` ${count(unknown.length, 'file')} not used, by a name no picture has (${unknown.slice(0, 2).join(', ')}${unknown.length > 2 ? '...' : ''}).` : ''}`, !done && unknown.length > 0);
  }
  /** Whether two canvases look the same (what is see-through counts as nothing, whatever colour it is). */
  function same(a, b) {
    if (a.width !== b.width || a.height !== b.height) return false;
    const [x, y] = [a, b].map((c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data);
    for (let i = 0; i < x.length; i += 4) if (x[i + 3] !== y[i + 3] || (x[i + 3] && (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]))) return false;
    return true;
  }
  /** Takes what another look has: for these pictures (a window's), or all of it. */
  async function fromLook(paths, s) {
    const rows = (await api(`/c/${kind}`)).filter((r) => r.id !== rec.id);
    if (!rows.length) { toast('You have no other to take it from. Import one, or make another.', true); return; }
    const id = await dialog(s ? `${s.name} from which look?` : 'Everything from which look?', (close) => h('div', { class: 'pick-list' }, rows.map((r) => btn(r.name || `${WHAT} ${r.id}`, () => close(r.id)))));
    if (!id) return;
    try {
      const { tree } = await api(`/c/${kind}/${id}`), want = paths ? new Set(paths) : null, theirs2 = art.changed(tree).filter((p) => !want || want.has(p)), c = tree[EXTRA];
      const step = LOG && s ? c?.screens?.[s.step] : null, colours = s ? (LOG ? step : c?.windows?.[s.cls] || Object.keys(c?.places || {}).some((k) => k.split('@')[0] === s.cls)) : c;
      if (!theirs2.length && !colours) { toast(s ? `That look has nothing changed in ${s.name}.` : 'That look has nothing changed.', true); return; }
      keep();
      for (const p of theirs2) { const [rel, segs] = placeOf(p); let n = tree[rel]; for (const x of segs) n = n[x]; const v = Object.fromEntries(Object.entries(n).filter(([, x]) => !isObj(x))); putAt(rec.tree, p, structuredClone(v)); }
      if (LOG && c) { const o = (rec.tree[EXTRA] ??= {}); if (s) { if (step) (o.screens ??= {})[s.step] = structuredClone(step); } else Object.assign(o, structuredClone(c)); tidyColours(); }
      if (!LOG && s && c?.windows?.[s.cls]) Object.assign(colourPlace(s.cls), c.windows[s.cls]);
      if (!LOG && c?.places) { const to = ((rec.tree[EXTRA] ??= {}).places ??= {}); for (const [k, p] of Object.entries(c.places)) if (!s || s.cls === k.split('@')[0]) to[k] = structuredClone(p); if (!Object.keys(to).length) delete rec.tree[EXTRA].places; }
      if (!LOG && !s && c) { Object.assign(colourPlace(null), c.every || {}); for (const [k, m] of Object.entries(c.windows || {})) Object.assign(colourPlace(k), m); if (c.mobile) { const m = ((rec.tree[EXTRA] ??= {}).mobile ??= {}); for (const k of ['colours', 'rules']) if (c.mobile[k]) m[k] = { ...m[k], ...structuredClone(c.mobile[k]) }; } tidyColours(); }
      touched(); toast(`${count(theirs2.length, 'picture')} taken from it.`);
    } catch (e) { toast(e.message, true); }
  }
  function changes() {
    const e = art.piecesOf([...changedNow()]).sort((a, b) => (a.base < b.base ? -1 : 1)), most = 300, c = rec.tree[EXTRA] || {}, colours = Object.keys(c.every || {}).length + Object.values(c.windows || {}).reduce((n, m) => n + Object.keys(m).length, 0) + Object.keys((LOG && c.colours) || {}).length, ownC = own?.changes() || [], onPh = phone.changes(), phC = phone.colours();
    dialog('What I changed', (close) => {
      const row = (x) => { const el = h('div', { class: 'look-change' }, h('div', { class: 'look-thumb' }, h('img', { src: `/assets/${x.parts[0].path.split('/')[0]}/${art.node(x.parts[0].path, true)?._canvas || ''}`, alt: 'The game’s', loading: 'lazy' })), h('span', null, '→'), thumb(x.parts[0].path), h('span', { title: x.base }, x.name, h('span', { class: 'muted' }, `  ${FILES[placeOf(x.base)[0]]}`)), btn('Show', () => { close(); jump(x); }), btn('Back to the game’s', () => { back(x.parts.map((y) => y.path)); el.remove(); })); return el; };
      return [h('p', null, `${count(e.length + onPh.length + ownC.length, 'piece')}${colours ? ` and ${count(colours, 'colour')} of text and boxes` : ''}${phC ? `, and ${count(phC, 'colour')} of the phone’s UI` : ''}.`), h('div', { class: 'look-changes' }, ownC.map((x) => { const el = h('div', { class: 'look-change of-phone' }, h('span', null, x.name), btn('Take it off', () => { x.take(); el.remove(); })); return el; }), e.slice(0, most).map(row), onPh.map(([s, name]) => { const el = h('div', { class: 'look-change of-phone' }, h('span', { title: s }, name, h('span', { class: 'muted' }, '  Phone')), btn('Back to the game’s', () => { keep(); delete rec.tree[EXTRA].mobile.rules[s]; tidyColours(); touched(); el.remove(); })); return el; })), e.length > most ? h('p', { class: 'muted' }, `And ${e.length - most} more.`) : null,
        h('div', { class: 'dialog-foot' }, btn('Everything back to the game’s', () => { if (confirm('Take out every change of this look? You can undo it.')) { keep(); rec.tree = {}; touched(); close(); } }), h('span', { class: 'spacer' }), btn('Close', () => close(), { class: 'primary' }))];
    }, { wide: true });
  }

  fill(host, h('div', { class: 'things looks' }, h('aside', { class: 'thing-side' }, h('div', { class: 'side-buttons' }, btn('New...', newOne)), pickWhose.el, list, LOG ? h('span') : kinds, find, places), h('div', { class: 'thing-main' }, head, main)));
  draw();
  const take = () => { const asked = askedToOpen([kind]); if (asked) { opened = true; open(asked.id); } };
  window.addEventListener('voyage-open', take);
  window.addEventListener('voyage-saved', async ({ detail: { kind: k, id } }) => {
    if (k !== kind) return;
    if (rec?.id !== id) { lookup(); return; }
    if (changed) { toast(`${title()} was changed and saved elsewhere. Save yours and that change is lost; throw yours away to get it.`, true); return; }
    try { await show(await api(`/c/${kind}/${id}`)); draw(); lookup(); } catch (e) { toast(e.message, true); }
  });
  window.addEventListener('resize', () => { if (onPhone && rec) phone.size(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && win?.many.length && !using && host.isConnected && !host.closest('[hidden]') && !document.querySelector('dialog[open]')) { pick(null); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !using && !onPhone && rec && !theirs && host.isConnected && !host.closest('[hidden]') && !document.querySelector('dialog[open]') && !e.target.closest?.('input, textarea, select, [contenteditable]')) {
      if (win?.many.length) { e.preventDefault(); win.dropMany(); drawSide(); redraw(); } else if (own?.sel) { e.preventDefault(); own.remove(); } else if (piece && win && screen && win.can()) { e.preventDefault(); win.gone({ pic: pieceOf(part) }); }
      return;
    }
    // (what is selected goes by the arrow keys too when a button was the last thing pressed)
    if (/^Arrow/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !using && !onPhone && rec && screen && !theirs && (win?.many.length || own?.sel) && (e.target === document.body || (e.target.tagName === 'BUTTON' && host.contains(e.target))) && !document.querySelector('dialog[open]')) { e.preventDefault(); stage.focus({ preventScroll: true }); stage.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, shiftKey: e.shiftKey })); return; }
    if (!(e.ctrlKey || e.metaKey) || !rec || !host.isConnected || host.closest('[hidden]') || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), typing = /^(input|textarea)$/i.test(e.target.tagName) && !/^(range|color|checkbox|radio)$/.test(e.target.type);
    if ((k === 'c' || k === 'v') && !e.shiftKey && !e.altKey) { if (typing || LOG || using || onPhone || !screen || (k === 'c' ? !canCopy() || !getSelection().isCollapsed : !clip)) return; e.preventDefault(); if (k === 'c') copyPicked(); else pasteHere(); return; }
    if (k === 's') { e.preventDefault(); save(); } else if (k === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); } else if (k === 'y' && !typing) { e.preventDefault(); step(redo, undo); }
  });
  take(); lookup();
  /** The files of the look, that of the piece selected first. */
  function files() {
    if (!rec) return null;
    const at = !onPhone && part ? placeOf(part) : null, all = [...(at ? filesOfPiece(at[0], at[1], art.node(part)) : []), ...filesOfRecord({ ...rec, kind })];
    return { name: `“${title()}”`, files: all, none: LOG || !onPhone ? 'Click a piece to see which file it is in.' : 'Change something to see which files it is in.' };
  }
  return { unsaved: () => changed, files, show() { lookup(); take(); } };
}
