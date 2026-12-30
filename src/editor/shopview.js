/**
 * The Cash Shop as the game shows it: its real window (UI/CashShop.img), drawn with the changes made here. Tabs, pages
 * and items answer to clicks as they do there; clicking an item selects it on the page.
 */
import { h } from './ui.js';
import { contentsOf, inOrder, isEquip, isPackage, placeOf } from './shop.js';

const W = 800, H = 600, LIST_X = 275, LIST_Y = 95, PER_PAGE = 10, PAGE_Y = 501, SUB_X = 280, SUB_Y = 76;
const TAB_X = 272, TAB_Y = 17, TAB_W = 51, TAB_HIT = { 1: [57, 69], 2: [107, 119], 3: [157, 169], 4: [209, 220], 5: [260, 272], 6: [311, 323], 7: [362, 374] };   // (where a tab is, left and right of the open one)
const DARK_BAR = new Set([5, 6, 7]);   // (tabs whose bar is dark: their sub-tabs are written in white)
const STICKERS = ['new', 'sale', 'hot', 'event'], STICKER_OFF = { new: 55, sale: 70, hot: 55, event: 63 };
const FONT = (bold) => `${bold ? 'bold ' : ''}12px Arial, "Segoe UI", sans-serif`;
let art = null;

/** The window's file and the pictures of it that are asked for, each loaded once. */
function artOf() {
  if (art) return art;
  const pics = new Map();
  art = { tree: null, load: fetch('/assets/UI/CashShop.img.json').then((r) => r.json()).then((t) => { art.tree = t; }),
    pic(node, then) {
      if (!node?._canvas) return null;
      let i = pics.get(node._canvas);
      if (!i) { i = new Image(); i.onload = then; i.src = `/assets/UI/${node._canvas}`; pics.set(node._canvas, i); }
      return i.complete && i.naturalWidth ? i : null;
    } };
  return art;
}
const icons = new Map();
/** The frame of an animated picture for now. */
function frameNow(set) {
  const list = [];
  for (let i = 0; set?.[i] !== undefined; i++) list.push(set[i]._uol !== undefined ? set[set[i]._uol] : set[i]);
  let t = performance.now() % (list.reduce((n, f) => n + (Number(f?.delay) || 100), 0) || 1);
  return list.find((f) => (t -= Number(f?.delay) || 100) < 0) || list[0] || null;
}

