/**
 * The UI tab's "Try it": the game's own interface in a frame, run by Voyage-Client itself (its page with ?ui: no sign-in,
 * a character made up there), with the look being made on it. Everything in it works as it does for a player. What is said
 * to it and what it answers is at the top of the client's src/app/tryui.js. The Login screens tab's "Try it" is the same with
 * ?ui=login: the login from its title to the characters (src/app/trylogin.js).
 */
import { isSeen, keepDrawn } from './playkept.js';
import { lookPictures } from './api.js';
import { h, fill, dialog } from './ui.js';

const PIC = /^_custom\/ui\/(.+)\.png$/;
/** How large the player's window is taken to be: 0 for the room there is. */
export const SIZES = [['0', 'As large as fits'], ['800x600', '800×600'], ['1024x768', '1024×768'], ['1280x720', '1280×720'], ['1366x768', '1366×768'], ['1920x1080', '1920×1080']];
export const PHONES = [['844x390', 'Phone, 844×390'], ['667x375', 'Small phone, 667×375'], ['1024x768', 'Tablet, 1024×768']];

const named = (v) => v.replace('x', '×'), order = (a, b) => parseInt(a) - parseInt(b) || Number(a.split('x')[1]) - Number(b.split('x')[1]);
let mine = [];   // the sizes that were typed in
/** To choose how large the player's window is: these, those the bar has a version for (`more`), and any other. `phones`: those to choose from in their place. */
export function sizePicker(play, phones = null, more = []) {
  const el = h('select', { 'aria-label': 'The player’s window', title: 'How large the player’s window is', onchange: () => { if (el.value === 'other') ask(); else play.size = el.value; } });
  const draw = () => {
    const known = SIZES.slice(1).map(([v]) => v), all = phones || [SIZES[0], ...[...new Set([...known, ...more, ...mine])].sort(order).map((v) => [v, `${named(v)}${more.includes(v) ? ' (has its own bar)' : ''}`]), ['other', 'Another size...']];
    fill(el, all.map(([v, name]) => h('option', { value: v, selected: v === play.size }, name)));
  };
  async function ask() {
    const now = play.size === '0' ? [innerWidth, innerHeight] : play.size.split('x').map(Number), num = (i, label, lo, hi) => h('label', null, label, h('input', { type: 'number', min: lo, max: hi, value: now[i], required: true, oninput: (e) => { now[i] = Number(e.target.value); } }));
    const ok = await dialog('How large is the player’s window?', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(true); } }, h('p', { class: 'muted' }, 'The part of the browser the game is in, in pixels. In the game it is the Screen Size option, divided by its UI Size.'), h('div', { class: 'look-move' }, num(0, 'Wide', 800, 3840), num(1, 'tall', 400, 2160)), h('div', { class: 'side-buttons' }, h('button', { type: 'submit', class: 'primary' }, 'Use it'))));
    if (ok) { const v = `${Math.round(now[0])}x${Math.round(now[1])}`; if (!mine.includes(v)) mine.push(v); play.size = v; }
    draw();
  }
  draw();
  return el;
}

