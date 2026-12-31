/**
 * What was imported, as packs: the list on the Import/Export tab that makes and saves them, and what the same tab does
 * with such files when they are dropped on it. The server makes and opens them (packfiles.mjs): they are too large for the page.
 */
import { h, fill, toast } from './ui.js';
import { api } from './api.js';

const KINDS = { equip: ['equip', 'equips'], petequip: ['pet equip', 'pet equips'], mount: ['mount or saddle', 'mounts and saddles'], pet: ['pet', 'pets'], hair: ['hair', 'hairs'], face: ['face', 'faces'], chair: ['chair', 'chairs'], effect: ['effect', 'effects'], throwable: ['throwable', 'throwables'], item: ['item', 'items'] };
const wordsOf = (n) => Object.keys(KINDS).filter((k) => n?.[k]).map((k) => `${n[k].toLocaleString('en')} ${KINDS[k][n[k] === 1 ? 0 : 1]}`).join(', ') || 'nothing';
const size = (b) => (b >= 1e6 ? `${Math.round(b / 1e6).toLocaleString('en')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`), wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Asks how far the server is until it is done; `say(percent)`. */
async function follow(say) { for (;;) { const s = await api('/pack-files'); if (!s.job) return s; say(Math.floor((s.job.done / Math.max(1, s.job.all)) * 100)); await wait(1000); } }

/** The list of packs of what was imported; hidden when nothing was. */
export function importedPacks() {
  const el = h('section', { class: 'imported-packs', hidden: true });
  let busy = false;
  const go = async () => { busy = true; draw([], 0); try { await api('/pack-files', { method: 'POST' }); } catch (e) { toast(e.message, true); } await watch(); };
  async function watch() {
    busy = true;
    try { const s = await follow((n) => draw([], n)); if (s.last) toast(`The packs could not be made: ${s.last}`, true); busy = false; draw(s.files); } catch (e) { busy = false; toast(e.message, true); }
  }
  function draw(files, n = 0) {
    fill(el, h('h3', null, 'What you imported, as packs'), h('p', { class: 'muted' }, 'Everything under Imported, as it came, in a file for each sort. Keep them, or give them to someone: dropped on Import, all of it is under Imported there too.'),
      busy ? h('p', { role: 'status' }, `Making the packs... ${n}%`) : [files.length ? h('div', { class: 'pack-files' }, files.map((f) => h('div', { class: 'pm-row' }, h('span', null, h('strong', null, f.name), ` ${wordsOf(f.things)}`), h('span', { class: 'chip' }, size(f.size)), h('a', { class: 'button', href: `/api/pack-files/${f.file}`, download: f.file }, 'Download')))) : null,
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: go }, files.length ? 'Make them again' : 'Make the packs'))]);
  }
  return { el, async show() {
    try {
      const [s, had] = await Promise.all([api('/pack-files'), api('/packs')]);
      el.hidden = !Object.values(had).some(Boolean);
      if (busy) return;
      if (s.job?.what === 'make') watch(); else draw(s.files);
    } catch (e) { toast(e.message, true); }
  } };
}

/** Whether a file is a pack of imported things: what is in a zip is said at its end. */
export async function isImportedPack(file) { return new TextDecoder('latin1').decode(await file.slice(Math.max(0, file.size - 200000)).arrayBuffer()).includes('voyage-packs.json'); }

const send = (file, say) => new Promise((ok, no) => {
  const x = new XMLHttpRequest();
  x.open('PUT', '/api/pack-files/coming'); x.setRequestHeader('X-Voyage-Admin', '1'); x.setRequestHeader('Content-Type', 'application/octet-stream'); x.responseType = 'json';
  x.upload.onprogress = (e) => say(Math.floor((e.loaded / Math.max(1, e.total)) * 100));
  x.onload = () => (x.status === 200 ? ok(x.response) : no(new Error(x.response?.error || `The server answered ${x.status}.`))); x.onerror = () => no(new Error('It could not be sent.'));
  x.send(file);
});
/** Shows such files in `body`, and brings them in when asked; `back` goes back to where another is chosen. */
export async function bringPacks(body, files, back) {
  const rows = files.map((file) => ({ file, note: 'Waiting', got: null, done: false }));
  let state = 'sending';
  const ready = () => rows.filter((r) => r.got && !r.done && Object.keys(r.got.fresh).length);
  const leave = async () => { for (const r of rows) if (r.got && !r.done) await api(`/pack-files/coming/${r.got.key}`, { method: 'DELETE' }).catch(() => {}); back(); };
  const draw = () => fill(body, h('p', { class: 'muted' }, 'They go under Imported, on the Items and Player tabs. Players get none of it until you publish it.'),
    h('div', { class: 'pack-files' }, rows.map((r) => h('div', { class: 'pm-row' }, h('span', null, h('strong', null, r.got?.name || r.file.name), r.got ? ` ${wordsOf(r.got.things)}` : ''), h('span', { class: `chip${r.done ? ' on' : r.bad ? ' warn' : ''}`, role: 'status' }, r.note)))),
    h('div', { class: 'dialog-foot' }, h('button', { type: 'button', disabled: state !== 'ready' && state !== 'done', onclick: state === 'done' ? back : leave }, state === 'done' ? 'Import another' : 'Choose another'), state === 'done' ? null : h('button', { type: 'button', class: 'primary', disabled: state !== 'ready' || !ready().length, onclick: bring }, state === 'bringing' ? 'Bringing them in...' : 'Bring them in')));
  async function bring() {
    state = 'bringing'; draw();
    for (const r of ready()) {
      const on = setInterval(() => api('/pack-files').then((s) => { if (s.job && !r.done) { r.note = `${Math.floor((s.job.done / Math.max(1, s.job.all)) * 100)}%`; draw(); } }, () => {}), 1200);
      try { r.note = 'Coming in'; draw(); await api(`/pack-files/coming/${r.got.key}`, { method: 'POST' }); r.done = true; r.note = 'Imported'; } catch (e) { r.bad = true; r.note = e.message; } finally { clearInterval(on); }
      draw();
    }
    state = 'done'; draw();
    if (rows.some((r) => r.done)) toast('Imported. It is under Imported on the Items and Player tabs.');
  }
  draw();
  for (const r of rows) {
    try {
      r.got = await send(r.file, (n) => { r.note = n < 100 ? `Sending ${n}%` : 'Reading it'; draw(); });
      const { fresh, had, taken } = r.got, left = [had ? `${had.toLocaleString('en')} here already` : '', taken ? `${taken.toLocaleString('en')} left out: their numbers are taken` : ''].filter(Boolean).join(', ');
      r.note = !Object.keys(fresh).length ? 'All of it is here already' : left ? `Ready (${left})` : 'Ready';
    } catch (e) { r.bad = true; r.note = e.message; }
    draw();
  }
  state = 'ready'; draw();
}
