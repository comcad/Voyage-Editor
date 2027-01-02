/**
 * What makes the bar, or a window, a look's own all through: the bar without anything of the game's on it, its chat and quick
 * slots laid out anew, and pictures and texts of yours that are more than decoration: a gauge, a number that is kept up to date, the
 * character, a button that opens something (loginart.js and lookrules.js say what each can be; the client draws them by the same code).
 * Used by lookpieces.js for the page and for the AI tools.
 */
import { h } from './ui.js';
import { DOES, WHEN, GLYPHS, isIcon } from './loginart.js';
import { askValue, nameOfValue } from './lookvalues.js';
import { heldBy } from './lookrules.js';

/** What a character is told to be while a look is made. */
export const SAMPLE = { words: { name: 'Player', level: 180, job: 'Hero', guild: 'Voyage', alliance: '-', fame: 25, hp: 24310, maxhp: 30000, mp: 29631, maxmp: 30000, exp: '390,027,863', maxexp: '994,417,104', 'exp%': '39.221', str: 2066, dex: 400, int: 4, luk: 4, ap: 5, mesos: '12,772,997', channel: 1, slots: 24, maxslots: 48 }, parts: { hp: 0.81, mp: 0.99, exp: 0.392 } };
/** A figure where the character stands. */
export function drawFigure(ctx, x, y, k) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha *= 0.6; ctx.fillStyle = '#8fa3b8'; ctx.beginPath(); ctx.arc(0, -52, 17, 0, 7); ctx.fill(); ctx.beginPath(); ctx.roundRect(-12, -34, 24, 34, 7); ctx.fill(); ctx.restore(); }