/** `t`: { address(), art, tree(): the look's tree (or {} for the game's own), picked(m), failed(id), login, step(id) }. */
export function lookPlay(t) {
  const EXTRA = t.login ? 'UI/CustomLogin.img' : 'UI/CustomUI.img', what = t.login ? 'login' : 'interface';
  const note = h('div', { class: 'play-note', role: 'status' }), hold = h('div', { class: 'play-hold' }), el = h('div', { class: 'look-play', hidden: true }, hold, note);
  let frame = null, ready = false, phone = false, size = '0', last = null, open = [], worn = null, pick = false, timer = 0, late = 0, ask = null;
  const kept = new Map();   // pictures as they were fetched, by name
  const post = (m) => frame?.contentWindow?.postMessage(m, '*');
  const say = (text) => { fill(note, text); note.hidden = !text; };
  const print = () => JSON.stringify(t.tree());

  /** The look as the game reads it: the files it changes (and those of the one that is published), and its pictures. */
  async function look(custom = []) {
    const tree = t.tree(), out = {}, names = new Set();
    for (const rel of new Set([...Object.keys(tree), ...custom])) {
      if (!t.login && !rel.startsWith('UI/')) continue;
      if (rel === EXTRA) { if (tree[rel]) out[rel] = tree[rel]; continue; }
      if (!t.art.base.has(rel)) continue;
      out[rel] = tree[rel] ? t.art.merged(rel, tree[rel]) : t.art.base.get(rel);
    }
    (function walk(n) { if (typeof n === 'string') { const m = PIC.exec(n); if (m) names.add(m[1]); } else if (n && typeof n === 'object') for (const v of Object.values(n)) walk(v); })(tree);
    const pictures = {}, ask2 = [];
    for (const n of names) { const f = t.art.fresh.get(n); if (f) pictures[n] = f.blob; else if (kept.has(n)) pictures[n] = kept.get(n); else ask2.push(n); }
    for (const [n, bytes] of await lookPictures(ask2)) { kept.set(n, new Blob([bytes], { type: 'image/png' })); pictures[n] = kept.get(n); }
    return { tree: out, pictures };
  }
  let as = 0, due = false, custom = [], begun = null;   // begun: the login's step it was started at
  addEventListener('message', async (e) => {
    if (!frame || e.source !== frame.contentWindow || !e.data?.ui) return;
    const m = e.data;
    if (m.ui === 'waiting') {
      clearTimeout(late); custom = m.custom || [];
      say('Putting your look on...');
      const p = print();
      try { const l = await look(custom); worn = p; post({ ui: 'look', ...l, open: t.login ? [begun = last] : open }); } catch (err) { say(`The look could not be put on: ${err.message}`); }
    } else if (m.ui === 'ready') { ready = true; restAgain(); say(''); due = true; if (as) post({ ui: 'class', job: as }); if (t.login && last && last !== begun) post({ ui: 'open', id: last }); if (last && !t.login && !open.some(([k]) => k === last)) post({ ui: 'open', id: last }); if (pick) post({ ui: 'pick', on: true }); if (worn !== print()) wear(); }
    else if (m.ui === 'worn') { say(''); if (as && due) post({ ui: 'class', job: as }); due = false; }
    else if (m.ui === 'again') { open = m.open || []; if (t.login) last = open[0]; start(); }
    else if (m.ui === 'step') t.step?.(m.id);
    else if (m.ui === 'opened') { if (!m.ok) { last = null; t.failed(m.id); } }
    else if (m.ui === 'top') { ask?.(m); ask = null; }
    else if (m.ui === 'picked') t.picked(m);
  });
  function start() {
    ready = false; worn = null;
    frame?.remove();
    frame = h('iframe', { class: 'play-frame', title: `The game’s ${what}, working`, src: `${t.address()}/?ui${t.login ? '=login' : phone ? '&phone' : ''}`, allow: 'autoplay' });
    fill(hold, frame);
    fit(); say(`Starting the ${what}...`);
    clearTimeout(late);
    late = setTimeout(() => say(h('span', null, `The game doesn’t answer at ${t.address()}. Is Voyage-Client running and up to date? If players open it at another address, put that in Editor.GameUrl in conf/editor.conf.`)), 15000);
  }
  /** The look changed: what can be is put on the running game, for the rest it starts again with the same windows open. */
  async function wear() {
    if (!ready || el.hidden) return;
    const p = print();
    if (p === worn) return;
    worn = p;
    try { post({ ui: 'look', ...(await look(custom)) }); } catch (err) { say(`The look could not be put on: ${err.message}`); }
  }
  function fit() {
    if (!frame || !isSeen(el)) return;   // (out of sight it keeps its size)
    const [w, hh] = size === '0' ? [0, 0] : size.split('x').map(Number), W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    if (!w) { for (const x of [frame, hold]) Object.assign(x.style, { width: `${W}px`, height: `${H}px`, transform: '' }); return; }
    const k = Math.min(1, W / w, H / hh);
    Object.assign(frame.style, { width: `${w}px`, height: `${hh}px`, transform: k === 1 ? '' : `scale(${k})` });
    Object.assign(hold.style, { width: `${w * k}px`, height: `${hh * k}px` });
  }
  new ResizeObserver(fit).observe(el);
  const restAgain = keepDrawn(el, (on) => { post({ ui: 'rest', on }); if (!on) fit(); });
  return {
    el,
    /** Shows it, starting it the first time; what changed since is put on. */
    show(on, onPhone = false) {
      el.hidden = !on;
      if (!on) return;
      if (onPhone !== phone) { phone = onPhone; size = phone ? PHONES[0][0] : '0'; last = null; open = []; start(); } else if (!frame?.isConnected) start(); else { fit(); wear(); }
    },
    touched() { clearTimeout(timer); timer = setTimeout(wear, 350); },
    /** Starts it again, from the beginning. */
    again() { last = null; open = []; start(); },
    open(id) { last = id; if (ready) post({ ui: 'open', id }); },
    /** The character is of this job from now on. */
    asClass(job) { as = job; due = true; if (ready) post({ ui: 'class', job }); },
    closeAll() { last = null; post({ ui: 'close' }); },
    pick(on) { pick = on; if (ready) post({ ui: 'pick', on }); },
    /** Which window is on top in it now (as `picked` says it); null when it isn't running. */
    top: () => new Promise((r) => { if (!ready) { r(null); return; } ask = r; post({ ui: 'top' }); setTimeout(() => r(null), 1500); }),
    get size() { return size; }, set size(v) { size = v; fit(); },
  };
}
