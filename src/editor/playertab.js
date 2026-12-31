/**
 * The Player tab: hair, faces with their expressions, and skin colours of your own, made on a character that is drawn
 * as the game draws it. The game's own can be looked at and copied, never changed. What each is made of is said in
 * player.js; the character is playerstage.js; what sells them (salons, coupons, new expressions) is playersell.js.
 */
import { h, fill, toast, dialog, settled, restartNotice, askedToOpen, savedElsewhere, menuInView, ask, DIRS } from './ui.js';
import { api, sendPicture } from './api.js';
import { filesMoved } from './filebar.js';
import { topBar } from './topbar.js';
import { isWhose, noneWords, whosePick } from './whose.js';
import { filesOfRecord } from './files.js';
import { picturesWindow } from './pictures.js';
import { SELL, exprKey, playerSell, sectionOf } from './playersell.js';
import { emoteOf } from './emotes.js';
import { GAME_HITS } from './hits.js';
import { prepare } from '../assets.js';
import { exportRecord } from './import.js';
import { pngOf } from './picedit.js';
import { drawWindow, inkOf } from './drawboard.js';
import { playerDraw } from './playerdraw.js';
import { editJson } from './jsonedit.js';
import { shared } from './preview.js';
import { changedExpressions, changedStyles, changingExpression, dataOf, forgetPicture, forgetStyle, gameShades, keepStyle, model, playerStage, putStyle, sourceCanvas, styleThumb } from './playerstage.js';
import { NUMBERS, EMOTES, FACE_FIRST, GAME_SKINS, HAIR_PARTS, coloursFor, coloursOf, copyOfGame, differing, emptyStyle, inColourNo, isOwn, isStyle, mainColour, newColour, numbered, ownEmote, styleFile, styleOf, styleProblems, styleGender } from './player.js';

const NAMES = { hair: 'Hair', face: 'Face', skin: 'Skin colour' }, ONE = { hair: 'a hair', face: 'a face', skin: 'a skin colour' }, SECTIONS = [['hair', 'Hair'], ['face', 'Faces'], ['skin', 'Skin colours']];
const PICS = (k) => (isStyle(k) ? k : 'item'), nameOfKind = (rec) => NAMES[rec.kind] || SELL[sectionOf(rec)][0];
const isCanvas = (n) => !!n && typeof n === 'object' && typeof n._canvas === 'string';
const btn = (label, fn, props = {}) => h('button', { type: 'button', onclick: fn, ...props }, label);
const fail = (e) => toast(e.message, true);
const nodeAt = (tree, at) => at.split('/').reduce((n, k) => n?.[k], tree);
/** Where a new picture goes when there is none to go by: its middle from the brow, as the game's are on the whole. */
const PLACE = { hair: [4, 3], hairOverHead: [4, 0], hairBelowBody: [5, 10], backHair: [5, 4], backHairBelowCap: [5, 7], backHairOverCape: [8, 20], backHairBelowCapWide: [5, 9], backHairBelowCapNarrow: [5, 9], face: [1, 12] };
const placed = (part, p, dir) => { const [x, y] = PLACE[part] || [0, 0]; return { origin: [Math.round(p.w / 2) - x, Math.round(p.h / 2) - y], map: { brow: [0, 0] }, z: part, _w: p.w, _h: p.h, _canvas: `_custom/${dir}/${p.name}.png` }; };