const KEYS = [42, 82, 71, 73, 29, 83, 79, 81, 2, 3, 4, 5, 6, 7, 8, 9, 16, 17, 18, 19, 30, 31, 32, 33, 20, 21, 22, 23, 34, 35, 36, 37], LABEL = 'UI/UIWindow.img/KeyConfig/quickslotConfig/key/';
const ICONS_AT = [[654, 457], [689, 457], [724, 457], [759, 457], [654, 490], [689, 490], [724, 490], [759, 490]];
/** Which part of the bar a recorded drawing is: 'log', 'line' (the row it is typed in), 'slots', 'menu' or null (the bar itself). */
function partOf(o, i, raw) {
  if (/\/(GameMenu|ShortCut)\//.test(o.p || '')) return 'menu';
  if (/\/chatTarget$|\/Basic\.img\/Bt(Min|Max)\/|\/BtEmoji\//.test(o.p || '') || (o.k === 't' && o.x === 5 && o.y === 542)) return 'line';
  if (o.k === 'r' && o.w > 80 && o.w < 100 && o.y >= 380) return 'list';
  if (o.k === 't' && o.x === 8) return 'list';
  if (/\/VScr5\//.test(o.p || '') || (o.k === 'r' && o.w === 566) || (o.k === 't' && o.x === 3)) return 'log';
  if (/\/base\/quickSlot$/.test(o.p || '') || (o.k !== 't' && o.x >= 647 && o.y >= 449 && o.y + o.h <= 529)) return 'slots';
  return null;
}
/** Where the chat and the slots of a look's own are, on the bar's own 800 by 600: { log, line, slots: [x, y, w, h], shift: [x, y] }. */
export function barParts(B, edge) {
  const c = B?.chat, s = B?.slots, dx = c ? c.at[0] + heldBy(c.hold, edge) : 0, dy = c ? c.at[1] - 536 : 0, w = c?.w || 580, tall = c?.h || 70;
  return { shift: [dx, dy], w, tall, log: [dx, 531 - tall + dy, w - 14, tall], line: [dx, 536 + dy, w - 14, 22], slots: s ? [s.at[0] + heldBy(s.hold, edge), s.at[1], s.panels * 4 * s.step[0], 2 * s.step[1]] : null };
}
/**
 * The recorded bar as a look's settings lay it out: a list of drawings to go in place of `raw`. `sizeOf(path)`: [w, h] of a picture;
 * `menuAt`: where the thing that opens the menu is, for the menu to stand over ({ x, y, w }). The client opens it at the same place
 * (statusbar.js, openMenu), and as far from there as B.menus says.
 */
export function layBar(raw, B, edge, sizeOf, menuAt) {
  if (!B) return raw;
  const at = barParts(B, edge), out = [], [dx, dy] = at.shift, wide = at.w - 580, taller = at.tall - 70, closed = !raw.some((o) => /chatTarget$/.test(o.p || ''));
  let menu = null;
  raw.forEach((o, i) => {
    const of = partOf(o, i, raw);
    if (of === null) { if (!B.own) out.push(o); return; }
    if (of === 'slots') {
      if (!B.slots) { out.push(o); return; }
      const k = ICONS_AT.findIndex(([x, y]) => o.x >= x - 1 && o.x < x + 34 && o.y >= y - 1 && o.y < y + 33);
      if (k < 0 || /\/base\/quickSlot$/.test(o.p)) return;
      out.push({ ...o, of, x: at.slots[0] + (k & 3) * B.slots.step[0] + o.x - ICONS_AT[k][0], y: at.slots[1] + (k >> 2) * B.slots.step[1] + o.y - ICONS_AT[k][1] });
      return;
    }
    if (of === 'menu') {
      // (nothing on the bar opens this one: it is shown over what opens the other, or where it was, whole)
      if (/backgrnd$/.test(o.p)) {
        const k = /GameMenu/.test(o.p) ? 'menu' : 'shortcut', over = menuAt?.(k) || null, far = B.menus?.[k]?.[over ? 'over' : 'free'] || [0, 0];
        const to = over || { x: o.x, y: o.y + o.h, w: o.w }, x = Math.round(to.x + to.w / 2 - o.w / 2) + far[0];
        menu = { dx: (B.own ? Math.max(-edge.l, Math.min(800 + edge.r - o.w, x)) : x) - o.x, dy: to.y - o.h - o.y + far[1] };
      }
      out.push(menu ? { ...o, of, x: o.x + menu.dx, y: o.y + menu.dy } : o);
      return;
    }
    if (!B.chat) { out.push(o); return; }
    const n = { ...o, of, x: o.x + dx, y: o.y + dy };
    if (/\/VScr5\//.test(o.p || '')) { n.x += wide; if (!closed && /prev/.test(o.p)) n.y -= taller; if (!closed && /base/.test(o.p)) { n.y -= taller; n.h += taller; } }
    if (/\/Bt(Min|Max|Emoji)\//.test(o.p || '')) n.x += wide;
    if (o.k === 'r' && of === 'log') { n.w += wide; if (!closed) { n.y -= taller; n.h += taller; } if (B.chat.back) n.c = B.chat.back; }
    out.push(n);
  });
  if (B.slots) for (let k = 8; k < 8 * B.slots.panels; k++) {
    const p = LABEL + KEYS[k], size = sizeOf(p);
    if (size) out.push({ k: 'i', p, of: 'slots', x: at.slots[0] + ((k >> 3) * 4 + (k & 3)) * B.slots.step[0] + 2, y: at.slots[1] + ((k & 7) >> 2) * B.slots.step[1] + 2, w: size[0], h: size[1], o: null, a: 1, s: null });
  }
  return out;
}

// ---------------------------------------------------------------- beside it
const DOES_NAMES = { inventory: 'Item window', equip: 'Equipment', stat: 'Stats', skill: 'Skills', quest: 'Quests', questalarm: 'Quest helper', userlist: 'Friends window', friends: 'Buddies', party: 'Party', guild: 'Guild', monsterbook: 'Monster Book', messenger: 'Messenger', medal: 'Medals', close: 'Closes the window', worldmap: 'World map', minimap: 'Minimap', keyconfig: 'Key settings', gameopt: 'Game options', sysopt: 'System options', channel: 'Change channel', cashshop: 'Cash Shop', mts: 'MTS (trade)', report: 'Report', menu: 'The menu (channel, options, quit)', shortcut: 'The shortcut menu', slots: 'Quick slots, shown or hidden', exp: 'Use the stored EXP', quit: 'Leave the game', 'chat-all': 'Chat: everything', 'chat-party': 'Chat: only party', 'chat-buddy': 'Chat: only buddies', 'chat-guild': 'Chat: only guild', 'chat-alliance': 'Chat: only alliance', 'chat-whisper': 'Chat: only whispers', 'chat-talk': 'Chat: only what is said on the map', 'chat-notice': 'Chat: only notices', ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`tab-${n}`, `This window’s tab ${n}`])) };
const WHEN_NAMES = { typing: 'The chat line is open', log: 'The chat log is open', slots: 'The quick slots are shown', noslots: 'The quick slots are hidden', 'chat-all': 'Chat shows everything', 'chat-party': 'Chat shows only party', 'chat-buddy': 'Chat shows only buddies', 'chat-guild': 'Chat shows only guild', 'not-chat-all': 'Chat does not show everything', 'not-chat-party': 'Chat is not on party', 'not-chat-buddy': 'Chat is not on buddies', 'not-chat-guild': 'Chat is not on guild', ...Object.fromEntries([['alliance', 'alliance'], ['whisper', 'whispers'], ['talk', 'what is said on the map'], ['notice', 'notices']].flatMap(([k, n]) => [[`chat-${k}`, `Chat shows only ${n}`], [`not-chat-${k}`, `Chat is not on ${n}`]])), ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((n) => [[`tab-${n}`, `Tab ${n} is open`], [`not-tab-${n}`, `Tab ${n} is not open`]])) };
const HOLDS = [['', 'The middle, with the bar'], ['left', 'The left edge of the screen'], ['right', 'The right edge of the screen']];
export const HOLD_NAMES = HOLDS;

/**
 * The same for a button of the game's: `r` its rule, `put(key, value)`; `t`: { choose, isBar, parts, states: the rows of its
 * other pictures (looks.js) }. Left alone it does what it does in the game.
 */
export function buttonSide(r, t, put) {
  return h('section', { class: 'group look-smart' }, h('h3', null, 'What it does'),
    t.choose('A click opens', r.does || '', [['', 'What it does in the game'], ...byDoing(doings(t.isBar, t.pages)), ['nothing', 'Nothing at all']], (v) => put('does', v || undefined)),
    t.states,
    t.choose('Shown', r.when || '', whens(t.isBar, t.pages), (v) => put('when', v || undefined)),
    t.isBar ? t.choose('Keeps to', r.hold || '', HOLDS, (v) => put('hold', v || undefined)) : null);
}
/** (a page of the look's own is only there to turn to where there is one: `pages`, looktabs.js) */
const paged = (k, pages = []) => { const m = /page-(\d)$/.exec(k); return !m || (pages.length > 0 && (m[1] === '0' || pages.some((p) => p.n === Number(m[1])))); }, pageName = (k, pages) => { const m = /page-(\d)$/.exec(k); return m && (m[1] === '0' ? 'the window as it is' : `your page “${pages.find((p) => p.n === Number(m[1])).name}”`); };
const high = (k) => Number(/tab-(\d+)$/.exec(k)?.[1]) > 6;   // (those only a job's skills are on)
export const doings = (isBar, pages, now = null) => DOES.filter((d) => d !== 'nothing' && (!high(d) || d === now) && !(isBar ? /^(tab-|page-|close)/ : /^$/).test(d) && paged(d, pages)).map((d) => [d, /^page-/.test(d) ? `Turns to ${pageName(d, pages)}` : DOES_NAMES[d] || (high(d) ? 'The skills of its job' : d)]);
/** The same rows by what they are about, for a list to choose from. */
const sorted = (rows, of) => { const out = new Map(); for (const r of rows) { const g = of(r[0]); (out.get(g) || out.set(g, []).get(g)).push(r); } return [...out].flatMap(([g, all]) => (g ? [[g, all]] : all)); };
const byDoing = (rows) => sorted(rows, (k) => (!k ? '' : /^(tab-|page-|close)/.test(k) ? 'In this window' : /^chat-/.test(k) ? 'The chat' : /^(menu|shortcut|slots|exp|quit|channel|cashshop|mts|report|nothing)$/.test(k) ? 'The game' : 'Opens a window'));
const byWhen = (rows) => sorted(rows, (k) => (!k ? '' : /(tab|page)-/.test(k) ? 'This window' : /chat-/.test(k) ? 'The chat' : 'The bar'));
const whens = (isBar, pages, now = null) => [['', 'Always'], ...byWhen(WHEN.filter((w) => (!high(w) || w === now) && (isBar ? !/tab-|page-/.test(w) : !/slots|typing|log/.test(w)) && paged(w, pages)).map((w) => [w, /page-/.test(w) ? `${pageName(w, pages)} is ${/^not/.test(w) ? 'not ' : ''}open` : WHEN_NAMES[w] || `Its job’s skills are ${/^not/.test(w) ? 'not ' : ''}open`]))];

/** The tools for what one of yours tells or does. `t`: { item(), put(k, v, plain), change, choose, number, btn, fileButton, picked, urlOf, isBar, keepCanvas, live }. */
export function smartSide(i, t) {
  // (the picture of a tab that is open: a click on it is for that tab, whether it says so or not)
  const lit = /^(tab-\d+|page-\d|chat-\w+)$/.test(i.when || '') && DOES.includes(i.when) ? i.when : '', does = i.does === 'nothing' ? '' : i.does || lit;
  const text = typeof i.text === 'string', me = i.shows === 'me' || isIcon(i), opt = (all) => [['', 'Nothing'], ...all];
  const state = (k, name) => h('div', { class: 'phone-pic' }, h('span', null, name), i[k] ? h('img', { src: t.urlOf(Object.values(i[k])[0]), alt: '' }) : null, t.btn('Use a picture...', () => t.picked((f) => t.putAll(k, f))), t.fileButton('From a file...', (f) => t.putAll(k, f)), i[k] ? t.btn('×', () => t.putAll(k), { class: 'quiet', title: 'Without it', 'aria-label': `${name}: without it` }) : null);
  return h('section', { class: 'group look-smart' }, h('h3', null, 'What it does'),
    text ? h('div', { class: 'phone-pic' }, h('span', null, 'Values'), t.btn('Put one in...', async () => { const r = await askValue('A value for this text', ['text']); if (r) t.change(() => { const v = t.item(); v.text = `${v.text === 'Text' ? '' : v.text}{${r.key}}`; }); }, { title: 'Something of the game that is kept up to date: a stat, how many of an item, a party member’s name...' })) : null,
    text && /\{[a-z][\w.%]*\}/.test(i.text) ? h('p', { class: 'muted' }, 'It shows ', [...new Set(i.text.match(/\{[a-z][\w.%]*\}/g))].map((k) => nameOfValue(k.slice(1, -1))).join(', '), '. Words can go around what is in { }.') : null,
    text ? [t.choose('Its place is', i.align || '', [['', 'where it begins'], ['center', 'its middle'], ['right', 'its end']], (v) => t.put('align', v || undefined)), digitsSide(i, t)] : null,
    isIcon(i) ? h('div', { class: 'phone-pic' }, h('span', null, 'Shows'), t.btn(nameOfValue(i.shows), async () => { const r = await askValue('The picture of what?', ['icon']); if (r) t.change(() => { Object.assign(t.item(), { shows: `icon:${r.key}`, name: r.name }); }); }))
      : text || me ? null : h('div', { class: 'phone-pic' }, h('span', null, 'Fills up with'), t.btn(i.shows ? nameOfValue(i.shows) : 'Nothing: all of it shows', async () => { const r = await askValue('What does it fill up with?', ['bar']); if (r) t.put('shows', r.key); }), i.shows ? t.btn('×', () => t.put('shows', undefined), { class: 'quiet', title: 'All of it shows again', 'aria-label': 'Without it' }) : null),
    t.choose('A click opens', does, opt(byDoing(doings(t.isBar, t.pages, does))), (v) => t.change(() => { for (const x of [t.item(), ...t.twins()]) if (v && v !== lit) x.does = v; else { if (!v && lit) x.does = 'nothing'; else delete x.does; delete x.over; delete x.down; } })),
    lit && does === lit ? h('p', { class: 'muted' }, 'This is how the tab looks while it is open. While it isn’t, another picture is in its place: the one without “open” in its name, in Layers.') : null,
    i.does && i.does !== 'nothing' && !text ? [state('over', 'Under the mouse'), state('down', 'Pressed')] : null,
    t.choose('Shown', i.when || '', whens(t.isBar, t.pages, i.when), (v) => t.putAll('when', v || undefined)),
    t.parts ? t.choose('In the', i.part || '', Array.isArray(t.parts) ? t.parts : [['', 'small and the wide window'], ['small', 'small window'], ['full', 'wide window']], (v) => t.put('part', v || undefined)) : null,
    t.isBar && !/^(menu|shortcut)$/.test(i.at) ? t.choose('Keeps to', i.hold || '', [...HOLDS, ...(text ? [] : [['across', 'Both edges: as wide as the screen']]), ['log', 'The top of the chat log'], ['line', 'The line the chat is typed in']], (v) => t.keepAt(v))
      : text || me ? null : t.tick('As wide as the window', i.hold === 'across', (v) => t.put('hold', v ? 'across' : undefined)));
}
/** A text written with pictures: a strip of them cut up. */
function digitsSide(i, t) {
  const f = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
    const x = e.target.files[0]; e.target.value = '';
    if (!x) return;
    const signs = prompt('Which signs are in it, from left to right? Each has the same width.', '0123456789/.%[],');
    if (!signs) return;
    const bmp = await createImageBitmap(x), n = [...signs].length, w = Math.floor(bmp.width / n), glyphs = {};
    for (const [k, ch] of [...signs].entries()) {
      // (each as wide as what is drawn in it, so that a 1 takes less room than an 8)
      const c = Object.assign(document.createElement('canvas'), { width: w, height: bmp.height }), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, -k * w, 0);
      const d = g.getImageData(0, 0, w, bmp.height).data; let x0 = w, x1 = -1;
      for (let p = 3; p < d.length; p += 4) if (d[p] > 8) { const px = ((p - 3) / 4) % w; x0 = Math.min(x0, px); x1 = Math.max(x1, px); }
      if (x1 < 0) { x0 = 0; x1 = Math.max(0, Math.floor(w / 3)); }
      const s = Object.assign(document.createElement('canvas'), { width: x1 - x0 + 1, height: bmp.height });
      s.getContext('2d').drawImage(c, -x0, 0);
      const name = GLYPHS[ch] || ch;
      if (/^[A-Za-z0-9]+$/.test(name)) glyphs[name] = await t.keepCanvas(s);
    }
    t.put('glyphs', glyphs);
  } });
  return h('div', { class: 'phone-pic' }, h('span', null, 'Letters of your own'), i.glyphs ? Object.values(i.glyphs).slice(0, 4).map((g) => h('img', { src: t.urlOf(g), alt: '' })) : null, t.btn(i.glyphs ? 'Another strip...' : 'From a strip...', () => f.click(), { title: 'A picture with the digits side by side, each the same width' }), f,
    i.glyphs ? [t.number('Apart', i.gap ?? 1, (v) => t.put('gap', v, 1)), t.btn('×', () => t.change(() => { const x = t.item(); delete x.glyphs; delete x.gap; }), { class: 'quiet', title: 'Written with the font again', 'aria-label': 'Letters of your own: without them' })] : null);
}

