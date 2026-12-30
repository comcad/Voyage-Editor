/**
 * A monster's skill as it is used: a monster uses it beside a character, over and over. Its pictures are the record's as
 * they are now, changes not saved included. What lasts long in the game is cut short here.
 */
import { h, toast } from './ui.js';
import { api } from './api.js';
import { shared } from './preview.js';
import { CharacterLook, drawParts, setCharSprites, lookCanvases } from '../character.js';
import { frameAt, framesOf, lengthOf, stageGif } from './skillview.js';
import { EFFECTS, calledBy, partsOfSkill } from './mobskills.js';

const W = 340, H = 230, FLOOR = 195, MOB = 205, PLAYER = 95, NEAR = 292, REST = 600, LASTS = 2600;
/** Who uses it when no monster of yours does: a small one of the game's that has a pose for it. */
export const CASTER = 5120000;
/** A pose's frames, one that is another's followed ("../attack1/0"). */
function poseOf(tree, pose) {
  const out = {};
  for (const [k, v] of Object.entries(tree?.[pose] || {})) {
    let f = v;
    for (let i = 0, at = [pose]; i < 4 && typeof f?._uol === 'string'; i++) { const path = [...at]; for (const s of f._uol.split('/')) if (s === '..') path.pop(); else path.push(s); f = path.reduce((o, s) => o?.[s], tree); at = path.slice(0, -1); }
    out[k] = f;
  }
  return framesOf(out);
}
/** A number from 0 to 1, the same every time for the same `n`. */
const dice = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** `picOf(node)`: a picture's address as it is now. show(rec, slot, { mob, others }): `mob`: who uses it; `others`: the skills it does with it ([{ id, tree }]). */
export function mobSkillPreview(picOf) {
  const { assets, zmap } = shared();
  setCharSprites(false);
  const cv = h('canvas', { class: 'worn-canvas skill-canvas', width: W, height: H, 'aria-label': 'The skill being used by a monster' });
  let ctx = cv.getContext('2d'), missing = 0, rec = null, others = [], look = null, running = true, reach = false, alive = true, at = 0, last = 0;
  const mobs = new Map(), images = new Map();
  let caster = CASTER, arrivals = null;
  const play = h('button', { type: 'button', onclick: () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; } }, 'Pause');
  const slow = h('input', { type: 'checkbox' }), box = h('input', { type: 'checkbox', onchange: (e) => { reach = e.target.checked; } });
  const gif = h('button', { type: 'button', title: 'Save it as a GIF, as it is shown here: slowly and with its reach when those are ticked', onclick: () => saveGif() }, 'Download GIF');
  const el = h('div', { class: 'worn' }, cv, h('div', { class: 'worn-controls' }, play, h('label', { class: 'check' }, slow, 'Slowly'), h('label', { class: 'check' }, box, 'Show its reach'), gif));
  const img = (url) => {
    if (!images.has(url)) { if (images.size > 400) images.clear(); const i = new Image(); i.src = url; images.set(url, i); }
    const i = images.get(url);
    if (!i.complete) missing++;
    return i.complete && i.naturalWidth ? i : null;
  };
  /** A monster, read once: its frames (another's when it is drawn as that one). */
  function mobOf(id) {
    if (!mobs.has(id)) {
      const m = { tree: null };
      mobs.set(id, m);
      const read = async (n, deep = 0) => { const { tree: t } = await api(`/c/mob/${n}`); return t?.info?.link && deep < 3 ? read(Number(t.info.link), deep + 1) : t; };
      read(id).then((t) => { m.tree = t || {}; }, () => { m.tree = {}; });
    }
    if (!mobs.get(id).tree) missing++;
    return mobs.get(id).tree;
  }
  zmap.then(async () => { const l = new CharacterLook(assets, { skin: 0, face: 20000, hair: 30030, equips: [1040002, 1060002], gender: 0 }); await l.load(); assets.preload(lookCanvases(l, ['stand1'])); look = l; }).catch(() => {});
  assets.json('Effect/Summon.img').then((t) => { arrivals = t || {}; }, () => { arrivals = {}; });

  function pic(hit, x, y, url = picOf) {
    if (!hit) return;
    const { f, k } = hit, i = img(url(f));
    if (!i) return;
    const mix = (a, b, d) => { const from = f[a] ?? d; return from + ((f[b] ?? from) - from) * k; };
    ctx.save();
    ctx.globalAlpha *= f.a0 === undefined && f.a1 === undefined ? 1 : Math.max(0, Math.min(1, mix('a0', 'a1', 255) / 255));
    ctx.translate(Math.round(x), Math.round(y));
    const z = f.z0 === undefined && f.z1 === undefined ? 1 : mix('z0', 'z1', 100) / 100;
    ctx.scale(z, z);
    ctx.drawImage(i, -(f.origin?.[0] ?? 0), -(f.origin?.[1] ?? 0));
    ctx.restore();
  }
  const ofMob = (f) => `/assets/Mob/${f._canvas}`, ofEffect = (f) => `/assets/${f._canvas.startsWith('Effect/') ? '' : 'Effect/'}${f._canvas}`;
  /** A monster's frame in a pose, `t` ms in: its picture's place, its size and the top of its head. */
  function mobFrame(tree, pose, t, loop) {
    const list = poseOf(tree, pose), hit = frameAt(list, t, loop) || (list.length ? { f: list[list.length - 1], k: 1 } : null);
    return hit && { ...hit, head: hit.f.head ? hit.f.head : [0, -(hit.f.origin?.[1] ?? 60)] };
  }
  /** What a skill puts on monsters: its pictures over the head, or its icon. */
  function onMob(tree, t, x, y, head) {
    const g = tree.mob, list = framesOf(g);
    if (!list.length) return;
    if (Number(g.icon)) pic({ f: list[0], k: 0 }, x + head[0], y + head[1] + 16); else pic(frameAt(list, t, true), x + head[0], y + head[1]);
  }
  function cloud(tree, t, long) {
    const kinds = Object.keys(tree.tile || {}).filter((k) => /^\d+$/.test(k)).map((k) => framesOf(tree.tile[k])).filter((l) => l.length), { lt, rb } = tree;
    if (!kinds.length || !lt || !rb) return;
    const left = MOB + lt[0], right = MOB + rb[0], top = FLOOR + lt[1], low = FLOOR + rb[1], mid = (left + right) / 2, w = right - left, hh = low - top;
    ctx.save(); ctx.globalAlpha *= Math.min(1, t / 250, Math.max(0, (long - t) / 250));
    for (let x = left, n = 1; x < right; x += 35 + Math.floor(dice(n++) * 20)) {
      const cut = w > 0 ? hh * (Math.abs(x - mid) / w) * 0.5 : 0;
      for (let y = top + cut; y < low - cut; n++) { const k = kinds[Math.floor(dice(n * 7) * kinds.length)]; pic(frameAt(k, t + dice(n * 3) * 1500, true), x, y); y += (k[0]._h || 70) * 0.8; }
    }
    ctx.restore();
  }
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
    ctx.strokeStyle = 'rgba(128,128,128,0.35)'; ctx.beginPath(); ctx.moveTo(0, FLOOR + 0.5); ctx.lineTo(W, FLOOR + 0.5); ctx.stroke();
    if (!rec?.tree) return 0;
    const tree = mobOf(caster), pose = poseOf(tree, 'skill1').length ? 'skill1' : poseOf(tree, 'attack1').length ? 'attack1' : poseOf(tree, 'stand').length ? 'stand' : 'fly', idle = poseOf(tree, 'stand').length ? 'stand' : 'fly';
    const cast = Math.max(500, Math.min(2500, pose === idle ? 700 : lengthOf(poseOf(tree, pose)))), effect = framesOf(rec.tree.effect), all = [{ id: rec.id, tree: rec.tree }, ...others], aims = (s) => EFFECTS[partsOfSkill(s.id).type]?.aims;
    const total = Math.max(cast + LASTS, lengthOf(effect)) + REST;
    if (at >= total) at = 0;
    const { lt, rb } = rec.tree;
    if (reach && lt && rb) { ctx.fillStyle = 'rgba(220,38,38,0.10)'; ctx.strokeStyle = 'rgba(220,38,38,0.6)'; ctx.beginPath(); ctx.rect(MOB + lt[0] + 0.5, FLOOR + lt[1] + 0.5, rb[0] - lt[0], rb[1] - lt[1]); ctx.fill(); ctx.stroke(); }
    const t = at - cast, on = t >= 0 && t < LASTS, helps = all.some((s) => aims(s) === 'mobs');
    if (look?.loaded) { const parts = look.compose('stand1', 0); for (const p of parts) if (!assets.ready(p.node)) missing++; drawParts(ctx, assets, parts, PLAYER, FLOOR, true, 1, true); } else missing++;
    const m = at < cast ? mobFrame(tree, pose, at, false) : mobFrame(tree, idle, t, true), beside = helps ? mobFrame(tree, idle, at + 200, true) : null;
    pic(beside, NEAR, FLOOR, ofMob);
    pic(m, MOB, FLOOR, ofMob);
    // (called ones come out around it, each as its way of appearing says)
    if (on) for (const s of all.filter((x) => aims(x) === 'call')) {
      const way = framesOf(arrivals?.[Number(s.tree.summonEffect)]), after = way.length ? Math.min(500, lengthOf(way) / 2) : 0;
      [...new Set(calledBy(s.tree))].slice(0, 2).forEach((id, i) => { const x = i ? NEAR : 150, to = mobOf(id); if (t >= after) pic(mobFrame(to, poseOf(to, 'stand').length ? 'stand' : 'fly', t, true), x, FLOOR, ofMob); if (Number(s.tree.summonEffect) > 0) pic(frameAt(way, t), x, FLOOR, ofEffect); });
    }
    pic(frameAt(effect, at), MOB, FLOOR);
    if (on) for (const s of all) {
      const a = aims(s);
      if (a === 'self' || a === 'mobs') { if (m) onMob(s.tree, t, MOB, FLOOR, m.head); if (a === 'mobs' && beside) onMob(s.tree, t, NEAR, FLOOR, beside.head); }
      if (a === 'players') pic(frameAt(framesOf(s.tree.affected), t, true), PLAYER, Number(s.tree.affected?.pos) === 1 ? FLOOR - 65 : FLOOR);
      if (a === 'ground') cloud(s.tree, t, LASTS);
    }
    return total;
  }
  function saveGif() {
    if (!rec?.tree) return;
    const mine = rec;
    stageGif({ button: gif, canvas: cv, slowly: slow.checked, name: mine.words?.name || 'monster skill', waits: () => missing,
      draw: (own, t) => { const was = [ctx, rec, at]; ctx = own; rec = mine; at = t; missing = 0; try { return render(); } finally { [ctx, rec, at] = was; } } });
  }
  const loop = (now) => {
    if (!alive) return;
    if (el.isConnected) { if (running) at += Math.min(100, now - (last || now)) * (slow.checked ? 0.25 : 1); missing = 0; try { render(); } catch (e) { alive = false; toast(`The skill can’t be shown: ${e.message}`, true); } }
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { el, stop() { alive = false; }, show(next) { rec = next; }, with(mob, list) { caster = mob || CASTER; others = list || []; } };
}
