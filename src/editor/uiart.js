/**
 * The pictures of the game's UI as a look has them: the UI's files with the look's changes in them (uilook.js), the
 * pictures themselves, and what can be done to one (recoloured, resized, its other states made from it).
 *
 * A picture is known by its place: "UI/UIWindow.img/Item/BtCoin/normal/0". A piece is what is changed as one: a
 * button with all its states, a run of numbered pictures (a tab's names, an animation, the digits of a number), or a
 * picture by itself. New pictures are kept here (fresh) until the look is saved.
 */
import { api, unframed, lookPictures } from './api.js';
import { dressed, MADE_PIC, ALL_FILES } from './uilook.js';
import { canvases, isObj } from './refs.js';
import { pngOf, shrink } from './picedit.js';
import { printOf, recolourPixels, PLAIN } from './recolour.js';

let asked = 0;
/** After a picture that didn't come: is this page still signed in? (If not, the page says so.) */
function askSession() { if (Date.now() - asked < 5000) return; asked = Date.now(); api('/session').then((s) => (s.in ? null : api('/info'))).catch(() => { /* signed out, or not up yet */ }); }
export { PLAIN, PRESETS, isPlain } from './recolour.js';

const STATES = { normal: 'Normal', mouseOver: 'Mouse over', pressed: 'Pressed', disabled: 'Greyed out', keyFocused: 'Picked with the keyboard', checked: 'Ticked' };
const PLACE = /^((?:UI|Map\/Back|Map\/Obj)\/[A-Za-z_]+\.img)\/(.+)$/;
/** A picture's file and its way in it; null for one that is no part of the UI (an item's icon). */
export function placeOf(path) { const m = PLACE.exec(path); return m && Object.hasOwn(ALL_FILES, m[1]) ? [m[1], m[2].split('/')] : null; }
const isCanvas = (n) => typeof n?._canvas === 'string';
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });

const WORDS = { backgrnd: 'Background', backgrnd2: 'Background, inside', backgrnd3: 'Background, inside 2', t: 'Top edge', c: 'Middle', s: 'Bottom edge', nw: 'Top left corner', ne: 'Top right corner', sw: 'Bottom left corner', se: 'Bottom right corner', n: 'Top edge', e: 'Right edge', w: 'Left edge', enabled: 'on', disabled: 'off', bar: 'Name plate', select: 'Marker', prev: 'Up / left arrow', next: 'Down / right arrow', base: 'Track', thumb: 'Slider' };
const words = (s) => s.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ');
/** Pieces of the login whose place says little, by what is on them. */
const LOGIN_WORDS = {
  'Common/BtStart': 'Back button', 'Common/step': 'Step banner', 'Common/selectWorld': 'Selected world banner', 'Common/frame': 'The frame around it', 'ViewAllChar/BtVAC': 'View All Characters button',
  'WorldSelect/BtGoworld': 'Enter Channel button', 'WorldSelect/BtViewChoice': 'View Recommended button', 'WorldSelect/BtViewAll': 'View Worlds button', 'WorldSelect/BtWorld/e': 'Empty world plank', 'WorldSelect/BtWorld': 'World plank', 'WorldSelect/world': 'World’s name',
  'WorldSelect/scroll': 'The channel scroll', 'WorldSelect/chBackgrn': 'The channel list’s paper', 'WorldSelect/channel/chgauge': 'How full a channel is', 'WorldSelect/channel/chSelect': 'Mark on the channel picked', 'WorldSelect/channel': 'Channel',
  'WorldSelect/alert/backgrd': 'Recommended world window', 'WorldSelect/alert/BtChoice': 'Select button', 'WorldSelect/alert/BtArrowL': 'Left arrow button', 'WorldSelect/alert/BtArrowR': 'Right arrow button',
  'CharSelect/BtSelect': 'Start button', 'CharSelect/BtNew': 'Create a character button', 'CharSelect/BtDelete': 'Delete a character button', 'CharSelect/charInfo': 'Character info', 'CharSelect/charInfo1': 'Character info, with ranks', 'CharSelect/scroll': 'The info scroll',
  'CharSelect/adventure': 'Lamp (Explorer)', 'CharSelect/knight': 'Lamp (Cygnus Knight)', 'CharSelect/aran': 'Lamp (Aran)', 'CharSelect/effect': 'Light on the one picked', 'CharSelect/pageL': 'Left page sign', 'CharSelect/pageR': 'Right page sign', 'CharSelect/nameTag/0': 'Name tag', 'CharSelect/nameTag/1': 'Name tag, picked',
  'WorldNotice/Balloon': 'Hint box', 'WorldNotice/BalloonForLoginProcess/Title': 'Events, the word', 'WorldNotice/BalloonForLoginProcess': 'Events scroll',
};
/** What to call a piece, from its place. */
export function nameOf(base) {
  if (base.startsWith('UI/Login.img/')) {
    const at = base.slice(13);
    for (let k = at; k; k = k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : '') {
      if (!Object.hasOwn(LOGIN_WORDS, k)) continue;
      const more = at.slice(k.length + 1), n = /^\d+$/.test(more) ? ` ${Number(more) + 1}` : '';
      return `${LOGIN_WORDS[k]}${n || (more && WORDS[more] ? ` (${WORDS[more].toLowerCase()})` : '')}`;
    }
  }
  const [rel, segs] = placeOf(base) || ['', [base]], last = segs[segs.length - 1], before = segs[segs.length - 2];
  if (rel === 'Map/Obj/login.img') { const n = Number(segs[2]); return ({ logo: 'Logo', signboard: segs[0] === 'Title' ? 'The sign' : `Sign ${n + 1}`, effect: `Light ${n + 1}` })[segs[1]] || `${words(segs[1] || '')} ${n + 1}`; }
  if (rel === 'Map/Back/login.img') return segs.length < 2 ? 'Background' : `Background ${Number(segs[1]) + 1}${segs[0] === 'ani' ? ' (it moves)' : ''}`;
  if (/^Bt/.test(last)) { const w = words(last.slice(2)) || 'A'; return `${w.replace(/^UI /, '')} button`; }
  if (/^\d+$/.test(last)) return `${before ? words(before) : ALL_FILES[rel]} ${last}`;
  if (WORDS[last]) return before && !/^backgrnd/.test(last) && segs.length > 1 ? `${WORDS[last]} (${words(before)})` : WORDS[last];
  const w = words(last);
  return w[0].toUpperCase() + w.slice(1);
}

