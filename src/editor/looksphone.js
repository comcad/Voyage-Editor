/**
 * The phone's UI in the UI tab: MOBILE UI, which the client makes as HTML. Its screens (ui-mobile.json: the client's own
 * HTML and style sheets, written down with each one open) are shown in a frame of a phone's size, with the look put on
 * exactly as the client does it (mobilecss.js). A piece is what a style sheet has a name for: clicked, its colours,
 * corners, outline, picture and place can be changed, for how it is and for each of its states (picked, held down).
 */
import { h, fill } from './ui.js';
import { COLOURS } from './uilook.js';
import { IN_CSS, SELECTOR, cssColour, rulesCss, swapColours } from './mobilecss.js';
import { PLAIN, PRESETS, isPlain, recolourText, partsOfColour, withAlpha } from './uiart.js';

/** What a class is called. */
export const NAMES = {
  'mh-glass': 'Every panel', 'mh-st': 'Status line', 'mh-st-tab': 'Chat tab', 'mh-id': 'Name and level', 'mh-lv': 'Level', 'mh-nm': 'Name', 'mh-jb': 'Job', 'mh-bar': 'Every gauge', 'mh-hp': 'HP gauge', 'mh-mp': 'MP gauge', 'mh-ex': 'EXP gauge',
  'mh-act': 'Button row', 'mh-btn': 'Every round button', 'mh-b-bag': 'Items button', 'mh-b-armor': 'Equipment button', 'mh-b-star': 'Skills button', 'mh-b-scroll': 'Quests button', 'mh-menubtn': 'Menu button', 'mh-closebtn': 'Close button',
  'mh-menu': 'Menu', 'mh-row': 'Menu line', 'mh-head': 'Menu heading', 'mh-chat': 'Chat', 'mh-log': 'Chat lines', 'mh-tag': 'Chat line with a background', 'mh-say': 'Chat box', 'mh-tgt': 'Who to talk to', 'mh-tlist': 'List of who to talk to', 'mh-send': 'Send button', 'emo-btn': 'Emoji button',
  'mh-mm': 'Mini map', 'mh-mm-names': 'Map name', 'mh-mm-pic': 'Mini map picture', 'mh-mm-fold': 'Fold button', 'mh-mm-mark': 'Map mark',
  'mh-sheet': 'Side panel', 'mh-sh-title': 'Panel title', 'mh-sh-extra': 'Beside the title', 'mh-pill': 'Beside the title', 'mh-sh-x': 'Panel close button', 'mh-sh-tabs': 'Row of tabs', 'mh-tab': 'Tab', 'mh-banner': 'Hint', 'mh-cell': 'Item slot', 'mh-sh-detail': 'Details at the foot',
  'mh-dt-name': 'Name in the details', 'mh-dt-sub': 'Small text in the details', 'mh-dt-text': 'Text in the details', 'mh-dt-stats': 'Stats in the details', 'mh-cta': 'Button', 'mh-sec': 'Heading', 'mh-kv': 'Line', 'mh-plus': 'Plus button', 'mh-minus': 'Minus button', 'mh-li': 'List line',
  'mh-li-name': 'Name in a list', 'mh-li-sub': 'Small text in a list', 'mh-mac-sk': 'Macro’s skills', 'mh-qd': 'Quest panel', 'mh-qd-dot': 'Quest’s dot', 'mh-qd-title': 'Quest’s title', 'mh-qd-x': 'Quest close button', 'mh-qd-lv': 'Quest’s level', 'mh-qd-stage': 'Where the quest giver stands', 'mh-qd-npc': 'Quest giver',
  'mh-qd-gauge': 'Quest gauge', 'mh-qd-body': 'Quest’s text', 'mh-qd-time': 'Time left', 'mh-empty': 'Nothing here', 'mh-slw': 'Slider', 'mh-sl': 'Slider', 'mh-sw': 'Switch', 'mh-select': 'Choice box', 'mh-ch': 'Channel', 'mh-tp': 'Little screen', 'mh-tp-btn': 'Little button', 'mh-tp-stick': 'Little stick', 'mh-tp-hint': 'Hint',
  'mh-kp': 'What a button does', 'mh-dot': 'Online dot', 'mh-grp': 'Group', 'mh-fold': 'Fold arrow', 'mh-ghead': 'Guild box', 'mh-ps-state': 'Search state', 'mh-in': 'Box to type in', 'mh-ln': 'Line of text', 'mh-ico': 'Item box', 'mh-name': 'Name plate', 'mh-stage': 'Where someone stands',
  'mh-nd': 'Conversation', 'mh-nd-text': 'What is said', 'mh-nd-opt': 'Choice', 'mh-bx-dim': 'Shade behind a question', 'mh-bx': 'Question', 'mh-bx-text': 'Question’s text', 'mh-step': 'Plus and minus', 'mh-toast': 'Invitation', 'mh-toast-text': 'Invitation’s text',
  'mh-shop': 'Shop', 'mh-shop-meso': 'Mesos', 'mh-st-count': 'Slots used', 'mh-st-meso': 'Mesos', 'mh-shop-col': 'Shop list', 'mh-shop-h': 'List heading', 'mh-shop-list': 'Shop list', 'mh-sale': 'Sale price', 'mh-shop-foot': 'Picked item', 'mh-shop-ft': 'Picked item’s text', 'mh-shop-hint': 'Hint',
  'mh-tr': 'Trade', 'mh-tr-tip': 'Trade hint', 'mh-tr-side': 'Side of the trade', 'mh-tr-who': 'Trader', 'mh-tr-meso': 'Traded mesos', 'mh-tr-log': 'Trade chat', 'mh-ms': 'Messenger', 'mh-ms-seat': 'Seat', 'mh-ms-typing': 'Who is typing', 'mh-ms-fold': 'Fold button',
  'mh-qa': 'Quest helper', 'mh-qa-head': 'Quest helper title', 'mh-qa-auto': 'Auto switch', 'mh-qa-q': 'Quest', 'mh-qa-qx': 'Take off', 'mh-qa-r': 'What to bring', 'mh-qa-fold': 'Fold button', 'mh-qa-x': 'Clear button', 'mh-wm': 'World map', 'mh-wm-where': 'Where you are', 'mh-wm-stage': 'The map', 'mh-wm-info': 'Place picked', 'mh-wm-hint': 'Hint', 'mh-pi': 'Player info',
  'tc-disc': 'Stick and every touch button', 'tc-stick': 'Stick', 'tc-knob': 'Stick’s knob', 'tc-btn': 'Every touch button',
};
/** What a state adds to the name. */
const STATE = { 'mh-on': 'on', 'mh-sel': 'picked', 'mh-cur': 'yours', 'mh-main': 'main', 'mh-warn': 'warning', 'mh-off': 'not learned', 'mh-dim': 'dim', 'mh-low': 'low', 'mh-from': 'moving', 'mh-locked': 'locked', 'mh-open': 'open', 'mh-unread': 'new lines', 'mh-here': 'here', 'mh-blocked': 'blocked', 'mh-q1': 'in progress', 'mh-q2': 'done', 'mh-ok': 'confirmed', 'mh-me': 'you', 'mh-empty-seat': 'empty', 'mh-auto': 'added by itself', 'mh-num': 'number', 'mh-dis': 'greyed out', 'tc-down': 'held down', active: 'held down', disabled: 'greyed out', focus: 'typing' };
const TAGS = { b: 'bold text', i: 'filling', span: 'text', em: 'value', small: 'small text', input: 'box to type in', svg: 'icon', img: 'picture', canvas: 'picture', button: 'button', s: 'old price' };
const words = (c) => c.replace(/^(mh|tc)-/, '').replace(/-/g, ' ');
/** What to call a piece, by its selector. */
export function phoneName(sel) {
  const all = sel.replace(/ > /g, ' ').split(' '), last = all[all.length - 1], [plain, pseudo] = last.split(/::?/), cls = plain.match(/\.[\w-]+/g)?.map((c) => c.slice(1)) || [], tag = /^[a-z]+/.exec(plain)?.[0];
  if (!cls.length) return `${phoneName(all.slice(0, -1).join(' ') || '.mh-glass')}: ${TAGS[tag] || tag}`;
  const main = cls.find((c) => NAMES[c] && !['mh-btn', 'mh-bar', 'mh-glass'].includes(c)) || cls[0], extra = [...cls.filter((c) => c !== main && STATE[c]), ...(STATE[pseudo] ? [pseudo] : [])].map((c) => STATE[c]);
  const name = NAMES[main] || words(main)[0].toUpperCase() + words(main).slice(1);
  return `${name}${pseudo && !STATE[pseudo] ? ': extra mark' : ''}${extra.length ? ` (${extra.join(', ')})` : ''}`;
}
const LOOKS = ['background', 'background-color', 'background-image', 'color', 'border-top-color', 'border-top-width', 'border-top-left-radius', 'box-shadow', 'font-size', 'font-weight'];
const bare = (sel) => sel.replace(/:(?:active|disabled|focus)\b|::(?:before|after)/g, '');
const isState = (sel) => /:(active|disabled|focus)\b|\.tc-down/.test(sel);