/** What draws a sub-tab on a canvas of 1600 by 1200: { p (page, hits), pages, first, draw, want, load, waits }. `on` as in shopView; `soon`: a picture has come, draw again. */
export function shopPaint(canvas, m, cat, sub, on, soon) {
  const ctx = canvas.getContext('2d'), a = artOf(), used = new Set(), p = { page: 0, hits: [] };
  const list = [...m.items.values()].filter((e) => e.now.OnSale && !e.now.Removed && placeOf(e.sn, e.now).join() === `${cat},${sub}` && !m.problems(e.sn).some((p) => p.bad)).sort((x, y) => inOrder([x.sn, x.now], [y.sn, y.now]));
  const cats = [...new Set(m.tabs.map((t) => t.cat))], pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const first = [...on.picked()].map((sn) => list.findIndex((e) => e.sn === sn)).find((i) => i >= 0);
  if (first !== undefined) p.page = Math.floor(first / PER_PAGE);
  const put = (node, x, y) => { const i = a.pic(node, soon); if (node?._canvas && !i) used.add(node._canvas); else used.delete(node?._canvas); if (i) ctx.drawImage(i, x, y); return i; };
  const text = (s, x, y, { color = '#000', bold = false } = {}) => { ctx.font = FONT(bold); ctx.textBaseline = 'top'; ctx.fillStyle = color; ctx.fillText(s, x, y); return ctx.measureText(s).width; };
  const clip = (s, w) => { ctx.font = FONT(false); if (ctx.measureText(s).width <= w) return s; while (s && ctx.measureText(`${s}..`).width > w) s = s.slice(0, -1); return `${s}..`; };
  const wide = (s, bold) => { ctx.font = FONT(bold); return ctx.measureText(s).width; };
  const hit = (x, y, w, hh, fn) => p.hits.push({ x, y, w, h: hh, fn });
  function icon(id, x, y) {
    const i = m.icons.get(id);
    if (!i) return;
    let img = icons.get(i.src);
    if (!img) { img = new Image(); img.onload = soon; img.src = i.src; icons.set(i.src, img); }
    if (!img.complete || !img.naturalWidth) { used.add(i.src); return; }
    used.delete(i.src);
    const o = i.o || [0, i.h];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - o[0] * 2, y - o[1] * 2, i.w * 2, i.h * 2);
    ctx.imageSmoothingEnabled = true;
  }
  const genderOf = (t) => {
    if (t.Gender === 0 || t.Gender === 1) return t.Gender;
    const id = isPackage(t.ItemId) ? contentsOf(t).map((sn) => m.at(sn)?.ItemId).find((n) => isEquip(n)) : t.ItemId, g = Math.floor(id / 1000) % 10;
    return t.Gender === 2 && isEquip(id) && (g === 0 || g === 1) ? g : -1;
  };
  function draw() {
    if (!a.tree) return;
    const C = a.tree, page = p.page;
    p.hits = [];
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, W, H);
    put(C.Base.backgrnd, 0, 0);
    put(C.CSTab.Tab[cat + 1], TAB_X, TAB_Y);
    // (each tab is a word on the strip: the shop's tabs in order, the ones it has nothing on too)
    for (let i = 1; i <= 7; i++) if (cats.includes(i) && i !== cat) hit(TAB_X + TAB_HIT[i][i < cat ? 0 : 1], TAB_Y + 22, TAB_W, 30, () => on.go(i, m.tabs.find((t) => t.cat === i).sub));
    let x = SUB_X;
    const subs = m.tabs.filter((t) => t.cat === cat), color = DARK_BAR.has(cat) ? '#fff' : '#000';
    subs.forEach((t, i) => {
      const w = text(t.name, x, SUB_Y, { color, bold: t.sub === sub }), at = t.sub;
      if (at !== sub) hit(x, SUB_Y - 2, w, 17, () => on.go(cat, at));
      x += w;
      if (i < subs.length - 1) x += text(' |', x, SUB_Y, { color });
    });
    if (!list.length) put(C.PicturePlate.NoItem, LIST_X + 2, LIST_Y + 83);
    list.slice(page * PER_PAGE, (page + 1) * PER_PAGE).forEach(({ sn, now: t }, i) => {
      const cx = LIST_X + 2 + 206 * (i % 2), cy = LIST_Y + 2 + 81 * Math.floor(i / 2);
      put(C.CSList.Base, cx, cy);
      icon(t.ItemId, cx + 7, cy + 73);
      text(clip(`${Math.floor(t.ItemId / 10000) === 180 && t.ItemId !== 1802100 ? '[PET]' : ''}${m.name(sn)}`, 112), cx + 82, cy + 6);
      const kind = STICKERS[t.Class], f = kind && frameNow(C.CSEffect[kind]);
      if (f) { const o = f.origin || [0, 0]; put(f, cx + 72 - STICKER_OFF[kind] - o[0], cy - o[1]); }
      const g = genderOf(t);
      if (g >= 0) put(C.CSIcon[g], cx + 57, cy + 58);
      const price = t.Price.toLocaleString('en-US');
      text(t.Count > 1 ? `${price} NX(${t.Count})` : `${price} NX`, cx + 78, cy + 32);
      const B = C.CSList, off = !t.Price;
      put(B.BtBuy.normal[0], cx + 80, cy + 53); put(B.BtGift[off ? 'disabled' : 'normal'][0], cx + 119, cy + 53); put(B.BtReserve[off ? 'disabled' : 'normal'][0], cx + 158, cy + 53);
      if (on.picked().has(sn)) { ctx.strokeStyle = '#1f66bd'; ctx.lineWidth = 3; ctx.strokeRect(cx + 1, cy + 1, 198, 78); }
      hit(cx, cy, 200, 80, () => { on.pick(sn); draw(); });
    });
    // the pages, ten to a group
    const group = Math.floor(page / 10), parts = [];
    if (group) parts.push(['◀', group * 10 - 1]);
    for (let n = group * 10; n < Math.min(pages, group * 10 + 10); n++) parts.push([String(n + 1), n]);
    if (pages > group * 10 + 10) parts.push(['▶', group * 10 + 10]);
    const sep = wide(' |', false), all = parts.reduce((n, [s, q]) => n + wide(s, q === page) + sep, -sep);
    let px = Math.round(LIST_X + 210 - all / 2);
    if (list.length) parts.forEach(([s, q], i) => { const w = text(s, px, PAGE_Y, { color: '#fff', bold: q === page }); hit(px - 4, PAGE_Y - 4, w + 8, 22, () => on.turn(q)); px += w; if (i < parts.length - 1) px += text(' |', px, PAGE_Y, { color: '#fff' }); });
  }
  const want = () => m.want(list.slice(p.page * PER_PAGE, (p.page + 1) * PER_PAGE).map((e) => e.now.ItemId), soon);
  return { p, pages, count: list.length, draw, want, load: a.load, pics: () => [...used] };
}
/** `on`: { pick(sn), picked() -> Set of SNs, go(cat, sub) }. Gives { el, stop }. */
export function shopView(m, cat, sub, on) {
  const canvas = h('canvas', { width: W * 2, height: H * 2, class: 'cs-canvas', tabIndex: 0, 'aria-label': 'The Cash Shop as the game shows it: arrow keys turn the pages' });
  let stopped = false, timer = 0;
  const soon = () => { if (!stopped && !timer) timer = requestAnimationFrame(() => { timer = 0; draw(); }); };
  const view = shopPaint(canvas, m, cat, sub, { ...on, turn: (n) => turn(n) }, soon), { p, pages, want } = view, draw = () => { if (!stopped) view.draw(); };
  const turn = (n) => { p.page = (n + pages) % pages; want(); draw(); };
  const at = (e) => { const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * H) / r.height; return p.hits.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h); };
  canvas.addEventListener('click', (e) => at(e)?.fn());
  canvas.addEventListener('pointermove', (e) => { canvas.style.cursor = at(e) ? 'pointer' : 'default'; });
  canvas.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]; if (by) { e.preventDefault(); turn(p.page + by); } });
  want(); view.load.then(() => { draw(); }, () => {});
  const beat = setInterval(soon, 100);
  return { el: canvas, stop() { stopped = true; clearInterval(beat); cancelAnimationFrame(timer); } };
}
