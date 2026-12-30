/**
 * Hit numbers in the Player tab: a set of digits (hits.js says how it is kept), hits of it playing over a monster, and
 * what makes its pictures: drawn on the board, brought in one by one, cut from one picture with all ten on it, or the
 * same digits in other colours. The game's own are changed here in the same way.
 */
import { isWhose, noneWords } from './whose.js';
import { h, fill, toast, dialog, ask, restartNotice, download } from './ui.js';
import { api, sendLookPictures, sendPicture } from './api.js';
import { pngOf, sized } from './picedit.js';
import { picturesWindow } from './pictures.js';
import { drawWindow, trimmed } from './drawboard.js';
import { drawHead, model } from './playerstage.js';
import { gifWriter } from './gif.js';
import { printOf } from './recolour.js';
import { MADE_PIC } from './uilook.js';
import { shared } from './preview.js';
import { BIGGER, CRIT_SMALL, DIGITS, GAME_COLOURS, GAME_HITS, HITS, HIT_COLOURS, HIT_GROUPS, colourDigit, cutTen, groupsOf, hasPictures, hitCanvas, isHits, layHit, overHits, placesOf, takeBackground } from './hits.js';

const isCanvas = (n) => !!n && typeof n === 'object' && typeof n._canvas === 'string', fail = (e) => toast(e.message, true);
const canvasOf = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(hh)) });
const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
const copyOf = (c) => { const o = canvasOf(c.width, c.height); ctxOf(o).drawImage(c, 0, 0); return o; };
/** How long a hit shows, how long of that it is solid, how far it rises, and how far apart the lines of one attack are: the client's own. */
const SHOWS = 1000, SOLID = 400, RISES = 30, LINE = 30, AFTER = 120;
const PLAYS = [['all', 'All'], ['hit', 'Hits'], ['crit', 'Criticals'], ['lines', 'Several lines'], ['miss', 'Miss']], VALUES = [7, 42, 318, 2764, 15093, 846201];

/** A digit's picture as it is on the server, kept: the game's ("Effect/...") or yours. */
const read = new Map();
function pictureAt(url) {
  if (!read.has(url)) read.set(url, (async () => { const img = new Image(); img.src = url; try { await img.decode(); } catch { read.delete(url); return null; } const c = canvasOf(img.naturalWidth, img.naturalHeight); ctxOf(c).drawImage(img, 0, 0); return c; })());
  return read.get(url);
}
const urlOf = (n) => `/assets/${n._canvas.startsWith('_custom/items/') ? 'Item' : 'Effect'}/${n._canvas}`;
let games = null;
/** The game's own rows, as its file has them. */
const gameRows = () => (games ??= fetch('/assets/Effect/BasicEff.img.json').then((r) => { if (!r.ok) throw new Error('The game’s numbers could not be read.'); return r.json(); }).catch((e) => { games = null; throw e; }));
/** Every picture of rows, read: (row, key) => { img, ox } or null. */
async function picturesOf(rows, groups) {
  const got = new Map();
  await Promise.all(groups.flatMap(placesOf).map(async ([row, key]) => { const n = rows[row]?.[key], img = isCanvas(n) ? await pictureAt(urlOf(n)) : null; if (img) got.set(`${row}/${key}`, { img, ox: n.origin?.[0] || 0 }); }));
  return got;
}