export function playerTab(host) {
  let kind = 'hair', rec = null, game = null, changed = false, colour = 0, at = null, own = { hair: [], face: [], skin: [], expressions: [], coupons: [], salons: [], changed: [], hits: [] }, showGame = 'all', ready = Promise.resolve(), seq = 0, group = null;
  const undo = [], redo = [];
  const extra = () => [...own.expressions.filter((x) => x.id !== rec?.id).map((x) => ({ key: ownEmote(x.id), name: x.name || `Expression ${x.id}`, node: x.face })), ...(rec && sectionOf(rec) === 'expr' && !emoteOf(rec.kind, rec.id) ? [{ key: ownEmote(rec.id), name: rec.words?.name || 'This one', node: live }] : [])];
  let live = null;   // the frames of the expression open, ready to draw
  let last = '', whoFor = -1, whoWas = -1;   // who what is open is for, and who the character was, when the row under it was drawn
  const stage = playerStage({
    canMove: (node) => !!rec && node._kind === (isStyle(rec.kind) ? rec.kind : 'expr') && movable(node._part),
    onPick: (part) => { if (rec && part !== at) { at = part; panel(); } },
    onMove: (part, dx, dy, done) => { nudge(part, dx, dy); if (done) touch(); else redraw(); },
    extra: () => extra(),
    changed: () => put(), name: () => rec?.words?.name || game?.name || 'character',
  });
  const list = h('div', { class: 'thing-list pl-list' }), side = h('aside', { class: 'studio-side pl-side' }), head = h('div', { class: 'thing-head' });
  const editor = h('div', { class: 'thing-editor nodes-editor pl-editor' }), who = h('div', { class: 'pl-who' }), body2 = h('div', { class: 'pl-left' }, stage.el, who);

  // ---------------------------------------------------------------- finding
  const lookup = settled(async (q) => {
    const k = kind;
    if (SELL[k]) { try { await loadOwn(); if (k === kind) fill(list, sell.rows(k, q)); } catch (e) { fail(e); } return; }
    let rows = [];
    try {
      // (an imported one you changed is listed once, as yours of it)
      const mine = (await loadOwn())[k].filter((r) => (r.pack ? showGame !== 'game' : isWhose(r, showGame)) && (!q || String(r.id).startsWith(q) || r.name.toLowerCase().includes(q.toLowerCase())));
      rows = [...mine, ...(showGame === 'mine' ? [] : (await api(`/player/game/${k}?of=${showGame === 'all' ? '' : showGame}&q=${encodeURIComponent(q)}`)).filter((r) => !(r.pack ? own[k] : mine).some((m) => m.id === r.id && !!m.pack === !!r.pack)).map((r) => ({ ...r, theirs: true })))];
    } catch (e) { fail(e); }
    if (k !== kind) return;
    const isOn = (r) => (r.shared ? game?.kind === k && styleOf(k, game.id).id === r.id : rec?.kind === k && rec.id === r.id);
    fill(list, rows.length ? rows.map((r) => btn([styleThumb(k, r.theirs ? r.colours[0] : inColourNo(k, r.id, r.colours[0]?.[0] || 0), 58, r.gender), h('span', null, h('strong', null, r.name || '(no name)'), h('small', { class: 'muted' }, `${r.id}${k !== 'skin' && r.colours.length > 1 ? ` · ${r.colours.length} colours` : ''}${r.gender >= 0 ? ` · ${r.gender ? 'women' : 'men'} only` : ''}`)),
      r.live ? h('span', { class: `chip${r.waits ? ' warn' : ' on'}` }, r.waits ? 'changed' : 'published') : r.draft ? h('span', { class: 'chip' }, 'draft') : null], () => (r.shared ? lookAt(k, r) : open(k, r.id)), { class: isOn(r) ? 'on' : null }))
      : h('p', { class: 'empty' }, noneWords(showGame, q) || `You have made none yet. Make one with New..., or open one of the game’s and change it.`));
  });
  async function loadOwn() { const l = await api('/player'); changedExpressions(l.changes); own = { ...l, expressions: await Promise.all(l.expressions.map(async (x) => ({ ...x, face: ready4((await api(`/c/item/${x.id}`)).tree.own?.face) }))) }; for (const k of ['hair', 'face']) changedStyles(k, own[k].map((r) => r.id)); changedStyles('skin', own.skin.map((r) => r.id)); stage.lists(); return own; }
  /** An expression's frames as its item has them, ready to draw. */
  function ready4(face) { if (!face) return null; const n = structuredClone(face); for (const [f, v] of Object.entries(n)) if (isCanvas(v?.face)) Object.assign(v.face, { _kind: 'expr', _part: `${f}/face` }); return prepare(n, 'Item'); }
  const find = h('input', { type: 'search', placeholder: 'Number or name', 'aria-label': 'Find by number or name', oninput: (e) => lookup(e.target.value) });
  const segments = (items, now, pick, label) => h('div', { class: 'segmented', role: 'group', 'aria-label': label }, items.map(([k, name]) => btn(name, () => pick(k), { class: k === now ? 'on' : null, 'aria-pressed': k === now })));
  const kinds = h('div', { class: 'pl-kinds' }), whose = h('div');
  const makeNew = btn('New...', newOne), pickWhose = whosePick((v) => { showGame = v; lookup(find.value); });
  function drawSide() {
    const go = (k) => { kind = k; find.value = ''; drawSide(); lookup(''); };
    fill(kinds, segments(SECTIONS, kind, go, 'What'), segments(Object.entries(SELL).map(([k, v]) => [k, v[1]]), kind, go, 'Who gets it'));
    pickWhose.set(showGame); fill(whose, pickWhose.el);
  }

  // ---------------------------------------------------------------- opening
  const leave = async () => !changed || ask('It has changes that aren’t saved. Leave them?', 'Leave them');
  async function open(k, id) {
    if (!await leave()) return;
    try { const r = await api(`/c/${k}/${id}`); show(r); if (r.from === 'assets' && k === 'face') { await findEyes(); if (rec === r) draw(); } } catch (e) { fail(e); }
  }
  function show(next, isNew = false) {
    if (rec) forgetStyle(rec.kind, rec.id);
    rec = next; game = null; changed = isNew; at = null; live = null; group = rec.kind === 'face' ? 'default' : null; undo.length = redo.length = 0; last = snap();
    colour = rec.kind === 'hair' || rec.kind === 'face' ? rec.tree.own.base : 0;
    kind = sectionOf(rec); if ((showGame === 'pack' && !rec.state.pack && !rec.origin) || (showGame === 'game' && !emoteOf(rec.kind, rec.id) && rec.kind !== 'hits' && !theirs())) showGame = 'all'; stage.pick(null); stage.under(null); stage.setExpr(kind === 'expr' ? exprKey(rec) : ''); stage.hold(null);
    if (isStyle(rec.kind)) keepStyle(rec.kind, rec.id); else sell.opened();
    draw(); lookup(find.value = '');
  }
  /** One of the game's that an imported one shares its number with, to look at. */
  async function lookAt(k, r) {
    if (!await leave()) return;
    if (rec) forgetStyle(rec.kind, rec.id);
    rec = null; changed = false; at = null; game = { kind: k, id: r.colours[0], name: r.name, colours: r.colours, pack: !!r.pack }; stage.pick(null); stage.under(null);
    draw();
  }
  async function copyGame() {
    if (rec && !await leave()) return;
    try {
      const { kind: k, id } = game || rec, [made, free] = await Promise.all([game ? api(`/player/game/${k}/${id}`) : { tree: structuredClone(rec.tree), words: rec.words }, api(`/free/${k}`)]);
      show(fresh(k, free.id, made.tree, made.words), true);
      if (k === 'face') { await findEyes(); draw(); }
      toast('A copy of your own. Save it to keep it.');
    } catch (e) { fail(e); }
  }
  const fresh = (k, id, tree, words) => ({ kind: k, id, tree, words: { ...words }, state: { assets: false, draft: false, live: false } });
  async function newOne() {
    if (!await leave()) return;
    if (SELL[kind]) { sell.newOne(kind); return; }
    const k = kind, id = h('input', { type: 'number', required: true, min: 1 }), note = h('p', { class: 'error', role: 'alert' }), rows = h('div', { class: 'pl-pick' });
    let from = null, startDrawing = false;
    const pick = (el, v) => { from = v; for (const b of rows.children) b.classList.toggle('on', b === el); };
    const search = settled(async (q) => {
      const [g, m] = await Promise.all([api(`/player/game/${k}?q=${encodeURIComponent(q)}`), loadOwn()]).catch((e) => { fail(e); return [[], own]; });
      const one = (label, thumb, v) => { const b = btn([thumb, h('span', null, label)], () => pick(b, v)); return b; };
      fill(rows, (() => { const b = one('Draw it myself', h('span', { class: 'pl-thumb pl-none' }, '✎'), { draw: true }); if (!from || from.draw) pick(b, { draw: true }); return b; })(), k === 'skin' ? null : one('Nothing: from my own pictures', h('span', { class: 'pl-thumb pl-none' }, '+'), { empty: true }),
        m[k].filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => one(`${r.name} (yours)`, styleThumb(k, inColourNo(k, r.id, r.colours[0]?.[0] || 0)), { mine: r.id })),
        g.map((r) => one(r.name || r.id, styleThumb(k, r.colours[0]), { game: r.colours[0] })));
    });
    api(`/free/${k}`).then((r) => { id.value = r.id; }, fail);
    search('');
    dialog(`Make ${ONE[k]} of your own`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      try {
        if (!from) { note.textContent = 'Say what it starts from: click one.'; return; }
        const n = Number(id.value), there = await api(`/c/${k}/${n}/state`);
        if (there.assets || there.draft || there.live) { note.textContent = `${n} is taken already.`; return; }
        const src = from.game !== undefined ? await api(`/player/game/${k}/${from.game}`) : from.mine ? await api(`/c/${k}/${from.mine}`) : { tree: emptyStyle(k), words: { name: `My ${NAMES[k].toLowerCase()}` } };
        if (from.draw && k === 'skin') src.tree.own.paint = null;   // (drawn on the game's light one, as it is)
        startDrawing = !!from.draw;
        close(fresh(k, n, src.tree, src.words));
      } catch (err) { note.textContent = err.message; }
    } }, h('p', null, 'What does it start from?'), h('input', { type: 'search', placeholder: 'Find one by name', 'aria-label': 'Find one by name', oninput: (e) => search(e.target.value) }), rows,
    h('details', null, h('summary', null, 'Its number'), h('label', null, 'Number', id), h('p', { class: 'muted' }, 'The first free one is filled in; there is no need to change it.')), note,
    h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it'))), { wide: true }).then(async (made) => { if (!made) return; show(made, true); if (k === 'face') { await findEyes(); draw(); } if (startDrawing) { await drawPart(k === 'hair' ? 'default/hairOverHead' : k === 'face' ? 'default/face' : 'head/front/head'); return; } toast('A new one. Save it to keep it.'); });
  }

  // ---------------------------------------------------------------- changing
  const snap = () => JSON.stringify({ tree: rec.tree, words: rec.words });
  /** Something was changed: kept for Undo, and shown. */
  function touch(typing = false) {
    if (drawing) return;
    const now = snap();
    if (now !== last) { undo.push(last); if (undo.length > 100) undo.shift(); redo.length = 0; last = now; }
    changed = true; drawHead(); redraw(); panel(typing);
  }
  function step(from, to) {
    if (!rec || !from.length) return;
    to.push(last); last = from.pop();
    Object.assign(rec, JSON.parse(last)); changed = true;
    if ((rec.kind === 'hair' || rec.kind === 'face') && !rec.tree.own.colours[colour]) colour = rec.tree.own.base;
    draw();
  }
  const soon = settled(() => { if (rec) touch(true); }, 260);
  /** Shows it as it is now, and the panel afterwards when a slider moves (so it isn't made anew under the hand). */
  const sliding = () => { redraw(); soon(); };
  const numberNow = () => inColourNo(rec.kind, rec.id, colour);
  /** Who what is open is for: men (0), women (1) or anyone (-1); of a coupon or a parlour, the offer shown. */
  const forWhom = () => (!rec ? -1 : isStyle(rec.kind) ? (rec.kind === 'skin' ? -1 : styleGender(rec.tree)) : sell.forWhom());
  /** The character becomes a man or a woman, with a face, hair and clothes to match. */
  function setGender(g) { model.gender = g; model.face = g ? 21000 : 20000; model.hair = g ? 31000 : 30030; model.clothes = g ? [1041002, 1061002, 1072001] : [1040002, 1060002, 1072001]; }
  function put() {
    const mine = ++seq, g = forWhom();
    if (g >= 0 && model.gender !== g) setGender(g);   // (what is for women is shown on a woman)
    if (g !== whoFor || model.gender !== whoWas) drawWho();
    ready = (async () => {
      if (onHits()) { await sell.hits.refresh(); return; }
      if (rec && !isStyle(rec.kind)) { liveNow(); await stage.show(sell.wears()); return; }
      changingExpression(null);
      if (game?.kind === 'expr') { await stage.show({}); return; }
      if (rec) { await putStyle(rec.kind, rec.id, rec.tree, [colour]); if (mine !== seq) return; }
      const k = rec?.kind || game?.kind, n = rec ? numberNow() : game?.id;
      await stage.show(k ? { [k]: n } : {});
    })().catch(fail);
    return ready;
  }
  /** The expression open as it is now, for drawing: one of the game's goes over the faces' own. */
  function liveNow() {
    const e = rec && sectionOf(rec) === 'expr' ? emoteOf(rec.kind, rec.id) : null;
    if (rec && sectionOf(rec) === 'expr') live = ready4(rec.tree.own?.face);
    changingExpression(e && live ? [e.key, { who: rec.tree.own.who || 'all', face: live }] : null);
  }
  /** Whether hit numbers are open, a set or the game's own: they have a stage of their own. */
  const onHits = () => (rec ? sectionOf(rec) === 'hits' : game?.kind === 'hits');
  /** What the game calls the thing of its own that a record changes. */
  const gameName = (k, id) => emoteOf(k, id)?.name || (k === 'hits' ? GAME_HITS.name : '');
  /** The game's hit numbers, to look at. */
  async function lookHits() {
    if (!await leave()) return;
    if (rec) forgetStyle(rec.kind, rec.id);
    rec = null; changed = false; at = null; game = { ...GAME_HITS }; stage.pick(null); stage.under(null); sell.hits.opened();
    draw(); lookup(find.value);
  }
  /** One of the game's expressions: the change of it there is, or itself to look at. */
  async function openExpression(e) {
    if (own.changed.some((c) => c.key === e.key)) { await open(e.kind, e.id); return; }
    if (!await leave()) return;
    if (rec) forgetStyle(rec.kind, rec.id);
    rec = null; changed = false; at = null; game = { kind: 'expr', id: e.id, name: e.name, emote: e }; stage.pick(null); stage.under(null); stage.setExpr(e.key); stage.hold(null);
    draw(); lookup(find.value);
  }
  /** Begins a change of one of the game's expressions, or gives the open one pictures to change. */
  async function startChange(e) {
    try {
      toast('Copying its pictures...');
      const change = await sell.changeOf(e);
      if (rec) { rec.tree.own = { ...rec.tree.own, ...change }; touch(); draw(); return; }
      const from = e.kind === 'item' ? await api(`/c/item/${e.id}`) : { tree: {}, words: {} };
      show({ kind: e.kind, id: e.id, tree: { ...from.tree, own: { ...from.tree.own, ...change } }, words: { ...from.words }, state: { assets: e.kind === 'item', draft: false, live: false } }, true);
      toast('It is yours to change now. The game’s own stays as it is.');
    } catch (err) { fail(err); }
  }
  let queued = false;
  function redraw() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; put(); }); }
  const isExpr = () => sectionOf(rec) === 'expr';
  const isBase = () => isExpr() || (rec.kind !== 'skin' && colour === rec.tree.own.base);
  const pics = () => (isExpr() ? {} : rec.kind === 'skin' ? rec.tree.own.pics : rec.tree.own.colours[colour].pics);
  const treeNow = () => (isExpr() ? rec.tree.own.face : rec.tree);
  const movable = (part) => (rec.kind === 'skin' ? true : !!nodeAt(treeNow(), part));
  /** The picture at a place as it can be moved: this colour's own, or the one of every colour. */
  const nodeOf = (part) => pics()?.[part] || (rec.kind === 'skin' ? null : nodeAt(treeNow(), part));
  function nudge(part, dx, dy) {
    const n = nodeOf(part);
    if (!isCanvas(n)) { if (dx || dy) toast('Give this piece a picture of its own first (Draw... or Picture...), then it can be moved.'); return; }
    n.origin = [(n.origin?.[0] || 0) - dx, (n.origin?.[1] || 0) - dy];
  }
  /** Puts a picture at a place: in every colour (when the colour shown is the one it is drawn in), or in this one only. */
  function setPicture(part, p, by = [0, 0]) {
    const now = nodeOf(part) || shownNode(part), next = { ...(now ? structuredClone(now) : {}), _w: p.w, _h: p.h, _canvas: `_custom/${DIRS[PICS(rec.kind)]}/${p.name}.png` };
    for (const k of ['_at', '_part', '_kind', '_sheet']) delete next[k];
    if (now) next.origin = [(now.origin?.[0] || 0) + by[0], (now.origin?.[1] || 0) + by[1]]; else Object.assign(next, placed(part.split('/').pop(), p, DIRS[PICS(rec.kind)]));
    putNode(part, next);
  }
  function putNode(part, next) {
    if (rec.kind === 'skin' || !isBase()) { delete next.delay; pics()[part] = next; return; }
    const path = part.split('/'), last2 = path.pop();
    let o = treeNow();
    for (const k of path) o = (o[k] ??= {});
    const fresh = !o[last2];
    o[last2] = next;
    if (fresh && last2 === 'face' && part !== 'default/face') o.delay ??= path[0] === 'blink' ? 60 : 1500;
  }
  let made = null;   // the pictures shown now, for painting on
  async function madeNow() { await ready; if (isExpr()) { made = { get: (_, p) => nodeAt(live, p) }; return made; } made = await putStyle(rec.kind, rec.id, rec.tree, [colour]); return made; }
  function shownNode(part) { return made?.get(colour, part) || null; }
  const stampName = (part) => `${rec.kind[0]}${rec.id}-${part.replace(/[^A-Za-z0-9]+/g, '-').slice(-18)}-${Date.now().toString(36)}`;
  const folder = () => String(rec.words?.name || `${nameOfKind(rec)} ${rec.id}`).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40);
  const keepPicture = async (part, canvas) => sendPicture(`/pictures/${PICS(rec.kind)}/${stampName(part)}?folder=${encodeURIComponent(folder())}`, await pngOf(canvas));
  async function pickPicture(part) {
    const p = await picturesWindow(PICS(rec.kind), { pick: true });
    if (!p) return;
    forgetPicture(`_custom/${DIRS[PICS(rec.kind)]}/${p.name}.png`);
    await madeNow();
    const now = nodeOf(part) || shownNode(part);
    // (its middle where the middle of the one before was)
    setPicture(part, p, now ? [Math.round((p.w - now._w) / 2), Math.round((p.h - now._h) / 2)] : [0, 0]);
    at = part; stage.pick(part); touch();
  }
  /** The picture shown at a place, in a canvas, or null. */
  async function canvasAt(part) { const node = shownNode(part); return node && (shared().assets.image(node) || await sourceCanvas(node._canvas.replace(/^(Character|Item)\//, ''))) || null; }
  let drawing = false;
  /** Drawing a place's picture on the board (playerdraw.js), there or not yet. */
  const drawer = playerDraw({
    rec: () => rec, kind: () => (isStyle(rec.kind) ? rec.kind : 'expr'), nodeOf: (part) => nodeOf(part) || shownNode(part), canvasAt, madeNow, putNode, keepPicture, treeNow,
    blank: (part, name) => placed(part.split('/').pop(), { w: 1, h: 1, name }, DIRS[PICS(rec.kind)]), nameOf: (c) => `_custom/${DIRS[PICS(rec.kind)]}/${c}.png`, middle: (part) => PLACE[part.split('/').pop()]?.[0] ?? null,
    who: () => (isStyle(rec.kind) ? { [rec.kind]: numberNow() } : sell.wears()),
    async apply() { if (!isStyle(rec.kind)) liveNow(); else await putStyle(rec.kind, rec.id, rec.tree, [colour]); },
    live: () => live, extra, isBase, parts: () => drawable(), partName: (p) => called(p), colourName: () => rec.tree.own.colours?.[colour]?.name,
    begin() { if (snap() !== last) touch(true); drawing = true; }, end() { Object.assign(rec, JSON.parse(last)); drawing = false; },
    done(part) { at = part; if (rec.kind === 'face') group = part.split('/')[0]; stage.pick(part); touch(); draw(); if (sectionOf(rec) === 'expr' || rec.kind === 'face') ready.then(() => { const s = part.split('/'), plain = part === 'default/face', f = plain ? 0 : Number(s[s.length - 2]); stage.setExpr(plain ? '' : rec.kind === 'face' ? s[0] : exprKey(rec), f); stage.hold(plain ? null : f); }); },
    pickGame: (k) => pickGame(k), redraw,
  });
  /** An icon drawn: 32 by 32, from the one there is. Gives its node, or null. */
  async function drawIcon(now) {
    const from = isCanvas(now) ? await sourceCanvas(now._canvas) : null, c = Object.assign(document.createElement('canvas'), { width: Math.max(32, from?.width || 0), height: Math.max(32, from?.height || 0) }), o = now?.origin || [0, 32];
    if (from) c.getContext('2d', { willReadFrequently: true }).drawImage(from, 0, 0);
    let room = 0;
    if (!(await drawWindow({ title: 'Draw its icon', pixels: c, shades: () => gameShades(rec.kind), onRoom: (n) => { room += n; } }))) return null;
    if (!inkOf(c)) { toast('Nothing is drawn on it, so it was not kept.'); return null; }
    const p = await keepPicture('icon', c);
    return { origin: [o[0] + room, o[1] + room], z: 0, _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png` };
  }
  const drawPart = (part) => drawer.draw(part).catch((e) => { fail(e); });
  /** What can be drawn: [place, name, whether it is there], in the order it is best drawn in. */
  function drawable() {
    if (rec.kind === 'skin') return [];
    if (!isStyle(rec.kind)) return numbered(rec.tree.own?.face).map((f) => [`${f}/face`, `Frame ${Number(f) + 1}`, true]);
    if (rec.kind === 'hair') return ['hairOverHead', 'hair', 'hairBelowBody', 'backHair', 'backHairBelowCap', 'backHairOverCape', 'backHairBelowCapWide', 'backHairBelowCapNarrow'].map((k) => [`${HAIR_PARTS[k].back ? 'backDefault' : 'default'}/${k}`, HAIR_PARTS[k].name]).map(([p, n]) => [p, n, isCanvas(nodeAt(rec.tree, p))]);
    return [...Object.entries(FACE_FIRST), ...Object.entries(EMOTES)].flatMap(([k, [n]]) => { if (k === 'default') return [['default/face', n, isCanvas(rec.tree.default?.face)]]; const l = numbered(rec.tree[k]); return l.length ? l.map((f) => [`${k}/${f}/face`, l.length > 1 ? `${n}, frame ${Number(f) + 1}` : n, true]) : [[`${k}/0/face`, n, false]]; });
  }
  const called = (p) => { if (rec.kind === 'hair') return partName(p); if (rec.kind === 'skin') return skinName(p); return drawable().find((x) => x[0] === p)?.[1] || own.expressions.filter((e) => p.startsWith(ownEmote(e.id))).map((e) => e.name)[0] || `Frame ${Number(p.split('/')[0]) + 1}`; };
  /** Which colours of a face are its eyes', from two colours the game has it in. */
  async function findEyes() {
    const own2 = rec.tree.own, other = coloursOf(rec.tree).find(([c, s]) => c !== own2.base && s.game);
    if (own2.iris.length || !other || !own2.like) return;
    const read = async (n) => fetch(`/assets/${styleFile('face', n)}.json?base=1`).then((r) => r.json()), [a, b] = await Promise.all([read(inColourNo('face', styleOf('face', own2.like).id, own2.base)), read(other[1].game)]).catch(() => []), pairs = [];
    if (!a || !b) return;
    for (const part of ['default/face', 'hit/0/face', 'smile/0/face', 'troubled/0/face', 'angry/0/face', 'blink/1/face']) {
      const [x, y] = await Promise.all([a, b].map((t) => { const n = nodeAt(t, part); return isCanvas(n) ? sourceCanvas(n._canvas) : null; }));
      if (x && y) pairs.push([dataOf(x).data, dataOf(y).data]);
    }
    own2.iris = differing(pairs); last = snap();
  }

  // ---------------------------------------------------------------- saving and publishing
  const body = () => ({ tree: rec.tree, words: rec.words });
  /** Whether it is an imported one with nothing of yours in it: publishing it puts it in the game as it came. */
  const asCame = () => !!rec.state.pack && !changed && !rec.state.draft && !rec.state.live;
  /** Whether it is one of the game's own under its own number: what is published of it is in the original's place. */
  const theirs = () => isStyle(rec.kind) && !rec.state.pack && !!rec.state.assets;
  /** Whether players have it: published, or imported and not taken out. */
  const inGame = () => !!rec.state.live || (!!rec.state.pack && !rec.state.off);
  /** An imported one as it came: without your changes, and in the game. */
  async function asImported() {
    if (!await ask('Put it back as it was imported? Your changes to it are thrown away.', 'Put it back')) return;
    try {
      const { kind: k, id } = rec;
      await api(`/c/${k}/${id}/imported`, { method: 'POST' });
      changed = false; await open(k, id); if (rec.state.off) toast('It is as it was imported again.'); else restartNotice(`${rec.words.name || NAMES[k]} is as it was imported again.`);
    } catch (e) { fail(e); }
  }
  async function save() {
    try { rec.state = await api(`/c/${rec.kind}/${rec.id}`, { method: 'PUT', body: body() }); changed = false; drawHead(); lookup(find.value); toast('Saved as a draft.'); return true; } catch (e) { fail(e); return false; }
  }
  async function publish() {
    const { stop, note } = isStyle(rec.kind) ? styleProblems(rec.kind, rec) : sell.problems();
    if (stop.length) { await dialog('It can’t be published yet', (close) => [h('ul', null, stop.map((s) => h('li', null, s))), h('div', { class: 'dialog-foot' }, btn('OK', () => close(true), { class: 'primary' }))]); return; }
    if (note.length && !await ask(`${note.join('\n')}\nPublish it anyway?`, 'Publish it')) return;
    try {
      const with2 = isStyle(rec.kind) ? [] : await sell.publishLooks();
      if (!with2) return;
      rec.state = await api(`/c/${rec.kind}/${rec.id}/publish`, { method: 'POST', body: asCame() ? {} : body() }); changed = false; drawHead(); lookup(find.value);
      if (!isStyle(rec.kind)) { sell.published(with2); return; }
      if (theirs()) { restartNotice(`${rec.words.name} is published to the customs folder: everyone who has it wears yours now, in place of the game’s own. Unpublish brings that back.`); return; }
      restartNotice(`${rec.words.name} is published to the customs folder. Nobody gets it by itself: offer it in a beauty parlour, or sell a coupon for it.`);
    } catch (e) { fail(e); }
  }
  const usedBy = async () => { const l = await api(`/player/uses/${rec.kind}/${rec.id}`).catch(() => []); return l.length ? `\n\nIt is offered by: ${l.map((u) => u.name || u.id).join(', ')}. That stops.` : ''; };
  async function exportZip() {
    try { await exportRecord({ ...structuredClone({ ...rec, state: undefined }), state: rec.state, called: rec.kind === 'salon' ? sell.npcName() : undefined }); } catch (e) { toast(`It could not be exported: ${e.message}`, true); }
  }
  /** Gives a style of yours another number; the coupons and beauty parlours that have it go along. */
  async function changeNumber() {
    const k = rec.kind, was = rec.id, what = NAMES[k].toLowerCase(), kept = rec.state.draft || rec.state.live, to = h('input', { type: 'number', min: 1, required: true }), note = h('p', { class: 'error', role: 'alert' }), go = h('button', { class: 'primary', type: 'submit' }, 'Change it');
    api(`/free/${k}`).then((r) => { if (!to.value) to.value = r.id; }, () => {});
    const done = await dialog(`Another number for ${what} ${was}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = ''; go.disabled = true;
      try {
        const n = Number(to.value);
        if (!isOwn(k, n)) throw new Error(NUMBERS[k]);
        const there = await api(`/c/${k}/${n}/state`);
        if (n === was || there.assets || there.draft || there.live) throw new Error(`${n} is there already. Pick a free number.`);
        if (!kept) close({ id: n }); else { if (changed && !(await save())) throw new Error('It could not be saved first.'); close(await api(`/c/${k}/${was}/number`, { method: 'POST', body: { to: n } })); }
      } catch (err) { note.textContent = err.message; } finally { go.disabled = false; }
    } }, h('label', null, 'New number', to), h('p', { class: 'muted' }, `${NUMBERS[k]} Coupons and beauty parlours that have it name the new one.`),
    rec.state.live ? h('p', { class: 'muted' }, `It is published: players who wear ${was} already keep that number, and are drawn with the game’s first one in its place.`) : null, note, h('div', { class: 'dialog-foot' }, go)));
    if (!done) return;
    if (!done.state) { rec.id = done.id; touch(); drawHead(); return; }
    changed = false; await open(k, done.id);
    for (const l of done.links) savedElsewhere(l.kind, l.id);
    toast(`Its number is ${done.id} now.${done.links.length ? ` ${done.links.length} other${done.links.length === 1 ? '' : 's'} of yours name${done.links.length === 1 ? 's' : ''} it too.` : ''}`);
  }
  async function unpublish() {
    if (!isStyle(rec.kind)) {
      if (!await ask(rec.kind === 'salon' ? 'Stop offering this here? The NPC does what it did before.' : gameName(rec.kind, rec.id) ? 'Take the change out of the game? The game’s own is shown again.' : 'Take it out of the game? Players who have it can’t use it any more.', 'Unpublish')) return;
      try { rec.state = await api(`/c/${rec.kind}/${rec.id}/live`, { method: 'DELETE' }); if (!rec.state.draft) await save(); drawHead(); lookup(find.value); toast('It is unpublished. Your draft is still here.'); } catch (e) { fail(e); }
      return;
    }
    if (!await ask(theirs() ? 'Take the change out of the game? The game’s own is shown again.' : `Take it out of the game? Characters who have it look plain until it is published again: ${rec.kind === 'skin' ? 'the first skin' : `the first ${rec.kind}`} of the game’s is shown in its place.${await usedBy()}`, 'Unpublish')) return;
    try { rec.state = await api(`/c/${rec.kind}/${rec.id}/live`, { method: 'DELETE' }); if (!rec.state.draft && !rec.state.pack) { await save(); } drawHead(); lookup(find.value); restartNotice(`${rec.words.name || NAMES[rec.kind]} is unpublished. ${rec.state.pack ? 'It is still here, under Imported: Publish puts it back.' : 'Your draft is still here.'}`); } catch (e) { fail(e); }
  }
  async function discard() {
    if (!await ask(rec.state.draft ? `Throw away your draft? ${rec.state.live ? 'What is published stays, in the list too: use Delete to be rid of all of it.' : 'It is gone then.'}` : rec.state.live ? 'Throw away the changes made since it was opened?' : 'Throw it away? It was never saved.', 'Throw it away', true)) return;
    try {
      const { kind: k, id, state } = rec;
      if (state.draft) await api(`/c/${k}/${id}/draft`, { method: 'DELETE' });
      forgetStyle(k, id); changed = false; rec = null;
      if (state.live || state.pack || state.assets) await open(k, id); else { draw(); lookup(find.value); }
      toast(state.live ? 'Your draft is gone. This is what is published.' : state.pack ? 'Your draft is gone. This is how it was imported.' : state.assets ? 'Your draft is gone. This is the game’s own.' : 'It is gone.');
    } catch (e) { fail(e); }
  }
  /** Rid of it altogether: out of the game, and its draft too. */
  async function remove() {
    const { kind: k, id, state } = rec, name = (k === 'salon' ? sell.npcName() : rec.words?.name) || gameName(k, id) || nameOfKind(rec);
    if (!await ask(`Delete ${name} (${id})? ${state.live ? `It is taken out of the game and your draft goes too.${gameName(k, id) || theirs() ? ' The game’s own is shown again.' : ''}` : 'It is not in the game; what you made is gone then.'} This can’t be undone.${state.live && isStyle(k) && !theirs() ? `\nCharacters who have it get the first ${k === 'skin' ? 'skin' : k} of the game’s in its place.` : ''}${isStyle(k) && !theirs() ? await usedBy() : ''}`, 'Delete it', true)) return;
    try {
      if (state.live) await api(`/c/${k}/${id}/live`, { method: 'DELETE' });
      if ((await api(`/c/${k}/${id}/state`)).draft) await api(`/c/${k}/${id}/draft`, { method: 'DELETE' });
      forgetStyle(k, id); changed = false; rec = null; draw(); lookup(find.value);
      if (state.live) restartNotice(`${name} is deleted.`); else toast(`${name} is deleted.`);
    } catch (e) { fail(e); }
  }
  function openJson() {
    editJson(`The JSON of ${rec.words?.name || gameName(rec.kind, rec.id) || nameOfKind(rec)}`, rec, (values) => { Object.assign(rec, values); if ((rec.kind === 'hair' || rec.kind === 'face') && !rec.tree.own?.colours?.[colour]) colour = rec.tree.own?.base || 0; at = null; touch(); draw(); });
  }

  // ---------------------------------------------------------------- the head
  function drawHead() {
    filesMoved();
    const gif = !rec && !game ? null : onHits() ? sell.hits.gif : stage.gif, pictures = () => picturesWindow(PICS(rec?.kind || game?.kind || kind)).then(() => redraw());
    const own = (name, chip, label, fn) => topBar(head, { name, about: h('span', { class: 'chip' }, chip), gif, first: btn(label, fn, { class: 'primary' }), why: Object.fromEntries(['pictures', 'exportZip', 'json', 'save', 'publish', 'more'].map((k) => [k, `It isn’t yours to change: “${label}” makes one that is`])) });
    if (game?.emote) { own(game.name, 'The game’s own', 'Change it', () => startChange(game.emote)); return; }
    if (game?.kind === 'hits') { own(game.name, 'The game’s own', 'Change them', () => sell.hits.change()); return; }
    if (game) { own(`${game.name || NAMES[game.kind]} (${game.id})`, 'The game’s own', 'Copy into one of my own', copyGame); return; }
    if (!rec) { topBar(head, { open: false }); return; }
    topBar(head, { name: `${(rec.kind === 'salon' ? sell.npcName() : rec.words?.name) || gameName(rec.kind, rec.id) || nameOfKind(rec)}${rec.kind === 'emote' || rec.kind === 'hits' ? '' : ` (${rec.id})`}`,
      about: [h('span', { class: `chip${changed ? ' warn' : ''}` }, changed ? 'Unsaved changes' : rec.state.draft ? 'Draft saved' : 'No changes'), h('span', { class: `chip${inGame() ? ' on' : ''}` }, inGame() ? 'Published' : rec.state.pack ? 'Imported, not in the game yet' : theirs() ? 'The game’s own' : 'Not in the game yet')],
      undo: { can: undo.length, run: () => step(undo, redo) }, redo: { can: redo.length, run: () => step(redo, undo) },
      pictures, exportZip, gif, json: openJson, save, publish,
      more: [rec.state.pack || theirs() ? ['Copy into one of my own', copyGame] : isStyle(rec.kind) ? ['Change number...', changeNumber] : null, ['Unpublish', unpublish, !inGame()], rec.state.pack ? ['Put it back as imported', asImported, asCame(), 'Without your changes'] : null, [rec.state.draft ? 'Throw my draft away' : 'Undo my changes', discard, !rec.state.draft && !changed], rec.state.pack || (theirs() && !rec.state.draft && !rec.state.live) ? null : ['Delete', remove, false, 'Be rid of it: out of the game, and your draft too', 'danger']] });
  }

  // ---------------------------------------------------------------- the panel
  const group2 = (title, ...kids) => h('section', { class: 'pl-group' }, h('h4', null, title), kids);
  const slider = (label, value, lo, hi, fn, unit = '') => { const says = h('output', null, `${value}${unit}`); return h('label', { class: 'pl-slider' }, h('span', null, label), h('input', { type: 'range', min: lo, max: hi, value, oninput: (e) => { says.textContent = `${e.target.value}${unit}`; fn(Number(e.target.value)); sliding(); } }), says); };
  const colourInput = (label, value, fn) => h('label', { class: 'pl-colour' }, h('span', null, label), h('input', { type: 'color', value: value || '#888888', oninput: (e) => { fn(e.target.value); sliding(); } }));
  /** The recipe a colour is made by. */
  const recipe = (p, from) => [h('div', { class: 'tool-row' }, colourInput(from, p.main, (v) => { p.main = v; }), h('span', { 'aria-hidden': 'true' }, '→'), colourInput('becomes', p.to, (v) => { p.to = v; })),
    slider('Shading', p.shade ?? 100, 0, 200, (v) => { p.shade = v; }, '%'),
    h('details', { open: !!(p.hue || p.sat || p.light) }, h('summary', null, 'Fine adjustment'), slider('Turn the colour', p.hue || 0, -180, 180, (v) => { p.hue = v; }, '°'), slider('Stronger or greyer', p.sat || 0, -100, 100, (v) => { p.sat = v; }), slider('Lighter or darker', p.light || 0, -100, 100, (v) => { p.light = v; }))];
  /** The colour most of it is, to start a recipe from. */
  async function mainNow() {
    const list2 = [];
    if (rec.kind === 'face') return rec.tree.own.iris[0] || '#3c3c44';
    for (const part of rec.kind === 'skin' ? [`Character/${styleFile('skin', rec.tree.own.like).slice(10)}/front/head.png`] : ['default/hairOverHead', 'default/hair', 'backDefault/backHair']) { const n = rec.kind === 'skin' ? null : nodeAt(rec.tree, part), c = isCanvas(n) ? await sourceCanvas(n._canvas) : null; if (c) list2.push(dataOf(c).data); }
    if (rec.kind === 'skin') { const t = await fetch(`/assets/${styleFile('skin', rec.tree.own.like, 'head')}.json`).then((r) => r.json()), c = await sourceCanvas(t.front.head._canvas); if (c) list2.push(dataOf(c).data); }
    return mainColour(list2);
  }
  function thumbOf(part, size = 40) {
    const c = h('canvas', { class: 'pl-pic', width: size, height: size });
    ready.then(async () => {
      const n = (rec && (nodeOf(part) || (made && shownNode(part)))) || null, img = n && await sourceCanvas(n._canvas.replace(/^(Character|Item)\//, ''));
      if (!img) return;
      const k = Math.min(size / img.width, size / img.height, 2), g = c.getContext('2d');
      g.imageSmoothingEnabled = false; g.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k);
    });
    return c;
  }
  const nameField = () => h('label', { class: 'pl-name' }, 'Name', h('input', { type: 'text', maxLength: 60, value: rec.words?.name || '', oninput: (e) => { rec.words = { ...rec.words, name: e.target.value }; soon(); } }));
  function colours() {
    const k = rec.kind, o = rec.tree.own, all = coloursOf(rec.tree), free = coloursFor(k).map((c, i) => [i, c[0], c[1]]).concat([[8, 'Another', '#ffffff'], [9, 'Another', '#ffffff']]).filter(([c]) => !o.colours[c] && (k === 'hair' || c < 9)), set = o.colours[colour];
    const pick = (c) => { colour = c; at = null; stage.pick(null); draw(); };
    return group2(k === 'face' ? 'Eye colours' : 'Colours',
      h('p', { class: 'muted' }, k === 'face' ? 'Draw it once; the other eye colours are made from that one.' : 'Draw it once; the other colours are made from that one.'),
      h('div', { class: 'pl-colours' }, all.map(([c, s]) => btn([h('span', { class: 'pl-dot', style: { background: s.paint?.to || coloursFor(k)[c]?.[1] || '#888' } }), s.name || c, c === o.base ? h('small', null, ' drawn') : null], () => pick(c), { class: c === colour ? 'on' : null, 'aria-pressed': c === colour }))),
      free.length ? h('div', { class: 'tool-row' }, h('select', { 'aria-label': 'Add a colour', onchange: async (e) => { const c = Number(e.target.value); if (e.target.value === '') return; try { o.colours[c] = newColour(k, c, await mainNow()); colour = c; touch(); draw(); } catch (err) { fail(err); } } }, h('option', { value: '' }, 'Add a colour...'), free.map(([c, n]) => h('option', { value: c }, n))),
        free.length > 1 ? btn('Add all the usual ones', async () => { const m = await mainNow(); for (const [c] of free) if (c < 8) o.colours[c] = newColour(k, c, m); touch(); }) : null) : null,
      h('div', { class: 'pl-one' }, h('label', { class: 'pl-name' }, 'This colour is called', h('input', { type: 'text', maxLength: 40, value: set.name, oninput: (e) => { set.name = e.target.value; soon(); } })),
        isBase() ? h('p', { class: 'muted' }, 'This is the colour it is drawn in: what you change in its pictures changes in every colour.') : [
          set.game ? h('p', { class: 'muted' }, 'Pictures you didn’t change are the game’s own in this colour.') : null,
          set.paint ? recipe(set.paint, k === 'face' ? 'The eyes’ colour' : 'Its main colour') : btn(set.game ? 'Colour it myself instead' : 'Colour it', async () => { const m = await mainNow(); set.paint = newColour(k, colour, m).paint; set.game = 0; touch(); }),
          Object.keys(set.pics).length ? h('p', { class: 'muted' }, `${Object.keys(set.pics).length} of its pictures ${Object.keys(set.pics).length === 1 ? 'is' : 'are'} its own.`) : h('p', { class: 'muted' }, 'To put something right in this colour only, pick a part and draw on it here.'),
          btn('Take this colour out', () => { delete o.colours[colour]; colour = o.base; touch(); draw(); }, { class: 'quiet' })]));
  }
  /** What can be done with the part picked. */
  function partTools(part, name) {
    const n = nodeOf(part), mine = !!pics()?.[part], pose = /^(default|backDefault)\//.test(part) ? null : part.split('/').slice(0, -1).join('/');
    return h('div', { class: 'picked' }, h('strong', null, name),
      h('div', { class: 'tool-row' }, btn('Draw...', () => drawPart(part), { title: 'Draw and paint it, on the character' }), btn(n ? 'Another picture...' : 'Picture...', () => pickPicture(part)),
        mine ? btn('Back to the coloured one', () => { delete pics()[part]; touch(); }, { title: 'This colour goes by the recipe here again' }) : null),
      isCanvas(n) ? h('div', { class: 'tool-row' }, h('span', { class: 'muted' }, 'Move it: drag it, the arrow keys, or'), ...[['←', -1, 0], ['→', 1, 0], ['↑', 0, -1], ['↓', 0, 1]].map(([l, x, y]) => btn(l, () => { nudge(part, x, y); touch(); }, { 'aria-label': `Move ${l}` }))) : null,
      rec.kind === 'hair' && !pose && isBase() && isCanvas(n) ? btn(`A picture just for this pose and frame`, () => ownPose(part), { title: 'The others keep the one for every pose' }) : null,
      rec.kind === 'hair' && pose ? btn('Back to the one for every pose', () => { const [p, f, key] = part.split('/'), look = p === 'ladder' || p === 'rope' ? 'backDefault' : 'default'; rec.tree[p][f][key] = { _uol: `../../${look}/${key}` }; at = null; touch(); }) : null,
      rec.kind === 'hair' && !pose && isBase() ? btn('Take it out', () => { const [look, key] = part.split('/'); delete rec.tree[look][key]; for (const [, s] of coloursOf(rec.tree)) delete s.pics[part]; at = null; stage.pick(null); touch(); }, { class: 'quiet' }) : null);
  }
  /** Gives the pose and frame on the stage a picture of its own for a part. */
  function ownPose(part) {
    const [look, key] = part.split('/'), pose = stage.action, back = pose === 'ladder' || pose === 'rope';
    if (back !== (look === 'backDefault')) { toast('This part isn’t seen in this pose. Pick the pose above the character first.'); return; }
    const parts = Object.keys(rec.tree[look]).filter((k) => isCanvas(rec.tree[look][k]) || k === 'hairShade'), { frame } = stage, count = Math.max(frame + 1, numbered(rec.tree[pose]).length || 1, 5);
    const made2 = rec.tree[pose] ||= Object.fromEntries(Array.from({ length: count }, (_, f) => [f, Object.fromEntries(parts.map((p) => [p, { _uol: `../../${look}/${p}` }]))]));
    (made2[frame] ||= {})[key] = structuredClone(rec.tree[look][key]);
    at = `${pose}/${frame}/${key}`; stage.pick(at); touch();
    toast('This frame has its own now. Draw on it, move it or take another picture.');
  }
  let open3 = false;
  function hairPanel() {
    const t = rec.tree, row = (look, key) => { const part = `${look}/${key}`, p = HAIR_PARTS[key] || { name: key, says: '' }, there = isCanvas(t[look]?.[key]); return there ? btn([thumbOf(part), h('span', null, p.name, h('small', { class: 'muted' }, p.says))], () => { at = part; stage.pick(part); if (p.back !== (stage.action === 'ladder' || stage.action === 'rope')) stage.setPose(p.back ? 'ladder' : 'stand1'); panel(); }, { class: at === part ? 'on' : null }) : null; };
    const missing = Object.entries(HAIR_PARTS).filter(([k, p]) => !isCanvas(t[p.back ? 'backDefault' : 'default']?.[k])), extra = [];
    for (const pose of Object.keys(t)) if (!['info', 'default', 'backDefault', 'own'].includes(pose)) for (const f of numbered(t[pose])) for (const [k, n] of Object.entries(t[pose][f])) if (isCanvas(n)) extra.push(`${pose}/${f}/${k}`);
    return [group2('Its parts', h('div', { class: 'part-list' }, ['default', 'backDefault'].flatMap((look) => Object.keys(HAIR_PARTS).filter((k) => !!HAIR_PARTS[k].back === (look === 'backDefault')).map((k) => row(look, k)))),
      isBase() && missing.length ? h('div', { class: 'part-list' }, missing.slice(0, open3 ? 9 : 3).map(([k, p]) => btn([h('span', { class: 'pl-pic pl-none' }, '+'), h('span', null, `Draw: ${p.name}`, h('small', { class: 'muted' }, p.says))], () => drawPart(`${p.back ? 'backDefault' : 'default'}/${k}`))), missing.length > 3 && !open3 ? btn('More parts...', () => { open3 = true; panel(); }, { class: 'quiet' }) : null) : null,
      isBase() && missing.length ? h('select', { 'aria-label': 'Add a part', onchange: (e) => { const k = e.target.value; if (k) { pickPicture(`${HAIR_PARTS[k].back ? 'backDefault' : 'default'}/${k}`); e.target.value = ''; } } }, h('option', { value: '' }, 'Add a part from a picture...'), missing.map(([k, p]) => h('option', { value: k }, p.name))) : null,
      at && isCanvas(nodeAt(t, at)) ? partTools(at, partName(at)) : h('p', { class: 'muted' }, 'Click a part here or on the character to move it, draw on it or give it another picture.')),
    extra.length ? h('details', null, h('summary', null, `${extra.length} pictures just for some poses`), h('div', { class: 'part-list' }, extra.slice(0, 80).map((p) => btn([thumbOf(p), h('span', null, partName(p))], () => { at = p; stage.setPose(p.split('/')[0]); stage.pick(p); panel(); }, { class: at === p ? 'on' : null })))) : null, onion()];
  }
  const partName = (p) => { const s = p.split('/'), key = s.pop(), n = HAIR_PARTS[key]?.name || key; return /^(default|backDefault)$/.test(s[0]) ? n : `${n}, ${s[0]} frame ${Number(s[1]) + 1}`; };
  /** One of the game's hairs or faces, picked. */
  const pickGame = (k) => dialog('Which one?', (close) => { const rows = h('div', { class: 'pl-pick' }), go = settled(async (q) => { const l = await api(`/player/game/${k}?q=${encodeURIComponent(q)}`).catch(() => []); fill(rows, l.map((r) => btn([styleThumb(k, r.colours[0]), h('span', null, r.name)], () => close(r.colours[0])))); }); go(''); return [h('input', { type: 'search', placeholder: 'Number or name', oninput: (e) => go(e.target.value) }), rows]; }, { wide: true });
  let through = 0;
  /** Another one seen through this one, to place the parts by. */
  function onion() {
    const k = rec.kind, set = (n) => { through = n; stage.under(n ? { [k]: n } : null, (node) => String(node._canvas).startsWith(`Character/${k === 'hair' ? 'Hair' : 'Face'}/`)); };
    const says = btn(through ? 'Another...' : 'See one of the game’s through it...', async () => {
      const n = await pickGame(k);
      if (n) { set(n); panel(); }
    }, { title: 'It shows through, to place your parts by' });
    return h('div', { class: 'tool-row' }, says, through ? btn('No more', () => { set(0); panel(); }) : null);
  }
  function facePanel() {
    const t = rec.tree, mine = own.expressions.map((x) => [ownEmote(x.id), x.name || `Expression ${x.id}`, 'yours']), rows = [...Object.entries(FACE_FIRST).map(([k, v]) => [k, ...v]), ...Object.entries(EMOTES).map(([k, v]) => [k, ...v]), ...mine];
    const has = (k) => (k === 'default' ? isCanvas(t.default?.face) : numbered(t[k]).length || isCanvas(t[k]?.face)), go = (k, f = 0) => { group = k; at = has(k) ? (k === 'default' ? 'default/face' : `${k}/${f}/face`) : null; stage.setExpr(k === 'default' ? '' : k, f); stage.hold(null); stage.pick(at); panel(); };
    const now = rows.find((r) => r[0] === group) || rows[0], frames = group === 'default' ? [] : numbered(t[group]);
    const eyes = group2('Its eyes', h('p', { class: 'muted' }, rec.tree.own.iris.length ? 'These are the colours of its eyes: only they change with the eye colour. Click one to leave it out.' : 'Say which of its colours are the eyes’: only they change with the eye colour.'), h('div', { class: 'px-swatches' }, rec.tree.own.iris.map((c) => btn('', () => { rec.tree.own.iris = rec.tree.own.iris.filter((x) => x !== c); touch(); }, { class: 'px-swatch', style: { background: c }, title: `Leave ${c} out`, 'aria-label': `Leave ${c} out` }))), btn('Add colours of the face...', addEyes));
    return [group2('Expressions', h('div', { class: 'pl-emotes' }, rows.map(([k, n, how]) => btn([n, h('small', null, has(k) ? how : 'as plain')], () => go(k), { class: [k === group ? 'on' : '', has(k) ? '' : 'none'].join(' ').trim() || null, title: how, 'aria-pressed': k === group }))),
      h('div', { class: 'picked' }, h('strong', null, now[1]), group === 'default' ? (has('default') ? partTools('default/face', 'Its picture') : h('div', { class: 'tool-row' }, btn('Draw...', () => drawPart('default/face'), { class: 'primary' }), btn('Picture...', () => pickPicture('default/face'))))
        : !has(group) ? [h('p', { class: 'muted' }, String(group).startsWith('own') ? 'It shows what the item brings. You can draw it for this face alone.' : 'It has no pictures for this: the plain face is shown.'), isBase() ? h('div', { class: 'tool-row' }, btn('Draw...', () => drawPart(`${group}/0/face`), { class: 'primary', title: 'It starts as a copy of the plain face' }), isCanvas(t.default?.face) ? btn('Start from the plain face', () => { t[group] = { 0: { face: structuredClone(t.default.face), delay: group === 'blink' ? 60 : 1500 } }; touch(); go(group); }) : null, btn('Picture...', async () => { await pickPicture(`${group}/0/face`); if (t[group]?.[0]) { t[group][0].delay ??= 500; touch(); go(group); } })) : null]
        : [h('div', { class: 'frame-strip' }, frames.map((f) => btn(Number(f) + 1, () => { go(group, Number(f)); stage.hold(Number(f)); }, { class: at === `${group}/${f}/face` ? 'on' : null, title: 'Hold this frame' })), btn('▶', () => go(group), { title: 'Play it' })), frameTools(frames, { g: t[group], prefix: `${group}/`, put: (v) => { t[group] = v; } })]),
    ), eyes, onion()];
  }
  /** What can be done with the frame picked; `f`: the frames ({ g, prefix, put(tree) }), a face's group or an expression's own. */
  function frameTools(frames, { g, prefix, put: keepAs, say: name = 'Frame', timesOnly = false }) {
    const f = at?.startsWith(prefix) ? at.slice(prefix.length).split('/')[0] : null;
    if (f === null || !g[f]) return null;
    const hold = () => { if (at) { const n = Number(at.slice(prefix.length).split('/')[0]); stage.setExpr(stage.expr, n); stage.hold(n); } };
    const put2 = (listNow, sel) => {
      const keep = Object.fromEntries(Object.entries(g).filter(([k]) => !/^\d+$/.test(k))), to = new Map(listNow.map(([was], i) => [was, i]));
      keepAs({ ...Object.fromEntries(listNow.map(([, v], i) => [i, v])), ...keep });
      if (rec.kind === 'face') for (const [, s] of coloursOf(rec.tree)) { const out = {}; for (const [k, v] of Object.entries(s.pics)) { const m = k.match(/^(.+)\/(\d+)\/face$/); if (!m || `${m[1]}/` !== prefix) out[k] = v; else if (to.has(m[2])) out[`${prefix}${to.get(m[2])}/face`] = v; } s.pics = out; }
      at = listNow.length ? `${prefix}${Math.min(sel, listNow.length - 1)}/face` : null; stage.pick(at); touch(); ready.then(hold);
    };
    const all = frames.map((k) => [k, g[k]]), i = frames.indexOf(f), swap = (by) => { const l = all.slice(); [l[i], l[i + by]] = [l[i + by], l[i]]; put2(l, i + by); };
    const time = h('label', { class: 'field' }, 'Shown for (ms)', h('input', { type: 'number', min: 10, max: 60000, value: Number(g[f].delay) || 500, onchange: (e) => { g[f].delay = Math.min(60000, Math.max(10, Math.round(Number(e.target.value)) || 500)); touch(); } }));
    if (timesOnly) return time;
    return [time,
      partTools(at, `${name} ${i + 1} of ${frames.length}`),
      isBase() ? h('div', { class: 'tool-row' }, btn('Add a frame like it', () => { const l = all.slice(); l.splice(i + 1, 0, ['new', structuredClone(g[f])]); put2(l, i + 1); }), btn('Earlier', () => swap(-1), { disabled: i === 0 }), btn('Later', () => swap(1), { disabled: i === frames.length - 1 }), btn('Take it out', () => put2(all.filter((_, j) => j !== i), i), { class: 'quiet' })) : h('p', { class: 'muted' }, 'Frames are added and taken out in the colour it is drawn in.')];
  }
  async function addEyes() {
    const n = nodeAt(rec.tree, at || 'default/face') || rec.tree.default?.face, c = isCanvas(n) ? await sourceCanvas(n._canvas) : null;
    if (!c) { toast('It has no picture yet.'); return; }
    const d = dataOf(c).data, count = new Map();
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const x = `#${((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).padStart(6, '0')}`; count.set(x, (count.get(x) || 0) + 1); }
    const chosen = new Set(rec.tree.own.iris), view = Object.assign(document.createElement('canvas'), { width: c.width * 8, height: c.height * 8, className: 'pl-eyes' }), g = view.getContext('2d');
    const drawEyes = () => { g.imageSmoothingEnabled = false; g.clearRect(0, 0, view.width, view.height); g.drawImage(c, 0, 0, view.width, view.height); for (let i = 0; i < d.length; i += 4) if (d[i + 3] && chosen.has(`#${((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).padStart(6, '0')}`)) { const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); g.strokeStyle = '#ff2d8a'; g.strokeRect(x * 8 + 1, y * 8 + 1, 6, 6); } };
    const sw = h('div', { class: 'px-swatches' }), list2 = () => fill(sw, [...count].sort((a, b) => b[1] - a[1]).slice(0, 48).map(([x]) => btn(chosen.has(x) ? '✓' : '', () => flip(x), { class: 'px-swatch', style: { background: x }, title: x, 'aria-label': x, 'aria-pressed': chosen.has(x) }))), flip = (x) => { if (chosen.has(x)) chosen.delete(x); else chosen.add(x); drawEyes(); list2(); };
    view.addEventListener('click', (e) => { const r = view.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * c.width), y = Math.floor(((e.clientY - r.top) / r.height) * c.height), i = (y * c.width + x) * 4; if (d[i + 3]) flip(`#${((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).padStart(6, '0')}`); });
    drawEyes(); list2();
    if (await dialog('Which colours are its eyes?', (close) => [h('p', { class: 'muted' }, 'Click the coloured part of the eyes in the picture. What is marked changes with the eye colour.'), view, sw, h('div', { class: 'dialog-foot' }, btn('Done', () => close(true), { class: 'primary' }))])) { rec.tree.own.iris = [...chosen].slice(0, 64); touch(); }
  }
  const PIECES = { head: 'The head', ear: 'The ear', body: 'The body', arm: 'The arm', armOverHair: 'The arm, over the hair', lHand: 'The left hand', rHand: 'The right hand', hand: 'The hand', handBelowWeapon: 'The hand under the weapon', armBelowHead: 'The arm, behind the head', armBelowHeadOverMailChest: 'The arm, in front of the clothes', armOverHairBelowWeapon: 'The arm, under the weapon', humanEar: 'The ear', backBody: 'The back', backHead: 'The head from behind' };
  const skinName = (p) => { const s = p.split('/'), key = s.pop(); return `${PIECES[key] || key}${s[0] === 'body' ? `: ${s[1]}, frame ${Number(s[2] || 0) + 1}` : ''}`; };
  function skinPanel() {
    const o = rec.tree.own, mine = Object.keys(o.pics);
    return [group2('Its colour', h('label', { class: 'field' }, 'Made from', h('select', { onchange: async (e) => { o.like = Number(e.target.value); if (o.paint) o.paint.main = await mainNow(); touch(); } }, Object.entries(GAME_SKINS).map(([id, n]) => h('option', { value: id, selected: Number(id) === o.like }, `${n} (the game’s)`)))),
      o.paint ? [recipe(o.paint, 'The skin’s colour'), btn('No colouring', () => { o.paint = null; touch(); }, { class: 'quiet' })] : btn('Give it a colour', async () => { o.paint = { main: await mainNow(), to: '#c98d6b', shade: 100, hue: 0, sat: 0, light: 0 }; touch(); }, { class: 'primary' }),
      h('p', { class: 'muted' }, 'The whole body and the head are coloured, in every pose. All poses, above the character, shows them at once.')),
    group2('A piece of it', at ? partTools(at, skinName(at)) : h('p', { class: 'muted' }, 'Click a piece of the body to draw on it or give it a picture of your own, in that pose and frame.'),
      mine.length ? h('details', null, h('summary', null, `${mine.length} pieces with a picture of their own`), h('div', { class: 'part-list' }, mine.map((p) => btn([thumbOf(p), h('span', null, skinName(p))], () => { at = p; const s = p.split('/'); if (s[0] === 'body') stage.setPose(s[1]); stage.pick(p); panel(); }, { class: at === p ? 'on' : null })))) : null)];
  }
  function gamePanel() {
    if (game.kind === 'hits') return sell.hits.gamePanel();
    if (game.emote) return [h('p', null, `${game.name}: ${game.emote.how}. This is how the game has it, on the face the character wears.`), h('p', { class: 'muted' }, 'Every face of the game has its own pictures for it. Change it, then say who shows it: every face, only some, or every face with its own pictures and other times.'), btn('Change it', () => startChange(game.emote), { class: 'primary' }), h('p', { class: 'muted' }, 'It starts from the face the character wears now: put on another below, if you want to start from that.')];
    const { kind: k, colours: l } = game;
    return [h('p', null, 'An imported one has this number too, so this one stays as it is. Copy it to change it.'), l.length > 1 ? group2(k === 'face' ? 'Its eye colours' : 'Its colours', h('div', { class: 'pl-colours' }, l.map((n) => btn([h('span', { class: 'pl-dot', style: { background: coloursFor(k)[styleOf(k, n).colour]?.[1] || '#888' } }), coloursFor(k)[styleOf(k, n).colour]?.[0] || n], () => { game.id = n; draw(); }, { class: n === game.id ? 'on' : null, 'aria-pressed': n === game.id })))) : null, btn('Copy into one of my own', copyGame, { class: 'primary' })];
  }
  function panel(typing = false) {
    const top = side.scrollTop;
    if (typing && side.contains(document.activeElement)) return;   // (a name being typed, or a slider, is not taken from under the hand)
    if (game) fill(side, gamePanel());
    else if (rec && !isStyle(rec.kind)) fill(side, sell.panel());
    else if (rec) fill(side, nameField(), rec.kind === 'skin' ? null : colours(), rec.kind === 'hair' ? hairPanel() : rec.kind === 'face' ? facePanel() : skinPanel(), sell.whoGets());
    side.scrollTop = top;
    stage.say(!rec || rec.kind === 'salon' || sectionOf(rec) === 'coupon' ? 'Any pose and expression, with or without a hat.' : rec.kind === 'skin' ? 'Click a piece of the body to change it alone.' : rec.kind === 'hair' ? 'Click a part of the hair and drag it. The arrow keys move it a pixel, with Shift five.' : 'Click the face and drag it. The arrow keys move it a pixel.');
  }
  /** What else the character has on, to see yours with. */
  function drawWho() {
    whoFor = forWhom(); whoWas = model.gender;
    const other = ['skin', 'face', 'hair'].filter((k) => k !== (rec?.kind || game?.kind));
    const wear = async (k) => {
      const n = await dialog(`Which ${NAMES[k].toLowerCase()}?`, (close) => { const rows = h('div', { class: 'pl-pick' }), go = settled(async (q) => { const [l, m] = await Promise.all([api(`/player/game/${k}?q=${encodeURIComponent(q)}`), loadOwn()]).catch(() => [[], own]); fill(rows, [...m[k].map((r) => ({ name: `${r.name} (yours)`, n: inColourNo(k, r.id, r.colours[0]?.[0] || 0) })), ...l.map((r) => ({ name: r.name, n: r.colours[0] }))].map((r) => btn([styleThumb(k, r.n), h('span', null, r.name)], () => close(r.n)))); }); go(''); return [h('input', { type: 'search', placeholder: 'Number or name', oninput: (e) => go(e.target.value) }), rows]; }, { wide: true });
      if (n !== undefined) { model[k] = n; put(); }
    };
    fill(who, h('span', { class: 'muted' }, 'On a character with'), other.map((k) => btn(`${k === 'skin' ? 'this skin' : k === 'face' ? 'this face' : 'this hair'}...`, () => wear(k))), btn('these clothes...', clothes),
      h('select', { 'aria-label': 'Which character', onchange: (e) => { setGender(Number(e.target.value)); put(); } }, h('option', { value: 0, selected: !model.gender, disabled: whoFor === 1 }, 'A man'), h('option', { value: 1, selected: !!model.gender, disabled: whoFor === 0 }, 'A woman')));
  }
  function clothes() {
    dialog('What it wears', (close) => {
      const now = h('div', { class: 'part-list' }), rows = h('div', { class: 'pick-list' });
      const put3 = (id) => { if (Math.floor(id / 10000) === 100) model.hat = id; else { const part = (n) => (Math.floor(n / 10000) === 105 ? [104, 105, 106] : [Math.floor(n / 10000)]); model.clothes = [...model.clothes.filter((n) => !part(id).some((x) => part(n).includes(x))), id]; } drawNow(); put(); };
      const drawNow = () => fill(now, [...model.clothes, model.hat].filter(Boolean).map((id) => btn([h('span'), h('span', null, id), 'Take off'], () => { model.clothes = model.clothes.filter((x) => x !== id); if (model.hat === id) model.hat = 0; drawNow(); put(); })));
      const go = settled(async (q) => { const l = q ? await api(`/c/equip?q=${encodeURIComponent(q)}`).catch(() => []) : []; fill(rows, l.length ? l.map((r) => btn([h('strong', null, r.id), ' ', r.name], () => put3(r.id))) : h('p', { class: 'empty' }, q ? 'Nothing by that number or name.' : 'Type a number or a name: a hat, clothes, a weapon.')); });
      drawNow(); go('');
      return [now, h('input', { type: 'search', placeholder: 'Find an equip', oninput: (e) => go(e.target.value) }), rows, h('div', { class: 'dialog-foot' }, btn('Done', () => close(true), { class: 'primary' }))];
    });
  }
  function draw() {
    drawHead(); drawSide();
    if (!rec && !game) {
      fill(editor, h('div', { class: 'thing-empty' }, h('h2', null, 'Hair, faces and skin colours of your own'), h('p', null, 'Make them here, see them on a character in every pose, then offer them in a beauty parlour or sell them as a coupon in the Cash Shop.'),
        h('ol', { class: 'how' }, h('li', null, h('strong', null, 'Start from one'), h('span', null, 'Draw it right here, copy one of the game’s, or bring in pictures of your own.')), h('li', null, h('strong', null, 'Change it'), h('span', null, 'Draw on it, move its parts, and make every colour from one.')), h('li', null, h('strong', null, 'Publish it'), h('span', null, 'Then say who can get it: a salon, a coupon, or both.'))), btn('New...', newOne, { class: 'primary' })));
      return;
    }
    const left = onHits() ? sell.hits.el : body2;
    if (!left.isConnected || !side.isConnected) fill(editor, left, side);
    if (!onHits()) drawWho(); put(); panel();
  }

  fill(host, h('div', { class: 'things player' }, h('aside', { class: 'thing-side' }, h('div', { class: 'side-buttons' }, makeNew), kinds, whose, h('div', { class: 'pl-find' }, find), list), h('div', { class: 'thing-main' }, head, editor)));
  const inFront = () => host.isConnected && !host.closest('[hidden]');
  const take = () => { const asked = askedToOpen(['hair', 'face', 'skin', 'salon', 'item', 'emote', 'hits'], 'player'); if (asked) { kind = isStyle(asked.kind) ? asked.kind : sectionOf(asked); showGame = 'all'; (asked.kind === 'salon' ? sell.openFor(asked.id) : open(asked.kind, asked.id)).then(() => lookup(find.value)); } };
  window.addEventListener('voyage-open', take);
  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || !rec || !inFront() || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase(), typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/^(range|color)$/.test(e.target.type);
    if (key === 's') { e.preventDefault(); save(); } else if (!typing && key === 'z') { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); } else if (!typing && key === 'y') { e.preventDefault(); step(redo, undo); }
  });
  window.addEventListener('voyage-saved', async (e) => {
    const { kind: k, id } = e.detail;
    if (isStyle(k)) forgetStyle(k, id);
    if (rec?.kind !== k || rec.id !== id) { if (inFront()) lookup(find.value); return; }
    if (changed) { toast(`${rec.words?.name || nameOfKind(rec)} was changed and saved elsewhere. Save yours and that change is lost; throw yours away to get it.`, true); return; }
    try { show(await api(`/c/${k}/${id}`)); lookup(find.value); } catch (err) { fail(err); }
  });
  const sell = playerSell({
    rec: () => rec, own: () => own, loadOwn, touch, sliding, soon, redraw, panel, stage, side, show, open, lookup: () => lookup(find.value), save, leave, btn, group: group2, dialog, frameTools, keepPicture, pickPicture, slider, look: lookHits, looking: () => game?.kind === 'hits', draw: drawPart, drawIcon, openExpression, startChange, pickGame: (k) => pickGame(k), showGame: () => showGame, gameEmote: () => (rec ? emoteOf(rec.kind, rec.id)?.key : game?.emote?.key),
    at: () => at, setAt: (v) => { at = v; stage.pick(v); }, ready: () => ready, live: () => live, changed: () => changed, head: drawHead, kind: (k) => { kind = k; drawSide(); lookup(''); },
  });
  draw(); lookup(''); take();
  return {
    unsaved: () => changed, show() { lookup(find.value); take(); },
    files: () => (rec ? { name: `${nameOfKind(rec)} ${rec.id}`, files: filesOfRecord(rec).map((f) => (rec.state?.pack && f.game?.startsWith('voyage-assets/') ? { ...f, from: 'Imported', game: f.game.replace(/^voyage-assets\/(?:customs\/)?/, 'Voyage-Editor/data/packs/files/') } : f)) } : game ? { name: game.name, files: filesOfRecord({ kind: game.emote?.kind || game.kind, id: game.id, tree: {}, state: { assets: true } }).map((f) => (game.pack && f.game ? { ...f, from: 'Imported', game: f.game.replace(/^voyage-assets\/(?:customs\/)?/, 'Voyage-Editor/data/packs/files/') } : f)) } : null),
  };
}
