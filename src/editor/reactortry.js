/**
 * Trying a reactor out: it stands on a floor and is hit, stepped into, has a skill used or an item dropped on it, and
 * goes on by itself with time, as in the game: what moved it on picks the next state, the hit of the state it leaves is
 * played, and what it does is said when a player brings it to its end. What is shown is the record as it is now.
 */
import { h, fill } from './ui.js';
import { api } from './api.js';
import { WAYS, NOTHING, actWords, cleanDoes, movesOf, statesOf } from './reactordata.js';
import { playSound, hush } from './sounds.js';

const W = 720, H = 340, FLOOR = 270;
const frames = (o) => Object.keys(o || {}).filter((k) => /^\d+$/.test(k) && typeof o[k]?._canvas === 'string').sort((a, b) => a - b).map((k) => o[k]);

/** c: { rec, picSrc(node), names, gameSounds() } */
export function tryReactor(c) {
  const { rec } = c, images = new Map();
  let tree = rec.tree, state = '0', anim = null, at = 0, last = 0, over = false, inside = false, since = 0, waiting = [], stopped = false;
  const canvas = h('canvas', { width: W, height: H, class: 'try-canvas', 'aria-label': 'The reactor' }), ctx = canvas.getContext('2d'), says = h('ol', { class: 'try-log', 'aria-live': 'polite' }), bar = h('div', { class: 'side-buttons' }), now2 = h('p', { class: 'muted' });
  const image = (n) => { const url = c.picSrc(n); let i = images.get(url); if (!i) { i = new Image(); i.src = url; images.set(url, i); } return i.complete && i.naturalWidth ? i : null; };
  const tell = (text) => { says.prepend(h('li', null, text)); while (says.children.length > 12) says.lastChild.remove(); };
  const nameOf = (k, id) => c.names.get(`${k}:${id}`) || '';
  const idle = () => { anim = { list: frames(tree[state]), loop: Number(tree[state]?.repeat) === 1, then: null }; at = 0; };
  function reset() { state = '0'; over = false; inside = false; waiting = []; since = performance.now(); idle(); buttons(); }
  function does() {
    const d = cleanDoes(rec.does) || (rec.state?.assets ? null : NOTHING());
    if (!d) { tell('Here the game server does what it has for it: its own script and drops.'); return; }
    if (!d.drops.length && !d.acts.length) { tell('It does nothing.'); return; }
    for (const x of d.drops) {
      const hit = Math.random() * 1000000 < x.chance, many = x.min + Math.floor(Math.random() * (x.max - x.min + 1)), name = x.item ? nameOf('item', x.item) || `item ${x.item}` : 'mesos';
      if (hit) tell(`It drops ${many > 1 || !x.item ? `${many} ` : ''}${name}${x.quest ? ` (only for someone doing quest ${x.quest})` : ''}.`); else tell(`No ${name} this time (${x.chance / 10000}%).`);
    }
    for (const a of d.acts) { tell(`It ${{ monsters: 'brings out ', npc: 'has ', message: '', music: '', sound: '', warp: '' }[a.what]}${actWords(a, nameOf)}.`); if (a.what === 'sound') playSound(a.sound); }
  }
  /** Something happened to it: way i of its state. */
  function go(i) {
    const from = state, moves = movesOf(tree[from]), m = moves[i];
    if (!m || over) return;
    const to = String(m.node.state), then = movesOf(tree[to]), ends = !then.length, stays = to === from, back = !ends && then.every((x) => Number(x.node.state) < Number(to));
    tell(`${m.way ? WAYS[m.way].name : `Type ${m.node.type}`}: state ${from} to state ${to}.`);
    const own = rec.sounds && from in rec.sounds ? rec.sounds[from] : c.gameSounds()?.[from];
    const hit = [m.node.hit, tree[from]?.hit, tree.hit].map(frames).find((l) => l.length) || [];
    if (hit.length && own) playSound(own);
    state = to; since = performance.now();
    if (m.way !== 'time' && (ends || stays || back)) waiting.push(does);
    anim = { list: hit, loop: false, then: () => { for (const f of waiting.splice(0)) f(); if (ends) { over = true; anim = null; tell('It is gone, until it comes back.'); buttons(); } else idle(); } }; at = 0;
    buttons();
  }
  function buttons() {
    const moves = movesOf(tree[state]);
    now2.textContent = over ? 'It is gone.' : `State ${state}${moves.some((m) => m.way === 'time') ? `: goes on by itself after ${Number(tree[state].event.timeOut) || 0} ms` : ''}`;
    fill(bar, over ? null : moves.map((m, i) => (m.way === 'time' ? null : h('button', { type: 'button', class: 'primary', disabled: (m.way === 'enter' && inside) || (m.way === 'leave' && !inside && moves.length < 2), onclick: () => { if (m.way === 'enter') inside = true; if (m.way === 'leave') inside = false; go(i); } },
      m.way === 'item' ? `Drop ${Number(m.node[1]) || 1} × ${nameOf('item', Number(m.node[0])) || m.node[0]} on it` : m.way === 'skill' ? 'Use a skill of its near it' : m.way ? WAYS[m.way].name.replace(/^A hit/, 'Hit it') : `Type ${m.node.type}`))),
    h('button', { type: 'button', onclick: () => { tell('Back to state 0.'); reset(); } }, 'Start again'));
  }
  function tick(now) {
    if (stopped) return;
    const dt = Math.min(200, now - (last || now)); last = now;
    if (anim) {
      at += dt;
      const total = anim.list.reduce((s, f) => s + (Math.abs(Number(f.delay)) || 100), 0);
      if (anim.then && at >= total) { const f = anim.then; anim.then = null; f(); } else if (anim.loop && total) at %= total;
    }
    const timed = !over && !anim?.then ? movesOf(tree[state]).findIndex((m) => m.way === 'time') : -1;
    if (timed >= 0 && now - since >= (Number(tree[state].event.timeOut) || 0)) go(timed);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(128,128,128,0.25)'; ctx.fillRect(40, FLOOR, W - 80, 2);
    if (anim?.list.length) {
      let t = at, f = anim.list[anim.list.length - 1];
      for (const x of anim.list) { const d = Math.abs(Number(x.delay)) || 100; if (t < d) { f = x; break; } t -= d; }
      const i = image(f), k = Math.min(1.5, (FLOOR - 10) / Math.max(1, f.origin?.[1] || 1));
      if (i) { ctx.translate(W / 2, FLOOR); ctx.scale(k, k); ctx.drawImage(i, -(f.origin?.[0] || 0), -(f.origin?.[1] || 0)); }
    }
    requestAnimationFrame(tick);
  }
  const el = h('div', { class: 'try-reactor' }, canvas, now2, bar, says);
  const link = Number(tree.info?.link) || 0;
  if (link && !statesOf(tree).length) { fill(bar, h('p', { class: 'empty' }, 'Reading its states...')); api(`/c/reactor/${link}`).then((r) => { if (stopped) return; tree = { ...r.tree, info: rec.tree.info }; reset(); requestAnimationFrame(tick); }, (e) => fill(bar, h('p', { class: 'error' }, e.message))); }
  else { reset(); requestAnimationFrame(tick); }
  return { el, stop: () => { stopped = true; hush(); } };
}
