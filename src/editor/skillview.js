/**
 * A skill as it is used: a character casts it at a couple of monsters, over and over. Its pictures are the record's as
 * they are now, changes not saved included. The timing is close to the game's, not measured from it.
 */
import { h, toast, download } from './ui.js';
import { gifWriter } from './gif.js';
import { shared } from './preview.js';
import { CharacterLook, drawParts, setCharSprites, lookCanvases } from '../character.js';

import { TYPES, topOf } from './made.js';

const W = 340, H = 230, SPOT = 250, FLOOR = 190, FOES = [130, 75, 30], REST = 700;
/** The weapon the character holds for a skill, by the first type it works with (one everybody has). */
const HELD = { 30: 1302000, 31: 1312000, 32: 1322005, 33: 1332005, 37: 1372005, 38: 1382000, 40: 1402001, 41: 1412001, 42: 1422000, 43: 1432000, 44: 1442000, 45: 1452002, 46: 1462001, 47: 1472000, 48: 1482000, 49: 1492000 };
const isPic = (v) => v !== null && typeof v === 'object' && typeof v._canvas === 'string';
export const framesOf = (g) => Object.keys(g || {}).filter((k) => /^\d+$/.test(k) && isPic(g[k])).sort((a, b) => a - b).map((k) => g[k]);
const delayOf = (f) => Math.abs(Number(f.delay) || 100);
export const lengthOf = (list) => list.reduce((t, f) => t + delayOf(f), 0);
/** The frame showing `t` ms in: { f, k (how far through it) }; null when it is over (or, looping, never). */
export function frameAt(list, t, loop = false) {
  const all = lengthOf(list);
  if (!list.length || t < 0 || (!loop && t >= all)) return null;
  let at = loop ? t % all : t;
  for (const f of list) { if (at < delayOf(f)) return { f, k: at / delayOf(f) }; at -= delayOf(f); }
  return null;
}
/** A character standing (a canvas context's 0, 0 at its feet), for other windows to draw behind a skill's pictures. */
let plain = null;
export function standing() {
  const { assets, zmap } = shared();
  setCharSprites(false);
  plain ??= (async () => { await zmap; const l = new CharacterLook(assets, { skin: 0, face: 20000, hair: 30030, equips: [1040002, 1060002], gender: 0 }); await l.load(); assets.preload(lookCanvases(l, ['stand1'])); return l; })();
  let look = null;
  plain.then((l) => { look = l; }, () => {});
  return (ctx, alpha = 0.55) => { if (look?.loaded) drawParts(ctx, assets, look.compose('stand1', 0), 0, 0, false, alpha, true); };
}

/**
 * One time through what a preview shows (`canvas`), saved as a GIF twice its size. `draw(ctx, t)` draws the moment `t` and
 * says how long it all takes; `waits()`: whether what was just drawn still lacked something on its way.
 */
export async function stageGif({ button, canvas, slowly, name, draw, waits }) {
  if (button.disabled) return;
  const { width: W, height: H } = canvas, step = slowly ? 15 : 30, shown = slowly ? 60 : 30, own = h('canvas', { width: W, height: H }).getContext('2d', { willReadFrequently: true }), rest = (ms) => new Promise((r) => { setTimeout(r, ms); }), label = button.textContent;
  const back = (() => { for (let e = canvas; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && c !== 'transparent' && !/, 0\)$/.test(c)) return c; } return '#fff'; })();
  button.disabled = true; button.textContent = 'Making it...';
  try {
    const total = draw(own, 0), until = Date.now() + 8000;
    for (let lacks = true; lacks && Date.now() < until;) { lacks = false; for (let t = 0; t < total; t += step) { draw(own, t); lacks ||= !!waits(); } if (lacks) await rest(80); }
    const out = gifWriter(W, H, 2);
    for (let t = 0, n = 0; t < total; t += step, n++) {
      draw(own, t);
      own.globalCompositeOperation = 'destination-over'; own.fillStyle = back; own.fillRect(0, 0, W, H); own.globalCompositeOperation = 'source-over';
      out.add(own.getImageData(0, 0, W, H).data, shown);
      if (n % 4 === 3) { button.textContent = `Making it... ${Math.round((100 * t) / total)}%`; await rest(0); }
    }
    download(out.done(), `${String(name).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'skill'}.gif`);
  } catch (e) { toast(`The GIF could not be made: ${e.message}`, true); }
  button.disabled = false; button.textContent = label;
}

