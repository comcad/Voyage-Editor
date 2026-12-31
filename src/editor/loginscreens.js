/**
 * What the Login Screens tab has beside a look's tools (looks.js): a background for each step of the login, pictures (that
 * can move) and texts of your own on it, its boards and boxes moved, its music, and what is around it on a wide window.
 * They are kept in LOGIN (uilook.js) and drawn by the client's own code for them (loginart.js).
 *
 * The UI tab puts pictures and texts of yours on a window with the same tools (`host.ui`): there a window goes for a
 * step, and they are kept in COLOURS / places. What else it can do to a window is lookpieces.js's.
 */
import { h, fill, toast, dialog } from './ui.js';
import { COLOURS, LOGIN, LOGIN_STEPS } from './uilook.js';
import { W, H, screenOf, hasSky, hasScenery, drawBehind, drawItem, boxOf, layerOf, moves, viewOf, isIcon, MENUS } from './loginart.js';
import { isGround } from './lookrules.js';
import { askValue, drawIconFor, nameOfValue, sampleOf } from './lookvalues.js';
import { smartSide, READY, valueBar, SAMPLE, drawFigure, doings, menuButton } from './lookbar.js';
import { matesOf, pagesOf, tabOfItem } from './looktabs.js';
import { partsOfColour, withAlpha } from './uiart.js';
import { musicList, importTrack, playButton, trackLength } from './music.js';
import { readGif } from './gif.js';

