/**
 * The Skills window class by class. Every class has a set of tabs of its own there (a look's places / SkillWin / jobs, by the
 * class's last job: { "232": { "0": { job: 0 }, ..., "5": { job: 4200, says: "V" } } }; the rule is lookrules.js, tabsFor), each
 * tab a job with its skills in it. Here: the classes to choose from, what one of them has, and how its window is drawn.
 */
import { api } from './api.js';
import { h, toast } from './ui.js';
import { GAME_JOBS, TIER } from './made.js';
import { jobLine, rowsOf } from './lookrules.js';

const game = Object.assign({}, ...GAME_JOBS.map(([, jobs]) => jobs)), ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
let mine = [], at = 0;
/** Your classes, asked for again every few seconds at most: [{ name, live, jobs: [{ id, name, tier }] }]. */
export async function classesNow() {
  if (Date.now() - at < 5000) return mine;
  at = Date.now();
  mine = ((await api('/made')).classes || []).map((c) => ({ name: c.name || `Class ${c.id}`, live: c.live, jobs: c.jobs || [] }));
  return mine;
}
export function jobNameOf(id) {
  if (game[id]) return game[id];
  for (const c of mine) for (const j of c.jobs) if (j.id === id) return j.name || `${c.name}, ${TIER[j.tier] || id}`;
  return `Job ${id}`;
}
/** The last jobs there are among some: those no other goes on from. */
const lasts = (ids) => ids.filter((id) => id % 1000 !== 0 && !ids.some((o) => o !== id && jobLine(o).includes(id)));
/** Every class to choose: [[a heading, [{ name, keys: the last jobs it is }]]]. */
export function classRows() {
  const out = [];
  for (const [label, jobs] of GAME_JOBS) {
    const ids = lasts(Object.keys(jobs).map(Number));
    if (!ids.length) continue;
    const rows = ids.map((id) => ({ name: jobs[id].replace(/ \(\w+\)$/, (m) => (/^ \(\d/.test(m) ? '' : m)), keys: [id] }));
    out.push([label, rows.length > 1 && !/Cygnus/.test(label) ? [{ name: `Every ${{ Warriors: 'Warrior', Magicians: 'Magician', Bowmen: 'Bowman', Thieves: 'Thief', Pirates: 'Pirate' }[label] || label}`, keys: ids }, ...rows] : rows]);
  }
  for (const c of mine) { const ids = lasts(c.jobs.map((j) => j.id)); if (ids.length) out.push([`Yours: ${c.name}`, [...(ids.length > 1 ? [{ name: `Every ${c.name}`, keys: ids }] : []), ...ids.map((id) => ({ name: jobNameOf(id), keys: [id] }))]]); }
  return out;
}
/** A class's tabs now: [{ job, says }], the game's own when the look has none for it. */
export const tabsOfClass = (jobs, last) => (rowsOf(jobs, last)?.length ? rowsOf(jobs, last).map((r) => ({ ...r })) : jobLine(last).map((job) => ({ job })));
/** The same put in a look's `jobs`; the game's own need no saying. Gives the jobs back, or undefined when none are left. */
export function putTabs(jobs, last, rows) {
  const line = jobLine(last), all = { ...jobs };
  if (!rows.length || (rows.length === line.length && rows.every((r, i) => r.job === line[i]))) delete all[last]; else all[last] = Object.fromEntries(rows.map((r, i) => [i, r]));
  return Object.keys(all).length ? all : undefined;
}
/** What a new tab says when nothing is typed: the next number after those there are. */
export const nextSays = (rows) => ROMAN[rows.filter((r) => r.job % 1000 !== 0).length + 1] || '+';
/** The jobs a tab can be for, yours first; `have`: those the class has already. */
export function jobSelect(have) {
  const el = h('select', { 'aria-label': 'Whose skills are on it' });
  const draw = () => { const was = el.value; el.replaceChildren(h('option', { value: '' }, 'Choose a job...'), ...mine.map((c) => h('optgroup', { label: `Yours: ${c.name}${c.live ? '' : ' (not published yet)'}` }, c.jobs.map((j) => h('option', { value: j.id, disabled: have.includes(j.id) }, `${j.name || c.name} (${TIER[j.tier] || j.id})`)))), ...GAME_JOBS.map(([label, jobs]) => h('optgroup', { label }, Object.entries(jobs).map(([id, name]) => h('option', { value: id, disabled: have.includes(Number(id)) }, name))))); el.value = was; };
  draw();
  classesNow().then(draw, (e) => toast(`Your classes could not be read: ${e.message}`, true));
  return el;
}

// ---------------------------------------------------------------- how the window looks for a class (the page keeps one drawing of it, a Hero's)
const known = new Map();
/** What is in a job's book: { name, icon, skills: [{ name, icon }] }; null while it is asked for. */
function bookOf(job, then) {
  if (!known.has(job)) { known.set(job, null); api(`/job-window/${job}`).then((b) => { known.set(job, b); then(); }, () => { known.set(job, { name: jobNameOf(job), icon: null, skills: [] }); then(); }); }
  return known.get(job);
}
const TAB = 'UI/Basic.img/Tab2', LABEL = 'UI/UIWindow.img/Skill/Tab', pen = document.createElement('canvas').getContext('2d');
/** A text as much of it as there is room for, as the game cuts it. */
function cut(s, w, font) { pen.font = font; if (pen.measureText(s).width <= w) return s; while (s && pen.measureText(`${s}..`).width > w) s = s.slice(0, -1); return `${s}..`; }
/** The recorded window with this class's tabs and what is on its last one. `sizeOf(pic)`: how large a picture is; `own`: the look has tabs of its own over the game's; `then`: it can be drawn again. */
export function drawnFor(ops, rows, line, sizeOf, own, then) {
  const n = rows.length, book = bookOf(rows[n - 1].job, then), out = [], pic = (p, x, y, w = null, hh = null) => { const z = sizeOf(p); if (z) out.push({ k: 'i', p, x, y, w: w ?? z[0], h: hh ?? z[1], o: 0, a: 1, s: null }); };
  const row = (o) => Math.floor((o.y - 99) / 40), inRow = (o) => o.x < 150 && o.y >= 99 && o.y < 259;
  let tabs = false;
  for (const o of ops) {
    if (o.k === 'i' && (o.p.startsWith(TAB) || o.p.startsWith(LABEL))) {
      if (tabs) continue;
      tabs = true;
      // (as the game lays them out: drawTabStrip in the client's ui/kit/win.js)
      const span = 34 * Math.min(5, n), width = Math.trunc((span - (n - 1) * 8 - 8) / n), rem = span - (width + 8) * n, sel = n - 1;
      pic(`${TAB}/${sel === 0 ? 'left1' : 'left0'}`, 3, 23);
      for (let i = 0, x = 7; i < n; i++) {
        const size = width + (i < rem ? 1 : 0), on = i === sel, own = line.indexOf(rows[i].job), z = own < 0 ? null : sizeOf(`${LABEL}/${on ? 'enabled' : 'disabled'}/${own}`);
        pic(`${TAB}/${on ? 'fill1' : 'fill0'}`, x, 23, size); pic(`${TAB}/${i === n - 1 ? (on ? 'right1' : 'right0') : `middle${on ? 1 : i + 1 === sel ? 2 : 0}`}`, x + size, 23);
        if (z) pic(`${LABEL}/${on ? 'enabled' : 'disabled'}/${own}`, x + Math.trunc(size / 2) - Math.trunc(z[0] / 2), 34 - Math.trunc(z[1] / 2));
        else if (rows[i].says && !own) out.push({ k: 't', t: rows[i].says, x: x + size / 2, y: 34, c: on ? '#ffffff' : '#666666', f: 'bold 11px Arial, sans-serif', al: 'center', b: 'middle' });
        x += size + 8;
      }
      continue;
    }
    if (o.group === 'skill.book') { if (book?.icon) out.push({ ...o, p: book.icon.p, w: book.icon.w, h: book.icon.h }); continue; }
    if (o.k === 't' && o.y < 90) { out.push({ ...o, t: cut(book?.name || '', 122, o.f) }); continue; }
    if (!inRow(o)) { out.push(o); continue; }
    const s = book?.skills[row(o)];
    if (!s) continue;
    if (o.k === 't') out.push(/^\d+$/.test(o.t) ? o : { ...o, t: cut(s.name, 100, o.f) }); else if (o.p.startsWith('Skill/')) { if (s.icon) out.push({ ...o, p: s.icon }); } else out.push(o);
  }
  return out;
}