/** A plain gauge or button drawn here, to begin from. */
function plain(w, hh, top, foot, edge, words = '') {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: hh }), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, hh);
  f.addColorStop(0, top); f.addColorStop(1, foot); g.fillStyle = f; g.beginPath(); g.roundRect(0.5, 0.5, w - 1, hh - 1, Math.min(5, hh / 3)); g.fill(); g.strokeStyle = edge; g.stroke();
  if (words) { g.fillStyle = '#fff'; g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, w / 2, hh / 2 + 0.5); }
  return c;
}
const COLOURS_OF = { hp: ['#ff6b8b', '#d92d55', '#7c1430'], mp: ['#6fb4ff', '#2d6bd9', '#14317c'], exp: ['#d8f24a', '#9ab81c', '#4c5c0c'] };
/**
 * A button for one of the bar's menus with `words` on it, from one of the menu's own (`px`: its picture): what is written
 * on that one is painted out, and yours put there in its colour.
 */
export function menuButton(px, words) {
  const c = Object.assign(document.createElement('canvas'), { width: px.width, height: px.height }), g = c.getContext('2d', { willReadFrequently: true }), k = px.width / 81, from = Math.round(9 * k), clear = Math.round(62 * k);
  g.drawImage(px, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), at = (x, y) => (y * c.width + x) * 4, far = (a, b) => Math.abs(d.data[a] - d.data[b]) + Math.abs(d.data[a + 1] - d.data[b + 1]) + Math.abs(d.data[a + 2] - d.data[b + 2]);
  let ink = '#ffffff', most = 0;
  for (let y = 4; y < c.height - 4; y++) for (let x = from; x < clear; x++) { const i = at(x, y), n = far(i, at(clear, y)); if (n > most) { most = n; ink = `rgb(${d.data[i]},${d.data[i + 1]},${d.data[i + 2]})`; } }
  g.imageSmoothingEnabled = false;
  g.clearRect(from, 0, clear - from, c.height); g.drawImage(px, clear, 0, 1, c.height, from, 0, clear - from, c.height);
  g.fillStyle = ink; g.font = `bold ${Math.round(9 * k)}px Arial`; g.textBaseline = 'middle'; g.fillText(words.toUpperCase(), Math.round(10 * k), Math.round(c.height / 2) + 0.5, c.width - 14 * k);
  return c;
}
/** The pieces that can be added ready made, for `add` to put on: an object for each. */
export const READY = {
  button: ['A button', async (keep) => ({ name: 'Button', frames: { 0: await keep(plain(76, 24, '#5d6b7a', '#3a4552', '#222a33', 'Button')) }, over: { 0: await keep(plain(76, 24, '#7f90a3', '#50606f', '#222a33', 'Button')) }, down: { 0: await keep(plain(76, 24, '#3a4552', '#2d3641', '#222a33', 'Button')) }, does: 'inventory' }), 'It opens a window or a menu, or turns to a tab, when it is clicked'],
  hp: ['An HP bar', (keep) => gauge('hp', keep), 'It fills as the HP does'], mp: ['An MP bar', (keep) => gauge('mp', keep), 'It fills as the MP does'], exp: ['An EXP bar', (keep) => gauge('exp', keep), 'It fills as the EXP does'],
  me: ['The character', async () => ({ name: 'The character', shows: 'me' }), 'The player’s own, as dressed'],
  who: ['Name and level', async () => ({ text: 'Lv.{level} {name}', font: 14, bold: true, edge: '#000000' }), 'The player’s own'],
  hpnow: ['HP in numbers', async () => ({ text: '{hp} / {maxhp}', font: 11, bold: true, align: 'center', edge: '#000000' }), 'What there is and the most there can be'],
  meso: ['Mesos', async () => ({ text: '{mesos}', font: 12, align: 'right' }), 'How many the player has'],
};
/** A bar that fills with a value, to begin from. */
export const valueBar = async (k, name, keep) => ({ name: `${name} bar`, frames: { 0: await keep(plain(k === 'exp' ? 600 : 160, k === 'exp' ? 8 : 12, ...(COLOURS_OF[k] || (/^(boss|party)/.test(k) ? COLOURS_OF.hp : /^(skill|buff|map|combat)/.test(k) ? COLOURS_OF.mp : COLOURS_OF.exp)))) }, shows: k });
const gauge = async (k, keep) => ({ name: `${k.toUpperCase()} bar`, frames: { 0: await keep(plain(k === 'exp' ? 600 : 200, k === 'exp' ? 8 : 16, ...COLOURS_OF[k])) }, shows: k });

