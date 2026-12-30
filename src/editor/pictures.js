/**
 * Pictures of your own: a window to bring them in, sort them into folders and pick one from, opened from the tab of
 * whatever they are for. Any picture a browser can show can be brought in; it is kept as a PNG. A folder only sorts
 * them (a sword's frames together, say): moving a picture or renaming a folder changes nothing that uses it. The ones
 * for maps are also the object, tile and background sets named "custom" in the map editor.
 */
import { h, fill, fmt, toast, dialog, pictureUrl } from './ui.js';
import { api, sendPicture } from './api.js';
import { MADE_PIC } from './uilook.js';
import { drawPicture } from './drawboard.js';
import { loadCanvas } from './picedit.js';

const FOR = { map: 'maps', npc: 'NPCs', mob: 'monsters', reactor: 'reactors', equip: 'equips', item: 'items', pet: 'pets', job: 'classes', skill: 'skills', ui: 'the UI', hair: 'hair', face: 'faces', skin: 'skins' };
export const cleanName = (n) => n.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 40) || 'picture';
const folderOfPath = (p) => (p || '').split('/').slice(-2, -1)[0]?.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) || '';
export const isPicture = (f) => f.type.startsWith('image/');
const count = (n) => `${n} picture${n === 1 ? '' : 's'}`;
/** What marks a drag as pictures of this window, rather than files of the computer. */
const MINE = 'application/x-voyage-pictures';
export const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
export async function toPng(file) {
  const bmp = await createImageBitmap(file);
  if (bmp.width > 8192 || bmp.height > 8192) throw new Error('it is larger than 8192 pixels a side');
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('the browser could not make a PNG of it'))), 'image/png'));
}
/** What was dropped, folders looked into: [[file, the folder it was in or '']]. */
export async function dropped(dt) {
  const roots = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean), out = [];
  if (!roots.length) return [...dt.files].map((f) => [f, '']);
  const walk = async (e) => {
    if (e.isFile) { out.push([await new Promise((ok, no) => e.file(ok, no)), folderOfPath(e.fullPath)]); return; }
    const reader = e.createReader();
    for (;;) { const some = await new Promise((ok, no) => reader.readEntries(ok, no)); if (!some.length) break; for (const s of some) await walk(s); }
  };
  for (const e of roots) await walk(e);
  return out;
}

/** The folder each kind's window was last in. */
const last = {};
/**
 * The pictures for a kind, in a window. `pick`: clicking one picks it (the promise gives it: { name, w, h, no... });
 * with `many`, clicking picks several and the promise gives them in the order of their names. `folder`: the one to open
 * in, when there is one of that name.
 */
