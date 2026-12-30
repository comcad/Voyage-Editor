/** Whose things a list shows, the same on every tab: all, the game's own, yours, and those packs brought. */
import { h } from './ui.js';

const WHOSE = [['all', 'All', 'All there is'], ['game', 'Game’s', 'The game’s own'], ['mine', 'Mine', 'Those you made or changed'], ['pack', 'Imported', 'Those a pack or a zip brought in']];
/** The buttons. `run(v)`: one was picked. Its set(v) shows which is on, and gives it back. */
export function whosePick(run, now = 'all') {
  const el = h('div', { class: 'segmented kind-pick', role: 'group', 'aria-label': 'Whose to list' }, WHOSE.map(([v, name, title]) => h('button', { type: 'button', title, onclick: () => { set(v); run(v); } }, name)));
  function set(v) { WHOSE.forEach(([k], i) => { const b = el.children[i], on = k === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return v; }
  set(now);
  return { el, set };
}
/** Whether a thing of yours (`r.came`: from another editor's zip) is one of those listed. */
export const isWhose = (r, whose) => whose === 'all' || (whose === 'pack' ? !!r.came : whose === 'mine' && !r.came);
/** What an empty list says, or null when it has its own words. */
export const noneWords = (whose, q = '') => (q ? 'Nothing by that number or name.' : whose === 'pack' ? 'Nothing imported here yet. A zip or a pack brings things in: see Import/Export.' : whose === 'game' ? 'The game has none of these.' : null);
