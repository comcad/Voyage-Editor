/**
 * The Maps tab's "Try it": the map being made with the game running on it, in a frame, run by Voyage-Client itself (its page
 * with ?ui=map: no sign-in, a character made up there). The game asks here for the files a map is made of, so everything of
 * yours is on it, published or not. What is said to it and what it answers is at the top of the client's src/app/trymap.js.
 */
import { isSeen, keepDrawn } from './playkept.js';
import { api } from './api.js';
import { h, fill } from './ui.js';
import { mapPath } from '../map.js';

/** `t`: { doc(): the map that is open, moved(id): which one the game is on, said(text) }. */
export function mapPlay(t) {
  const note = h('div', { class: 'play-note', role: 'status' }), hold = h('div', { class: 'play-hold' }), el = h('div', { class: 'look-play map-play', hidden: true }, hold, note);
  let frame = null, ready = false, size = '0', given = null, asked = null, late = 0, gone = 0, at = null, fresh = false, timer = 0, address = null;
  const post = (m) => frame?.contentWindow?.postMessage(m, '*');
  const say = (text, ms = 0) => { clearTimeout(gone); fill(note, text); note.hidden = !text; if (ms) gone = setTimeout(() => { note.hidden = true; }, ms); };
  const print = () => { const d = t.doc(); return d ? JSON.stringify([d.id, d.tree, d.name]) : null; };
  api('/session').then((v) => { address = v.game || null; }, () => {});
  const where = () => address || `${location.protocol}//${location.hostname}:3000`;

  /** A file as it is here, with its pictures the game may not have; null when it is as the game has it. */
  async function file(rel) {
    const d = t.doc();
    let tree = null, pack = false;
    if (d && rel === mapPath(d.id)) tree = d.tree;
    else {
      const url = `/assets/${rel}.json`, yours = (await fetch(url, { method: 'HEAD', cache: 'no-store' })).headers.get('X-Yours');
      if (!yours) return null;
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) return null;
      tree = await r.json(); pack = yours === 'pack';
    }
    const wz = rel.split('/')[0], names = new Set(), pictures = {};
    (function walk(o) { if (!o || typeof o !== 'object') return; if (typeof o._canvas === 'string' && (pack || o._canvas.startsWith('_custom/'))) names.add(`${wz}/${o._canvas}`); for (const v of Object.values(o)) walk(v); })(tree);
    const list = [...names].slice(0, 3000);
    await Promise.all(Array.from({ length: 8 }, async () => { for (let n = list.pop(); n; n = list.pop()) { const r = await fetch(`/assets/${n.split('/').map(encodeURIComponent).join('/')}`).catch(() => null); if (r?.ok) pictures[n] = await r.blob(); } }));
    return { tree, pictures };
  }
  const map = () => { const d = t.doc(); given = print(); const m = { ui: 'map', id: d.id, name: { ...d.name }, at, again: fresh }; at = null; fresh = false; return m; };
  addEventListener('message', async (e) => {
    if (!frame || e.source !== frame.contentWindow || !e.data?.ui) return;
    const m = e.data;
    if (m.ui === 'waiting') { clearTimeout(late); if (t.doc()) { say('Loading the map...'); post(map()); } }
    else if (m.ui === 'want') { let got = null; try { got = await file(m.rel); } catch (err) { console.error(`${m.rel} could not be given to the game`, err); } post({ ui: 'file', n: m.n, ...got }); }
    else if (m.ui === 'ready') { ready = true; restAgain(); say(''); if (at || given !== print()) go(); }
    else if (m.ui === 'moved') t.moved(m.id);
    else if (m.ui === 'went') { if (m.ok) say(''); else say('The game could not go to this map. "Check the map", in More, says what is wrong with it.'); }
    else if (m.ui === 'said') say(m.text, 6000);
    else if (m.ui === 'where') { asked?.(m); asked = null; }
  });
  function start() {
    ready = false; given = null;
    frame?.remove();
    frame = h('iframe', { class: 'play-frame', title: 'The map, with the game running on it', src: `${where()}/?ui=map`, allow: 'autoplay' });
    fill(hold, frame);
    fit(); say('Starting the game...');
    clearTimeout(late);
    late = setTimeout(() => say(`The game doesn’t answer at ${where()}. Is Voyage-Client running and up to date? If players open it at another address, put that in Editor.GameUrl in conf/editor.conf.`), 15000);
  }
  function go() { if (!ready || !t.doc()) return; say('Loading the map...'); post(map()); }
  function fit() {
    if (!frame || !isSeen(el)) return;   // (out of sight it keeps its size)
    const [w, hh] = size === '0' ? [0, 0] : size.split('x').map(Number), W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const k = w ? Math.min(1, W / w, H / hh) : 1, fw = w || W, fh = w ? hh : H;
    Object.assign(frame.style, { width: `${fw}px`, height: `${fh}px`, transform: k === 1 ? '' : `scale(${k})` });
    Object.assign(hold.style, { width: `${fw * k}px`, height: `${fh * k}px` });
  }
  new ResizeObserver(fit).observe(el);
  const restAgain = keepDrawn(el, (on) => { post({ ui: 'rest', on }); if (!on) fit(); });
  return {
    el,
    /** Shows it, with the map as it is now; `from`: where the character is put ({ x, y }), else it stays, or arrives as players do. */
    show(on, from = null) {
      el.hidden = !on;
      if (!on || !t.doc()) return;
      if (from) at = from;
      if (!frame?.isConnected) start(); else { fit(); if (at || given !== print()) go(); }
      setTimeout(() => frame?.focus(), 50);
    },
    /** From where players arrive, everyone back in their places. */
    again() { at = null; fresh = true; if (ready) go(); else start(); },
    /** The map was changed: on to it, once no more comes for a moment. */
    touched() { clearTimeout(timer); timer = setTimeout(() => { if (!el.hidden && ready && t.doc() && given !== print()) go(); }, 500); },
    /** Away with it, until it is shown again. */
    stop() { el.hidden = true; frame?.remove(); frame = null; ready = false; clearTimeout(late); },
    /** Where the character is and what is seen: { id, x, y, cam: { x, y, w, h }, wide: how many of the page's pixels that is across }; null when it isn't running. */
    where: () => new Promise((r) => { if (!ready) { r(null); return; } asked = (m) => r({ ...m, wide: hold.clientWidth }); post({ ui: 'where' }); setTimeout(() => r(null), 1500); }),
    get size() { return size; }, set size(v) { size = v; fit(); },
  };
}
