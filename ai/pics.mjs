/**
 * Pictures for the AI's tools: from an address, a file it sent, its own SVG or pixels, one of yours or one of the game's;
 * then cut out, cropped, sized, recoloured, outlined... and kept as pictures of yours (PNG), as the page keeps them.
 */
import dns from 'dns';
import fs from 'fs';
import http from 'http';
import https from 'https';
import net from 'net';
import path from 'path';
import { workerData } from 'worker_threads';
import { loadImage } from '@napi-rs/canvas';
import { api, sendPicture, sendLookPictures } from '../src/editor/api.js';
import { before } from './shim.mjs';
import { recolourPixels, PLAIN, PRESETS } from '../src/editor/recolour.js';
import { shrink } from '../src/editor/picedit.js';
import { readGif } from '../src/editor/gif.js';
import { wrong, isObj, str, int, num, bool, one, arr, obj, point, DIRS, PICS, slug, open, idOf } from './kit.mjs';
import { assets, canvasOf, trim, pictureOf, FAMILY } from './draw.mjs';
import { eachPicture, isOwn, styleFile, styleOf } from '../src/editor/player.js';

const MOST_BYTES = 24 * 1024 * 1024, MOST_SIDE = 4096;

// ---------------------------------------------------------------- how a picture is described
export const RECOLOUR = obj({
  preset: one(PRESETS.map(([n]) => n), 'A ready-made change'), hue: num('Turn every colour round the colour wheel, -180 to 180', { minimum: -180, maximum: 180 }), sat: num('More or less colourful, -100 (grey) to 100', { minimum: -100, maximum: 100 }),
  light: num('Darker or lighter, -100 to 100', { minimum: -100, maximum: 100 }), tint: str('Colour everything in this one colour, "#rrggbb", keeping its shading'), amount: num('How much of the tint, 0 to 100 (70 when left out)', { minimum: 0, maximum: 100 }),
  spare: bool('Leave white, grey and black as they are'),
}, [], 'Other colours. Use hue to shift, or tint for one colour', { short: `Other colours: { hue: -180 to 180 } or { tint: "#rrggbb", amount: 0-100 } or { preset: ${PRESETS.map(([n]) => `"${n}"`).join(', ')} }, with sat and light -100 to 100, spare: true (leaves grey as it is)` });
export const SOURCE = obj({
  file: str('A picture file on the person’s computer, by its full path. Only in apps that run the voyage-mcp.mjs program; elsewhere use upload'),
  upload: str('What sending a file gave ("up_..."); upload_link says where to send'),
  url: str('The address of a picture on the web'),
  base64: str('The picture’s bytes in base64 (small ones only)'),
  svg: str('An SVG drawing you write yourself: "<svg xmlns=... viewBox=...>...</svg>". Good for icons, signs, effects and simple sprites'),
  pixels: obj({ rows: arr(str(), 'One text for each row, one letter for each pixel; a dot or a space is see-through'), colours: { type: 'object', additionalProperties: { type: 'string' }, description: 'Which colour each letter is: { "a": "#e0a040" }' } }, ['rows', 'colours'], 'Pixel art, drawn letter by letter'),
  picture: str('One of the person’s own pictures, by its name'),
  game: obj({ kind: one(['npc', 'mob', 'mobskill', 'reactor', 'item', 'equip', 'pet', 'skill', 'gskill', 'map', 'hair', 'face'], 'What it is of'), id: str('Its number or name'), path: str('Which of its pictures, as "stand/0" or "info/icon" (its icon or first frame when left out)') }, ['kind', 'id'], 'A copy of one of the game’s pictures, to change'),
  cut_out: { type: 'string', enum: ['auto', 'yes', 'no'], description: 'Take the plain background round it away. auto (when left out): only when it has one and nothing see-through' },
  trim: bool('Cut the empty edges off (true when left out)'), crop: arr(num(), 'Only this part of it: [left, top, width, height]', { minItems: 4, maxItems: 4 }),
  width: int('How wide it is made, in pixels; the height follows unless given', { minimum: 1, maximum: MOST_SIDE }), height: int('How tall it is made', { minimum: 1, maximum: MOST_SIDE }),
  flip: one(['across', 'down'], 'Mirror it'), turn: num('Turn it clockwise, in degrees'), recolour: RECOLOUR, outline: str('Draw a one pixel line of this colour round it, as the game’s icons have ("#000000")'), solid_edges: bool('Make half see-through edges solid or gone, for a pixel art look'), round: int('Round its corners by this many pixels', { minimum: 1, maximum: 200 }),
}, [], 'Where a picture comes from (one of file, upload, url, base64, svg, pixels, picture, game), and what is done to it', { plain: (s) => (/^https?:/.test(s) ? 'url' : /^\s*</.test(s) ? 'svg' : /^up_/.test(s) ? 'upload' : /^[\\/~]|^[A-Za-z]:[\\/]/.test(s) ? 'file' : 'picture'),
  short: 'A picture: { url } or { upload } or { file } or { svg: "<svg...>" } or { pixels: { rows, colours } } or { base64 } or { picture: "name of one they have" } or { game: { kind, id, path } }, with any of width, height, crop, cut_out, flip, turn, outline "#000000", recolour, solid_edges, round (make_picture’s source tells all of it)' });
