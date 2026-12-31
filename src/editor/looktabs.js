/**
 * Tabs of a look's own on a window or on the chat: which there are, a new one put beside them, and what it turns to. A tab is
 * two pictures in one place, one for while it is open and one for while it isn't (`when`), the second of which turns to it (`does`):
 * a tab of the game's window (tab-1...), a page of the look's own (page-1...: the window with only what the look has on it; page-0
 * is the window as it is) or some of the chat's lines (chat-party...).
 */
import { h, dialog } from './ui.js';
import { jobSelect } from './lookjobs.js';

const KIND = /^(tab|page|chat)-\w+$/, canvas = (w, hh) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(hh)) });
/** What one of a look's own is the tab of: 'tab-1', 'page-2'..., null when it is no tab's picture. */
export const tabOfItem = (i) => (!i?.frames ? null : i.does && KIND.test(i.does) && i.when === `not-${i.does}` ? i.does : KIND.test(i.when || '') && (!i.does || i.does === i.when || i.does === 'nothing') && / tab, open$|, open$/.test(i.name || '') ? i.when : null);
/** The other picture of the same tab: their numbers among `pictures`. */
export function matesOf(pictures, id) {
  const i = pictures?.[id], of = tabOfItem(i);
  return of ? Object.keys(pictures).filter((k) => k !== String(id) && tabOfItem(pictures[k]) === of && (pictures[k].part || '') === (i.part || '') && String(pictures[k].jobs) === String(i.jobs) && Math.abs(pictures[k].x - i.x) < 3 && Math.abs(pictures[k].y - i.y) < 3) : [];
}
/** The tabs there are, by the part of the window they are on: Map(part -> [{ of, ids, x, y, w }], from the left). */
export function tabsOf(pictures) {
  const rows = new Map();
  for (const [id, i] of Object.entries(pictures || {})) {
    const of = tabOfItem(i);
    if (!of || i.hide || i.jobs) continue;   // (a job's tab is one class's: lookjobs.js)
    const part = i.part || '', row = rows.get(part) || rows.set(part, []).get(part), was = row.find((t) => t.of === of && Math.abs(t.x - i.x) < 3);
    if (was) was.ids.push(id); else row.push({ of, ids: [id], x: i.x || 0, y: i.y || 0, w: Object.values(i.frames)[0]._w });
  }
  for (const row of rows.values()) row.sort((a, b) => a.x - b.x);
  return rows;
}
/** The pages of a look's own on a window: [{ n, name }]. */
export function pagesOf(pictures) {
  const out = new Map();
  for (const i of Object.values(pictures || {})) { const m = /^(?:not-)?page-([1-9])$/.exec(i.when || ''); if (m && (tabOfItem(i) || !out.has(Number(m[1])))) out.set(Number(m[1]), tabOfItem(i) ? i.name.replace(/, open$/, '').replace(/ tab$/, '') : `Page ${m[1]}`); }
  return [...out].sort((a, b) => a[0] - b[0]).map(([n, name]) => ({ n, name }));
}

