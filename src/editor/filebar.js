/**
 * The bar along the bottom of the page: which files what is open is in, in the game's assets and once it is published.
 * A tab says what is open by its files() ({ files (see files.js), name, picked }), and calls filesMoved() when that changes.
 */
import { h, fill, toast, dialog, copyText } from './ui.js';

let moved = () => {};
/** What is open in the tab, or its files, changed. */
export const filesMoved = () => moved();

/** A path to click, which copies it; `at`: where in the file, which is shown after it. */
const pathButton = (path, at = []) => h('button', { type: 'button', class: 'file-path', title: `${[path, ...at].join(' › ')}\nClick to copy the path`, onclick: async () => { if (await copyText(path)) toast('The path is copied.'); } },
  h('bdi', null, path), at.length ? h('span', { class: 'file-at' }, ` › ${at.join(' › ')}`) : null);

function everyFile({ files, name }) {
  dialog(`The files of ${name}`, () => [
    h('p', null, 'The game’s own files are never changed. Publishing writes a file again, with your changes in it, at the same place in the ', h('code', null, 'customs'), ' folder, and the game reads that one instead.'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'file-table' },
      h('thead', null, h('tr', null, h('th', null, 'What'), h('th', null, 'The game’s own'), h('th', null, 'Publishing writes'))),
      h('tbody', null, files.map((f) => h('tr', null, h('td', null, f.what), h('td', null, f.game ? pathButton(f.game, f.at) : f.note ? null : h('span', { class: 'muted' }, '-'), f.note ? h('span', { class: 'muted' }, f.game ? ` ${f.note}` : f.note[0].toUpperCase() + f.note.slice(1)) : null),
        h('td', null, f.own ? pathButton(f.own, f.at) : h('span', { class: 'muted' }, 'Nothing'))))))),
    h('p', { class: 'muted' }, 'What comes after › is where in the file to look. Click a path to copy it. Once something is published, change it here (or with JSON...), not in the customs folder: the editor writes those files again.'),
  ], { wide: true });
}

/** The bar; `open()` gives what the tab in front has open. */
export function fileBar(root, open) {
  const el = h('footer', { class: 'file-bar', 'aria-label': 'The files of what is open', hidden: true });
  let timer = 0;
  const draw = () => {
    timer = 0;
    const now = open(), files = now?.files || [], first = files[0];
    el.hidden = !now; root.classList.toggle('has-files', !!now);
    if (!now) return;
    fill(el, first ? [
      first.game ? h('span', { class: 'file-one' }, h('span', { class: 'muted' }, first.from || 'Game’s own'), pathButton(first.game, first.at)) : null,
      first.own ? h('span', { class: 'file-one' }, h('span', { class: 'muted' }, 'Publishing writes'), pathButton(first.own, first.at)) : null,
    ] : h('span', { class: 'muted' }, now.none || 'It is in no file yet.'),
    h('span', { class: 'spacer' }), first ? h('button', { type: 'button', class: 'file-all', onclick: () => everyFile(now) }, files.length > 1 ? `All ${files.length} files...` : 'About it...') : null);
  };
  moved = () => { if (!timer) timer = setTimeout(draw, 120); };
  return el;
}
