/**
 * The Pictures tab beside a window: your pictures for the UI, in their folders, to drag onto the window. On a piece it goes in
 * that piece's place, anywhere else it is put there as one of your own.
 */
import { h, fill, toast } from './ui.js';
import { api, sendPicture } from './api.js';
import { cleanName, dropped, isPicture, natural, picturesWindow, toPng } from './pictures.js';

export const SHELF = 'application/x-voyage-shelf', MOST = 120;
/** `host`: { redraw(), urlOf(frame), replaceName() (the picked piece's name, or null), replace(pic), add(pic), ground() (whether there is a background to change), background(pic) }. */
export function shelf(host) {
  let pics = null, folders = [], at = '', q = '', one = null, held = null, more = MOST, busy = '';
  const frame = (p) => ({ _canvas: `_custom/ui/${p.name}.png`, _w: p.w, _h: p.h });
  async function load() { try { [pics, folders] = await Promise.all([api('/pictures/ui'), api('/folders/ui')]); } catch (e) { pics ??= []; toast(e.message, true); } if (at && !folders.some((f) => nameOf(f) === at)) at = ''; one = one && pics.find((p) => p.name === one.name); host.redraw(); }
  const nameOf = (f) => (typeof f === 'string' ? f : f.name);
  /** Brings files in ([[file, its folder]]), into the folder that is open when it has none. */
  async function take(list) {
    const files = list.filter(([f]) => isPicture(f)), into = at;
    if (!files.length) { toast('There are no pictures in that.', true); return; }
    let ok = 0, last = null;
    for (const [i, [f, own]] of files.entries()) {
      if (i % 10 === 0) { busy = `Bringing in ${i + 1} of ${files.length}...`; host.redraw(); }
      try { last = await sendPicture(`/pictures/ui/${cleanName(f.name)}?folder=${encodeURIComponent(own || into)}`, await toPng(f)); ok++; } catch (e) { toast(`${f.name} was not brought in: ${e.message}.`, true); }
    }
    busy = '';
    if (ok) toast(ok === 1 ? 'It is here now: drag it onto the window.' : `${ok} pictures brought in: drag them onto the window.`);
    if (files[0][1]) at = files[0][1];
    await load();
    if (ok === 1 && last) { one = pics.find((p) => p.name === last.name) || null; host.redraw(); }
  }
  const folderOf = (path) => String(path || '').split('/').slice(0, -1).pop()?.slice(0, 40) || '';
  function node() {
    if (!pics) { pics = []; load(); }
    const files = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => { take([...e.target.files].map((f) => [f, ''])); e.target.value = ''; } }), dir = h('input', { type: 'file', multiple: true, hidden: true, onchange: (e) => { take([...e.target.files].map((f) => [f, folderOf(f.webkitRelativePath)])); e.target.value = ''; } });
    dir.webkitdirectory = true;
    const words = q.trim().toLowerCase(), all = pics.filter((p) => (words ? (p.label || p.name).toLowerCase().includes(words) : (p.folder || '') === at)).sort((a, b) => natural(a.label || a.name, b.label || b.name)), grid = h('div', { class: 'shelf-grid' });
    const act = (text, fn, props = {}) => h('button', { type: 'button', onclick: () => fn(one), ...props }, text), to = host.replaceName();
    grid.append(...all.slice(0, more).map((p) => h('button', { type: 'button', class: `shelf-pic${one?.name === p.name ? ' on' : ''}`, draggable: true, title: `${p.label || p.name}, ${p.w} by ${p.h}: drag it onto the window`, onclick: () => { one = one?.name === p.name ? null : p; host.redraw(); },
      ondragstart: (e) => { held = p; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData(SHELF, p.name); }, ondragend: () => { held = null; } }, h('img', { src: host.urlOf(frame(p)), alt: '', loading: 'lazy', draggable: false }), h('span', null, p.label || p.name))));
    const box = h('section', { class: 'group look-shelf' },
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: () => files.click() }, 'Import pictures...'), h('button', { type: 'button', onclick: () => dir.click(), title: 'All the pictures in it, kept in folders by the same names' }, 'A folder...'), h('button', { type: 'button', onclick: async () => { await picturesWindow('ui', { folder: at || null }); load(); }, title: 'Name, move, draw on or delete them' }, 'Manage...'), files, dir),
      busy ? h('p', { class: 'muted', role: 'status' }, busy) : null,
      h('input', { type: 'search', placeholder: 'Find a picture', 'aria-label': 'Find a picture', value: q, onchange: (e) => { q = e.target.value; more = MOST; host.redraw(); } }),
      folders.length ? h('select', { 'aria-label': 'Folder', onchange: (e) => { at = e.target.value; q = ''; more = MOST; host.redraw(); } }, [['', 'In no folder'], ...folders.map(nameOf).sort(natural).map((f) => [f, f])].map(([v, n]) => h('option', { value: v, selected: v === at }, `${n} (${pics.filter((p) => (p.folder || '') === v).length})`))) : null,
      one ? h('div', { class: 'shelf-one' }, h('img', { src: host.urlOf(frame(one)), alt: '' }), h('div', { class: 'side-buttons' }, act('Add to the window', (p) => host.add(frame(p)), { class: 'primary' }), to ? act(`In place of ${to}`, (p) => host.replace(frame(p))) : null, host.ground() ? act('As the background', (p) => host.background(frame(p))) : null)) : null,
      all.length ? grid : h('p', { class: 'muted' }, words ? 'No picture by that name.' : 'Drop pictures here, or import them: PNG, JPG or GIF, from anywhere.'),
      all.length > more ? h('button', { type: 'button', onclick: () => { more += MOST; host.redraw(); } }, `Show more (${all.length - more} left)`) : null,
      all.length ? h('p', { class: 'muted' }, 'Drag one onto the window: on a piece it takes its place, anywhere else it is added.') : null);
    box.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); box.classList.add('over'); } });
    box.addEventListener('dragleave', () => box.classList.remove('over'));
    box.addEventListener('drop', async (e) => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); box.classList.remove('over'); try { await take(await dropped(e.dataTransfer)); } catch (err) { toast(`That could not be read: ${err.message}`, true); } });
    return box;
  }
  return { node, held: () => (held ? frame(held) : null), stale: () => { if (pics) load(); } };
}