const FONT = (n) => `${n}px Arial, sans-serif`;
/** How wide a tab has to be for these words. */
export function widthFor(words) { const g = canvas(1, 1).getContext('2d'); g.font = FONT(11); return Math.ceil(g.measureText(words).width) + 14; }
/** A tab's picture made `width` wide, with `words` on it in place of what is written there (null: what is written stays). */
export function tabPicture(px, width, words = null) {
  const W = px.width, H = px.height, src = canvas(W, H), s = src.getContext('2d', { willReadFrequently: true }), out = canvas(width, H), g = out.getContext('2d'), edge = 4;
  s.drawImage(px, 0, 0);
  const d = s.getImageData(0, 0, W, H).data, at = (x, y) => (y * W + x) * 4, far = (a, b) => Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) + Math.abs(d[a + 3] - d[b + 3]);
  let x0 = W, y0 = H, x1 = -1, y1 = -1, most = 0, ink = '#ffffff';
  for (let y = 2; y < H - 1; y++) for (let x = edge + 1; x < W - edge - 1; x++) {
    const n = far(at(x, y), at(edge, y));
    if (n > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (n > most) { most = n; const i = at(x, y); ink = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; }
  }
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, edge, H, 0, 0, edge, H); g.drawImage(src, W - edge, 0, edge, H, out.width - edge, 0, edge, H);
  g.drawImage(src, edge, 0, 1, H, edge, 0, out.width - 2 * edge, H);
  if (words !== null) {
    g.font = FONT(11); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(words, out.width / 2, (x1 < 0 ? H / 2 : (y0 + y1) / 2) + 1, out.width - 6);
  } else if (x1 >= 0) {
    const w = x1 - x0 + 1, fits = Math.min(w, out.width - 2 * edge);
    g.imageSmoothingEnabled = fits < w; g.imageSmoothingQuality = 'high';
    g.drawImage(src, x0, 0, w, H, Math.round((out.width - fits) / 2), 0, fits, H);
  }
  return out;
}
/** A tab to begin from, for a window that has none. */
export function plainTab(open) {
  const c = canvas(56, 20), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 20);
  f.addColorStop(0, open ? '#5fc3dd' : '#5d6b7a'); f.addColorStop(1, open ? '#2f9fbe' : '#3a4552');
  g.fillStyle = f; g.beginPath(); g.roundRect(0.5, 0.5, 55, 24, 4); g.fill(); g.strokeStyle = '#222a33'; g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(28, 9, 1, 1);
  return c;
}
/** What a page begins as: a plain board of the colour there is most of where it goes on what the window is on. */
export function pageBoard(ground, x, y, w, hh) {
  const c = canvas(w, hh), g = c.getContext('2d'), n = new Map();
  if (ground) { const s = canvas(w, hh), t = s.getContext('2d', { willReadFrequently: true }); t.drawImage(ground, -x, -y); const d = t.getImageData(0, 0, s.width, s.height).data; for (let i = 0; i < d.length; i += 28) if (d[i + 3] > 200) { const k = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; n.set(k, (n.get(k) || 0) + 1); } }
  g.fillStyle = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || '#d9dce0';
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, 5); g.fill();
  return c;
}
/**
 * Asks what a new tab says and turns to; `turns`: [[what, its name]]. `cls`: it is on the Skills window, for this class, and can be
 * a job's skills: { name, have: the jobs it has, says: what it says by itself }; null: there, but for every class. Null when it was given up.
 */
export async function askTab(turns, cls) {
  const says = h('input', { type: 'text', maxLength: 20, placeholder: cls ? cls.says : 'News' }), job = cls ? jobSelect(cls.have) : null, to = h('select', { onchange: () => { if (cls) { whose.hidden = to.value !== 'job'; says.placeholder = to.value === 'job' ? cls.says : 'News'; } } }, (cls ? [['job', 'The skills of a job'], ...turns] : turns).map(([v, name]) => h('option', { value: v }, name)));
  const whose = cls ? h('label', { class: 'look-word' }, 'Which job', job) : null;
  const ok = await dialog(cls ? `A tab for ${cls.name}` : 'A tab', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); if (cls && to.value === 'job' && !job.value) { job.focus(); return; } close(true); } }, h('label', { class: 'look-word' }, 'A click opens', to), whose, h('label', { class: 'look-word' }, 'What it says', says),
    cls === null ? h('p', { class: 'muted' }, 'For a tab with a job’s skills, choose the class above the window first.') : null,
    h('p', { class: 'muted' }, 'It is made to look like the tabs that are there, and they make room for it if they have to.'), h('div', { class: 'side-buttons' }, h('button', { type: 'submit', class: 'primary' }, 'Add it'))));
  return ok ? { says: says.value.trim(), to: to.value, job: cls && to.value === 'job' ? Number(job.value) : null } : null;
}