/** paint-order: stroke, which what draws SVGs here doesn't know (it loses the fill): drawn twice instead, its inside last. */
const strokeFirst = (svg) => (!/paint-order/.test(svg) ? svg : svg.replace(/<(text|path|rect|circle|ellipse|polygon|polyline|line)\b([^>]*?paint-order\s*[:=]\s*["']?\s*stroke[^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g, (all, tag, given, inside) => {
  const own = given.replace(/\s*paint-order\s*=\s*(["'])[^"']*\1/g, '').replace(/paint-order\s*:\s*[^;"']*;?/g, ''), top = own.replace(/\sstroke\s*=\s*(["'])[^"']*\1/g, '').replace(/([;"'\s])stroke\s*:\s*[^;"']*;?/g, '$1'), put = (at) => (inside === undefined ? `<${tag}${at}/>` : `<${tag}${at}>${inside}</${tag}>`);
  return put(own) + put(`${top} stroke="none"`);
}).replace(/\s*paint-order\s*=\s*(["'])[^"']*\1/g, '').replace(/paint-order\s*:\s*[^;"']*;?/g, ''));
const FROM = ['upload', 'url', 'base64', 'svg', 'pixels', 'picture', 'game'];

// ---------------------------------------------------------------- the web
/** Whether an address is of this network or this machine: nothing an AI asks for is fetched from there. */
function isInside(ip) {
  if (net.isIPv4(ip)) { const [a, b] = ip.split('.').map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)); }
  const s = ip.toLowerCase(), v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  return v4 ? isInside(v4[1]) : !/^[23]/.test(s) || s.startsWith('2002:') || s.startsWith('2001:0:') || s.startsWith('2001::');
}
const lookup = (host, options, done) => dns.lookup(host, { ...options, all: true }, (e, list) => {
  if (e) { done(e); return; }
  if (list.some((a) => isInside(a.address))) { done(Object.assign(new Error('inside'), { code: 'EINSIDE' })); return; }
  if (options.all) done(null, list); else done(null, list[0].address, list[0].family);
});
export async function download(address, most = MOST_BYTES, hops = 5) {
  let u;
  try { u = new URL(address); } catch { return wrong(`${String(address).slice(0, 120)} is not an address.`); }
  if (!/^https?:$/.test(u.protocol)) wrong('Only http and https addresses can be fetched.');
  const inside = 'That address is on this network, which isn’t fetched from. Send the file with upload_link instead.', host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && isInside(host)) wrong(inside);
  const got = await new Promise((res, rej) => {
    const r = (u.protocol === 'https:' ? https : http).get(u, { lookup, timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; picture import)', Accept: 'image/*,*/*;q=0.5' } }, (m) => {
      if (m.statusCode >= 300 && m.statusCode < 400 && m.headers.location) { m.resume(); res({ to: new URL(m.headers.location, u).href }); return; }
      if (m.statusCode !== 200) { m.resume(); rej(new Error(`it answered ${m.statusCode}`)); return; }
      const some = []; let n = 0;
      m.on('data', (b) => { n += b.length; if (n > most) { r.destroy(); rej(new Error(`it is larger than ${Math.round(most / 1048576)} MB`)); return; } some.push(b); });
      m.on('end', () => res({ bytes: Buffer.concat(some) })); m.on('error', rej);
    });
    const late = setTimeout(() => r.destroy(new Error('it took too long')), 60000);
    r.on('close', () => clearTimeout(late)); r.on('timeout', () => r.destroy(new Error('it took too long'))); r.on('error', rej);
  }).catch((e) => wrong(e.code === 'EINSIDE' ? inside : `${u.host} could not be fetched from: ${e.message}.`));
  if (got.to) { if (!hops) wrong('That address leads on too many times.'); return download(got.to, most, hops - 1); }
  return got.bytes;
}
/** A file that was sent in, by what sending it gave. */
export function uploaded(id) {
  if (!/^up_[0-9a-f]{24}$/.test(id)) wrong('upload is what sending a file gave, as "up_...". Ask upload_link where to send one.');
  try { return fs.readFileSync(path.join(workerData.uploads, id)); } catch { return wrong('That file isn’t kept any more. Send it again.'); }
}
/** The bytes a source has, for files that aren't pictures (music, zips). */
export async function bytesOf(s, most = 64 * 1024 * 1024) {
  if (s.file) wrong('A file on the person’s computer can only be read by apps that run the voyage-mcp.mjs program. Use upload_link and send it, then give its upload.');
  if (s.upload) return uploaded(s.upload);
  if (s.url) {
    // (what export_zip made here a moment ago: its address is on this network, which isn't fetched from otherwise)
    const own = /\/mcp\/file\/([\w-]+)$/.exec(s.url), r = own && await fetch(`/mcp/file/${own[1]}`).catch(() => null);
    return r?.ok ? Buffer.from(await r.arrayBuffer()) : download(s.url, most);
  }
  if (s.base64) return Buffer.from(s.base64.replace(/^data:[^,]*,/, ''), 'base64');
  return wrong('Say where it comes from: upload, url or base64.');
}

// ---------------------------------------------------------------- making it
const pixelsOf = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height);
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export function hexOf(c, what = 'A colour') { if (!HEX.test(c)) wrong(`${what} is written "#rrggbb"; “${c}” isn’t.`); const s = c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1); return [0, 2, 4, 6].map((i) => (s.length > i ? parseInt(s.slice(i, i + 2), 16) : 255)); }
async function decode(bytes, what = 'That', w = 0, h = 0) {
  let img = null;
  try { img = await loadImage(bytes); } catch { /* not one */ }
  if (!img || !img.width || !img.height) wrong(`${what} is not a picture that can be read (PNG, JPEG, GIF, WebP, BMP or SVG).`);
  if (img.width > MOST_SIDE * 2 || img.height > MOST_SIDE * 2) wrong(`${what} is ${img.width} by ${img.height}: too large.`);
  const c = canvasOf(w || img.width, h || img.height);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function fromPixels({ rows, colours }) {
  const w = Math.max(...rows.map((r) => [...r].length), 0), h = rows.length;
  if (!w || !h || w > 512 || h > 512) wrong('Pixel art is 1 to 512 across and down.');
  const c = canvasOf(w, h), img = new ImageData(w, h), known = new Map(Object.entries(colours).map(([k, v]) => [k, /^(none|transparent)$/i.test(v) ? [0, 0, 0, 0] : hexOf(v, `The colour of “${k}”`)]));
  rows.forEach((r, y) => [...r].forEach((l, x) => { if ((l === '.' || l === ' ') && !known.has(l)) return; const v = known.get(l) || wrong(`Row ${y + 1} has “${l}”, which has no colour.`); img.data.set(v, (y * w + x) * 4); }));
  c.getContext('2d').putImageData(img, 0, 0);
  return c;
}
/** The plain background round a picture taken away: from the edges in, whatever is near their colour, its rim faded. */
function cutOut(c, only) {
  const img = pixelsOf(c), d = img.data, w = c.width, h = c.height, corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => (y * w + x) * 4);
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) clear++;
  if (only === 'auto' && clear > d.length / 4 * 0.02) return c;
  const near = (i, j) => Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]), alike = corners.filter((i) => corners.filter((j) => near(i, j) < 48).length >= 3);
  if (alike.length < 3) { if (only === 'auto') return c; }
  const seeds = alike.length >= 3 ? alike : corners, bg = [0, 1, 2].map((k) => seeds.reduce((n, i) => n + d[i + k], 0) / seeds.length), off = (i) => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
  const gone = new Uint8Array(w * h), next = [];
  const take = (p) => { if (!gone[p] && off(p * 4) < 72) { gone[p] = 1; next.push(p); } };
  for (let x = 0; x < w; x++) { take(x); take((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { take(y * w); take(y * w + w - 1); }
  while (next.length) { const p = next.pop(), x = p % w; if (x) take(p - 1); if (x < w - 1) take(p + 1); if (p >= w) take(p - w); if (p < w * (h - 1)) take(p + w); }
  let n = 0;
  for (let p = 0; p < gone.length; p++) {
    if (gone[p]) { d[p * 4 + 3] = 0; n++; continue; }
    const x = p % w, rim = (x && gone[p - 1]) || (x < w - 1 && gone[p + 1]) || (p >= w && gone[p - w]) || (p < w * (h - 1) && gone[p + w]), far = off(p * 4);
    if (rim && far < 200) { const a = Math.max(0.15, far / 200); for (let k = 0; k < 3; k++) d[p * 4 + k] = Math.max(0, Math.min(255, bg[k] + (d[p * 4 + k] - bg[k]) / a)); d[p * 4 + 3] = Math.round(a * 255); }
  }
  if (n > gone.length * 0.985) return c;   // (nothing would be left)
  const o = canvasOf(w, h); o.getContext('2d').putImageData(img, 0, 0);
  return o;
}
/** Made w by h: averaged down, or up in whole pixels. */
export function sizeTo(c, w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  if (c.width === w && c.height === h) return c;
  if (w <= c.width && h <= c.height) return shrink(c, w, h);
  const o = canvasOf(w, h), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, w, h);
  return o;
}
export function recoloured(c, r) {
  const p = r.preset ? PRESETS.find(([n]) => n === r.preset)[1] : {}, f = { ...PLAIN, ...p, ...Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'preset')) };
  if (r.tint) { hexOf(r.tint, 'The tint'); if (r.amount === undefined) f.amount = 70; if (r.tint.length !== 7) f.tint = `#${hexOf(r.tint).slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`; }
  const o = canvasOf(c.width, c.height), g = o.getContext('2d'), img = pixelsOf(c);
  recolourPixels(img.data, f); g.putImageData(img, 0, 0);
  return o;
}
function outlined(c, colour) {
  const [r, g, b] = hexOf(colour, 'The outline'), w = c.width + 2, h = c.height + 2, o = canvasOf(w, h), x = o.getContext('2d');
  x.drawImage(c, 1, 1);
  const img = pixelsOf(o), a = Uint8Array.from({ length: w * h }, (_, i) => img.data[i * 4 + 3]);
  for (let p = 0; p < a.length; p++) if (a[p] < 128) { const q = p % w; if ((q && a[p - 1] >= 128) || (q < w - 1 && a[p + 1] >= 128) || (p >= w && a[p - w] >= 128) || (p < w * (h - 1) && a[p + w] >= 128)) img.data.set([r, g, b, 255], p * 4); }
  x.putImageData(img, 0, 0);
  return o;
}
/** One of the game's pictures (or one of yours it is drawn with), by what it is of. */
async function gamePicture({ kind, id, path: at }, answer) {
  const look = kind === 'hair' || kind === 'face', own = look && /^\d+$/.test(String(id)) && isOwn(kind, styleOf(kind, Number(id)).id), n = own ? styleOf(kind, Number(id)).id : look && /^\d+$/.test(String(id)) ? Number(id) : await idOf(kind, id, answer);
  // (a game's hair or face is read as it is; a path: "default/hairOverHead", "default/face", "smile/0/face")
  const rec = look && !isOwn(kind, styleOf(kind, n).id) ? { tree: await assets().json(styleFile(kind, n)) || wrong(`The game has no ${kind} ${n}.`) } : await open(kind, n);
  let t = rec.tree;
  if (t.info?.link && (kind === 'npc' || kind === 'mob' || kind === 'reactor')) t = (await open(kind, Number(t.info.link))).tree;
  const first = (o, depth = 0) => { for (const [k, v] of Object.entries(o || {})) { if (!isObj(v) || k === 'info') continue; if (typeof v._canvas === 'string') return v; if (depth < 3) { const f = first(v, depth + 1); if (f) return f; } } return null; };
  let node = at ? at.split('/').reduce((o, k) => (isObj(o) ? o[k] : undefined), t) : kind === 'item' || kind === 'equip' || kind === 'pet' ? t.info?.icon : kind === 'skill' || kind === 'gskill' ? t.icon : first(t.stand || t.fly || (kind === 'mobskill' && t.effect) || t);
  if (isObj(node) && typeof node._canvas !== 'string') node = first(node);
  if (look && typeof node?._canvas !== 'string') { const l = []; eachPicture(t, (_, p) => l.push(p)); wrong(`${kind} ${n} has no picture ${at || ''}. It has: ${l.slice(0, 60).join(', ')}.`); }
  if (typeof node?._canvas !== 'string') wrong(`${kind} ${n} has no picture ${at || ''}. Its parts: ${Object.keys(t).filter((k) => !k.startsWith('_')).join(', ')}.`);
  return (await pictureOf(node, FAMILY[kind])) || wrong('That picture can’t be read.');
}
/** One of yours by name, of a kind or else of any. */
export async function mine(name, kind = null) {
  const kinds = [...new Set([kind, 'npc', 'mob', 'mobskill', 'reactor', 'item', 'equip', 'pet', 'map', 'skill', 'job', 'ui'].filter(Boolean))];
  for (const k of kinds) { const list = await api(`/pictures/${k}`), p = list.find((x) => x.name === name) || list.find((x) => x.label === name); if (p) return { ...p, kind: k, dir: DIRS[k] }; }
  return null;
}
/** A source made a canvas. `kind`: whose pictures are looked in first. */
export async function make(s, { kind = null, answer = null } = {}) {
  if (s.file) await bytesOf(s);
  const has = FROM.filter((k) => s[k] !== undefined);
  if (has.length !== 1) wrong(has.length ? `A picture comes from one place; this one has ${has.join(' and ')}.` : `A picture needs one of ${['file', ...FROM].join(', ')}.`);
  let c, sent = null;
  if (s.upload || s.url || s.base64) { sent = await bytesOf(s, MOST_BYTES); if (/^\uFEFF?\s*<(?:\?xml|!--|!doctype svg|svg)/i.test(sent.toString('utf8', 0, 200))) s = { ...s, svg: sent.toString('utf8') }; }
  if (s.pixels) c = fromPixels(s.pixels);
  else if (s.svg) {
    if (!/<svg[\s>]/i.test(s.svg)) wrong('That is not an SVG: it begins with <svg xmlns="http://www.w3.org/2000/svg" ...>.');
    s = { ...s, svg: strokeFirst(s.svg) };
    const svg = /xmlns=/.test(s.svg) ? s.svg : s.svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    const own = await loadImage(Buffer.from(svg)).then((i) => ({ width: i.width, height: i.height }), () => null);
    // (one that says no size is as large as its viewBox)
    const tag = /<svg[^>]*>/i.exec(svg)[0], box = /viewBox\s*=\s*["']\s*[-\d.eE]+[\s,]+[-\d.eE]+[\s,]+([\d.eE+]+)[\s,]+([\d.eE+]+)/i.exec(tag);
    if (own && box && !/\s(?:width|height)\s*=/i.test(tag)) { own.width = Number(box[1]); own.height = Number(box[2]); }
    if (!own?.width) wrong('That SVG can’t be read. Check that it is whole, and has a width and height or a viewBox.');
    // (drawn at four times the size it is wanted at, and averaged down: smooth edges at any size)
    const k = Math.min(MOST_SIDE / Math.max(own.width, own.height), 4 * Math.max((s.width || 0) / own.width, (s.height || 0) / own.height) || 4);
    c = await decode(Buffer.from(svg), 'That SVG', Math.round(own.width * k), Math.round(own.height * k));
    if (!s.width && !s.height) c = sizeTo(c, Math.max(1, Math.round(own.width)), Math.max(1, Math.round(own.height)));
  } else if (s.picture) {
    const p = await mine(s.picture, kind);
    if (!p) wrong(`There is no picture called “${s.picture}”. search (kind picture) lists them.`);
    c = await decode(Buffer.from(await (await fetch(`/assets/${FAMILY[p.kind]}/_custom/${p.dir}/${p.name}.png`)).arrayBuffer()), 'That picture');
  } else if (s.game) c = await gamePicture(s.game, answer);
  else c = await decode(sent, 'That');
  return worked(c, s);
}
/** What is done to a picture, in a fixed order: cut out, cropped, trimmed, turned, sized, coloured, edged. */
export function worked(c, s) {
  if (s.crop) { const [x, y, w, h] = s.crop.map(Math.round); if (w < 1 || h < 1 || x >= c.width || y >= c.height) wrong(`crop is outside the picture (it is ${c.width} by ${c.height}).`); const o = canvasOf(w, h); o.getContext('2d').drawImage(c, -x, -y); c = o; }
  if (s.cut_out === 'yes' || ((s.cut_out ?? 'auto') === 'auto' && (s.url || s.upload || s.base64) && !s.svg && !s.keep)) c = cutOut(c, s.cut_out || 'auto');
  if (s.trim !== false && !s.keep) c = trim(c, 8)?.canvas || wrong('There is nothing in that picture.');
  if (s.flip) { const o = canvasOf(c.width, c.height), g = o.getContext('2d'); if (s.flip === 'across') { g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); } g.drawImage(c, 0, 0); c = o; }
  if (s.turn) { const a = (s.turn * Math.PI) / 180, w = Math.abs(c.width * Math.cos(a)) + Math.abs(c.height * Math.sin(a)), h = Math.abs(c.width * Math.sin(a)) + Math.abs(c.height * Math.cos(a)), o = canvasOf(Math.ceil(w), Math.ceil(h)), g = o.getContext('2d'); g.translate(o.width / 2, o.height / 2); g.rotate(a); g.drawImage(c, -c.width / 2, -c.height / 2); c = s.trim === false ? o : trim(o)?.canvas || o; }
  if (s.width || s.height) c = sizeTo(c, s.width || (c.width * s.height) / c.height, s.height || (c.height * s.width) / c.width);
  if (s.recolour) c = recoloured(c, s.recolour);
  if (s.solid_edges) { const img = pixelsOf(c); for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] >= 128 ? 255 : 0; const o = canvasOf(c.width, c.height); o.getContext('2d').putImageData(img, 0, 0); c = o; }
  if (s.round) { const o = canvasOf(c.width, c.height), g = o.getContext('2d'); g.beginPath(); g.roundRect(0, 0, c.width, c.height, s.round); g.clip(); g.drawImage(c, 0, 0); c = o; }
  if (s.outline) c = outlined(c, s.outline);
  if (c.width > MOST_SIDE || c.height > MOST_SIDE) wrong(`That picture is ${c.width} by ${c.height}. Give it a width.`);
  return c;
}
/** Made no larger than this, keeping its shape. */
export const within = (c, w, h) => { const k = Math.min(1, w / c.width, h / c.height); return k < 1 ? sizeTo(c, c.width * k, c.height * k) : c; };
/** The frames of a source: a GIF's, one after another, or its one picture. */
export async function framesOf(s, o = {}) {
  if (s.upload || s.url || s.base64) {
    const bytes = await bytesOf(s, MOST_BYTES);
    if (bytes.toString('latin1', 0, 4) === 'GIF8') { let g = null; try { g = readGif(new Uint8Array(bytes)); } catch { /* as a picture then */ } const list = Array.isArray(g) ? g : g?.frames; if (list?.length > 1) return list.map((f) => ({ canvas: worked(f.canvas || f, { ...s, trim: false }), delay: f.delay || f.ms || 100 })); }
  }
  return [{ canvas: await make(s, o), delay: null }];
}