/** Hits playing over a monster (and over a character: what hits you). o = { groups: () => [...], gap: () => px }. */
function hitStage(o) {
  let pics = null, foe = null, me = null, play = 'all', own = 0, list = [], next = 0, step = 0, struck = -1e9, last = 0, back = 'day', zoom = 2;
  const c = h('canvas', { class: 'ph-view', 'aria-label': 'Hits as they show in the game' }), holder = h('div', { class: 'ph-holder' }, c), bar = h('div', { class: 'tool-row ph-bar' });
  shared().assets.json('Mob/1210102.img').then(async (t) => { if (!t) return; const frames = Object.keys(t.stand || {}).filter((k) => /^\d+$/.test(k)).map((k) => t.stand[k]); await shared().assets.preload([...frames, t.hit1?.[0]].filter(isCanvas)); foe = { frames, hit: t.hit1?.[0] }; });
  const mine = canvasOf(180, 180); drawHead(mine, { face: model.face, hair: model.hair, gender: model.gender }, { whole: true }).then(() => { me = mine; }, () => {});
  const at = (row, key) => pics?.get(`${row}/${key}`) || null;
  /** What shows next: [{ g, value }], one for each line. */
  function turn() {
    const i = step++, v = VALUES[i % 6], lines = (n, crits) => Array.from({ length: n }, (_, k) => ({ g: crits(k) ? 'crit' : 'hit', value: Math.floor(1000 + Math.random() * 98000) }));
    if (own) return [{ g: play === 'crit' || (play === 'all' && i % 2) ? 'crit' : HIT_GROUPS[play] && play !== 'hit' ? play : 'hit', value: own }];
    if (play === 'miss') return [{ g: 'hit', value: 0 }];
    if (play === 'lines') return lines(2 + (i % 3) * 2, (k) => (i + k) % 3 === 0);
    if (play !== 'all') return [{ g: play, value: play === 'hurt' && i % 7 === 6 ? 0 : v }];
    const n = i % 16;
    return n < 6 ? [{ g: 'hit', value: VALUES[n] }] : n === 6 ? [{ g: 'hit', value: 0 }] : n < 13 ? [{ g: 'crit', value: VALUES[n - 7] }] : lines(n === 13 ? 2 : n === 14 ? 4 : 6, (k) => (k + n) % 3 === 0);
  }
  function draw(now) {
    const dt = Math.min(100, now - last), dpr = window.devicePixelRatio || 1, w = Math.max(1, holder.clientWidth), hh = Math.max(1, holder.clientHeight); last = now;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hh * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    const g = c.getContext('2d'), k = Math.max(1, Math.round(zoom * dpr)), W = c.width / k, H = c.height / k;
    g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = false;
    const top = scene(g, W, H, now, now - struck);
    if (!pics) return;
    next -= dt;
    if (next <= 0) { const l = turn(); l.forEach((q, line) => list.push({ ...q, line, t: -line * AFTER })); if (l.some((q) => q.value) && !isHurt()) struck = now; next = 1000 + l.length * AFTER; }
    for (const n of list) {
      n.t += dt;
      if (n.t < 0) continue;
      n.parts ||= layHit(at, n.g, n.value, o.gap());
      if (!n.parts) { n.t = 0; if (++n.waited > 300) n.t = SHOWS; continue; }
      number1(g, n, Math.round(W / 2), top);
    }
    list = list.filter((n) => n.t < SHOWS);
  }
  const isHurt = () => play === 'hurt' || play === 'heal';
  /** What is behind the numbers, and who is hit (`since`: how long ago, ms). Gives the height the numbers start at. */
  function scene(g, W, H, now, since) {
    const floor = Math.round(H - 26), x = Math.round(W / 2);
    g.fillStyle = back === 'day' ? '#9fd4ef' : back === 'dark' ? '#20242e' : '#f3f4f6'; g.fillRect(0, 0, W, H);
    g.fillStyle = back === 'day' ? '#6faa4f' : back === 'dark' ? '#33394a' : '#d9dce2'; g.fillRect(0, floor, W, H);
    let top = floor - 60;
    if (isHurt()) { if (me) { g.drawImage(me, x - 45, floor - 82, 90, 90); top = floor - 66; } } else if (foe) {
      const n = since < 300 && foe.hit ? foe.hit : foe.frames[Math.floor(now / 180) % foe.frames.length], s = shared().assets.slice(n);
      if (s) g.drawImage(s.img, s.x, s.y, s.w, s.h, x - (n.origin?.[0] || 0), floor - (n.origin?.[1] || 0), s.w, s.h);
      top = floor + (foe.frames[0].head?.[1] ?? -60) - 15;
    }
    return top;
  }
  /** One number at `n.t` ms after it came up. */
  function number1(g, n, x, top) {
    const y = Math.round(top - n.line * LINE - (RISES * n.t) / SHOWS);
    g.globalAlpha = n.t <= SOLID ? 1 : Math.max(0, (SHOWS - n.t) / (SHOWS - SOLID));
    for (const p of n.parts) if (p.clip) g.drawImage(p.img, 0, 0, p.clip, p.img.height, x + p.x, y + p.y, p.clip, p.img.height); else g.drawImage(p.img, x + p.x, y + p.y);
    g.globalAlpha = 1;
  }
  /** What plays now, saved as a GIF that goes round: with All, a hit, a critical and several lines. */
  async function saveGif() {
    if (gif.disabled) return;
    if (!pics || !(isHurt() ? me : foe)) { toast('Its pictures are still being read. Try again in a moment.', true); return; }
    gif.disabled = true; gif.textContent = 'Making it...';
    const was = step, hits = [];
    let end = 0, all = 0;
    const turns = own ? (play === 'all' ? 2 : 1) : play === 'all' ? [0, 9, 14] : play === 'miss' ? 1 : 3;
    try {
      step = own ? 0 : play === 'lines' ? 0 : 2;
      for (const i of Array.isArray(turns) ? turns : Array.from({ length: turns }, () => null)) {
        if (i !== null) step = i ? i : 3;
        const l = turn(), t0 = end;
        l.forEach((q, line) => { const parts = layHit(at, q.g, q.value, o.gap()); if (parts) hits.push({ ...q, line, parts, from: t0 + line * AFTER }); });
        if (l.some((q) => q.value) && !isHurt()) hits.push({ struck: t0 });
        all = Math.max(all, l.length); end = t0 + 1000 + l.length * AFTER;
      }
      const wide = Math.max(0, ...hits.flatMap((n) => (n.parts || []).map((p) => Math.max(-p.x, p.x + p.img.width)))), W = Math.max(150, Math.min(400, Math.ceil(wide) * 2 + 20)), H = 26 + 75 + 45 + RISES + (all - 1) * LINE;
      const cv = canvasOf(W, H), g = ctxOf(cv), out = gifWriter(W, H, zoom), each = 40;
      g.imageSmoothingEnabled = false;
      for (let t = 0, n = 0; t < end; t += each, n++) {
        const blow = hits.filter((x) => x.struck <= t).map((x) => t - x.struck).pop() ?? 1e9, top = scene(g, W, H, t, blow);
        for (const x of hits) if (x.parts && t >= x.from && t < x.from + SHOWS) number1(g, { ...x, t: t - x.from }, Math.round(W / 2), top);
        out.add(g.getImageData(0, 0, W, H).data, each);
        if (n % 6 === 5) { gif.textContent = `Making it... ${Math.round((100 * t) / end)}%`; await new Promise((ok) => { setTimeout(ok, 0); }); }
      }
      download(out.done(), `${String(o.name?.() || '').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'hit numbers'}.gif`);
    } catch (e) { toast(`The GIF could not be made: ${e.message}`, true); }
    step = was; gif.disabled = false; gif.textContent = 'Download GIF';
  }
  const gif = h('button', { type: 'button', title: 'Save it as a GIF, as it plays here: with the number, the background and the size picked', onclick: saveGif }, 'Download GIF');
  const tick = (now) => { if (c.isConnected && holder.clientWidth) draw(now); else last = now; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const seg = (items, now, label, fn) => h('div', { class: 'segmented', role: 'group', 'aria-label': label }, items.map(([v, n]) => h('button', { type: 'button', class: v === now ? 'on' : null, 'aria-pressed': v === now, onclick: () => fn(v) }, n)));
  const restart = () => { list = []; next = 0; step = 0; };
  const number = h('input', { type: 'number', class: 'short', min: 1, max: 999999, placeholder: 'any', 'aria-label': 'Only this number', oninput: (e) => { own = Math.min(999999, Math.max(0, Math.round(Number(e.target.value)) || 0)); restart(); } });
  function drawBar() {
    const plays = [...PLAYS, ...(o.groups().includes('hurt') ? [['hurt', 'You are hit'], ['heal', 'Healing']] : [])];
    if (!plays.some(([k]) => k === play)) play = 'all';
    fill(bar, seg(plays, play, 'What plays', (v) => { play = v; restart(); drawBar(); }), h('label', null, 'Only ', number), seg([['day', 'Day'], ['dark', 'Dark'], ['light', 'Light']], back, 'What is behind it', (v) => { back = v; drawBar(); }), seg([[1, '1×'], [2, '2×'], [3, '3×']], zoom, 'How large', (v) => { zoom = v; drawBar(); }));
  }
  drawBar();
  return {
    el: holder, bar, drawBar, gif, /** New pictures, all of them read already: hits on their way keep the ones they began with. */
    put(next2) { pics = next2; }, play(v) { if (play !== v) { play = v; restart(); drawBar(); } },
  };
}

/** x: what the Player tab gives (playertab.js), and the parts it shares with the coupons (playersell.js). */
export function playerHits(x) {
  const { btn } = x, rec = () => x.rec(), numbers = () => ((rec().tree.own ??= {}).numbers ??= { gap: 0, bigger: BIGGER });
  let group = 'hit', at = null, pics = null, base = null, seq = 0;   // the group open, the place picked, the pictures shown
  const isGame = () => rec()?.kind === 'hits', groups = () => groupsOf(rec() ? rec().kind : 'hits');
  const stage = hitStage({ name: () => rec()?.words?.name || GAME_HITS.name, groups, gap: () => Number((rec() ? rec().tree.own?.numbers : x.own().hitsNow)?.gap) || 0 });
  const el = h('div', { class: 'pl-left' }, stage.el, stage.bar);
  /** What each place shows when a record has nothing for it: the game's, with the changes to it that are published. */
  const under = async () => (base = overHits(await gameRows(), rec() && !isGame() ? x.own().hitsNow : null));
  async function refresh() {
    const mine = ++seq, rows = overHits(await under(), rec() ? rec().tree.own?.numbers : x.own().hitsNow), got = await picturesOf(rows, groups());
    if (mine !== seq) return;
    pics = got; stage.put(got); drawCells();
  }
  const nodeAt = (row, key) => rec().tree.own?.numbers?.[row]?.[key] || null;
  const picAt = (row, key) => pics?.get(`${row}/${key}`) || null;

  // ---------------------------------------------------------------- the pictures
  const folder = () => (isGame() ? 'Hit numbers of the game' : String(rec().words?.name || 'Hit numbers').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) || 'Hit numbers');
  /** Keeps pictures ([row, key, canvas, more]) and puts each in its place: its point is as far across it as the one's before. */
  async function put(list) {
    const r = rec(), stamp = Date.now().toString(36), all = await under(), dir = folder(), sent = [], out = [];
    for (const [i, [row, key, c, more]] of list.entries()) {
      // one you drew or brought in is kept in the set's folder; one made here is called after what is in it, so the same one is kept once
      const own = more?.own, name = own ? `n${stamp}${i}-${row.slice(2).toLowerCase()}-${key}` : MADE_PIC + printOf(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, c.width, c.height), like = all[row]?.[key], ox = more?.ox ?? Math.round(((like?.origin?.[0] || 0) / (like?._w || 1)) * c.width);
      sent.push({ name, label: name, folder: own ? dir : '', blob: await pngOf(c) });
      out.push([row, key, { origin: [ox, c.height - 1], z: 0, _w: c.width, _h: c.height, _canvas: `_custom/items/${name}.png`, ...(more?.from ? { from: more.from } : {}), ...(more?.made ? { made: 1 } : {}) }]);
    }
    await sendLookPictures(sent, undefined, 'item');
    if (rec() !== r) throw new Error('Something else was opened meanwhile, so the pictures were not put in.');
    const n = numbers();
    for (const [row, key, node] of out) (n[row] ??= {})[key] = node;
  }
  /** The first digits that go with digits of the group's other row, larger by as much as is asked for. */
  const larger = (g, list) => { const by = numbers().bigger / 100; return by ? list.filter(([row, key]) => row === HIT_GROUPS[g].small && DIGITS.includes(key)).map(([, key, c]) => [HIT_GROUPS[g].big, key, sized(c, c.width * by, c.height * by), { made: 1 }]) : []; };
  /** Digits of a new shape: they, and the first digits made from them. */
  async function putDigits(g, list) { await put([...list, ...larger(g, list)]); x.touch(); await refresh(); }
  const busy = async (says, fn) => { toast(says); try { await fn(); } catch (e) { fail(e); } };

  const nameOfPlace = (row, key) => { const g = Object.values(HIT_GROUPS).find((q) => q.big === row || q.small === row); return key === 'Miss' ? 'Miss' : key === 'effect' ? 'The splash behind it' : `${key}${row === g.big ? ', as the first digit' : ''}`; };
  /** Draws a place on the board, with hits of it playing beside. */
  async function drawPlace(row, key) {
    const g = groups().find((k) => HIT_GROUPS[k].big === row || HIT_GROUPS[k].small === row), order = placesOf(g), i = order.findIndex(([r, k]) => r === row && k === key), then = order[i + 1];
    if (!pics) await refresh();
    const now = picAt(row, key), c = now ? copyOf(now.img) : canvasOf(32, 33), live = hitStage({ groups, gap: () => numbers().gap || 0 }), by = numbers().bigger / 100;
    live.play(key === 'Miss' ? 'miss' : g);
    let due = 0;
    const show = () => { due = 0; const t = trimmed(c); if (!t) return; const m = new Map(pics), k = now ? now.ox / now.img.width : 0.5; m.set(`${row}/${key}`, { img: t.canvas, ox: Math.round(k * t.canvas.width) }); if (by && row === HIT_GROUPS[g].small && DIGITS.includes(key)) { const b = sized(t.canvas, t.canvas.width * by, t.canvas.height * by); m.set(`${HIT_GROUPS[g].big}/${key}`, { img: b, ox: Math.round(k * b.width) }); } live.put(m); };
    show();
    const done = await drawWindow({ title: `Draw: ${nameOfPlace(row, key)} (${HIT_GROUPS[g].name.toLowerCase()})`, pixels: c, onChange: () => { due ||= requestAnimationFrame(show); }, beside: () => h('div', { class: 'draw-beside ph-beside' }, live.el, live.bar), next: then && then[0] === row ? nameOfPlace(...then) : null,
      shades: () => Promise.resolve(HIT_COLOURS.map((q) => ({ name: q.name, colours: [...new Set([...q.fill, q.edge, q.line])] }))) });
    if (!done) return;
    const t = trimmed(c);
    if (!t) { toast('Nothing is drawn on it, so it was not kept.'); return; }
    at = [row, key];
    try { await putDigits(g, [[row, key, t.canvas, { own: true }]]); } catch (e) { fail(e); return; }
    if (done === 'next') await drawPlace(...then);
  }
  async function pickPlace(row, key) {
    const p = await picturesWindow('item', { pick: true });
    if (!p) return;
    const img = await pictureAt(`/assets/Item/_custom/items/${p.name}.png?${Date.now()}`), t = img && trimmed(img), g = groups().find((k) => HIT_GROUPS[k].big === row || HIT_GROUPS[k].small === row), now = picAt(row, key);
    if (!t) { toast('There is nothing on that picture.', true); return; }
    const k = now ? now.img.height / t.canvas.height : 1, fits = Math.abs(k - 1) < 0.25 || !await ask(`It is ${t.canvas.width} × ${t.canvas.height}; the one there is ${now.img.width} × ${now.img.height}. Make it as tall as that?`, 'Make it as tall');
    await busy('Bringing it in...', () => putDigits(g, [[row, key, fits ? t.canvas : sized(t.canvas, t.canvas.width * k, t.canvas.height * k), { own: true }]]));
  }

  // ---------------------------------------------------------------- colours
  const colour = (label, value, fn) => h('label', { class: 'pl-colour' }, h('span', null, label), h('input', { type: 'color', value, oninput: (e) => fn(e.target.value) }));
  /** The picture a place is coloured from, and what is kept of that. */
  async function sourceOf(row, key) {
    const n = nodeAt(row, key), from = n?.from, like = base[row]?.[key];
    if (from === 'game' || !n) return { img: await pictureAt(urlOf(like)), ox: like.origin?.[0] || 0, from: 'game' };
    const img = isCanvas(from) ? await pictureAt(urlOf(from)) : null;
    return img ? { img, ox: from.origin?.[0] || 0, from } : { img: await pictureAt(urlOf(n)), ox: n.origin?.[0] || 0, from: { origin: n.origin, _w: n._w, _h: n._h, _canvas: n._canvas } };
  }
  async function coloursWindow() {
    await under();
    const all = groups(), on = new Set(isGame() ? [group] : ['hit', 'crit']), kept = numbers().paint?.[group], p = structuredClone(kept || GAME_COLOURS[group]), sources = new Map();
    for (const g of all) for (const [row, key] of placesOf(g)) if (base[row]?.[key]) sources.set(`${row}/${key}`, [g, row, key, await sourceOf(row, key)]);
    const live = hitStage({ groups, gap: () => numbers().gap || 0 }), ten = h('canvas', { class: 'ph-ten', 'aria-label': 'The ten digits in these colours' }), stops = h('div', { class: 'tool-row' }), lines = h('div', { class: 'tool-row' });
    let made = new Map(), due = 0;
    if (group !== 'hit') live.play(group);
    const work = () => {
      due = 0; made = new Map(); const show = new Map(pics);
      for (const [k, [g, , key, s]] of sources) { if (!on.has(g) || !s.img) continue; const c = copyOf(s.img), x2 = ctxOf(c), d = x2.getImageData(0, 0, c.width, c.height); colourDigit(d.data, c.width, p, key === 'effect'); x2.putImageData(d, 0, 0); made.set(k, c); show.set(k, { img: c, ox: s.ox }); }
      live.put(show);
      const g = all.find((q) => on.has(q)) || group, l = DIGITS.map((d) => show.get(`${HIT_GROUPS[g].small}/${d}`)?.img).filter(Boolean), k = 2, line = (i) => l.slice(i * 5, i * 5 + 5), high = Math.max(...l.map((c) => c.height)) * k + 6;
      ten.width = Math.max(...[0, 1].map((i) => line(i).reduce((n, c) => n + c.width * k + 6, 0))); ten.height = high * 2;
      const t = ten.getContext('2d'); t.imageSmoothingEnabled = false;
      for (const i of [0, 1]) { let at2 = 0; for (const c of line(i)) { t.drawImage(c, at2, high * (i + 1) - 3 - c.height * k, c.width * k, c.height * k); at2 += c.width * k + 6; } }
    };
    const soon = () => { due ||= requestAnimationFrame(work); };
    const draw = () => {
      fill(stops, p.fill.map((c, i) => h('span', { class: 'ph-stop' }, h('input', { type: 'color', value: c, 'aria-label': i === 0 ? 'The top' : i === p.fill.length - 1 ? 'The bottom' : `Colour ${i + 1}`, oninput: (e) => { p.fill[i] = e.target.value; soon(); } }), p.fill.length > 1 ? btn('×', () => { p.fill.splice(i, 1); draw(); soon(); }, { class: 'quiet', 'aria-label': 'Take this colour out' }) : null)), p.fill.length < 6 ? btn('+ colour', () => { p.fill.push(p.fill[p.fill.length - 1]); draw(); soon(); }) : null, btn('Upside down', () => { p.fill.reverse(); draw(); soon(); }));
      fill(lines, colour('The line round it', p.edge, (v) => { p.edge = v; soon(); }), colour('The outline', p.line, (v) => { p.line = v; soon(); }), on.has('crit') ? colour('The splash’s glow', p.glow, (v) => { p.glow = v; soon(); }) : null);
    };
    const go = h('button', { type: 'button', class: 'primary' }, 'Use these colours');
    draw(); work();
    await dialog('The colours of all ten', (close) => {
      go.onclick = async () => {
        if (!on.size) { toast('Tick what gets them.'); return; }
        go.disabled = true; go.textContent = 'Making the pictures...';
        try {
          await put([...made].map(([k, c]) => { const [, row, key, s] = sources.get(k); return [row, key, c, { from: s.from, ox: s.ox, made: nodeAt(row, key)?.made }]; }));
          const n = numbers(); n.paint = { ...n.paint }; for (const g of on) n.paint[g] = structuredClone(p);
          x.touch(); await refresh(); close(true);
        } catch (e) { fail(e); go.disabled = false; go.textContent = 'Use these colours'; }
      };
      return [h('div', { class: 'ph-colours' }, h('div', { class: 'ph-try' }, live.el, live.bar, h('div', { class: 'ph-tenbox' }, ten)), h('div', { class: 'ph-how' },
        h('strong', null, 'For'), h('div', { class: 'tool-row' }, all.map((g) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on.has(g), onchange: (e) => { if (e.target.checked) on.add(g); else on.delete(g); draw(); soon(); } }), HIT_GROUPS[g].name))),
        h('strong', null, 'Ready made'), h('div', { class: 'pl-colours' }, HIT_COLOURS.map((q) => btn([h('span', { class: 'pl-dot', style: { background: `linear-gradient(${q.fill.length > 1 ? q.fill.join(', ') : `${q.fill[0]}, ${q.fill[0]}`})` } }), q.name], () => { Object.assign(p, structuredClone({ fill: q.fill, edge: q.edge, line: q.line, glow: q.glow })); draw(); soon(); }))),
        h('strong', null, 'From top to bottom'), stops, lines, h('p', { class: 'muted' }, 'The shapes stay as they are. It can be done again at any time: it always begins from the digits as they were drawn.'))),
      h('div', { class: 'dialog-foot' }, btn('Leave them as they are', () => close(null)), go)];
    }, { wide: true });
  }

  // ---------------------------------------------------------------- one picture with all ten
  async function sheetWindow() {
    const p = await picturesWindow('item', { pick: true });
    if (!p) return;
    const img = await pictureAt(`/assets/Item/_custom/items/${p.name}.png?${Date.now()}`);
    if (!img) { toast('That picture could not be read.', true); return; }
    const d0 = ctxOf(img).getImageData(0, 0, img.width, img.height), plain = d0.data[3] > 250;
    const o = { lines: img.width / img.height < 4 ? 2 : 1, first: 0, bare: plain, on: new Set(isGame() ? [group] : ['hit', 'crit']), tall: 33 }, view = h('canvas', { class: 'ph-sheet', 'aria-label': 'Where it is cut' }), says = h('p', { class: 'muted' });
    let from = img, ten = [];
    const work = () => {
      from = copyOf(img);
      if (o.bare) { const g = ctxOf(from), d = g.getImageData(0, 0, img.width, img.height); takeBackground(d.data, img.width, img.height); g.putImageData(d, 0, 0); }
      ten = cutTen(ctxOf(from).getImageData(0, 0, from.width, from.height).data, from.width, from.height, o.lines);
      const k = Math.max(1, Math.min(4, Math.floor(640 / from.width))), g = view.getContext('2d'); view.width = from.width * k; view.height = from.height * k; g.imageSmoothingEnabled = false; g.drawImage(from, 0, 0, view.width, view.height);
      const px = Math.max(1, view.width / 640); g.lineWidth = px; g.strokeStyle = '#ff2d8a'; g.font = `bold ${Math.round(13 * px)}px sans-serif`;
      ten.forEach((r, i) => { g.strokeRect(r.x * k + 0.5, r.y * k + 0.5, r.w * k - 1, r.h * k - 1); g.fillStyle = '#ff2d8a'; g.fillRect(r.x * k, r.y * k, 14 * px, 16 * px); g.fillStyle = '#fff'; g.fillText((i + o.first) % 10, r.x * k + 3 * px, r.y * k + 13 * px); });
      says.textContent = `Each is ${ten[0].h} pixels tall on it.`;
    };
    work();
    const ok = await dialog('Cut the ten digits out', (close) => [h('p', null, 'One picture with the digits beside each other. Each frame is one digit, with the number it becomes.'), h('div', { class: 'ph-sheetbox' }, view),
      h('div', { class: 'tool-row' }, h('label', null, 'They are in ', h('select', { onchange: (e) => { o.lines = Number(e.target.value); work(); } }, [[1, 'one line'], [2, 'two lines of five']].map(([v, n]) => h('option', { value: v, selected: v === o.lines }, n)))),
        h('label', null, 'beginning with ', h('select', { onchange: (e) => { o.first = Number(e.target.value); work(); } }, h('option', { value: 0 }, '0'), h('option', { value: 1 }, '1 (0 is last)'))), plain ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: o.bare, onchange: (e) => { o.bare = e.target.checked; work(); } }), 'Take its background out') : null),
      h('div', { class: 'tool-row' }, h('span', null, 'For'), groups().map((g) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: o.on.has(g), onchange: (e) => { if (e.target.checked) o.on.add(g); else o.on.delete(g); } }), HIT_GROUPS[g].name)), h('label', null, 'made ', h('input', { type: 'number', class: 'short', min: 8, max: 120, value: o.tall, onchange: (e) => { o.tall = Math.min(120, Math.max(8, Math.round(Number(e.target.value)) || 33)); e.target.value = o.tall; } }), ' pixels tall (the game’s: 33)')), says,
      h('p', { class: 'muted' }, 'Criticals are made a little larger, as the game’s are, and so are the first digits.'), h('div', { class: 'dialog-foot' }, btn('Leave it', () => close(null)), btn('Use them', () => (o.on.size ? close(true) : toast('Tick what they are for.')), { class: 'primary' }))], { wide: true });
    if (!ok) return;
    await busy('Making the pictures...', async () => {
      const n = numbers(), list = [];
      if (!n.bigger) n.bigger = BIGGER;
      for (const g of o.on) {
        const tall = o.tall * (g === 'crit' ? CRIT_SMALL : 1), l = ten.map((r, i) => { const c = canvasOf(r.w, r.h); ctxOf(c).drawImage(from, -r.x, -r.y); return [HIT_GROUPS[g].small, String((i + o.first) % 10), sized(c, (r.w * tall) / r.h, tall)]; });
        list.push(...l, ...ten.map((r, i) => { const c = canvasOf(r.w, r.h), b = (tall * n.bigger) / 100; ctxOf(c).drawImage(from, -r.x, -r.y); return [HIT_GROUPS[g].big, String((i + o.first) % 10), sized(c, (r.w * b) / r.h, b), { made: 1 }]; }));
      }
      await put(list); x.touch(); await refresh();
      toast('The ten digits are in.');
    });
  }

  /** The criticals' digits made from the hits' of yours. */
  const fromHits = () => busy('Making the pictures...', async () => {
    const list = [];
    for (const [row, key] of placesOf('hit')) if (key !== 'Miss' && nodeAt(row, key)) { const s = picAt(row, key), c = s.img; list.push([row === 'NoRed1' ? 'NoCri1' : 'NoCri0', key, sized(c, c.width * CRIT_SMALL, c.height * CRIT_SMALL), { ox: Math.round(s.ox * CRIT_SMALL), made: nodeAt(row, key).made }]); }
    if (!list.length) { toast('Your hits are still the game’s.'); return; }
    await put(list); x.touch(); await refresh();
  });
  /** The first digits that were made from the others, made again. */
  const remake = () => busy('Making the first digits...', async () => {
    const list = [];
    for (const g of groups()) for (const d of DIGITS) if (nodeAt(HIT_GROUPS[g].small, d) && (nodeAt(HIT_GROUPS[g].big, d)?.made || !nodeAt(HIT_GROUPS[g].big, d))) list.push(...larger(g, [[HIT_GROUPS[g].small, d, picAt(HIT_GROUPS[g].small, d).img]]));
    if (list.length) await put(list);
    x.touch(); await refresh();
  });

  // ---------------------------------------------------------------- the panel
  let cells = [];
  function drawCells() {
    for (const [row, key, c] of cells) {
      const p = picAt(row, key), g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      if (!p) continue;
      const k = Math.min(1, c.width / p.img.width, c.height / p.img.height), w = p.img.width * k, hh = p.img.height * k;
      g.imageSmoothingEnabled = k < 1; g.drawImage(p.img, Math.round((c.width - w) / 2), Math.round(c.height - hh), w, hh);
    }
  }
  function cell(row, key, wide = false) {
    const c = h('canvas', { width: wide ? 100 : 44, height: wide ? 58 : 48 }), own = rec() && nodeAt(row, key), on = at?.[0] === row && at?.[1] === key;
    cells.push([row, key, c]);
    return btn([c], () => { at = [row, key]; x.panel(); }, { class: ['ph-cell', on ? 'on' : '', own ? 'own' : ''].join(' ').trim(), disabled: !rec(), title: `${nameOfPlace(row, key)}${own ? '' : ': the game’s'}`, 'aria-label': nameOfPlace(row, key), 'aria-pressed': on });
  }
  function digits() {
    cells = [];
    const q = HIT_GROUPS[group] || HIT_GROUPS.hit, more = [...(q.miss ? [[q.small, 'Miss']] : []), ...(q.splash ? [[q.big, 'effect']] : [])];
    return [h('div', { class: 'segmented ph-groups', role: 'group', 'aria-label': 'Which numbers' }, groups().map((g) => btn(HIT_GROUPS[g].name, () => { group = g; at = null; stage.play(g); x.panel(); }, { class: g === group ? 'on' : null, 'aria-pressed': g === group }))),
      h('small', { class: 'muted' }, 'The digits'), h('div', { class: 'ph-ten-cells' }, DIGITS.map((d) => cell(q.small, d))), h('small', { class: 'muted' }, 'The first digit of a number'), h('div', { class: 'ph-ten-cells' }, DIGITS.map((d) => cell(q.big, d))), more.length ? h('div', { class: 'tool-row' }, more.map(([r, k]) => cell(r, k, true)), h('small', { class: 'muted' }, q.miss ? 'When it misses' : 'The splash behind it')) : null];
  }
  function panel() {
    if (!groups().includes(group)) group = 'hit';
    const n = numbers(), q = HIT_GROUPS[group], own = at && nodeAt(...at), any = placesOf(group).some(([r, k]) => nodeAt(r, k));
    const out = [...(isGame() ? [h('p', { class: 'muted' }, 'Everyone sees these who shows no set of their own. What you don’t change stays as the game has it.')] : [...x.nameParts(), x.iconPart(async () => { try { await makeIcon(); x.touch(); } catch (e) { fail(e); } }, 'Make its icon from the numbers')]),
      x.group('Its pictures', digits(),
        at ? h('div', { class: 'picked' }, h('strong', null, nameOfPlace(...at)), h('div', { class: 'tool-row' }, btn('Draw...', () => drawPlace(...at).catch(fail), { class: 'primary' }), btn('Picture...', () => pickPlace(...at).catch(fail)), own ? btn('Back to the game’s', () => { delete n[at[0]][at[1]]; x.touch(); refresh().catch(fail); }, { class: 'quiet' }) : h('span', { class: 'muted' }, 'It is the game’s.'))) : h('p', { class: 'muted' }, 'Click a digit to draw it, or to bring in a picture of it.'),
        h('div', { class: 'tool-row' }, btn('Colours of all ten...', () => coloursWindow().catch(fail)), btn('One picture with all ten...', () => sheetWindow().catch(fail)), group === 'crit' ? btn('From my hits', fromHits, { title: 'Your hits’ digits, a little larger' }) : null, any ? btn('All back to the game’s', async () => { if (!await ask(`Put all of these (${q.name.toLowerCase()}) back to the game’s?`, 'Put them back')) return; for (const [r, k] of placesOf(group)) if (n[r]) delete n[r][k]; if (n.paint) delete n.paint[group]; at = null; x.touch(); await refresh(); }, { class: 'quiet' }) : null)),
      x.group('How they stand', x.slider('Room between them', n.gap || 0, -12, 24, (v) => { numbers().gap = v; }, ' px'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!n.bigger, onchange: (e) => { numbers().bigger = e.target.checked ? BIGGER : 0; if (e.target.checked) remake(); else x.touch(); } }), 'Make the first digit from the others, larger'),
        n.bigger ? h('label', { class: 'field' }, 'Larger by (%)', h('input', { type: 'number', min: 0, max: 200, value: n.bigger - 100, onchange: (e) => { numbers().bigger = 100 + Math.min(200, Math.max(0, Math.round(Number(e.target.value)) || 0)); remake(); } })) : null,
        h('p', { class: 'muted' }, n.bigger ? 'It is made when you draw or bring in a digit; the game’s is larger by 19%. One you draw yourself is left alone.' : 'Draw the first digits yourself, in the second line above.'))];
    if (!isGame()) out.push(x.shopGroup([5, 5], 1500), x.group('How players use it', h('p', { class: 'muted' }, 'A double-click on it in the Cash tab puts these numbers on; again, and the ordinary ones are back. Using another set changes over. Everyone in the map sees them on the wearer’s hits, and they stay after a map or channel change and the next time they sign in.'),
      h('p', { class: 'muted' }, 'It is not used up. When it was sold for some days it goes when they are over, and the ordinary numbers are back; so are they when it is thrown away or put in storage.')));
    requestAnimationFrame(drawCells);
    return out;
  }

  // ---------------------------------------------------------------- the list, a new one
  async function makeIcon() {
    if (!pics) await refresh();
    // one digit as it is, when one fits: made smaller it would be blurred
    const one = [...'75324689', '1', '0'].map((d) => picAt('NoRed0', d)?.img).find((i) => i && i.width <= 32 && i.height <= 32), c = one || hitCanvas(canvasOf, (r, k) => picAt(r, k), 'hit', 25, numbers().gap || 0), k = Math.min(1, 32 / c.width, 32 / c.height), s = sized(c, c.width * k, c.height * k), o = canvasOf(32, 32);
    ctxOf(o).drawImage(s, Math.floor((32 - s.width) / 2), Math.floor((32 - s.height) / 2));
    const p = await sendPicture(`/pictures/item/n${rec().id}-icon-${Date.now().toString(36)}?folder=Icons`, await pngOf(o)), node = { origin: [0, 32], z: 0, _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png` };
    rec().tree.info = { ...rec().tree.info, icon: node, iconRaw: structuredClone(node) };
  }
  async function newOne() {
    await x.loadOwn();
    const mine = x.own().hits, start = await dialog('New hit numbers', (close) => [h('p', null, 'What do they start from? Everything can be changed afterwards.'), h('div', { class: 'ph-starts' },
      [['colours', 'The game’s, in other colours', 'All ten at once, with a preview'], ['draw', 'Draw them myself', 'One digit after the other, from the game’s'], ['sheet', 'One picture with all ten', 'Cut up for you'], ['plain', 'The game’s, as they are', 'To change by hand']].map(([k, n, s]) => btn([h('strong', null, n), h('small', { class: 'muted' }, s)], () => close(k)))),
      mine.length ? [h('p', { class: 'muted' }, 'Or a copy of one of yours:'), h('div', { class: 'pl-emotes' }, mine.map((r) => btn(r.name || r.id, () => close(r.id))))] : null]);
    if (!start) return;
    try {
      const { id } = await api(`/player/free-item/${HITS[0]}/${HITS[1]}`), like = typeof start === 'number' ? await api(`/c/item/${start}`) : null;
      group = 'hit'; at = null;
      x.show({ kind: 'item', id, tree: { info: { ...(like ? structuredClone(like.tree.info) : {}), cash: 1 }, own: { numbers: like ? structuredClone(like.tree.own.numbers) : { gap: 0, bigger: BIGGER } } }, words: { name: like ? `${like.words.name} 2` : 'My hit numbers', desc: like?.words.desc || 'Double-click it to show these numbers when you hit a monster. Double-click it in the Equipment window to take it off.' }, state: { assets: false, draft: false, live: false } }, true);
      await refresh();
      if (start === 'colours') await coloursWindow(); else if (start === 'sheet') await sheetWindow(); else if (start === 'draw') await drawPlace('NoRed0', '0');
      if (!like && hasPictures(numbers())) { await makeIcon(); x.touch(true); }
    } catch (e) { fail(e); }
  }
  /** Begins a change of the game's own. */
  const change = () => { group = 'hit'; at = null; x.show({ kind: 'hits', id: GAME_HITS.id, tree: { own: { numbers: { gap: 0, bigger: BIGGER } } }, words: {}, state: { assets: false, draft: false, live: false } }, true); toast('They are yours to change now. The game’s own files stay as they are.'); };
  async function openGame() { await x.loadOwn(); if (x.own().gameHits) await x.open('hits', GAME_HITS.id); else x.look(); }
  const thumb = () => h('span', { class: 'pl-face ph-face', 'aria-hidden': 'true' }, '12');
  function rows(q, showGame, line, chip) {
    const own = x.own(), g = own.gameHits, hit = (r) => !q || String(r.id).startsWith(q) || String(r.name || '').toLowerCase().includes(q.toLowerCase());
    const game = btn([thumb(), h('span', null, h('strong', null, GAME_HITS.name), h('small', { class: 'muted' }, g ? 'changed by you' : 'as they are')), g ? chip(g) : null], openGame, { class: isGame() || (!rec() && x.looking()) ? 'on' : null });
    if (showGame === 'game') return [game];
    const l = own.hits.filter((r) => isWhose(r, showGame) && hit(r)).map((r) => line(r, x.icon(r.icon), String(r.id)));
    if (showGame === 'pack') return l.length ? l : h('p', { class: 'empty' }, noneWords(showGame, q));
    if (showGame !== 'mine') return [l, game];
    return l.length || g ? [l, g ? h('p', { class: 'muted pl-sub' }, 'The game’s, changed') : null, g ? game : null] : h('p', { class: 'empty' }, q ? 'Nothing by that number or name.' : 'Hit numbers are an item: whoever has used it shows its digits over what they hit. Make a set with New..., or change the game’s own: they are under Game’s.');
  }
  return {
    el, panel, newOne, rows, change, refresh, isHits: (r) => !!r && (r.kind === 'hits' || (r.kind === 'item' && isHits(r.id))),
    gif: stage.gif,
    opened() { at = null; group = 'hit'; pics = null; seq++; stage.put(null); stage.play('all'); stage.drawBar(); },
    gamePanel: () => { if (!groups().includes(group)) group = 'hit'; const p = [h('p', null, 'These are the game’s own numbers, for everyone who shows no set of their own.'), x.group('Its pictures', digits()), btn('Change them', change, { class: 'primary' }), h('p', { class: 'muted' }, 'What you change is kept in the customs folder. Unpublish it, and the game’s are back.')]; requestAnimationFrame(drawCells); return p; },
    problems() {
      const r = rec(), n = r.tree.own?.numbers, stop = [], note = [];
      if (!isGame() && !String(r.words?.name || '').trim()) stop.push('It has no name.');
      if (!hasPictures(n) && !(isGame() && n?.gap)) stop.push(isGame() ? 'Nothing is changed yet.' : 'All its digits are still the game’s: draw some, or give them other colours.');
      for (const g of groups()) for (const [row, what] of [[HIT_GROUPS[g].small, 'digits'], [HIT_GROUPS[g].big, 'first digits']]) { const l = DIGITS.filter((d) => nodeAt(row, d)).length; if (l && l < 10) note.push(`${HIT_GROUPS[g].name}: ${10 - l} of the ten ${what} are still the game’s.`); }
      return { stop, note };
    },
    published() { if (isGame()) restartNotice('Your hit numbers are published. Everyone sees them who shows no set of their own.', 'Voyage-Client'); else restartNotice(`${rec().words.name} is published. Players need the item to show them: put it on sale, or give it out in another way.`); },
  };
}
export { isHits };