/** `picOf(node)`: a picture's address as it is now. show(rec, slot): shows the skill (only `slot` of its pictures when given). */
export function skillPreview(picOf) {
  const { assets, zmap } = shared();
  setCharSprites(false);
  const cv = h('canvas', { class: 'worn-canvas skill-canvas', width: W, height: H, 'aria-label': 'The skill being used' });
  let ctx = cv.getContext('2d'), missing = 0;   // (missing: pictures the last render had to leave out, still on their way)
  let rec = null, look = null, weapon = -1, foe = null, running = true, reach = false, alive = true, seq = 0, at = 0, last = 0;
  const play = h('button', { type: 'button', onclick: () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; } }, 'Pause');
  const slow = h('input', { type: 'checkbox' }), box = h('input', { type: 'checkbox', onchange: (e) => { reach = e.target.checked; } });
  const gif = h('button', { type: 'button', title: 'Save it as a GIF, as it is shown here: slowly and with its reach when those are ticked', onclick: () => saveGif() }, 'Download GIF');
  const el = h('div', { class: 'worn' }, cv, h('div', { class: 'worn-controls' }, play, h('label', { class: 'check' }, slow, 'Slowly'), h('label', { class: 'check' }, box, 'Show its reach')));
  const images = new Map();
  const img = (node) => {
    const url = picOf(node);
    if (!images.has(url)) { if (images.size > 400) images.clear(); const i = new Image(); i.src = url; images.set(url, i); }
    const i = images.get(url);
    if (!i.complete) missing++;
    return i.complete && i.naturalWidth ? i : null;
  };
  assets.json('Mob/0210100.img').then((t) => { foe = t; assets.preload([...framesOf(t?.stand), ...framesOf(t?.hit1)]); }).catch(() => {});
  async function dress(id) {
    const mine = ++seq;
    await zmap;
    const next = new CharacterLook(assets, { skin: 0, face: 20000, hair: 30030, equips: [1040002, 1060002, ...(id ? [id] : [])], gender: 0 });
    await next.load();
    if (mine === seq) look = next;
  }
  function pic(hit, x, y, turn = 0) {
    if (!hit) return;
    const { f, k } = hit, i = img(f);
    if (!i) return;
    const mix = (a, b, d) => { const from = f[a] ?? d; return from + ((f[b] ?? from) - from) * k; };
    ctx.save();
    ctx.globalAlpha = f.a0 === undefined && f.a1 === undefined ? 1 : Math.max(0, Math.min(1, mix('a0', 'a1', 255) / 255));
    ctx.translate(Math.round(x), Math.round(y)); if (turn) ctx.rotate(turn);
    const z = f.z0 === undefined && f.z1 === undefined ? 1 : mix('z0', 'z1', 100) / 100;
    ctx.scale(z, z);
    ctx.drawImage(i, -(f.origin?.[0] ?? 0), -(f.origin?.[1] ?? 0));
    ctx.restore();
  }
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
    ctx.strokeStyle = 'rgba(128,128,128,0.35)'; ctx.beginPath(); ctx.moveTo(0, FLOOR + 0.5); ctx.lineTo(W, FLOOR + 0.5); ctx.stroke();
    if (!rec?.tree) return 0;
    const t = rec.tree, own = t.own || {}, type = TYPES[own.type] ? own.type : 'attack', has = (k) => (TYPES[type].looks.includes(k) ? framesOf(t[k]) : []), top = t.level?.[topOf(t)] || {};
    const hits = ['attack', 'shot', 'magic'].includes(type), moves = type === 'teleport' || type === 'jump';
    const action = look?.has(t.action?.[0]) ? t.action[0] : type === 'jump' ? 'jump' : 'stand1', poseMs = look && action !== 'stand1' ? Array.from({ length: look.frameCount(action) }, (_, i) => look.delay(action, i)).reduce((a, b) => a + b, 0) : 0;
    const cast = [has('effect'), has('effect0')], ball = has('ball'), blow = has('hit'), reached = has('affected');
    const flies = ball.length > 0 && !['rain', 'area', 'sweep'].includes(own.shape), strike = Math.max(200, poseMs * 0.6), flight = flies ? 320 : 0, lines = Math.max(1, Math.min(15, Number(top.attackCount) || 1));
    const targets = hits ? Math.max(1, Math.min(FOES.length, Number(top.mobCount) || 1)) : 0;
    const total = Math.max(poseMs, ...cast.map(lengthOf), hits ? strike + flight + (targets - 1) * 80 + (lines - 1) * 120 + Math.max(300, lengthOf(blow)) : 0, reached.length ? 200 + lengthOf(reached) : 0, moves ? 700 : 0) + REST;
    if (at >= total) at = 0;
    if (reach && top.lt && top.rb) { ctx.fillStyle = 'rgba(42,120,214,0.12)'; ctx.strokeStyle = 'rgba(42,120,214,0.6)'; ctx.beginPath(); ctx.rect(SPOT + top.lt[0] + 0.5, FLOOR + top.lt[1] + 0.5, top.rb[0] - top.lt[0], top.rb[1] - top.lt[1]); ctx.fill(); ctx.stroke(); }
    const struck = (i) => at - strike - flight - (own.shape === 'pierce' || own.shape === 'sweep' ? i * 80 : i * 40);
    if (hits && foe) for (let i = targets - 1; i >= 0; i--) {
      const s = struck(i), hurt = s >= 0 && s < 250 + (lines - 1) * 120, f = frameAt(framesOf(hurt && framesOf(foe.hit1).length ? foe.hit1 : foe.stand), hurt ? 0 : at, true), a = f && assets.slice(f.f);
      if (f && !a) missing++;
      if (a) ctx.drawImage(a.img, a.x, a.y, a.w, a.h, FOES[i] - (f.f.origin?.[0] ?? 0) + (hurt ? -3 : 0), FLOOR - (f.f.origin?.[1] ?? 0), a.w, a.h);
    }
    let x = SPOT, y = FLOOR;
    if (type === 'teleport' && at > 250) x -= Math.min(200, Number(top.range) || 150);
    if (type === 'jump') { const k = Math.min(1, at / 700); x -= 170 * k; y -= Math.sin(k * Math.PI) * 75; }
    if (own.shape === 'rush' && at < total - REST / 2) x -= 110 * Math.min(1, at / strike);
    if (look?.loaded) {
      let frame = 0;
      if (at < poseMs) for (let left = at; frame < look.frameCount(action) - 1 && left >= look.delay(action, frame); frame++) left -= look.delay(action, frame);
      const pose = at < poseMs || type === 'jump' ? action : 'stand1';
      const parts = look.compose(pose, pose === action ? frame : 0);
      for (const p of parts) if (!assets.ready(p.node)) missing++;
      drawParts(ctx, assets, parts, Math.round(x), Math.round(y), false, 1, true);
    }
    for (const c of cast) pic(frameAt(c, at), type === 'teleport' ? SPOT : x, y);
    if (reached.length) for (const px of [SPOT, SPOT - 90]) pic(frameAt(reached, at - 200), px, FLOOR);
    for (let i = 0; i < targets; i++) {
      const s = struck(i), my = FLOOR - 22, k = 1 + (s / Math.max(1, flight));
      if (flies && s < 0 && k >= 0 && (own.shape !== 'pierce' && own.shape !== 'blast' ? true : i === 0)) pic(frameAt(ball, at, true), SPOT - 20 + (FOES[i] - SPOT + 20) * k, FLOOR - 30 + 8 * k);
      if (own.shape === 'pierce' && flies && i === 0 && s >= 0 && s < 250) pic(frameAt(ball, at, true), FOES[0] - s * 0.6, my);
      for (let l = 0; l < lines; l++) pic(frameAt(blow, s - l * 120), FOES[i], my);
    }
    return total;
  }
  /** One time through the skill, as it is shown here, saved as a GIF twice the size. */
  function saveGif() {
    if (!rec?.tree) return;
    const mine = rec;
    // (drawn apart from what is on the page, which goes on meanwhile)
    stageGif({ button: gif, canvas: cv, slowly: slow.checked, name: mine.words?.name || 'skill', waits: () => missing || !look?.loaded || !foe,
      draw: (own, t) => { const was = [ctx, rec, at]; ctx = own; rec = mine; at = t; missing = 0; try { return render(); } finally { [ctx, rec, at] = was; } } });
  }
  const loop = (now) => {
    if (!alive) return;
    if (el.isConnected) { if (running) at += Math.min(100, now - (last || now)) * (slow.checked ? 0.25 : 1); try { render(); } catch (e) { alive = false; toast(`The skill can’t be shown: ${e.message}`, true); } }
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return {
    el, gif, stop() { alive = false; },
    show(next) {
      rec = next;
      const own = rec.tree.own || {}, kind = Number(String(own.weapon || '').split(',')[0]) || (own.type === 'magic' ? 38 : own.type === 'shot' && !own.noAmmo && !own.uses ? 45 : own.type === 'attack' ? 30 : 0), id = HELD[kind] || 0;
      if (id !== weapon) { weapon = id; dress(id).catch(() => {}); }
    },
  };
}