// ---------------------------------------------------------------- keeping it
/** What pictures there are, by kind: { at: folder|label -> its name, names }; and those made in this call and not sent yet. */
const there = new Map(), waiting = new Map();
/** Sends what is waiting: before anything is asked that could need it (shim.mjs). */
async function sendWaiting() { for (const [k, list] of [...waiting]) { waiting.delete(k); await sendLookPictures(list, undefined, k); } }
before.send = async (url, method) => { if (waiting.size && (method !== 'GET' || /\/_custom\/|^\/api\/picture/.test(url)) && !url.startsWith('/api/picture-batch/')) await sendWaiting(); };
/**
 * Keeps a canvas as a picture of the person's. The name it has is told: one of that name that is there already in the
 * folder stays, and this one gets a number after its name, unless `over`. They are named here as the store does (addPicture), so that
 * many can be sent at once.
 */
export async function keep(canvas, kind, name, { folder = '', over = false } = {}) {
  const k = PICS[kind], dir = folder ? folder.replace(/[^\p{L}\p{N} _.()-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  // (in a folder it is called <folder>_<name>: the folder's name isn't said twice)
  let base = slug(name, 36);
  const own = slug(dir, 40).toLowerCase();
  if (dir && base.toLowerCase().startsWith(`${own}_`)) base = base.slice(own.length + 1);
  if (!there.has(k)) { const l = await api(`/pictures/${k}`); there.set(k, { at: new Map(l.map((p) => [`${p.folder || ''}|${p.label || p.name}`, p.name])), names: new Set(l.map((p) => p.name)) }); }
  const have = there.get(k);
  let n = base;
  if (!over) for (let i = 2; have.at.has(`${dir}|${n}`); i++) n = `${base}_${i}`;
  const blob = new Blob([canvas.toBuffer('image/png')], { type: 'image/png' });
  let full;
  if (k === 'map') full = (await sendPicture(`/pictures/${k}/${n}?folder=${encodeURIComponent(dir)}`, blob)).name;   // (numbered as they come)
  else {
    const whole = (dir ? `${dir.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '') || 'folder'}_${n}` : n).slice(0, 40);
    full = have.at.get(`${dir}|${n}`) || whole;   // (`over`: it goes in the place of that one)
    for (let i = 2; !have.at.has(`${dir}|${n}`) && have.names.has(full); i++) full = `${whole.slice(0, 39 - String(i).length)}_${i}`;
    if (!waiting.has(k)) waiting.set(k, []);
    waiting.get(k).push({ name: full, label: n, folder: dir, blob });
  }
  have.at.set(`${dir}|${n}`, full); have.names.add(full);
  return { name: full, node: { _w: canvas.width, _h: canvas.height, _canvas: `_custom/${DIRS[kind] || PICS[kind]}/${full}.png` }, canvas };
}
/** Before each call: which pictures there are is asked again. */
export const forget = () => { there.clear(); waiting.clear(); };
/** After each call: what is still waiting is sent. */
export const settle = sendWaiting;