export function canvasOf(w, h, from = null) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  if (from) c.getContext('2d', { willReadFrequently: true }).drawImage(from, 0, 0);
  return c;
}

export class LookArt {
  /** `onImage()` is called when a picture asked for has come in; `files`: which files of the UI it is about. */
  constructor(onImage = () => {}, files = Object.keys(ALL_FILES)) {
    this.files = files;   // (those of the UI, or of the login)
    this.base = new Map(); this.fresh = new Map(); this.images = new Map(); this.worn = new Map();
    this.stocks = new Map(); this.stocked = new Set();
    this.tree = {}; this.onImage = onImage; this.live = null; this.uses = new Map();
  }
  /** Reads these files of the UI (each once). */
  async load(rels) { await Promise.all(rels.map(async (rel) => { if (!this.base.has(rel)) this.base.set(rel, await api(`/ui-file/${rel}`)); })); }
  async loadAll() { await this.load(this.files); }
  /** Shows another look, or this one after it was changed. */
  wear(tree) { this.tree = tree; this.worn.clear(); this.pieces = new Map(); }
  file(rel) {
    if (!this.worn.has(rel)) { const b = this.base.get(rel) || {}, over = this.tree[rel]; this.worn.set(rel, over ? dressed(b, over) : b); }
    return this.worn.get(rel);
  }
  /** A file as a look of these changes has it. */
  merged(rel, over) { return over === this.tree[rel] ? this.file(rel) : dressed(this.base.get(rel) || {}, over); }
  /** What is at a place, with the look or (`theirs`) as the game has it; links followed. */
  at(path, theirs = false) {
    const p = placeOf(path);
    if (!p) return null;
    let chain = [theirs ? this.base.get(p[0]) || {} : this.file(p[0])];
    for (const seg of p[1]) {
      chain.push(chain[chain.length - 1]?.[seg]);
      for (let i = 0; i < 4 && typeof chain[chain.length - 1]?._uol === 'string'; i++) {
        const link = chain.pop()._uol;
        for (const s of link.split('/')) { if (s === '..') chain.pop(); else if (s && s !== '.') chain.push(chain[chain.length - 1]?.[s]); }
        if (!chain.length) return null;
      }
      if (!isObj(chain[chain.length - 1])) return null;
    }
    return chain[chain.length - 1];
  }
  node(path, theirs = false) { const n = this.at(path, theirs); return isCanvas(n) ? n : null; }
  urlOf(path, node) {
    const own = /^_custom\/ui\/(.+)\.png$/.exec(node._canvas);
    if (own) return this.fresh.get(own[1])?.url || `/assets/UI/${node._canvas}`;
    return `/assets/${path.split('/')[0]}/${node._canvas}`;
  }
  /** The picture at an address, or null while it isn't there yet. */
  image(url) {
    let e = this.images.get(url);
    if (!e) {
      e = { img: new Image(), ok: false };
      e.done = new Promise((res) => { e.img.onload = () => { e.ok = true; res(e.img); this.onImage(); }; e.img.onerror = () => {
        // (the editor may be starting again, or this page be signed out: asks which, and for the picture some more times)
        if (/^\/assets\//.test(url) && (e.tries = (e.tries || 0) + 1) < 5) { setTimeout(() => { e.img.src = `${url}${url.includes('?') ? '&' : '?'}again=${e.tries}`; }, 1500 * e.tries); askSession(); return; }
        e.bad = true; res(null); this.onImage();
      }; });
      e.img.src = url;
      this.images.set(url, e);
    }
    return e.ok ? e.img : null;
  }
  /** Whether a picture asked for has come in, or never will. */
  settled(url) { const e = this.images.get(url); return !!e && (e.ok || !!e.bad); }
  async imageOf(path, theirs = false) { const n = this.node(path, theirs); if (!n) return null; const url = this.urlOf(path, n); this.image(url); return this.images.get(url).done; }
  /** What a picture is now, in a canvas of its own. */
  async pixels(path, theirs = false) { const img = await this.imageOf(path, theirs); return img ? canvasOf(img.naturalWidth, img.naturalHeight, img) : null; }

  /** Brings in every picture of the files these places are in, each file in one go, for work on many. */
  async stock(paths) {
    const rels = [...new Set(paths.map((p) => placeOf(p)?.[0]).filter(Boolean))].filter((rel) => !this.stocked.has(rel));
    const mine = [...new Set(paths.map((p) => /^_custom\/ui\/(.+)\.png$/.exec(this.node(p)?._canvas)?.[1]).filter((n) => n && !this.fresh.has(n) && !this.stocks.has(`/assets/UI/_custom/ui/${n}.png`)))];
    await Promise.all([...rels.map(async (rel) => {
      for (const [name, bytes] of await unframed(await api(`/ui-pictures/${rel}`, { raw: true }))) this.stocks.set(`/assets/${rel.split('/')[0]}/${name}`, bytes);
      this.stocked.add(rel);
    }), lookPictures(mine).then((l) => { for (const [name, bytes] of l) this.stocks.set(`/assets/UI/_custom/ui/${name}.png`, bytes); })]);
  }
  /** A picture's own bytes, for working through many: nothing is kept of it and nothing is drawn. */
  async blobOf(path) {
    const n = this.node(path);
    if (!n) return null;
    const own = this.fresh.get(/^_custom\/ui\/(.+)\.png$/.exec(n._canvas)?.[1]);
    const url = this.urlOf(path, n);
    if (own) return own.blob;
    if (this.stocks.has(url)) return new Blob([this.stocks.get(url)], { type: 'image/png' });
    return fetch(url).then((r) => (r.ok ? r.blob() : null), () => null);
  }
  /** The piece a picture is part of: { base, name, kind: 'button' | 'set' | 'one', parts: [{ path, label, state }] }. */
  piece(path) {
    const p = placeOf(path);
    if (!p) return null;
    const [rel, segs] = p, up = (n) => `${rel}/${segs.slice(0, segs.length - n).join('/')}`;
    const had = this.pieces?.get(path);
    if (had) return had;
    let out = null;
    const keep = (e) => { e.name = nameOf(e.base); for (const x of e.parts) (this.pieces ??= new Map()).set(x.path, e); return e; };
    if (segs.length >= 3 && STATES[segs[segs.length - 2]]) {
      const base = up(2), all = this.at(base, true) || {}, parts = [];
      for (const s of Object.keys(STATES)) {
        const list = this.at(`${base}/${s}`, true);
        if (!isObj(list)) continue;
        const keys = Object.keys(list).filter((k) => /^\d+$/.test(k) && this.node(`${base}/${s}/${k}`, true)).sort(natural);
        keys.forEach((k, i) => parts.push({ path: `${base}/${s}/${k}`, state: s, label: STATES[s] + (keys.length > 1 ? ` ${i + 1}` : '') }));
      }
      if (all.normal && parts.length) out = keep({ base, kind: 'button', parts });
    }
    if (!out && /^\d+$/.test(segs[segs.length - 1]) && segs.length >= 2) {
      const base = up(1), list = this.at(base, true) || {}, keys = Object.keys(list).filter((k) => /^\d+$/.test(k) && isCanvas(list[k])).sort(natural);
      if (keys.length > 1) out = keep({ base, kind: 'set', parts: keys.map((k) => ({ path: `${base}/${k}`, label: k })) });
    }
    if (!out) { out = keep({ base: path, kind: 'one', parts: [{ path, label: 'Picture' }] }); if (!out.parts.length) this.pieces.set(path, out); }
    this.pieces.set(path, out);
    return out;
  }
  /** Every picture of a file, or of a part of it (`under`), by place. */
  paths(rel, under = null) {
    const out = [], walk = (o, at) => { for (const [k, v] of Object.entries(o)) if (isObj(v)) { const p = `${at}/${k}`; if (isCanvas(v)) out.push(p); walk(v, p); } };
    const from = under ? this.base.get(rel)?.[under] : this.base.get(rel);
    if (isObj(from)) { if (isCanvas(from)) out.push(`${rel}/${under}`); walk(from, under ? `${rel}/${under}` : rel); }
    return out;
  }
  piecesOf(paths) { const out = new Map(); for (const p of paths) { const e = this.piece(p); if (e && !out.has(e.base)) out.set(e.base, e); } return [...out.values()]; }
  /** The pictures the look changes, by place (its own part of the tree walked). */
  changed(tree = this.tree) {
    const out = [];
    for (const rel of this.files) {
      const walk = (o, at) => { if (typeof o._canvas === 'string' || Array.isArray(o.origin)) out.push(at); for (const [k, v] of Object.entries(o)) if (isObj(v)) walk(v, `${at}/${k}`); };
      if (isObj(tree[rel])) walk(tree[rel], rel);
    }
    return out;
  }

  // ---------------------------------------------------------------- new pictures
  /** A canvas made a picture of yours: what goes in the look for it. It is ready to be drawn, unless it is one of `many`. */
  async keep(canvas, many = false) {
    const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data, name = MADE_PIC + printOf(data, canvas.width, canvas.height);
    if (!this.fresh.has(name)) { this.have(name, await pngOf(canvas)); }
    if (!many) { this.image(this.fresh.get(name).url); await this.images.get(this.fresh.get(name).url).done; }
    return { _canvas: `_custom/ui/${name}.png`, _w: canvas.width, _h: canvas.height };
  }
  /** Keeps a new picture's bytes; it gets an address when it is first drawn. */
  have(name, blob) { if (!this.fresh.has(name)) this.fresh.set(name, { blob, get url() { return (this.at ??= URL.createObjectURL(blob)); } }); }
  /**
   * Many pictures recoloured, by workers (as many as the computer has room for). Resolves [[place, what goes in the look
   * for it]], or null when `says` was stopped.
   */
  async recolourMany(paths, f, says = null) {
    await this.stock(paths);
    const jobs = paths.map((path) => { const n = this.node(path); if (!n) return null; const own = this.fresh.get(/^_custom\/ui\/(.+)\.png$/.exec(n._canvas)?.[1]), url = this.urlOf(path, n), at = this.stocks.has(url) ? url : null; return { path, blob: own?.blob, at, url: own || at ? null : new URL(url, location.href).href }; }).filter(Boolean);
    const out = [], crew = Array.from({ length: Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)) }, () => new Worker('/LookWorker.js'));
    let at = 0;
    try {
      await Promise.all(crew.map((w) => new Promise((res, rej) => {
        const next = () => { if (at >= jobs.length || says?.stopped) res(); else { w.postMessage({ jobs: jobs.slice(at, at + 24).map((j) => (j.at ? { path: j.path, bytes: this.stocks.get(j.at).slice() } : j)), f }); at += 24; } };
        w.onerror = (e) => rej(new Error(e.message || 'The pictures could not be recoloured.'));
        w.onmessage = ({ data }) => { for (const r of data) { this.have(r.name, r.blob); out.push([r.path, { _canvas: `_custom/ui/${r.name}.png`, _w: r.w, _h: r.h }]); } says?.say(out.length, jobs.length); next(); };
        next();
      })));
    } finally { for (const w of crew) w.terminate(); }
    return says?.stopped ? null : out;
  }
  /** The new pictures a tree uses that the server hasn't got. */
  toSend(tree, sent) {
    const names = new Set(canvases(tree).map(({ node }) => /^_custom\/ui\/(.+)\.png$/.exec(node._canvas)?.[1]).filter((n) => n && this.fresh.has(n) && !sent.has(n)));
    return [...names].map((name) => ({ name, blob: this.fresh.get(name).blob }));
  }
}