/** `host`: { rec, theirs, zoom, mode, keep, touched, redraw (the panel), pickPicture, bringFile, urlOf }. */
export function phoneUi(host) {
  let data = null, screen = null, frame = null, doc = null, ready = null, rules = null, hot = null, el = null, sel = null, choices = [], filter = { ...PLAIN }, last = null, drag = null, inks = null, docs = new Map();
  const wrap = h('div', { class: 'phone-wrap' }), over = h('div', { class: 'phone-mark hover' }), mark = h('div', { class: 'phone-mark' });
  const mobile = () => host.rec()?.tree[COLOURS]?.mobile || {};
  const place = () => { const c = (host.rec().tree[COLOURS] ??= {}); return (c.mobile ??= {}); };
  const tidy = () => { const c = host.rec().tree[COLOURS], m = c?.mobile; if (!m) return; for (const [k, r] of Object.entries(m.rules || {})) if (!Object.keys(r).length) delete m.rules[k]; for (const k of ['rules', 'colours']) if (m[k] && !Object.keys(m[k]).length) delete m[k]; if (!Object.keys(m).length) delete c.mobile; if (!Object.keys(c).length) delete host.rec().tree[COLOURS]; };

  async function load() {
    data ??= await fetch('/ui-mobile.json').then((r) => { if (!r.ok) throw new Error('The phone’s screens could not be read.'); return r.json(); });
    screen ??= data.screens[0];
    if (!inks) { inks = new Map(); for (const css of data.css) for (const c of css.match(IN_CSS) || []) { const k = cssColour(c); inks.set(k, (inks.get(k) || 0) + 1); } }
    return data.screens;
  }
  /** The frame, with the screen open in it. */
  function show(s = screen) {
    screen = s; el = null; sel = null; hot = null; choices = []; last = null;
    frame = h('iframe', { class: 'phone-frame', title: `${s.name}, as a phone shows it`, tabindex: -1 });
    frame.style.width = `${data.w}px`; frame.style.height = `${data.h}px`;
    ready = new Promise((res) => { frame.onload = () => { doc = frame.contentDocument; begin(); res(); }; });
    frame.srcdoc = `<!DOCTYPE html><html><head><base href="/"><style>html,body{margin:0;height:100%;overflow:hidden}body{position:relative;background:linear-gradient(#8db9dd,#c9dfc4 62%,#7fa05c 62%,#5c7a40)}*{cursor:default!important;animation-duration:0s!important;pointer-events:auto!important}.mhud,.mh-skins,.mh-toasts,.touch-controls{pointer-events:none!important}</style>${data.css.map((c, i) => `<style class="its" data-i="${i}"></style>`).join('')}</head><body>${data.touch}${s.html}<style id="mobile-look"></style></body></html>`;
    fill(wrap, h('div', { class: 'phone-body' }, frame, over, mark));
    size(); rules = null;
    return wrap;
  }
  /** 1× is the phone as large as there is room for, at most its own size. */
  const zoomed = () => { const room = (wrap.parentElement?.clientWidth || 0) - 46; return host.zoom() * (room > 300 ? Math.min(1, room / data.w) : 1); };
  function size() { const b = wrap.firstChild, z = zoomed(); if (!b) return; b.style.width = `${data.w * z}px`; b.style.height = `${data.h * z}px`; frame.style.transform = `scale(${z})`; marks(); }
  function begin() {
    // (drawn by the game as it runs: the maps are their pictures, a character a plain figure)
    for (const c of doc.querySelectorAll('canvas[data-pic]')) {
      const g = c.getContext('2d'), w = c.width, hh = c.height;
      if (c.dataset.pic === 'someone') { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(w / 2, hh * 0.38, w * 0.17, 0, 7); g.fill(); g.beginPath(); g.ellipse(w / 2, hh * 0.86, w * 0.2, hh * 0.27, 0, 0, 7); g.fill(); continue; }
      const img = new Image(); img.onload = () => { const k = Math.max(w / img.width, hh / img.height), whole = c.closest('.mh-wm-stage'); g.imageSmoothingEnabled = !!whole; if (whole) g.drawImage(img, 0, 0, w, hh); else g.drawImage(img, (w - img.width * Math.max(1, k)) / 2, (hh - img.height * Math.max(1, k)) / 2, img.width * Math.max(1, k), img.height * Math.max(1, k)); }; img.src = `/assets/${c.dataset.pic}`;
    }
    doc.querySelectorAll('.its')[0].textContent = data.css[0]; dress();
    doc.addEventListener('pointermove', (e) => { if (drag) { moving(e); return; } const n = host.mode() === 'try' ? null : piecesAt(e.clientX, e.clientY)[0] || null; if (n !== hot) { hot = n; marks(); } });
    doc.documentElement.addEventListener('pointerleave', () => { if (!drag) { hot = null; marks(); } });
    doc.addEventListener('pointerdown', (e) => {
      if (e.button || host.mode() === 'try') return;
      e.preventDefault();
      const all = piecesAt(e.clientX, e.clientY), again = last && Math.hypot(last.x - e.clientX, last.y - e.clientY) < 4 ? all.indexOf(el) : -1;
      last = { x: e.clientX, y: e.clientY };
      if (host.mode() === 'move' && el && all.includes(el)) { drag = { x: e.clientX, y: e.clientY, from: rule().move || [0, 0], kept: false }; try { doc.documentElement.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
      pick(all.length ? all[(again + 1) % all.length] : null);
    });
    const end = () => { if (drag?.kept) { drag = null; host.touched(); } drag = null; };
    doc.addEventListener('pointerup', end); doc.addEventListener('pointercancel', end);
    doc.addEventListener('click', (e) => e.preventDefault());
    doc.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); const n = piecesAt(e.clientX, e.clientY)[0]; if (n !== hot) { hot = n; marks(); } } });
    doc.addEventListener('drop', async (e) => { const f = e.dataTransfer.files[0], n = piecesAt(e.clientX, e.clientY)[0]; e.preventDefault(); hot = null; if (f?.type.startsWith('image/') && n) { pick(n); const v = await host.bringFile(f); if (v) set({ picture: v }); } });
    // (keys go to the editor: Ctrl+Z, Ctrl+S)
    doc.addEventListener('keydown', (e) => { if (window.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, cancelable: true })) === false) e.preventDefault(); });
  }
  function moving(e) {
    const dx = Math.round(e.clientX - drag.x), dy = Math.round(e.clientY - drag.y);
    if (!drag.kept && Math.abs(dx) + Math.abs(dy) < 2) return;
    if (!drag.kept) { host.keep(); drag.kept = true; }
    const r = ((place().rules ??= {})[sel] ??= {}), to = [drag.from[0] + dx, drag.from[1] + dy];
    if (to[0] || to[1]) r.move = to; else delete r.move;
    dress();
  }
  /** Puts the look on. `tries`: colours being tried, over the look's. */
  function dress(tries = null) {
    if (!doc) return;
    const m = host.theirs() ? {} : mobile(), to = tries || m.colours;
    [...doc.querySelectorAll('.its')].forEach((s, i) => { const css = swapColours(data.css[i], to); if (s.textContent !== css) s.textContent = css; });
    doc.getElementById('mobile-look').textContent = rulesCss(tries?.rules || m.rules, host.urlOf);
    for (const n of doc.querySelectorAll('[style*="color:"]')) { n.dataset.ink ??= n.style.color; n.style.color = swapColours(n.dataset.ink, to); }
    requestAnimationFrame(marks);
  }
  const box = (n, at) => { const r = n?.isConnected ? n.getBoundingClientRect() : null, z = zoomed(); at.hidden = !r || !r.width; if (r) Object.assign(at.style, { left: `${r.x * z}px`, top: `${r.y * z}px`, width: `${r.width * z}px`, height: `${r.height * z}px` }); };
  function marks() { box(host.mode() === 'try' ? null : hot, over); box(host.mode() === 'try' ? null : el, mark); over.dataset.name = hot ? phoneName(choicesOf(hot).at || '.mh-glass') : ''; }

  // ---------------------------------------------------------------- pieces
  /** Every selector of the client's sheets that says how something looks: { sel, css (its own part of the sheet) }. */
  function sheet() {
    if (rules) return rules;
    rules = [];
    const own = doc.implementation.createHTMLDocument(''), s = own.createElement('style');
    s.textContent = data.css.join('\n'); own.head.append(s);
    for (const r of s.sheet.cssRules) {
      if (!r.selectorText || !r.style) continue;
      const text = r.cssText.slice(r.cssText.indexOf('{') + 1, -1);
      for (const one of r.selectorText.split(/,\s*(?![^(]*\))/)) {
        const m = /^\.(?:mhud|touch-controls) (.+)$/.exec(one.trim());
        if (!m || !SELECTOR.test(m[1])) continue;
        rules.push({ sel: m[1], text, style: r.style, looks: LOOKS.some((k) => r.style.getPropertyValue(k)) || /background|border|box-shadow/.test(text) || /\.emo-btn$/.test(m[1]) });   // (the emoji button is all icon: nothing there says how it looks)
      }
    }
    return rules;
  }
  const rootOf = (s) => (/(^| )\.tc-/.test(s) ? '.touch-controls ' : '.mhud ');
  const fits = (n, s) => { try { return n.matches(rootOf(s) + bare(s)); } catch { return false; } };
  /** What can be changed of an element: { list: [selector], at: the one to begin with }. */
  function choicesOf(n) {
    const own = sheet().filter((r) => fits(n, r.sel)), looks = own.filter((r) => r.looks && !/::/.test(r.sel)), list = [];
    const add = (s) => { if (!list.includes(s)) list.push(s); };
    for (const r of looks) add(r.sel);
    // a button, or a panel, that only the way it is laid out tells from the others can have a look of its own too
    for (const c of n.classList) if ((/^mh-b-|^mh-menubtn$/.test(c) || (n.classList.contains('mh-glass') && c !== 'mh-glass')) && NAMES[c]) add(`.${c}`);
    if (!looks.length && !list.length) return { list: [], at: null };
    // its other states: the same name with something added
    for (const r of sheet()) if (r.looks && !list.includes(r.sel) && !/::/.test(r.sel)) { const b = bare(r.sel); if (list.some((s) => b.startsWith(`${bare(s)}.`) && !b.slice(bare(s).length).includes(' '))) list.push(r.sel); }
    const now = list.filter((s) => fits(n, s) && !isState(s)), at = now.includes('.mh-glass') ? '.mh-glass' : now.find((s) => /\.mh-b-|\.mh-menubtn/.test(s)) ? '.mh-btn' : now[now.length - 1] || list[0];
    return { list, at: list.includes(at) ? at : now[now.length - 1] };
  }
  /** The pieces under a point, the nearest first. */
  function piecesAt(x, y) {
    const out = doc.elementsFromPoint(x, y).filter((n) => n.namespaceURI === 'http://www.w3.org/1999/xhtml' && n !== doc.body && n !== doc.documentElement && choicesOf(n).list.length);
    // (a gauge's colour is under its numbers, but it is what one means)
    const fill2 = out.findIndex((n) => n.matches('.mh-bar i'));
    if (fill2 > 0) out.unshift(...out.splice(fill2, 1));
    return out;
  }
  function pick(n, s = null) { el = n; const c = n ? choicesOf(n) : { list: [], at: null }; choices = c.list; sel = s || c.at; filter = { ...PLAIN }; marks(); host.redraw(); }
  const rule = () => mobile().rules?.[sel] || {};
  /** Changes the piece: null takes a value back to the game's. */
  function set(v, quiet = false) {
    if (!quiet) host.keep();
    const r = ((place().rules ??= {})[sel] ??= {});
    for (const [k, x] of Object.entries(v)) if (x === null || x === undefined) delete r[k]; else r[k] = x;
    // (as the sheets have them, one after another, so that what is said later there is said later here)
    const all = place().rules, order = new Map(sheet().map((x, i) => [x.sel, i]));
    place().rules = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (order.get(a) ?? 9999) - (order.get(b) ?? 9999)));
    if (quiet) dress(); else { tidy(); host.touched(); }
  }
  /** What the client's sheets say of a piece: its colours as they are now. */
  function theirsOf(s) {
    const st = {}, to = mobile().colours || {}, now = (c) => { const k = cssColour(c); return to[k] || k; };
    for (const r of sheet()) if (r.sel === s) {
      const bg = r.style.getPropertyValue('background-image') || '', all = [...(bg.match(IN_CSS) || []), ...((r.style.getPropertyValue('background-color') || '').match(IN_CSS) || [])];
      if (all.length) st.fill = all.slice(0, 2).map(now);
      const ink = r.style.getPropertyValue('color').match(IN_CSS); if (ink) st.ink = now(ink[0]);
      const edge = (r.style.getPropertyValue('border-top-color') || '').match(IN_CSS) || (/inset[^,]*?0px 0px 0px|inset 0 0 0/.test(r.style.boxShadow) ? r.style.boxShadow.match(IN_CSS) : null); if (edge) st.edge = now(edge[0]);
      const round = parseFloat(r.style.getPropertyValue('border-top-left-radius')); if (!Number.isNaN(round)) st.round = r.style.getPropertyValue('border-top-left-radius').endsWith('%') ? 50 : round;
      if (r.style.boxShadow && r.style.boxShadow !== 'none') st.shadow = true;
    }
    return st;
  }

  // ---------------------------------------------------------------- the panel
  const btn = (text, fn, props = {}) => h('button', { type: 'button', onclick: fn, ...props }, text);
  /** A row for a colour, see-through too. `get()` its colour or null; `put(colour, quiet)`. */
  function colourRow(name, value, mine, put, back) {
    let kept = false;
    const p = partsOfColour(value || '#ffffff'), pct = h('output', null, `${Math.round(p.a * 100)}%`), hex = h('input', { type: 'color', value: p.hex, 'aria-label': name }), a = h('input', { type: 'range', min: 0, max: 100, value: Math.round(p.a * 100), 'aria-label': `${name}: how solid`, title: 'How solid it is' });
    const go = () => { if (!kept) { host.keep(); kept = true; } pct.textContent = `${a.value}%`; put(withAlpha(hex.value, a.value / 100)); };
    hex.oninput = () => { if (a.value === '0') a.value = 100; go(); }; a.oninput = go; hex.onchange = a.onchange = () => { kept = false; tidy(); host.touched(); };
    return h('div', { class: 'phone-row' }, h('span', null, name), hex, a, pct, mine ? btn('×', back, { class: 'quiet', title: 'Back to the game’s', 'aria-label': `${name}: back to the game’s` }) : h('span'));
  }
  function slideRow(name, k, value, lo, hi, unit, plain) {
    let kept = false;
    const out = h('output', null, `${value}${unit}`), mine = k in rule();
    return h('div', { class: 'phone-row wide' }, h('span', null, name), h('input', { type: 'range', min: lo, max: hi, value, 'aria-label': name, oninput: (e) => { if (!kept) { host.keep(); kept = true; } const v = Number(e.target.value); out.textContent = `${v}${unit}`; set({ [k]: v === plain ? null : k === 'see' ? v / 100 : v }, true); }, onchange: () => { tidy(); host.touched(); } }), out, mine ? btn('×', () => set({ [k]: null }), { class: 'quiet', title: 'Back to the game’s', 'aria-label': `${name}: back to the game’s` }) : h('span'));
  }
  function pieceSide() {
    if (!el || !sel) return h('p', { class: 'muted' }, 'Click a piece of the screen to change it. Click again in the same place to get at what is around it. A picture can be dropped right on a piece.');
    const r = rule(), was = theirsOf(sel), shared = Object.assign({}, ...choices.filter((s) => s !== sel && bare(sel).startsWith(bare(s))).map(theirsOf)), fillNow = r.fill ? [r.fill].flat() : was.fill || shared.fill || ['rgba(0, 0, 0, 0)'], two = fillNow.length > 1, m = r.move || [0, 0], svg = !!el.querySelector('svg') && !/::/.test(sel);
    const putFill = (i) => (c) => { const f = fillNow.slice(); f[i] = c; fillNow[i] = c; set({ fill: f.length > 1 ? f : f[0] }, true); };
    const fileIn = (k) => h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; const v = f && await host.bringFile(f); if (v) set({ [k]: v }); } });
    const pic = (k, what) => { const file = fileIn(k); return h('div', { class: 'phone-pic' }, h('span', null, what), r[k] ? h('img', { src: host.urlOf(r[k]._canvas), alt: '' }) : null, btn('Use a picture...', async () => { const v = await host.pickPicture(); if (v) set({ [k]: v }); }), btn('From a file...', () => file.click()), r[k] ? btn('×', () => set(k === 'picture' ? { picture: null, fit: null, corner: null } : { [k]: null }), { class: 'quiet', title: 'Take it off', 'aria-label': `${what}: take it off` }) : null, file); };
    return h('section', { class: 'group look-piece' }, h('h3', { title: sel }, phoneName(sel)),
      choices.length > 1 ? h('div', { class: 'phone-choices', role: 'group', 'aria-label': 'What to change' }, choices.map((s) => btn(`${phoneName(s)}${mobile().rules?.[s] ? ' ●' : ''}`, () => { sel = s; host.redraw(); }, { class: s === sel ? 'on' : null, 'aria-pressed': s === sel, title: s }))) : null,
      colourRow(two ? 'Top' : 'Fill', fillNow[0], !!r.fill, putFill(0), () => set({ fill: null })), two ? colourRow('Bottom', fillNow[1], !!r.fill, putFill(1), () => set({ fill: null })) : null,
      h('div', { class: 'side-buttons' }, btn(two ? 'One colour' : 'Two colours', () => set({ fill: two ? fillNow[0] : [fillNow[0], fillNow[0]] })), btn('No fill', () => set({ fill: 'rgba(0, 0, 0, 0)' }))),
      colourRow('Text and icons', r.ink || was.ink || shared.ink || '#f2f5fb', !!r.ink, (c) => set({ ink: c }, true), () => set({ ink: null })),
      colourRow('Outline', r.edge || was.edge || shared.edge || 'rgba(255, 255, 255, 0)', !!r.edge, (c) => set({ edge: c, line: r.line ?? 1 }, true), () => set({ edge: null, line: null })),
      slideRow('Outline’s width', 'line', r.line ?? 1, 0, 10, ' px', null), slideRow('Round corners', 'round', r.round ?? was.round ?? shared.round ?? 0, 0, 60, ' px', null),
      slideRow('Size', 'size', r.size ?? 100, 50, 200, '%', 100), slideRow('Solid', 'see', Math.round((r.see ?? 1) * 100), 0, 100, '%', 100),
      pic('picture', 'Background picture'),
      r.picture ? h('label', { class: 'phone-fit' }, 'How it fills', h('select', { onchange: (e) => set({ fit: e.target.value === 'stretch' ? null : e.target.value, corner: e.target.value === 'frame' ? r.corner ?? 8 : null }) }, [['stretch', 'Stretched to its size'], ['cover', 'Fills it, cut at the edges'], ['whole', 'All of it, in the middle'], ['tile', 'Repeated'], ['frame', 'As a frame: its corners keep their size']].map(([v, t]) => h('option', { value: v, selected: v === (r.fit || 'stretch') }, t)))) : null,
      r.fit === 'frame' ? slideRow('Corners’ size', 'corner', r.corner ?? 8, 1, 60, ' px', null) : null,
      svg ? pic('icon', 'Icon') : null,
      h('div', { class: 'look-move' }, h('label', null, 'Moved right', h('input', { type: 'number', value: m[0], onchange: (e) => set({ move: [Math.trunc(Number(e.target.value)) || 0, m[1]] }) })), h('label', null, 'down', h('input', { type: 'number', value: m[1], onchange: (e) => set({ move: [m[0], Math.trunc(Number(e.target.value)) || 0] }) })), h('span', { class: 'muted' }, 'pixels, or drag it with Move')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: r.shadow !== false, onchange: (e) => set({ shadow: e.target.checked ? null : false }) }), 'Shadow and glow'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!r.hide, onchange: (e) => set({ hide: e.target.checked ? true : null }) }), 'Hide it (it can’t be tapped then)'),
      h('div', { class: 'side-buttons' }, btn('Back to the game’s', () => { host.keep(); delete place().rules?.[sel]; tidy(); host.touched(); }, { disabled: !Object.keys(r).length })));
  }
  /** Every colour of the phone's UI after `f`: the list, and the rules with theirs. */
  function filtered(f) {
    const m = mobile(), to = {}, turn = (c) => recolourText(c, f);
    for (const k of inks.keys()) { const v = turn(m.colours?.[k] || k); if (v !== k) to[k] = v; }
    const own = Object.fromEntries(Object.entries(m.rules || {}).map(([s, r]) => [s, { ...r, ...(r.fill ? { fill: Array.isArray(r.fill) ? r.fill.map(turn) : turn(r.fill) } : {}), ...(r.ink ? { ink: turn(r.ink) } : {}), ...(r.edge ? { edge: turn(r.edge) } : {}) }]));
    Object.defineProperty(to, 'rules', { value: own, enumerable: false });
    return to;
  }
  const open = { all: true, one: false };
  function allSide() {
    const slide = (k, name, lo, hi) => { const out = h('output', null, String(filter[k])); return h('label', { class: 'look-slide' }, h('span', null, name), h('input', { type: 'range', min: lo, max: hi, value: filter[k], 'aria-label': name, oninput: (e) => { filter[k] = Number(e.target.value); out.textContent = e.target.value; tryOn(); } }), out); };
    const apply = btn('Apply', () => { const to = filtered(filter); host.keep(); place().colours = { ...to }; if (to.rules && Object.keys(to.rules).length) place().rules = to.rules; filter = { ...PLAIN }; tidy(); host.touched(); }, { class: 'primary', disabled: isPlain(filter) });
    const tryOn = () => { apply.disabled = isPlain(filter); dress(isPlain(filter) ? null : filtered(filter)); };
    // the colours used most, near ones left out: changed here, one is changed everywhere
    const m = mobile(), some = [...inks].filter(([k]) => partsOfColour(k).a > 0.3 && !['#000000'].includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 18);
    return h('section', { class: 'group' }, h('h3', null, 'The phone’s UI, all of it'),
      h('details', { class: 'look-box', open: open.all, ontoggle: (e) => { open.all = e.target.open; } }, h('summary', null, 'Recolour'), h('p', { class: 'muted' }, 'Every colour on every screen of the phone’s UI.'),
        h('div', { class: 'look-presets' }, PRESETS.map(([name, f]) => btn(name, () => { filter = { ...PLAIN, ...f }; host.redraw(); dress(filtered(filter)); }))),
        slide('hue', 'Hue', -180, 180), slide('sat', 'Colourful', -100, 100), slide('light', 'Light', -100, 100),
        h('label', { class: 'look-slide' }, h('span', null, 'One colour'), h('input', { type: 'color', value: filter.tint, 'aria-label': 'The colour', oninput: (e) => { filter.tint = e.target.value; if (!filter.amount) filter.amount = 70; tryOn(); }, onchange: () => host.redraw() }), h('span')), slide('amount', 'How much', 0, 100),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filter.swap, onchange: (e) => { filter.swap = e.target.checked; tryOn(); } }), 'Swap light and dark'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filter.spare, onchange: (e) => { filter.spare = e.target.checked; tryOn(); } }), 'Leave white, grey and black alone'),
        h('div', { class: 'side-buttons' }, apply, btn('Reset', () => { filter = { ...PLAIN }; host.redraw(); dress(); }, { disabled: isPlain(filter) }))),
      h('details', { class: 'look-box', open: open.one, ontoggle: (e) => { open.one = e.target.open; } }, h('summary', null, 'Colours, one by one'), h('p', { class: 'muted' }, 'The ones used most. Changed here, a colour changes everywhere it is used.'),
        some.map(([k, n]) => colourRow(`${n} place${n === 1 ? '' : 's'}`, m.colours?.[k] || k, !!m.colours?.[k], (c) => { (place().colours ??= {})[k] = c; if (c === k) delete place().colours[k]; dress(); }, () => { host.keep(); delete place().colours[k]; tidy(); host.touched(); }))),
      h('div', { class: 'side-buttons' }, btn('Back to the game’s', () => { if (confirm('Take out every change of the phone’s UI? You can undo it.')) { host.keep(); delete host.rec().tree[COLOURS]?.mobile; tidy(); host.touched(); } }, { disabled: !Object.keys(mobile()).length })));
  }
  /** Whether a screen has something changed in it. */
  function changedIn(s) {
    const m = mobile();
    // (the status line and the buttons are on nearly every screen: a change there is marked on the first alone)
    const main = data.screens[0], has = (x, k) => { if (!docs.has(x.id)) docs.set(x.id, new DOMParser().parseFromString(data.touch + x.html, 'text/html')); try { return !!docs.get(x.id).querySelector(rootOf(k) + bare(k)); } catch { return false; } };
    if (m.colours && s === main) return true;
    return Object.keys(m.rules || {}).some((k) => has(s, k) && (s === main || !has(main, k)));
  }
  return { load, show, size, dress, marks, changedIn, side: () => [pieceSide(), allSide()], pick, get screens() { return data?.screens || []; }, get screen() { return screen; }, get picked() { return sel; }, whenReady: () => ready, refresh() { if (el && !el.isConnected) { el = null; sel = null; } dress(); },
    /** The pieces changed, for the list of changes: [selector, name]. */
    changes: () => Object.keys(mobile().rules || {}).map((s) => [s, phoneName(s)]), colours: () => Object.keys(mobile().colours || {}).length };
}
