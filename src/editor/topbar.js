/**
 * The bar over what is open, the same on every tab: its name on the left, and on the right, always in the same places,
 * Pictures, Export zip, Download GIF, JSON, Save, Publish, See-through (how see-through pictures are shown) and More. One that can't do anything here is greyed out and
 * says why; it is never left out, so that none of the others move. What only some tabs have (Undo, Music) stands before
 * them. Under it: the ways to look at it, and how it stands (saved, published).
 */
import { h, fill, menuInView } from './ui.js';
import { seeRows } from './see.js';

const NONE = 'Open something first';
const button = (label, fn, title, more = {}) => h('button', { type: 'button', disabled: !fn, title: title || null, onclick: fn || null, ...more }, label);

/** A button that opens a short menu: rows of [label, what it does, disabled, title]. */
export function menuButton(label, rows, off = '') {
  const list = h('div', { class: 'menu-list', hidden: true, role: 'menu' }), shut = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  const btn = h('button', { type: 'button', disabled: !!off, title: off || null, 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: () => {
    if (!list.hidden) { shut(); return; }
    fill(list, (typeof rows === 'function' ? rows() : rows).filter(Boolean).map(([name, fn, no, title, cls]) => h('button', { type: 'button', role: 'menuitem', class: cls || null, disabled: !!no, title: title || null, onclick: () => { shut(); fn(); } }, name)));
    list.hidden = false; menuInView(list); btn.setAttribute('aria-expanded', 'true');
  } }, `${label} ▾`);
  const wrap = h('div', { class: 'menu', onkeydown: (e) => { if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); shut(); btn.focus(); } } }, btn, list);
  const away = (e) => { if (!wrap.isConnected) { document.removeEventListener('pointerdown', away); return; } if (!wrap.contains(e.target)) shut(); };
  document.addEventListener('pointerdown', away);
  return wrap;
}

/**
 * The buttons. Each of `pictures`, `exportZip`, `gif`, `json`, `save`, `publish` is what it does (left out: greyed), `gif`
 * also the button of a stage that saves one itself; `more`: rows of its menu. `why`: { gif: 'why it can't', ... };
 * `titles`: what one does here, when it isn't the usual. `first`: buttons of this tab's own, before them.
 */
export function topActions(o) {
  const why = (k) => o.why?.[k] || (o.open === false ? NONE : 'There is none for this'), tell = (k, usual) => (o[k] ? o.titles?.[k] || usual : why(k));
  const undo = o.undo ? [button('Undo', o.undo.can ? o.undo.run : null, o.undo.title || 'Undo (Ctrl+Z)'), button('Redo', o.redo.can ? o.redo.run : null, o.redo.title || 'Redo (Ctrl+Y)')] : [];
  const gif = o.gif instanceof Node ? o.gif : button('Download GIF', o.gif, tell('gif', 'Save it as a GIF, as it moves'));
  gif.classList.add('gif-button');
  return h('div', { class: 'top-actions' }, o.first, undo, o.music ? button('Music...', o.music, 'Bring in music of your own for maps') : null,
    button('Pictures...', o.pictures, tell('pictures', 'Bring in pictures of your own, and sort them into folders')),
    button('Export zip', o.exportZip, tell('exportZip', 'Save it, with everything of yours it needs, as a zip to keep or pass on')),
    gif,
    button('JSON...', o.json, tell('json', 'Change it by hand, as JSON')),
    button('Save', o.save, tell('save', 'Keep it as your draft (Ctrl+S)'), { class: 'primary' }),
    button('Publish', o.publish, tell('publish', 'Put it in the game (the customs folder): players get it after a restart')),
    menuButton('See-through', seeRows),
    menuButton('More', o.more || [], o.more ? '' : why('more')));
}

/** The whole bar into `head`: `name`, `back` (before the name), `about` (under it), and what topActions takes. */
export function topBar(head, o) {
  const about = [o.about].flat(Infinity).filter(Boolean);
  fill(head, h('div', { class: 'top-bar' }, h('div', { class: 'top-name' }, o.back, h('h2', { title: o.name || '' }, o.name || '')), topActions(o), about.length ? h('div', { class: 'top-about' }, about) : null));
}