/** The bar as a whole: what of the game's is on it, and where its chat and quick slots are. `t`: { set(fn), choose, number, tick, btn, colour, data (the bar's settings as saved) }. */
export function barSide(t) {
  const B = t.data || {}, s = B.slots, c = B.chat, sub = (k, fn) => t.set((b) => fn(b[k] ??= {}));
  const hold = (k, v) => sub(k, (x) => { const was = heldBy(x.hold, t.edge), is = heldBy(v, t.edge); x.at = [Math.round(x.at[0] + was - is), x.at[1]]; if (v) x.hold = v; else delete x.hold; });   // (it stays where it is on this screen)
  return h('section', { class: 'group look-bar' }, h('h3', null, 'How the bar is made'),
    t.tick('Only what I put on it', !!B.own, (v) => t.set((b) => { if (v) b.own = true; else delete b.own; })), h('p', { class: 'muted' }, 'The game’s background, gauges, name and buttons are gone, and between your pieces a click reaches the map. The chat, the quick slots and the menus stay.'),
    t.tick('Quick slots laid out my way', !!s, (v) => t.set((b) => { if (v) b.slots = { at: [240, 460], step: [35, 34], panels: 4 }; else delete b.slots; })),
    s ? [h('div', { class: 'look-move' }, t.number('First at', s.at[0], (v) => sub('slots', (x) => { x.at = [v, x.at[1]]; })), t.number('down', s.at[1], (v) => sub('slots', (x) => { x.at = [x.at[0], v]; })), t.number('Step right', (s.step || [35, 33])[0], (v) => sub('slots', (x) => { x.step = [v, (x.step || [35, 33])[1]]; })), t.number('down', (s.step || [35, 33])[1], (v) => sub('slots', (x) => { x.step = [(x.step || [35, 33])[0], v]; }))),
      t.choose('How many', String(s.panels || 2), [1, 2, 3, 4].map((n) => [String(n), `${n * 8}`]), (v) => sub('slots', (x) => { x.panels = Number(v); })), t.choose('Keep to', s.hold || '', HOLDS, (v) => hold('slots', v)), h('p', { class: 'muted' }, 'Put a picture under them for how they look. The third and fourth eight have keys of their own (Q W E R, A S D F, T Y U I, G H J K), changed in Key Settings.')] : null,
    t.tick('Chat laid out my way', !!c, (v) => t.set((b) => { if (v) b.chat = { at: [0, 536], w: 420, h: 135 }; else delete b.chat; })),
    c ? [h('div', { class: 'look-move' }, t.number('Its line at', c.at[0], (v) => sub('chat', (x) => { x.at = [v, x.at[1]]; })), t.number('down', c.at[1], (v) => sub('chat', (x) => { x.at = [x.at[0], v]; })), t.number('Wide', c.w || 580, (v) => sub('chat', (x) => { x.w = Math.max(300, Math.min(900, v)); })), t.number('Tall', c.h || 70, (v) => sub('chat', (x) => { x.h = Math.max(26, Math.min(507, v)); }))),
      t.choose('Keep to', c.hold || '', HOLDS, (v) => hold('chat', v)), t.colour('Behind it', c.back || 'rgba(0, 0, 0, 0.54)', (v) => { (t.live().chat ??= {}).back = v; }, c.back ? () => sub('chat', (x) => { delete x.back; }) : null), h('p', { class: 'muted' }, 'With Move, the chat and the quick slots can be dragged too.')] : null);
}