export function picturesWindow(kind, { pick = false, many = false, folder = null } = {}) {
  const several = many;
  if (many) pick = false;
  return dialog(many ? 'Which pictures?' : pick ? 'Which picture?' : `Your pictures for ${FOR[kind]}`, (close) => {
    let at = folder ?? last[kind] ?? '', pics = [], folders = [], picked = new Set(), picking = false;
    const path = h('div', { class: 'pic-path' }), tools = h('div', { class: 'side-buttons' }), grid = h('div', { class: 'pic-grid' }), says = h('p', { class: 'muted', role: 'status' });
    const run = async (fn) => { try { await fn(); await refresh(); } catch (e) { toast(e.message, true); } };
    const refresh = async () => { [pics, folders] = await Promise.all([api(`/pictures/${kind}`), api(`/folders/${kind}`)]); pics = pics.filter((p) => !p.name.startsWith(MADE_PIC)); draw(); };
    const go = (f) => { at = f; picked = new Set(); picking = false; draw(); };

    /** Brings files in ([[file, folder]]); one with no folder of its own goes into the one open here, and all of them into `only` when given. */
    const take = async (list, only = null) => {
      const files = list.filter(([f]) => isPicture(f));
      if (!files.length) { toast('There are no pictures in that.', true); return; }
      let ok = 0;
      const into = at;
      for (const [file, own] of files) {
        says.textContent = `Bringing in ${ok + 1} of ${files.length}...`;
        try { await sendPicture(`/pictures/${kind}/${cleanName(file.name)}?folder=${encodeURIComponent(only ?? (own || into))}`, await toPng(file)); ok++; } catch (e) { toast(`${file.name} was not brought in: ${e.message}.`, true); }
      }
      says.textContent = '';
      if (ok) toast(`${count(ok)} brought in.`);
      const made = new Set(files.map(([, f]) => f));
      if (only === null && made.size === 1 && files[0][1]) at = files[0][1];
      await run(async () => {});
    };
    const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, 'data-pick': 'files', onchange: (e) => { take([...e.target.files].map((f) => [f, ''])); e.target.value = ''; } });
    const dirInput = h('input', { type: 'file', multiple: true, hidden: true, 'data-pick': 'folder', onchange: (e) => { take([...e.target.files].map((f) => [f, folderOfPath(f.webkitRelativePath)])); e.target.value = ''; } });
    dirInput.webkitdirectory = true;
    const drop = h('div', { class: 'drop slim', tabindex: 0, role: 'button', 'aria-label': 'Import pictures', onclick: () => input.click(),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
    });
    let dragged = [];
    /** Lets pictures be dropped on `el`: ones of this window move to the folder `to`, files of the computer come into it. With no `to` it only takes files, into the folder open here. */
    const dropOn = (el, to = null) => {
      const takes = (e) => (e.dataTransfer.types.includes(MINE) ? to !== null : e.dataTransfer.types.includes('Files'));
      el.addEventListener('dragover', (e) => { if (!takes(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = e.dataTransfer.types.includes(MINE) ? 'move' : 'copy'; el.classList.add('over'); });
      el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
      el.addEventListener('drop', async (e) => {
        if (!takes(e)) return;
        e.preventDefault(); e.stopPropagation(); el.classList.remove('over');
        if (e.dataTransfer.types.includes(MINE)) { move(to || '', dragged); return; }
        try { await take(await dropped(e.dataTransfer), to); } catch (err) { toast(`That could not be read: ${err.message}`, true); }
      });
      return el;
    };
    dropOn(drop); dropOn(grid);

    /** One drawn here (`start`: on a copy of this one), kept in the folder open; when one is being picked, it is the one. */
    const drawOne = async (start = null, name = '') => {
      try {
        const made = await drawPicture(kind, { folder: at, start, name });
        if (!made) return;
        picked = new Set(); await refresh();
        const p = pics.find((x) => x.name === made.name);
        if (pick && p) { last[kind] = at; close(p); } else toast(`${p?.label || made.name} is kept with your pictures.`);
      } catch (e) { toast(e.message, true); }
    };
    const askName = (title, value, ok) => dialog(title, (done) => {
      const name = h('input', { type: 'text', maxLength: 40, required: true, value }), note = h('p', { class: 'error', role: 'alert' });
      setTimeout(() => name.select(), 0);
      return h('form', { class: 'form', onsubmit: async (e) => { e.preventDefault(); try { done(await ok(name.value.trim())); } catch (err) { note.textContent = err.message; } } },
        h('label', null, 'Name', name), note, h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'OK')));
    });
    const newFolder = async () => { const f = await askName('A new folder', '', async (n) => (await api(`/folders/${kind}`, { method: 'POST', body: { name: n } })).name); if (f) { at = f; run(async () => {}); } return f; };
    const rename = async () => { const f = await askName(`Rename ${at}`, at, async (n) => { await api(`/folders/${kind}/rename`, { method: 'POST', body: { from: at, to: n } }); return n; }); if (f) { at = f.replace(/\s+/g, ' '); run(async () => {}); } };
    const removeFolder = () => {
      const n = pics.filter((p) => p.folder === at).length;
      if (n && !confirm(`Take the folder ${at} away? Its ${count(n)} stay, in no folder.`)) return;
      run(async () => { await api(`/folders/${kind}/rename`, { method: 'POST', body: { from: at, to: '' } }); at = ''; });
    };
    const move = async (to, names = [...picked]) => { if (to === '+') { const f = await askName('A new folder', '', async (n) => (await api(`/folders/${kind}`, { method: 'POST', body: { name: n } })).name); if (!f) { draw(); return; } to = f; } await run(async () => { await api(`/folders/${kind}/move`, { method: 'POST', body: { names, to } }); toast(`${count(names.length)} moved to ${to || 'no folder'}.`); picked = new Set(); picking = false; }); };
    const removePicked = () => {
      const names = [...picked], what = names.length === 1 ? `the picture ${pics.find((p) => p.name === names[0])?.label}` : `these ${count(names.length)}`;
      if (!confirm(`Delete ${what}? Anything that uses ${names.length === 1 ? 'it' : 'them'} will show nothing in ${names.length === 1 ? 'its' : 'their'} place.`)) return;
      run(async () => { for (const n of names) await api(`/pictures/${kind}/${n}`, { method: 'DELETE' }); picked = new Set(); picking = false; });
    };

    /** A tile that works as a button; not a <button>, which some browsers don't let be dragged. */
    const box = (props, fn, ...kids) => h('div', { role: 'button', tabindex: 0, onclick: fn, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }, ...props }, kids);
    const tile = (p) => {
      const on = picked.has(p.name);
      return box({ class: `pic${on ? ' on' : ''}`, 'data-name': p.name, draggable: true, title: pick && !picking ? 'Use it' : on ? 'Leave it out' : 'Pick it, to move or delete it', 'aria-pressed': pick && !picking ? null : String(on),
        ondragstart: (e) => {
          dragged = on ? [...picked] : [p.name];
          e.dataTransfer.setData(MINE, dragged.join()); e.dataTransfer.effectAllowed = 'move';
          for (const t of grid.children) t.classList.toggle('dragging', dragged.includes(t.dataset.name));
          if (at) path.classList.add('drag');
        },
        ondragend: () => { for (const t of grid.children) t.classList.remove('dragging'); path.classList.remove('drag'); } },
      () => { if (pick && !picking) { last[kind] = at; close(p); return; } if (on) picked.delete(p.name); else picked.add(p.name); draw(); },
      h('span', { class: 'pic-frame' }, h('img', { alt: '', loading: 'lazy', draggable: 'false', src: pictureUrl(kind, p.name, p.at) })), h('strong', null, p.label),
      h('span', { class: 'muted' }, `${p.w} × ${p.h}, ${fmt.bytes(p.bytes)}${kind === 'map' && p.no !== null ? `, background ${p.no}` : ''}`));
    };
    function draw() {
      if (at && !folders.includes(at)) at = '';
      last[kind] = at;
      const list = pics.filter((p) => p.folder === at).sort((a, b) => natural(a.label, b.label)), b = (label, fn, cls = null, title = null) => h('button', { type: 'button', class: cls, title, onclick: fn }, label);
      fill(path, at ? [dropOn(b('All pictures', () => go(''), 'link', 'Drop pictures here to take them out of the folder'), ''), h('span', { class: 'muted' }, '/'), h('strong', null, at)] : h('strong', null, 'All pictures'), h('span', { class: 'muted' }, `${count(list.length)}${at ? '' : `${folders.length ? ', not in a folder' : ''}`}`));
      const target = h('select', { 'aria-label': 'Move to', onchange: (e) => { if (e.target.value !== '') move(e.target.value === '.' ? '' : e.target.value); } },
        h('option', { value: '' }, 'Move to...'), at ? h('option', { value: '.' }, '(no folder)') : null, [...folders].filter((f) => f !== at).sort(natural).map((f) => h('option', { value: f }, f)), h('option', { value: '+' }, 'A new folder...'));
      fill(tools, picked.size ? [several ? b(`Use ${picked.size === 1 ? 'it' : `these ${picked.size}`}`, () => { last[kind] = at; close(pics.filter((p) => picked.has(p.name)).sort((x, y) => natural(x.label, y.label))); }, 'primary') : null, h('strong', null, `${picked.size} picked`), target, picked.size === 1 ? b('Draw on a copy...', () => { const p = pics.find((x) => picked.has(x.name)); loadCanvas(pictureUrl(kind, p.name, p.at)).then((c) => drawOne(c, p.label), (e) => toast(e.message, true)); }) : null, b('Delete', removePicked, 'danger'), b('Pick none', () => { picked = new Set(); draw(); }, 'quiet')]
        : [b('Import pictures...', () => input.click(), 'primary'), b('Draw one...', () => drawOne(), null, 'Draw a picture right here'), b('Import a folder...', () => dirInput.click(), null, 'All the pictures of a folder of your computer, into a folder of the same name here'), b('New folder...', newFolder),
          pick && list.length ? b(picking ? 'Done sorting' : 'Sort them', () => { picking = !picking; draw(); }, picking ? 'on' : null, 'Pick pictures to move or delete, rather than to use') : null,
          list.length > 1 && (!pick || picking) ? b('Pick all', () => { picked = new Set(list.map((p) => p.name)); draw(); }) : null, at ? b('Rename the folder...', rename) : null, at ? b('Take the folder away', removeFolder) : null]);
      fill(drop, h('span', null, at ? `Drop pictures here to put them in ${at}, or click to choose them` : 'Drop pictures or folders here, or click to choose them'));
      fill(grid, at ? null : [...folders].sort(natural).map((f) => {
        const own = pics.filter((p) => p.folder === f).sort((x, y) => natural(x.label, y.label));
        return dropOn(box({ class: 'pic folder', title: 'Open the folder, or drop pictures on it' }, () => go(f), h('span', { class: 'pic-frame four' }, own.slice(0, 4).map((p) => h('img', { alt: '', loading: 'lazy', src: pictureUrl(kind, p.name, p.at) }))), h('strong', null, f), h('span', { class: 'muted' }, count(own.length))), f);
      }), list.map(tile), !list.length && (at || !folders.length) ? h('p', { class: 'empty' }, at ? 'This folder is empty.' : 'No pictures here yet.') : null);
    }
    refresh().catch((e) => toast(e.message, true));
    return [h('p', { class: 'muted' }, several ? 'Click each one to use, or Pick all, then Use these. They follow each other in the order of their names. You can bring more in here too.' : pick ? 'Click the one to use. You can bring more in here too.' : `PNG, GIF, JPEG or WebP. A picture is named after its file; one of the same name in the same folder is replaced. Drag a picture onto a folder to put it in; click several to drag, move or delete them together.${kind === 'map' ? ' In the map editor they are under Add: Object, Tile or Background, then Your pictures.' : ''}`),
      path, tools, drop, input, dirInput, says, grid];
  }, { wide: true });
}