const WHO = [394, 339];   // where the new character's feet are, as the client has it (login-scene.js)
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), MOST_FRAMES = 60;
const BOXES = { sign: 'The sign, with all that is on it', id: 'ID box', pw: 'Password box', check: 'Remember ID tick', board: 'Name board, with all that is on it', looks: 'Looks board, with all that is on it', name: 'Name box', who: 'The new character' };
const RACE = { normal: 'explorer', knight: 'knight', aran: 'aran' }, FACES = ['Arial', 'Tahoma', 'Georgia', 'Verdana', 'Courier New', 'Impact', 'Comic Sans MS'];
/** The pictures that are a board: moved, everything on it goes along. */
const boardOf = (path) => (/^Map\/Obj\/login\.img\/Title\/signboard\//.test(path) ? 'sign' : /^UI\/Login\.img\/NewChar(Knight|Aran)?\/charName/.test(path) ? 'board' : /^UI\/Login\.img\/NewChar(Knight|Aran)?\/charSet/.test(path) ? 'looks' : null);
const FIXED_BACKS = /^Map\/Back\/login\.img\/back\/(1[1-8]|3[0-3])$/;   // (the rest repeat across the sky)

/** `host`: { rec, theirs, image(url), settled(url), keep, touched, redraw, side, pickPicture, bringFile, keepCanvas(canvas), zoom }. */
export function loginUi(host) {
  const UI = !!host.ui, FILE = UI ? COLOURS : LOGIN, SCREENS = UI ? 'places' : 'screens', partName = (k) => (UI ? 'this window' : LOGIN_STEPS[k].toLowerCase());
  const winKey = (s) => (host.versionOf ? host.versionOf(s) : s.cls);   // (which window's it is in the file: the bar has versions)
  const held = (k) => !!drag && (drag.key === k || !!drag.keys?.has(k));   // (dragged: by itself, or as one of several)
  let sel = null, screen = null, where = 'this', drag = null, running = false;
  const entries = new Map(), t0 = performance.now(), probe = document.createElement('canvas').getContext('2d');
  const data = () => (isObj(host.rec()?.tree[FILE]) ? host.rec().tree[FILE] : {}), file = () => (host.rec().tree[FILE] ??= {});
  /** The screen as it is sized. */
  const told = { ...SAMPLE, value: sampleOf, part: () => 0.62, icon: (ctx, k) => drawIconFor(ctx, k, () => host.redraw()), me: drawFigure, hot: (i) => host.hotOf?.(i), when: (k) => host.isSo?.(k) ?? true };
  const view = () => (UI ? { w: screen?.w || W, h: screen?.h || H, z: host.zoomOf?.() || 1, ox: 0, oy: 0, plain: true, edge: host.edgeOf?.(), part: host.partOf?.(), tab: host.openPage?.() ? 0 : host.openTab?.() ?? 1, page: host.openPage?.() || 0, on: host.menuOn?.(), ...host.classView?.(), live: told } : viewOf(host.theirs() ? null : data()));
  const stepOf = (s) => (UI ? winKey(s) : s.step === 'create' ? RACE[s.id.split('.')[2]] || 'explorer' : s.step);
  const image = (n) => (n?._canvas ? host.image(host.urlOf(n)) : null), now = () => performance.now() - t0;
  /**
   * An item as it can be shown now: one that moves is held on its first picture until all of them have come in (each
   * is asked for here at once), or it would blink at every picture that isn't there yet the first time round.
   */
  function steady(item) {
    const all = Object.keys(item.frames || {}).sort((a, b) => a - b).map((k) => item.frames[k]).filter((f) => f?._canvas);
    if (all.length < 2) return item;
    for (const f of all) image(f);
    return all.every((f) => host.settled(host.urlOf(f))) ? item : { ...item, frames: { 0: all[0] } };
  }
  const merged = (s = screen) => (host.theirs() ? null : UI ? { boxes: {}, pictures: Object.values(data().places?.[winKey(s)]?.pictures || {}) } : screenOf(data().screens, stepOf(s)));
  /** The part of the file changes go to: this step's, every creation's, or every screen's. */
  const keyOf = (w = where) => (UI ? winKey(screen) : w === 'all' ? 'all' : w === 'create' && screen.step === 'create' ? 'create' : stepOf(screen));
  const part = (key = keyOf()) => ((file()[SCREENS] ??= {})[key] ??= {});
  const has = (key = keyOf()) => (isObj(data()[SCREENS]?.[key]) ? data()[SCREENS][key] : {});
  function tidy() {
    const t = host.rec().tree[FILE];
    if (!t) return;
    // (a picture of yours that was taken off is no layer any more)
    const gone = (n, k) => { const m = /^own:(?:([a-z]+):)?(\d+)$/.exec(n); return !!m && !t[SCREENS]?.[m[1] || k]?.pictures?.[m[2]]; };
    for (const [k, s] of Object.entries(t[SCREENS] || {})) { for (const [i, l] of Object.entries(s.layers || {})) if ([l.put, l.over].some((n) => gone(n, k))) delete s.layers[i]; for (const x of ['pictures', 'boxes', 'pieces', 'layers']) if (s[x] && !Object.keys(s[x]).length) delete s[x]; if (!s.back) delete s.fit; if (!Object.keys(s).length && !k.includes('@')) delete t[SCREENS][k]; }   // (a version of the bar can be as the game has it)
    for (const k of [SCREENS, 'around', 'colours']) if (t[k] && !Object.keys(t[k]).length) delete t[k];
    if (!Object.keys(t).length) delete host.rec().tree[FILE];
  }
  const change = (fn) => { const same = alikes(); host.keep(); fn(); alike(same); tidy(); host.touched(); };
  /** What is in one of the bar's menus is the same in every size of the bar: the others of the one picked, and making them like it. */
  const alikes = () => (UI && MENUS.includes(item()?.at) ? twins() : []);
  function alike(others) { const i = others.length ? item() : null; if (i) for (const o of others) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, structuredClone(i)); } }

  /** Marks what a recorded screen's drawings are: the sky, a sign, or on which board and box. */
  function prepare(screens) {
    for (const s of screens) {
      if (UI) { if (s.cls === 'StatusBar') s.deep = 71; s.own = []; s.front = s.ops.length; s.sign = 0; s.ui = s.ops.findIndex((o) => !(o.k === 'i' && isGround(s, o.w, o.h))); if (s.ui < 0) s.ui = s.ops.length; continue; }
      const looks = /\.look$/.test(s.id);
      if (s.id === 'login.char') groupsOf(s);
      let typed = 0;
      for (const o of s.ops) {
        if (o.k === 'i') {
          if (/^Map\/Back\//.test(o.p)) { o.part = 'sky'; if (FIXED_BACKS.test(o.p)) o.o = 1; } else if (/^Map\/Obj\//.test(o.p)) { o.part = 'sign'; o.o = 1; }
          if (s.step === 'title' && (/^UI\/Login\.img\/Title\//.test(o.p) || boardOf(o.p) === 'sign')) o.boxes = ['sign', ...(/\/Title\/check\//.test(o.p) ? ['check'] : [])];
          if (s.step === 'create') { if (/^UI\/Login\.img\/NewChar/.test(o.p)) o.boxes = [looks ? 'looks' : 'board']; }
        } else if (o.k === 't') {
          if (o.t === 'Typed text') { typed++; if (s.step === 'title' && typed < 3) o.boxes = ['sign', typed === 1 ? 'id' : 'pw']; else if (s.step === 'create') o.boxes = ['board', 'name']; } else if (s.step === 'create' && looks && o.x > 200 && !/^Ver\./.test(o.t)) o.boxes = ['looks'];
          if (/^Ver\. /.test(o.t)) o.version = true;
        }
      }
      // where what is in front goes: over everything but a window that is open, and what is typed
      const ver = s.ops.findIndex((o) => o.version), first = s.ops.findIndex((o) => o.k === 't' && o.t === 'Typed text');
      const under = s.id === 'login.pic' ? screens.find((x) => x.id === 'login.viewall')?.ops.length : 0;
      // (the Events scroll and its words are the board's, however near the left edge they come)
      let events = false;
      for (const o of s.ops) { if (o.k === 'i') events = /\/WorldNotice\/BalloonForLoginProcess\//.test(o.p); if (events) o.events = true; }
      s.ops.forEach((o, i) => { o.on = o.part === 'sky' || o.part === 'sign' ? o.part : o.version ? 'version' : /Common\/frame$/.test(o.p || '') || (o.k === 'r' && o.w >= W) ? 'frame' : i > ver && !o.events && (o.k === 'i' ? o.x + o.w : o.x) <= 152 && o.x >= 0 ? 'left' : 'stage'; });
      if (under || s.step === 'title') s.ops.forEach((o, i) => { o.window = i >= (under || ver + 1); });   // (a window that is open: over all else, whatever is moved)
      s.front = under || (s.step === 'title' ? ver + 1 : first < 0 ? s.ops.length : first);
      s.ui = s.ops.findIndex((o) => !o.part && !(o.k === 'r' && o.w >= W)); s.sign = s.ops.findIndex((o) => o.part === 'sign'); if (s.sign < 0) s.sign = s.ui;
      s.own = [...new Set([...s.ops.flatMap((o) => o.boxes || []), ...(s.step === 'create' ? ['who'] : [])])];   // (the character isn't among what was drawn: a shape stands for it)
    }
  }
  /** Which drawings of the character screen are of whom: a place begins with its lamp, and what is told of the one picked is what comes last. */
  function groupsOf(s) {
    let n = 0, on = null;
    for (const o of s.ops) {
      const p = o.k === 'i' ? /^UI\/Login\.img\/CharSelect\/(adventure|knight|aran|page[LR]|scroll)\//.exec(o.p)?.[1] : null;
      if (p && /^page/.test(p)) on = null; else if (p === 'scroll') on = 'info'; else if (p) { on = `player${++n}`; o.lamp = true; } else if (/\/WorldNotice\//.test(o.p || '')) on = null;
      if (on) o.group = on;
    }
  }
  const entry = (key, make) => { if (!entries.has(key)) entries.set(key, { key, ...make }); return entries.get(key); };
  /** What a screen draws, one after the other, with what is yours in its place. */
  function sequence(s) {
    screen = s;
    const m = merged(s), out = [], items = [];
    if (m) for (const key of UI ? [winKey(s)] : ['all', ...(s.step === 'create' ? ['create'] : []), stepOf(s)]) for (const id of Object.keys(has(key).pictures || {}).sort((a, b) => a - b)) { const e = entry(`own:${key}:${id}`, { k: 'own', part: key, id }); e.item = has(key).pictures[id]; if (!MENUS.includes(e.item.at) || view().on?.[e.item.at]) items.push(e); }
    const put = (layer) => out.push(...items.filter((e) => layerOf(e.item) === layer));
    s.ops.forEach((o, i) => {
      if (UI && i === 0) put('sky');
      if (i === s.front) put('front');
      if (i === s.ui) put('back');
      if (!UI && i === s.sign) put('sky');
      if ((o.part === 'sky' && !hasSky(m)) || (o.part === 'sign' && !hasScenery(m)) || (o.version && !host.theirs() && data().version === false)) return;
      out.push(o);
      if (i === 0 && m && (m.back || m.colour)) out.push(entry('behind', { k: 'behind' }));
    });
    if (UI && s.ui >= s.ops.length) put('back');
    if (s.front >= s.ops.length) put('front');
    for (const k of MENUS) put(k);
    for (const name of s.own) if (['id', 'pw', 'check', 'name', 'who'].includes(name)) out.push(entry(`box:${name}`, { k: 'box', name }));
    const alive = !host.theirs() && moves(m);
    if (alive && !running) { running = true; const tick = () => { if (!alive || host.hidden() || !moves(merged())) { running = false; return; } host.redraw(); setTimeout(() => requestAnimationFrame(tick), 40); }; requestAnimationFrame(tick); }
    return out;
  }
  /** How far a drawing of the game's is moved, by the boards and boxes it is on. */
  function shift(o) {
    let x = 0, y = 0;
    if (!o.boxes) return [0, 0];
    const m = merged();
    for (const b of o.boxes) { const v = m?.boxes[b]; if (v) { x += v[0]; y += v[1]; } if (drag?.name === b) { x += drag.dx; y += drag.dy; } }
    return [x, y];
  }
  /** How what is drawn at the login's own 800x600 is put on the screen as it is sized: { x, y, kx, ky }. */
  function putOf(o) {
    const V = view();
    if (o.k === 'own' || o.k === 'behind') return { x: 0, y: 0, kx: 1, ky: 1 };
    if (V.plain) return { x: 0, y: 0, kx: 1, ky: 1 };
    if (o.on === 'sky') { const k = Math.max(V.w / W, V.h / H); return { x: (V.w - W * k) / 2, y: (V.h - H * k) / 2, kx: k, ky: k }; }
    if (o.on === 'frame') return { x: 0, y: 0, kx: V.w / W, ky: V.h / H };
    if (o.on === 'version') return { x: 645 * V.w / W - 645 * V.z, y: 10 * V.h / H - 10 * V.z, kx: V.z, ky: V.z };
    return { x: o.on === 'left' ? 0 : V.ox, y: V.oy, kx: V.z, ky: V.z };
  }
  /** Where one of yours, or a box, is now. */
  function boxAt(e) {
    if (e.k === 'own') { const b = boxOf(probe, e.item, now(), view()); if (b && held(e.key)) { b.x += drag.dx; b.y += drag.dy; } return b; }
    if (e.k !== 'box') return null;
    if (e.name === 'who') { const [dx, dy] = shift({ boxes: ['who'] }); return { x: WHO[0] - 22 + dx, y: WHO[1] - 72 + dy, w: 44, h: 72 }; }
    const some = screen.ops.filter((o) => o.boxes?.includes(e.name)), typed = some.find((o) => o.k === 't');
    if (!some.length) return null;
    const [dx, dy] = shift(some[0]);
    if (typed) return { x: typed.x - 3 + dx, y: typed.y - 2 + dy, w: e.name === 'name' ? 120 : 145, h: 22 };
    const x = Math.min(...some.map((o) => o.x)), y = Math.min(...some.map((o) => o.y));
    return { x: x + dx, y: y + dy, w: Math.max(...some.map((o) => o.x + o.w)) - x, h: Math.max(...some.map((o) => o.y + o.h)) - y };
  }
  function paint(g, e) {
    if (e.k === 'behind') { const m = merged(); if (m) drawBehind(g, m, image, view()); return; }
    if (e.name === 'who') { const b = boxAt(e); g.save(); g.globalAlpha = 0.55; g.fillStyle = '#8fa3b8'; g.beginPath(); g.arc(b.x + 22, b.y + 20, 17, 0, 7); g.roundRect(b.x + 10, b.y + 38, 24, 34, 7); g.fill(); g.restore(); return; }
    if (e.k !== 'own') return;
    const V = view();
    if (sel?.key === e.key && V.live) V.live = { ...V.live, when: null };   // (the one picked shows whatever it waits for)
    drawItem(g, steady(held(e.key) && !e.item.drift ? { ...e.item, x: (e.item.x || 0) + drag.dx, y: (e.item.y || 0) + drag.dy } : e.item), now(), image, V);
  }
  const nameOfItem = (i) => i.name || (i.text ? `“${i.text.split('\n')[0].replace(/\{([a-z][\w.%]*)\}/g, (all, k) => nameOfValue(k)).slice(0, 32)}”` : 'Picture');
  const nameOf = (e) => (e.k === 'own' ? nameOfItem(e.item) : BOXES[e.name]);
  function pick(e) { sel = e && e.k !== 'behind' ? (e.k === 'own' ? { key: e.key, part: e.part, id: e.id } : { key: e.key, name: e.name }) : null; }
  /** One of yours out of the game's order again. */
  const unlayer = () => { const s = has(keyOf('this')), ref = `own:${UI ? '' : `${sel.part}:`}${sel.id}`; for (const [i, l] of Object.entries(s.layers || {})) if (l.put === ref) delete s.layers[i]; };
  const item = () => (sel?.id !== undefined ? has(sel.part).pictures?.[sel.id] : null);
  function moveBy(dx, dy) {
    if (!sel || (!dx && !dy)) return;
    if (sel.name) { shiftBox(sel.name, dx, dy); return; }
    change(() => { const all = has(sel.part).pictures; for (const i of [item(), ...matesOf(all, sel.id).map((k) => all[k])]) { i.x = Math.round((i.x || 0) + dx); i.y = Math.round((i.y || 0) + dy); } });   // (both pictures of a tab)
  }
  function shiftBox(name, dx, dy) { const was = merged()?.boxes[name] || [0, 0]; setBox(name, [was[0] + dx, was[1] + dy]); }
  /** (a creation's boxes are moved on this kind of character's screens; the title's on the title) */
  function setBox(name, to) { const was = merged()?.boxes[name] || [0, 0]; change(() => { const b = (part(stepOf(screen)).boxes ??= {}); if (to[0] || to[1] || has(screen.step === 'create' ? 'create' : 'all').boxes?.[name]) b[name] = to.map(Math.round); else delete b[name]; host.shifted?.(name, to[0] - was[0], to[1] - was[1]); }); }

  // ---------------------------------------------------------------- pictures brought in
  /** A file as frames: every one of a GIF's, or the picture it is. */
  async function framesOf(f) {
    if (f.type === 'image/gif' || /\.gif$/i.test(f.name)) {
      const all = readGif(await f.arrayBuffer());
      if (all.length > 1) {
        if (all.length > MOST_FRAMES) toast(`It has ${all.length} pictures: every ${Math.ceil(all.length / MOST_FRAMES)}th is used, so that the login loads quickly.`);
        const by = Math.ceil(all.length / MOST_FRAMES), out = {};
        let n = 0;
        for (let i = 0; i < all.length; i += by) { const part2 = all.slice(i, i + by); out[n++] = { ...(await host.keepCanvas(part2[0].canvas)), delay: Math.max(20, part2.reduce((s, x) => s + x.delay, 0)) }; }
        return out;
      }
    }
    const v = await host.bringFile(f);
    return v && { 0: v };
  }
  const first = (frames) => frames[0];
  function add(i, key = keyOf()) {
    let id = 0;
    const menu = settle(i);
    change(() => { id = store(i, key, menu); });
    sel = { key: `own:${key}:${id}`, part: key, id: String(id) };
    host.side();
  }
  /** Several at once, each where it says it is: the keys they have now. */
  function addAll(list, key = keyOf()) { const out = []; change(() => { for (const i of list) out.push(`own:${key}:${store(i, key, settle(i))}`); }); return out; }
  /** One that is new, on the page or in the menu that is open: the menu's name, if it is in one. */
  function settle(i) {
    if (view().page && !i.when) { i.when = `page-${view().page}`; if (i.at !== 'sky') i.at = 'front'; }   // (put on the page that is open)
    const on = i.at === 'sky' ? null : view().on, menu = on && Object.keys(on)[0];
    if (menu && i.at === menu) Object.assign(i, host.menuRow());   // (another one like it)
    else if (menu) { i.at = menu; i.x -= on[menu][0]; i.y -= on[menu][1]; }
    return menu;
  }
  function store(i, key, menu) {
    let id = 0;
    // (in a menu of the bar it is there in every size of the bar)
    for (const k of menu ? new Set([key, ...host.sizesOf(key)]) : [key]) { const p = (part(k).pictures ??= {}), n = Math.max(-1, ...Object.keys(p).map(Number)) + 1; p[n] = k === key ? i : structuredClone(i); if (k === key) id = n; }
    return id;
  }
  /** One of yours to copy, with where it is; a tab with both its pictures. */
  function toCopy(key) {
    const m = /^own:(.+):(\d+)$/.exec(key), all = m && has(m[1]).pictures;
    return !all?.[m[2]] ? [] : [m[2], ...matesOf(all, m[2])].map((id) => [all[id], boxOf(probe, all[id], now(), view())]).filter(([, b]) => b).map(([i, b]) => ({ key: `own:${m[1]}:${Object.keys(all).find((n) => all[n] === i)}`, item: structuredClone(i), x: b.x, y: b.y, w: b.w, h: b.h, mine: true }));
  }
  /** Puts pictures behind a screen. One that moves is a picture of its own at the very back, as large as the screen. */
  function setBack(frames, key = keyOf()) {
    const f = first(frames), n = Object.keys(frames).length;
    if (n < 2) { change(() => { const p = part(key); p.back = f; delete p.sky; }); return; }
    const V = view(), k = Math.max(V.w / f._w, V.h / f._h);
    change(() => { const p = part(key); delete p.back; p.sky = false; });
    add({ name: 'Moving background', frames, x: Math.round((V.w - f._w * k) / 2), y: Math.round((V.h - f._h * k) / 2), at: 'sky', ...(k !== 1 ? { size: Math.round(k * 100000) / 1000 } : {}) }, key);
  }
  const addFrames = (frames, x = null, y = null) => { const f = first(frames), V = view(), k = Math.min(1, V.w * 0.8 / f._w, V.h * 0.8 / f._h); add({ frames, x: Math.round((x ?? V.w / 2) - f._w * k / 2), y: Math.round((y ?? V.h / 2) - f._h * k / 2), ...(k < 1 ? { size: Math.max(5, Math.floor(k * 100)) } : {}) }); };
  /** A file dropped on the screen at (x, y), over `piece` (what the game has there). */
  async function dropped(f, x, y, piece, instead) {
    const what = await dialog('What is it for?', (close) => h('div', { class: 'pick-list' }, [['here', UI ? 'A picture on the window, here' : 'A picture on the screen, here'], ...(UI ? [] : [['back', `The background: ${LOGIN_STEPS[keyOf()]}`]]), ...(piece ? [['piece', `In place of: ${piece.name}`]] : [])].map(([v, t]) => btn(t, () => close(v)))));
    if (!what) return;
    if (what === 'piece') { instead(); return; }
    try { const frames = await framesOf(f); if (frames) { if (what === 'back') setBack(frames); else addFrames(frames, x, y); } } catch (e) { toast(`${f.name} could not be used: ${e.message}`, true); }
  }

  // ---------------------------------------------------------------- beside it
  const btn = (text, fn, props = {}) => h('button', { type: 'button', onclick: fn, ...props }, text);
  const fileButton = (text, fn, title = 'A PNG, a JPG, or a GIF that moves') => { const f = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; try { const v = await framesOf(x); if (v) fn(v); } catch (err) { toast(`${x.name} could not be used: ${err.message}`, true); } } }); return [btn(text, () => f.click(), { title }), f]; };
  const picked = async (fn) => { const v = await host.pickPicture(); if (v) fn({ 0: v }); };
  /** A box or a slider that shows as it is moved, and is one step to undo. */
  const live = (write) => { let kept = false, same = []; return { on: (v) => { if (!kept) { same = alikes(); host.keep(); kept = true; } write(v); host.redraw(); }, done: () => { if (!kept) return; kept = false; alike(same); tidy(); host.touched(); } }; };
  function colour(name, value, write, back = null) {
    const p = partsOfColour(value || '#ffffff'), l = live(write), hex = h('input', { type: 'color', value: p.hex, 'aria-label': name, oninput: (e) => l.on(withAlpha(e.target.value, p.a || 1)), onchange: l.done });
    return h('div', { class: 'phone-row' }, h('span', null, name), hex, h('span'), h('span'), back && value ? btn('×', back, { class: 'quiet', title: 'Without it', 'aria-label': `${name}: without it` }) : h('span'));
  }
  function slide(name, value, lo, hi, unit, write) { const out = h('output', null, `${value}${unit}`), l = live(write); return h('div', { class: 'phone-row wide' }, h('span', null, name), h('input', { type: 'range', min: lo, max: hi, value, 'aria-label': name, oninput: (e) => { out.textContent = `${e.target.value}${unit}`; l.on(Number(e.target.value)); }, onchange: l.done }), out, h('span')); }
  const number = (name, value, write, props = {}) => h('label', null, name, h('input', { type: 'number', value, ...props, onchange: (e) => write(Math.trunc(Number(e.target.value)) || 0) }));
  const tick = (name, on, write) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => write(e.target.checked) }), name);
  const choose = (name, value, rows, write) => h('label', { class: 'phone-fit' }, name, h('select', { onchange: (e) => write(e.target.value) }, rows.map(([v, t]) => (Array.isArray(t) ? h('optgroup', { label: v }, t.map(([w, n]) => h('option', { value: w, selected: w === value }, n))) : h('option', { value: v, selected: v === value }, t)))));
  const put = (k, v, plain) => change(() => { const i = item(); if (v === plain || v === undefined) delete i[k]; else i[k] = v; });

  /** What is seldom wanted, folded away on a window (it stays open once it is). */
  let opened = false;
  const fold = (...all) => (UI ? h('details', { class: 'more', open: opened, ontoggle: (e) => { opened = e.target.open; } }, h('summary', null, 'More: over or under, movement, name'), ...all) : all), nameBox = (i) => h('label', { class: 'look-word' }, 'Its name here', h('input', { type: 'text', maxLength: 60, value: i.name || '', onchange: (e) => put('name', e.target.value.trim() || undefined) }));
  /** The one picked: a box of the game's, or a picture or text of yours. */
  function pieceSide() {
    if (!sel) return null;
    if (sel.name) {
      const at = merged()?.boxes[sel.name] || [0, 0];
      return h('section', { class: 'group look-piece' }, h('h3', null, BOXES[sel.name]), h('p', { class: 'muted' }, sel.name === 'who' ? 'Where the new character stands, on the screens for this kind of character.' : 'What is typed goes here. It moves with its board too.'),
        h('div', { class: 'look-move' }, number('Moved right', at[0], (v) => setBox(sel.name, [v, at[1]])), number('down', at[1], (v) => setBox(sel.name, [at[0], v])), h('span', { class: 'muted' }, 'pixels, or drag it')), h('div', { class: 'side-buttons' }, btn('Back to the game’s', () => setBox(sel.name, [0, 0]), { disabled: !at[0] && !at[1] })));
    }
    const i = item();
    if (!i) { sel = null; return null; }
    const n = Object.keys(i.frames || {}).length, drift = i.drift || [0, 0], bob = i.bob || [0, 3];
    const text = live((v) => { item().text = v || ' '; }), again = { ...structuredClone(i), x: (i.x || 0) + 16, y: (i.y || 0) + 16 };
    return h('section', { class: 'group look-piece' }, h('h3', null, nameOfItem(i)), h('p', { class: 'muted' }, `On ${partName(sel.part)}${n > 1 ? `. ${n} pictures, one after the other` : ''}.`),
      i.text !== undefined ? [h('label', { class: 'look-word' }, 'Text', h('textarea', { rows: 3, value: i.text, maxLength: 500, oninput: (e) => text.on(e.target.value), onchange: text.done })), colour('Colour', i.ink || '#ffffff', (c) => { item().ink = c; }), colour('Outline', i.edge, (c) => { item().edge = c; }, () => put('edge')), slide('Letters', i.font || 14, 8, 96, ' px', (v) => { item().font = v; }),
        choose('Font', i.face || 'Arial', FACES.map((f) => [f, f]), (v) => put('face', v, 'Arial')), tick('Bold', !!i.bold, (v) => put('bold', v, false))]
        : i.shows === 'me' || isIcon(i) ? null : h('div', { class: 'phone-pic' }, h('span', null, 'Picture'), h('img', { src: host.urlOf(first(i.frames)), alt: '' }), btn('Use a picture...', () => picked((f) => put('frames', f))), fileButton('From a file...', (f) => put('frames', f)), n < MOST_FRAMES ? btn('Add a frame...', () => picked((f) => put('frames', { ...i.frames, [n]: { ...f[0], delay: 150 } })), { title: 'Shown after the ones it has, over and over' }) : null),
      n > 1 ? slide('Each frame', i.frames[0].delay || 100, 20, 1000, ' ms', (v) => { for (const f of Object.values(item().frames)) f.delay = v; }) : null,
      h('div', { class: 'look-move' }, number('Right', i.x || 0, (v) => put('x', v)), number('down', i.y || 0, (v) => put('y', v)), h('span', { class: 'muted' }, 'pixels, or drag it')),
      slide('Size', Math.round(i.size || 100), 5, 400, '%', (v) => { item().size = v; }), slide('Solid', Math.round((i.see ?? 1) * 100), 0, 100, '%', (v) => { item().see = v / 100; }),
      UI ? smartSide(i, { item, put, change, choose, number, tick, btn, fileButton, picked, putAll, twins, urlOf: (f) => host.urlOf(f), isBar: !!host.edgeOf?.(), pages: pagesOf(has(sel.part).pictures), keepCanvas: host.keepCanvas, keepAt, parts: host.partOf?.() && (host.partNames?.() || true) }) : null,
      fold(MENUS.includes(i.at) ? null : choose('Where it is', layerOf(i), UI ? [['sky', 'Behind the window'], ['back', 'On its background'], ['front', 'In front of everything']] : [['sky', 'Behind the signs'], ['back', 'Behind the buttons'], ['front', 'In front of everything']], (v) => { change(() => { unlayer(); if (v === 'back') delete item().at; else item().at = v; }); }),
      slide('Drifts right', drift[0], -200, 200, '', (v) => { const d = [v, (item().drift || [0, 0])[1]]; if (d[0] || d[1]) item().drift = d; else delete item().drift; }), slide('Drifts down', drift[1], -200, 200, '', (v) => { const d = [(item().drift || [0, 0])[0], v]; if (d[0] || d[1]) item().drift = d; else delete item().drift; }),
      slide('Floats', i.bob ? bob[0] : 0, 0, 60, ' px', (v) => { if (v) item().bob = [v, (item().bob || bob)[1] || 3]; else delete item().bob; }),
      UI && i.text === undefined ? tick('Turned round', !!i.flip, (v) => put('flip', v, false)) : null, UI ? nameBox(i) : null),
      !UI && i.text === undefined ? tick('Turned round', !!i.flip, (v) => put('flip', v, false)) : null,
      UI ? null : h('label', { class: 'look-word' }, 'Opens a page when clicked', h('input', { type: 'url', placeholder: 'https://', value: i.link || '', onchange: (e) => { const v = e.target.value.trim(); if (v && !/^https?:\/\/[^\s"<>]{3,300}$/.test(v)) { toast('It has to begin with https:// or http://', true); return; } put('link', v || undefined); } })),
      UI ? null : nameBox(i),
      h('div', { class: 'side-buttons' }, MENUS.includes(i.at) && i.does && i.over ? btn('Change its words...', () => menuRow(i)) : null, btn('Copy', () => add(MENUS.includes(i.at) ? { ...again, x: i.x } : again, sel.part), { title: 'Another one like it' }), btn('Delete', remove, { class: 'danger', title: 'The Delete key does this too' })));
  }
  const likeness = (i) => JSON.stringify([i?.name, i?.does, i?.text, Object.values(i?.frames || {})[0]?._canvas]);
  /** Deletes the one picked; on the bar the same one from its other sizes too (it would still be there on another screen). */
  /** On the bar: the one picked as it is in its other sizes. */
  const twins = () => (item() ? twinsOf(sel.part, sel.id) : []);
  function twinsOf(on, id) {
    const me = likeness(has(on).pictures?.[id]);
    return (host.sizesOf?.(on) || []).filter((k) => k !== on).map((k) => { const all = data()[SCREENS]?.[k]?.pictures || {}; return likeness(all[id]) === me ? all[id] : Object.values(all).find((x) => likeness(x) === me); }).filter(Boolean);
  }
  /** What it does rather than where it is: said for every size of the bar. */
  const putAll = (k, v) => change(() => { for (const i of [item(), ...twins()]) if (v === undefined) delete i[k]; else i[k] = structuredClone(v); });
  /** Several of yours moved (looks.js, Select): in a menu of the bar, in every size of the bar. */
  function shiftMany(keys, dx, dy) {
    const all = keys.map((k) => /^own:(.+):(\d+)$/.exec(k)).filter(Boolean).map(([, on, id]) => [has(on).pictures?.[id], on, id]).filter(([i]) => i);
    const each = new Set(all.flatMap(([i, on, id]) => [i, ...(MENUS.includes(i.at) ? twinsOf(on, id) : [])]));
    for (const i of each) { i.x = Math.round((i.x || 0) + dx); i.y = Math.round((i.y || 0) + dy); }
  }
  function remove() {
    if (!item()) return;
    const s = sel;
    sel = null;
    change(() => drop(s));
  }
  /** Deletes one of yours: { part, id }. */
  function drop(s) {
    const me = likeness(has(s.part).pictures?.[s.id]);
    if (!has(s.part).pictures?.[s.id]) return;
    const was = has(s.part).pictures[s.id], tab = tabOfItem(was);
    if (tab && was.jobs) { host.dropTab?.(was.jobs[0]); return; }
    // (a tab goes with both its pictures, and with a page of yours what is on it)
    if (tab) for (const k of new Set([s.part, ...(host.sizesOf?.(s.part) || [])])) { const all = data()[SCREENS]?.[k]?.pictures || {}, id = k === s.part ? s.id : Object.keys(all).find((n) => likeness(all[n]) === me); if (id === undefined) continue; const says = (n) => (all[n].name || '').replace(/, open$/, ''), named = says(id); for (const m of Object.keys(all)) if (m !== String(id) && tabOfItem(all[m]) === tab && (matesOf(all, id).includes(m) || (all[m].part || '') !== (all[id].part || '') && says(m) === named)) delete all[m];   // (on the window's other shapes too)
      if (/^page-[1-9]$/.test(tab) && !Object.keys(all).some((n) => n !== String(id) && tabOfItem(all[n]) === tab)) for (const n of Object.keys(all)) if (n !== String(id) && all[n].when === tab) delete all[n]; }
    delete part(s.part).pictures[s.id];
    for (const k of host.sizesOf?.(s.part) || []) { const all = data()[SCREENS]?.[k]?.pictures || {}, id = k === s.part ? null : likeness(all[s.id]) === me ? s.id : Object.keys(all).find((n) => likeness(all[n]) === me); if (id !== null && id !== undefined) delete all[id]; }
    host.menuGap?.(was);
  }
  /** One of yours kept at another edge of the screen: it stays where it is on this one. */
  function keepAt(v) {
    const i = item(), was = boxOf(probe, i, 0, view()), to = { ...i, hold: v || undefined };
    change(() => { if (v) i.hold = v; else delete i.hold; if (v === 'across') { i.x = 0; return; } const is = boxOf(probe, { ...to, x: i.x || 0 }, 0, view()); if (was && is && to.hold !== 'across') { i.x = Math.round((i.x || 0) + was.x - is.x); i.y = Math.round((i.y || 0) + was.y - is.y); } });
  }
  async function addReady(k, at = null) { const i = await READY[k][1](host.keepCanvas), V = view(), f = i.frames?.[0]; add({ at: 'front', ...i, x: Math.round((at?.[0] ?? V.w / 2) - (f?._w || 0) / 2), y: Math.round(at ? at[1] - (f?._h || 14) / 2 : screen.deep ? V.h - 40 : V.h / 3) }); }
  /** Something of the game's put on: as text, a bar that fills, or its picture. */
  async function addValue(at = null) {
    const r = await askValue();
    if (!r) return;
    const V = view(), i = r.kind === 'icon' ? { name: r.name, shows: `icon:${r.key}` } : r.kind === 'bar' ? await valueBar(r.key, r.name, host.keepCanvas) : { name: r.name, text: `{${r.key}}`, font: 12, ink: '#ffffff', edge: '#000000' }, f = i.frames?.[0], w = f?._w || 32, hh = f?._h || (r.kind === 'icon' ? 32 : 14);
    add({ at: 'front', ...i, x: Math.round((at?.[0] ?? V.w / 2) - w / 2), y: Math.round(at ? at[1] - hh / 2 : screen.deep ? V.h - 40 : V.h / 3) });
  }
  const addText = (at = null) => { const V = view(); add({ text: 'Text', x: Math.round((at?.[0] ?? V.w / 2) - 16), y: Math.round(at ? at[1] - 7 : screen.deep ? V.h - 40 : V.h / 3), font: 14, bold: true, edge: '#000000', at: 'front' }); };
  /** Everything there is to add, for a list of buttons: [what it is, what it is for, fn]; `at`: the middle of what it is put on. */
  const openMenu = () => Object.keys((UI && view().on) || {})[0] || null;
  /** Asks what a button for the bar's menu says and opens, and makes it look like those that are there. `i`: one to say something else. */
  async function menuRow(i = null) {
    const says = h('input', { type: 'text', maxLength: 20, value: i?.name || '', placeholder: 'World Map' }), opens = h('select', null, doings(true).filter(([d]) => d !== 'menu').map(([d, name]) => h('option', { value: d, selected: d === (i?.does || 'worldmap') }, name)));
    const ok = await dialog(i ? 'The words on this button' : 'A button for this menu', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(true); } }, h('label', { class: 'look-word' }, 'What it says', says), h('label', { class: 'look-word' }, 'A click opens', opens), h('div', { class: 'side-buttons' }, h('button', { type: 'submit', class: 'primary' }, i ? 'Change it' : 'Add it'))));
    if (!ok) return;
    const words = says.value.trim() || opens.selectedOptions[0].textContent, menu = i?.at || openMenu(), of = {};
    try { for (const state of ['normal', 'mouseOver', 'pressed']) of[state] = { 0: await host.keepCanvas(menuButton(await host.pixels(`UI/UIWindow.img/${menu === 'menu' ? 'GameMenu/BtQuit' : 'ShortCut/BtItem'}/${state}/0`), words)) }; } catch (e) { toast(`The button could not be made: ${e.message}`, true); return; }
    const has = { name: words, does: opens.value, frames: of.normal, over: of.mouseOver, down: of.pressed };
    if (i) change(() => Object.assign(item(), has)); else add({ ...has, ...host.menuRow(), at: menu });
  }
  const addList = (at = null) => [...(UI ? [['Something from the game', 'Any stat, item, skill, quest, pet, party member...: as text, a bar that fills or its picture', () => addValue(at)]] : []), ...(host.canTab?.() ? [['A tab', 'It turns to a page of your own, to one of the window’s tabs or to some of the chat', () => host.addTab()]] : []), ...(openMenu() ? [['A button for this menu', 'It looks like the ones that are there: you say what is on it and what it opens', () => menuRow()]] : []), ['A picture of mine', 'From Pictures, or drawn there', () => picked((f) => addFrames(f, at?.[0], at?.[1]))], ['A picture from a file', 'PNG, JPG, or a GIF that moves', () => { const f = h('input', { type: 'file', accept: 'image/*', onchange: async () => { const x = f.files[0]; if (!x) return; try { const v = await framesOf(x); if (v) addFrames(v, at?.[0], at?.[1]); } catch (e) { toast(`${x.name} could not be used: ${e.message}`, true); } } }); f.click(); }],
    ['Text', 'Words of your own, in any size and colour', () => addText(at)], ...(UI ? Object.entries(READY).filter(([k]) => k !== 'button' || !openMenu()).map(([k, [name, , about]]) => [name, about || '', () => addReady(k, at)]) : [])];
  /** Pictures and texts of your own, on a window. */
  function addSide() {
    const s = has(), mine = Object.keys(s.pictures || {}).sort((a, b) => b - a), V = view();
    return [h('div', { class: 'side-buttons' }, btn('Add a picture...', () => picked((f) => addFrames(f))), fileButton('Add from a file...', (f) => addFrames(f)), btn('Add text', () => add({ text: 'Text', x: Math.round(V.w / 2 - 16), y: Math.round(screen.deep ? V.h - 40 : V.h / 3), font: 14, bold: true, edge: '#000000', at: 'front' })),
      h('select', { 'aria-label': 'Add something that works', onchange: (e) => { const k = e.target.value; e.target.value = ''; if (k) addReady(k); } }, [['', 'Add something that works...'], ...Object.entries(READY).map(([k, [n]]) => [k, n])].map(([v, n]) => h('option', { value: v }, n)))),
      mine.length ? h('div', { class: 'login-items' }, mine.map((id) => btn(nameOfItem(s.pictures[id]), () => { pick({ k: 'own', key: `own:${keyOf()}:${id}`, part: keyOf(), id }); host.picked(); }))) : null];
  }
  /** The background and what is on it, for the screen open. */
  function screenSide() {
    const three = screen.step === 'create', opts = [['this', three ? LOGIN_STEPS[stepOf(screen)].replace(' creation', '') : 'This screen'], ...(three ? [['create', 'All creations']] : []), ['all', 'Every screen']];
    if (!opts.some(([v]) => v === where)) where = 'this';
    const s = has(), set = (k, v) => change(() => { if (v === undefined) delete part()[k]; else part()[k] = v; }), mine = Object.keys(s.pictures || {}).sort((a, b) => b - a);
    return h('section', { class: 'group' }, h('h3', null, 'Background and pictures'), h('div', { class: 'segmented', role: 'group', 'aria-label': 'For which screens' }, opts.map(([v, t]) => btn(t, () => { where = v; host.side(); }, { class: v === where ? 'on' : null, 'aria-pressed': v === where }))),
      h('div', { class: 'phone-pic' }, h('span', null, `Background (${view().w} by ${view().h} fits as it is)`), s.back ? h('img', { src: host.urlOf(s.back), alt: '' }) : null, btn('Use a picture...', () => picked(setBack)), fileButton('From a file...', setBack), s.back ? btn('×', () => change(() => { delete part().back; }), { class: 'quiet', title: 'Take it off', 'aria-label': 'Background: take it off' }) : null),
      s.back ? choose('How it fills the screen', s.fit || 'cover', [['cover', 'Fills it, cut at the edges'], ['stretch', 'Stretched to it'], ['whole', 'All of it, in the middle'], ['tile', 'Repeated']], (v) => set('fit', v === 'cover' ? undefined : v)) : null,
      colour('One colour', s.colour, (c) => { part().colour = c; }, () => set('colour')),
      tick('Show the game’s sky', hasSky(merged()), (v) => change(() => { const p = part(); if (v) { delete p.sky; delete p.back; delete p.colour; } else p.sky = false; })), tick('Show the game’s logo, signs and scenery', hasScenery(merged()), (v) => set('scenery', v ? undefined : false)),
      h('div', { class: 'side-buttons' }, btn('Add a picture...', () => picked((f) => addFrames(f))), fileButton('Add from a file...', (f) => addFrames(f)), btn('Add text', () => add({ text: 'Welcome!', x: Math.round(view().w / 2 - 80), y: Math.round(view().h / 10), font: 28, bold: true, edge: '#000000', at: 'front' }))),
      mine.length ? h('div', { class: 'login-items' }, mine.map((id) => btn(nameOfItem(s.pictures[id]), () => { pick({ k: 'own', key: `own:${keyOf()}:${id}`, part: keyOf(), id }); host.picked(); }, { class: sel?.key === `own:${keyOf()}:${id}` ? 'on' : null }))) : null);
  }
  /**
   * Another size for the screen. The game's signs and buttons grow with it until told otherwise, and what is yours keeps
   * its place beside them.
   */
  function resize(w, h, z = Math.max(50, Math.min(500, Math.floor(Math.min(w / W, h / H) * 100)))) {
    change(() => {
      const f = file(), was = viewOf(f), k = z / 100 / was.z;
      if (w === W && h === H) delete f.size; else f.size = [w, h];
      if (z === 100) delete f.zoom; else f.zoom = z;
      for (const s of Object.values(f.screens || {})) for (const i of Object.values(s.pictures || {})) {
        const all = i.name === 'Moving background' && i.frames?.[0], kk = all ? Math.max(w / all._w, h / all._h) : k;
        i.x = Math.round(all ? (w - all._w * kk) / 2 : w / 2 + ((i.x || 0) - was.w / 2) * k); i.y = Math.round(all ? (h - all._h * kk) / 2 : h / 2 + ((i.y || 0) - was.h / 2) * k);
        const size = Math.max(5, Math.min(1000, Math.round((all ? kk * 100 : (i.size || 100) * k) * 1000) / 1000));
        if (size === 100) delete i.size; else i.size = size;
      }
    });
    host.resized();
  }
  const SIZES = [[800, 600, 'the game’s'], [1024, 768], [1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]];
  function sizeSide() {
    const V = viewOf(data()), known = SIZES.some(([w, h]) => w === V.w && h === V.h), num = (value, name) => h('input', { type: 'number', min: 480, max: 3840, value, 'aria-label': name }), w = num(V.w, 'Across'), t = num(V.h, 'Down');
    const own = () => { const [a, b] = [w, t].map((i) => Math.max(480, Math.min(3840, Math.trunc(Number(i.value)) || 0))); resize(a, b); };
    return h('section', { class: 'group' }, h('h3', null, 'Size of the login'), h('select', { 'aria-label': 'Size of the login', onchange: (e) => { if (e.target.value !== '-') resize(...e.target.value.split('x').map(Number)); } }, SIZES.map(([a, b, name]) => h('option', { value: `${a}x${b}`, selected: a === V.w && b === V.h }, `${a} by ${b}${name ? ` (${name})` : ''}`)), known ? null : h('option', { value: '-', selected: true }, `${V.w} by ${V.h}`)),
      h('div', { class: 'look-move' }, h('label', null, 'Or', w), h('label', null, 'by', t), btn('Use it', own)),
      slide('Signs and buttons', Math.round(V.z * 100), 50, 500, '%', (v) => { if (v === 100) delete file().zoom; else file().zoom = v; }),
      h('p', { class: 'muted' }, 'Everyone sees all of it, made larger or smaller to fit their window. A larger one is sharper, and can be wide; its background and pictures can be that large too.'));
  }
  /** What is one for the whole login: its music, the version, what is around it. */
  function wholeSide() {
    const t = data(), a = t.around || {}, box = h('div', { class: 'music-row' }, h('p', { class: 'muted' }, 'Reading the music...')), setMusic = (v) => change(() => { if (v === null) delete file().music; else file().music = v; });
    musicList().then((m) => {
      const cur = t.music ?? null, known = new Set([...m.tracks.map((x) => `${m.own}/${x.name}`), ...m.sets.flatMap((s) => s.names.map((n) => `${s.set}/${n}`))]);
      const pickIt = h('select', { 'aria-label': 'The login’s music', onchange: () => { play.label(); setMusic(pickIt.value === '-' ? null : pickIt.value); } }, h('option', { value: '-' }, 'The game’s'), h('option', { value: '' }, 'None'), cur && !known.has(cur) ? h('option', { value: cur }, `${cur}  (not found)`) : null,
        m.tracks.length ? h('optgroup', { label: 'Your music' }, m.tracks.map((x) => h('option', { value: `${m.own}/${x.name}` }, `${x.name}${x.ms ? `  (${trackLength(x.ms)})` : ''}`))) : null, m.sets.map((s) => h('optgroup', { label: s.set }, s.names.map((n) => h('option', { value: `${s.set}/${n}` }, n)))));
      pickIt.value = cur === null ? '-' : cur;
      const play = playButton(() => (pickIt.value === '-' ? 'BgmUI/Title' : pickIt.value)), inp = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const name = await importTrack(f); setMusic(`${m.own}/${name}`); toast(`${name} is the login’s music now.`); } catch (err) { toast(`${f.name} was not brought in: ${err.message}.`, true); } } });
      fill(box, pickIt, h('div', { class: 'side-buttons' }, play, btn('Import MP3...', () => inp.click())), inp);
    }, (e) => fill(box, h('p', { class: 'muted' }, `The music could not be listed: ${e.message}`)));
    const around = (k, v) => change(() => { const x = (file().around ??= {}); if (v === undefined) delete x[k]; else x[k] = v; if (!x.picture) delete x.fit; });
    return h('section', { class: 'group' }, h('h3', null, 'All of the login'), h('span', null, 'Music'), box,
      tick('Show the version (Ver. 0.83)', t.version !== false, (v) => change(() => { if (v) delete file().version; else file().version = false; })),
      h('div', { class: 'phone-pic' }, h('span', null, 'Around it, on a window wider or taller than the login'), a.picture ? h('img', { src: host.urlOf(a.picture), alt: '' }) : null, btn('Use a picture...', () => picked((f) => around('picture', f[0]))), fileButton('From a file...', (f) => around('picture', f[0]), 'A PNG or a JPG'), a.picture ? btn('×', () => around('picture'), { class: 'quiet', title: 'Take it off', 'aria-label': 'Around it: take it off' }) : null),
      a.picture ? choose('How it fills the window', a.fit || 'cover', [['cover', 'Fills it, cut at the edges'], ['stretch', 'Stretched to it'], ['whole', 'All of it, in the middle'], ['tile', 'Repeated']], (v) => around('fit', v === 'cover' ? undefined : v)) : null,
      colour('One colour', a.colour, (c) => { (file().around ??= {}).colour = c; }, () => around('colour')));
  }
  /** What is yours, for the list of changes: [{ name, take() }]. */
  function changes() {
    const t = data(), out = [];
    for (const [k, s] of Object.entries(t.screens || {})) {
      const on = LOGIN_STEPS[k];
      if (s.back || s.colour) out.push({ name: `${on}: background`, take() { delete part(k).back; delete part(k).colour; } });
      if (s.sky === false || s.scenery === false) out.push({ name: `${on}: the game’s ${[s.sky === false && 'sky', s.scenery === false && 'signs'].filter(Boolean).join(' and ')} left out`, take() { delete part(k).sky; delete part(k).scenery; } });
      for (const [id, i] of Object.entries(s.pictures || {})) out.push({ name: `${on}: ${nameOfItem(i)}`, take() { delete part(k).pictures[id]; } });
      for (const b of Object.keys(s.boxes || {})) out.push({ name: `${on}: moved: ${BOXES[b]}`, take() { delete part(k).boxes[b]; } });
    }
    if (t.size || t.zoom) out.push({ name: `Size: ${viewOf(t).w} by ${viewOf(t).h}`, take() { delete file().size; delete file().zoom; } });
    for (const [k, name] of [['music', 'Music'], ['version', 'The version is hidden'], ['around', 'Around it']]) if (t[k] !== undefined) out.push({ name, take() { delete file()[k]; } });
    return out.map((x) => ({ name: x.name, take: () => change(x.take) }));
  }
  /** The game's sky on this screen: whether it shows, and whether it can (a background of yours is in its place). */
  const sky = { get on() { return hasSky(merged()); }, get can() { const m = merged(); return !m?.back && !m?.colour; }, set(v) { change(() => { const p = part(stepOf(screen)); if (v) { delete p.sky; if (has('all').sky === false) delete part('all').sky; } else p.sky = false; }); } };
  /** For the Pictures tab: one of yours put on, one put in place of another of yours, and what a picture of yours is called. */
  const itemAt = (key) => { const m = /^own:(.+):(\d+)$/.exec(key || ''); return m ? data()[SCREENS]?.[m[1]]?.pictures?.[m[2]] : null; }, pictureOn = (key) => { const i = itemAt(key); return i?.frames ? nameOfItem(i) : null; };
  const swap = (key, f) => change(() => { itemAt(key).frames = { 0: f }; }), addPicture = (f, x = null, y = null) => { let at = [x, y]; if (x === null && UI) { const V = view(), n = Object.values(has().pictures || {}).filter((i) => Math.abs(i.y - Math.round(V.h / 2 - f._h / 2)) < 90).length; at = [V.w / 2, V.h / 2 + (n % 6) * 14]; } addFrames({ 0: f }, at[0], at[1]); };
  return { pictureOn, swap, addPicture, addAll, toCopy, addList, shiftMany, drop: (key) => { const m = /^own:(.+):(\d+)$/.exec(key); if (m) drop({ part: m[1], id: m[2] }); }, sky, hideItem: (key, id, v) => change(() => { const i = part(key).pictures[id]; if (v) i.hide = true; else delete i.hide; }), data, part, has, stepOf, change, live, colour, slide, choose, tick, btn, number, addSide, sizeSide, putOf, view, at: (s) => { screen = s; }, prepare, sequence, shift, boxAt, paint, nameOf, pick, moveBy, shiftBox, boardOf, pieceSide, screenSide, wholeSide, changes, dropped, remove,
    get sel() { return sel; }, set drag(v) { drag = v; }, get drag() { return drag; },
    changedIn: (s) => ['all', ...(s.step === 'create' ? ['create'] : []), stepOf(s)].some((k) => { const p = data().screens?.[k]; return !!p && Object.keys(p).some((x) => x !== 'boxes' || Object.keys(p.boxes).some((b) => s.own.includes(b))); }),
    boxShift: (name) => merged()?.boxes[name] || [0, 0] };
}