/** Puts `value` in a look's tree at a picture's place, over what the look has there. */
export function putAt(tree, path, value) {
  const [rel, segs] = placeOf(path);
  let n = (tree[rel] ??= {});
  for (const s of segs) n = isObj(n[s]) ? n[s] : (n[s] = {});
  Object.assign(n, value);
}
/** Takes what a look has at a place (and in it) out again. */
export function takeAt(tree, path) {
  const p = placeOf(path);
  if (!p || !isObj(tree[p[0]])) return;
  const chain = [[tree, p[0]]];
  let n = tree[p[0]];
  for (const s of p[1]) { if (!isObj(n) || !(s in n)) return; chain.push([n, s]); n = n[s]; }
  const [o, k] = chain.pop();
  delete o[k];
  while (chain.length) { const [a, b] = chain.pop(); if (Object.keys(a[b]).length) break; delete a[b]; }
}

// ---------------------------------------------------------------- what can be done to a picture
/** A picture in other colours (recolourPixels), as a new canvas. */
export function recolour(from, f) {
  const c = canvasOf(from.width, from.height, from), g = c.getContext('2d', { willReadFrequently: true }), img = g.getImageData(0, 0, c.width, c.height);
  recolourPixels(img.data, f);
  g.putImageData(img, 0, 0);
  return c;
}
/** A colour as text ("#rrggbb" or "rgba(r, g, b, a)") put through the same, its see-through kept. */
export function recolourText(colour, f) {
  const p = partsOfColour(colour), d = new Uint8ClampedArray([1, 3, 5].map((i) => parseInt(p.hex.slice(i, i + 2), 16)).concat(255));
  recolourPixels(d, f);
  return withAlpha(`#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`, p.a);
}
export function partsOfColour(c) {
  const m = /^rgba?\(\s*(\d+)[, ]+(\d+)[, ]+(\d+)(?:[, /]+([\d.]+))?\s*\)$/.exec(c);
  return m ? { hex: `#${[1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('')}`, a: m[4] === undefined ? 1 : Number(m[4]) } : { hex: c.toLowerCase(), a: 1 };
}
export const withAlpha = (hex, a) => (a >= 1 ? hex : `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`);

/** A button's other state made from its normal one. */
export function stateFrom(normal, state) {
  if (state === 'mouseOver' || state === 'keyFocused') return recolour(normal, { ...PLAIN, light: state === 'mouseOver' ? 18 : 10 });
  if (state === 'pressed') return recolour(normal, { ...PLAIN, light: -18 });
  if (state === 'disabled') return recolour(normal, { ...PLAIN, sat: -100, light: 22 });
  return canvasOf(normal.width, normal.height, normal);
}
/** A picture made w by h: averaged down, or its pixels made bigger whole. */
export function sized(from, w, h) {
  if (from.width === w && from.height === h) return from;
  if (w <= from.width && h <= from.height) return shrink(from, w, h);
  const c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = w < from.width || h < from.height;
  g.drawImage(from, 0, 0, w, h);
  return c;
}
