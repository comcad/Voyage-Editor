/**
 * The Locale tab: the game's words in other languages, and in its own. On the left the languages there are and the parts
 * the game's text is in; in the middle every text of the part, what it says beside what it says in the language; on the
 * right how the one being written looks in the game. What is written is kept as it is typed, as a draft; publishing
 * puts the language in the customs folder, and players pick it in System Option. What a language is: locales.js.
 */
import { h, fill, toast, dialog, ask, settled, download, askedToOpen } from './ui.js';
import { api } from './api.js';
import { topBar } from './topbar.js';
import { exportRecord } from './import.js';
import { editJson } from './jsonedit.js';
import { filesOfRecord } from './files.js';
import { filesMoved } from './filebar.js';
import { ENGLISH, FILES, KNOWN, PART, PARTS, checkText, cleanLocale, fromCsv, isCode, isLineFile, textsOf } from './locales.js';

const say = (e) => toast(e.message, true), N = (n) => Number(n).toLocaleString('en'), PAGE = 60, STEPS = 60;
const SHOW = [['all', 'All', 'Every text'], ['todo', 'To do', 'Those with nothing written yet'], ['done', 'Done', 'Those with something written'], ['wrong', 'To check', 'Those that may have lost a code, or not fit']];
const COLORS = { b: '#0047b3', r: '#d00000', g: '#2a8a00', d: '#7a2ad0', k: '#000' };
/** A text in a box to type in, and back: the game's ends of lines are two letters. */
const toBox = (s) => String(s ?? '').replaceAll('\r\n', '\n'), fromBox = (s, like) => (/\r\n/.test(like) ? s.replaceAll('\n', '\r\n') : s);

/** A text as the game would show it: its colours, its choices, and what its codes stand for (`names`: "t2000000" -> its name). */
function shown(text, names) {
  const out = [h('p')];
  let colour = 'k', bold = false, link = null;
  const put = (kid) => { const at = link || out[out.length - 1]; at.append(h('span', { style: { color: colour === 'k' ? '' : COLORS[colour], fontWeight: bold ? '700' : '' } }, kid)); };
  for (const t of toBox(text).replace(/\\r\\n|\\n/g, '\n').replace(/\\r/g, '').split(/(#[fF][^#\n]+#|#W[a-zA-Z]+#|#h[^#\n]{0,3}#|#[tzopmcivsqyuaRLB@](?: *\d+:?#)?|#[a-zA-Z@]|\{\d{1,2}\}|\n)/)) {
    if (!t) continue;
    const m = /^#([a-zA-Z@]) *(\d+)?/.exec(t);
    if (t === '\n') { link = null; out.push(h('p')); } else if (/^\{/.test(t)) put(h('i', { class: 'lo-place', title: 'Something that changes goes here' }, t.slice(1, -1))); else if (/^#[fF].*#$|^#W/.test(t)) put(h('i', { class: 'lo-pic' }, 'picture')); else if (/^#h/.test(t)) put('Player'); else if (!m) put(t);
    else if (COLORS[m[1]]) colour = m[1]; else if (m[1] === 'e') bold = true; else if (m[1] === 'n') bold = false;
    else if (m[1] === 'L') { link = h('span', { class: 'lo-choice' }); out[out.length - 1].append(link); } else if (m[1] === 'l') link = null;
    else if ('iv'.includes(m[1]) || m[1] === 's') put(h('i', { class: 'lo-pic', title: `The picture of ${m[2]}` }, m[2] || 'picture')); else if (m[1] === 'c') put('0'); else if (m[2]) put(names[`${m[1]}${m[2]}`] || (m[1] === 'z' && names[`t${m[2]}`]) || `(${m[2]})`);
  }
  for (const p of out) if (!p.childNodes.length) p.append(h('br'));
  return out;
}
const codesIn = (s) => [...String(s).matchAll(/#([tzopmqy@]) *(\d{1,9})/g)].map((m) => `${m[1]}${m[2]}`);

export function localeTab(host) {
  let list = { languages: [], parts: {}, total: 0 }, id = ENGLISH, part = '', show = 'all', from = 0, page = { rows: [], total: 0, parts: {}, files: [] }, asked = 0, at = null, same = true, saving = 0, failed = false, trail = [], ahead = [];
  const waiting = new Map(), names = {}, boxes = new Map();   // (what was typed and isn't kept yet, by its row's key)
  const langs = h('div', { class: 'lo-langs' }), parts = h('nav', { class: 'lo-parts', 'aria-label': 'Parts of the game' }), head = h('div', { class: 'thing-head' }), tools = h('div', { class: 'lo-tools' }), body = h('div', { class: 'lo-rows', tabindex: -1 }), foot = h('div', { class: 'lo-foot' }), look = h('aside', { class: 'lo-look' });
  const find = h('input', { type: 'search', placeholder: 'Words or a number', 'aria-label': 'Find a text', oninput: () => soon() }), state = h('span', { class: 'muted', role: 'status' });
  const key = (r) => `${r.f}\n${r.p}`, lang = () => list.languages.find((l) => l.id === id) || list.languages[0], english = () => id === ENGLISH, title = () => (english() ? 'English, the game’s own' : lang()?.name || '');

  // ---------------------------------------------------------------- reading
  async function loadList() { list = await api('/locale'); if (!lang() || lang().id !== id) id = list.languages.some((l) => l.id === id) ? id : ENGLISH; }
  async function load({ keep = false } = {}) {
    const mine = ++asked, q = new URLSearchParams({ part, show, from, n: PAGE, q: find.value.trim() });
    try {
      const got = await api(`/locale/${id}/texts?${q}`);
      if (mine !== asked) return;
      page = got; if (!keep) at = null;
      if (from && !got.rows.length && got.total) { from = Math.floor((got.total - 1) / PAGE) * PAGE; await load(); return; }
      draw(); if (!keep) body.scrollTop = 0;
      naming(got.rows.flatMap((r) => codesIn(r.o)));
    } catch (e) { say(e); }
  }
  /** What the codes of the texts here stand for, in the language. */
  async function naming(codes) {
    const ask = [...new Set(codes)].filter((c) => !(`${id}:${c}` in names)).slice(0, 400);
    if (!ask.length) return;
    const mine = id, got = await api(`/locale/${mine}/names`, { method: 'POST', body: { codes: ask } }).catch(() => ({}));
    for (const c of ask) names[`${mine}:${c}`] = got[c] || null;
    drawLook();
  }
  const namesHere = () => Object.fromEntries(Object.entries(names).filter(([k]) => k.startsWith(`${id}:`)).map(([k, v]) => [k.slice(String(id).length + 1), v]));
  async function all() { try { await loadList(); } catch (e) { say(e); return; } await load(); }
  const soon = settled(() => { from = 0; load(); }, 250);

  // ---------------------------------------------------------------- writing
  const saveSoon = settled(() => flush(), 500);
  function typed(r, value) {
    const text = fromBox(value, r.o);
    waiting.set(key(r), { r, text: text === '' || (english() && text === r.game) ? null : text });
    r.t = waiting.get(key(r)).text ?? undefined; r.wrong = r.t !== undefined && r.t !== r.o ? checkText(r.o, r.t) : [];
    rowState(r); drawLook(); status(); saveSoon();
  }
  /** Keeps what was typed: resolves once it is. */
  async function flush() {
    if (!waiting.size) return true;
    const some = [...waiting.values()], mine = id;
    waiting.clear(); saving++; status();
    try { const got = await api(`/locale/${mine}/texts`, { method: 'POST', body: { set: some.map(({ r, text }) => [r.f, r.p, text]), same: same && !english() } }); step(mine, got); failed = false; await settle(got); }
    catch (e) { failed = true; for (const w of some) if (!waiting.has(key(w.r))) waiting.set(key(w.r), w); say(e); return false; } finally { saving--; status(); }
    return true;
  }
  const step = (lang, got) => { if (got.was?.length) { trail.push({ id: lang, was: got.was }); if (trail.length > STEPS) trail.shift(); ahead = []; } };
  /** After a change: the others here that got it too, and how much is done. */
  async function settle(got) {
    const had = new Set(got.was.map(([f, p]) => `${f}\n${p}`)), rows = page.rows.filter((r) => had.has(key(r)));
    const [l, now] = await Promise.all([api('/locale'), api(`/locale/${id}/texts?${new URLSearchParams({ part, show: 'all', from: 0, n: 1 })}`)]);
    list = l; page.parts = now.parts; page.files = now.files;
    if (got.changed > rows.length || rows.length > 1) {   // (some of them may be on the page)
      const fresh = await api(`/locale/${id}/texts?${new URLSearchParams({ part, show: show === 'todo' ? 'all' : show, from: show === 'todo' ? 0 : from, n: 500, q: find.value.trim() })}`), by = new Map(fresh.rows.map((r) => [key(r), r]));
      for (const r of page.rows) { const n = by.get(key(r)); if (n && !waiting.has(key(r)) && n.t !== r.t) { r.t = n.t; r.wrong = n.wrong; const b = boxes.get(key(r)); if (b && b.box !== document.activeElement) { b.box.value = toBox(r.t ?? (english() ? r.o : '')); grow(b.box); } rowState(r); } }
      if (got.changed > 1) toast(`${N(got.changed)} texts that said the same were given it.`);
    }
    drawHead(); drawSide(); filesMoved();
  }
  async function back(one, other) {
    if (!await flush()) return;
    const s = one.pop();
    if (!s) return;
    try {
      const got = await api(`/locale/${s.id}/texts`, { method: 'POST', body: { set: s.was } });
      other.push({ id: s.id, was: got.was }); if (s.id !== id) id = s.id;
      await loadList(); await load({ keep: true });
    } catch (e) { one.push(s); say(e); }
  }
  const undo = () => back(trail, ahead), redo = () => back(ahead, trail);
  const status = () => { state.textContent = failed ? 'Not kept yet: it is tried again as you go on' : saving || waiting.size ? 'Keeping it...' : ''; };

  // ---------------------------------------------------------------- the page
  const bar = (done, of) => h('span', { class: 'lo-bar', role: 'img', 'aria-label': `${of ? Math.floor((done / of) * 100) : 0}% done` }, h('span', { style: { width: `${of ? Math.max(done ? 1 : 0, (done / of) * 100) : 0}%` } }));
  const share = (done, of) => (done && done < of ? `${Math.max(0.1, Math.floor((done / of) * 1000) / 10)}%` : `${done ? 100 : 0}%`);
  async function openLang(n) { if (n === id) return; if (!await flush()) return; id = n; from = 0; if (english() && show === 'todo') show = 'all'; drawSide(); load(); }
  function drawSide() {
    fill(langs, list.languages.map((l) => h('button', { type: 'button', class: `lo-lang${l.id === id ? ' on' : ''}`, 'aria-pressed': l.id === id, onclick: () => openLang(l.id) },
      h('span', { class: 'lo-name' }, h('strong', null, l.id === ENGLISH ? 'English' : l.name), h('span', { class: 'muted' }, l.id === ENGLISH ? 'the game’s own' : l.code)),
      l.id === ENGLISH ? h('span', { class: 'muted' }, l.done ? `${N(l.done)} changed` : 'As it came') : [bar(l.done, list.total), h('span', { class: 'muted' }, share(l.done, list.total))],
      h('span', { class: 'lo-chips' }, l.live ? h('span', { class: 'chip on' }, 'published') : null, l.waits ? h('span', { class: 'chip' }, l.live ? 'changed since' : 'draft') : null, l.first ? h('span', { class: 'chip ok', title: 'Everybody starts in this one' }, 'first') : null, l.came ? h('span', { class: 'chip' }, 'imported') : null))));
    const row = (p, name, about) => { const [done, of] = p ? page.parts[p] || [0, list.parts[p] || 0] : [lang()?.done || 0, list.total]; return h('button', { type: 'button', class: `lo-part${part === p ? ' on' : ''}`, 'aria-pressed': part === p, title: about, onclick: async () => { if (!await flush()) return; part = p; from = 0; drawSide(); load(); } }, h('span', null, name), h('span', { class: 'muted' }, english() ? (done ? `${N(done)} / ${N(of)}` : N(of)) : `${share(done, of)} of ${N(of)}`), english() ? null : bar(done, of)); };
    fill(parts, row('', 'Everything', 'All of the game’s text'), PARTS.map((p) => row(p.id, p.name, p.about)));
  }
  function drawHead() {
    const l = lang(), has = l && (l.draft || l.live), ready = !!l?.waits;
    topBar(head, {
      name: title(),
      undo: { can: trail.length > 0, run: undo, title: 'Take back the last change' }, redo: { can: ahead.length > 0, run: redo, title: 'Make it again' },
      exportZip: has ? exportZip : null, json: has ? openJson : null, save: () => flush().then((ok) => { if (ok) toast('Kept.'); }), publish: ready || waiting.size ? publish : null,
      why: { pictures: 'A language has no pictures: those with words in them are changed on the UI tab', gif: 'Nothing here moves', exportZip: 'There is nothing in it yet', json: 'There is nothing in it yet', publish: l?.live ? 'Players have it as it is' : 'There is nothing in it yet' },
      titles: { exportZip: 'Save the language as a zip, to keep, pass on or import', save: 'What you write is kept as you type; this keeps it now (Ctrl+S)', publish: 'Give it to players: they get it the next time they open the game' },
      more: [['Find and replace...', () => replace()], ['Save as a spreadsheet...', () => sheet()], ['Bring in a spreadsheet or game files...', () => bring()], !english() && ['Name, code, and who gets it...', () => settings()],
        has && l.live && l.draft && ['Throw away the draft', throwAway, !l.waits, 'Back to what is published'], l?.live && ['No longer publish it', unpublish], has && [english() ? 'Put all of the English back' : 'Delete the language', remove, false, null, 'danger']],
      about: [l?.live ? h('span', { class: 'chip on' }, 'published') : null, l?.waits ? h('span', { class: 'chip' }, l.live ? 'changed since it was published' : 'a draft: players don’t have it yet') : null, english() ? h('span', { class: 'muted' }, 'Change what the game says as it is. Other languages fall back on this where they say nothing.') : h('span', { class: 'muted' }, `${N(l?.done || 0)} of ${N(list.total)} texts`), state],
    });
  }
  const grow = (box) => { box.style.height = 'auto'; box.style.height = `${Math.min(320, box.scrollHeight + 2)}px`; };
  function rowState(r) {
    const b = boxes.get(key(r));
    if (!b) return;
    const set = r.t !== undefined;
    b.el.classList.toggle('done', set && !r.wrong?.length); b.el.classList.toggle('wrong', !!r.wrong?.length);
    fill(b.note, r.wrong?.length ? r.wrong[0] : ''); b.clear.hidden = !set; if (b.keep) b.keep.hidden = set;
  }
  function rowOf(r) {
    const box = h('textarea', { rows: 1, spellcheck: true, 'aria-label': `${r.at}: ${english() ? 'what it says' : `in ${lang()?.name}`}`, placeholder: english() ? '' : 'Write it here', oninput: () => { grow(box); typed(r, box.value); }, onfocus: () => { at = r; for (const o of body.querySelectorAll('.lo-row.at')) o.classList.remove('at'); el.classList.add('at'); drawLook(); }, onblur: () => flush(),
      onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); const all = [...body.querySelectorAll('textarea')]; all[all.indexOf(box) + (e.shiftKey ? -1 : 1)]?.focus(); } } });
    if (!english()) box.lang = lang()?.code || '';
    box.value = toBox(r.t ?? (english() ? r.o : ''));
    const keep = english() ? null : h('button', { type: 'button', class: 'quiet', tabindex: -1, title: 'It says the same in this language: count it as done', onclick: () => { box.value = toBox(r.o); grow(box); typed(r, box.value); flush(); } }, 'Same');
    const clear = h('button', { type: 'button', class: 'quiet', tabindex: -1, title: english() ? 'What the game says itself' : 'Leave it to do', onclick: () => { box.value = english() ? toBox(r.game ?? r.o) : ''; grow(box); typed(r, english() ? r.game ?? r.o : ''); flush(); } }, english() ? 'Put back' : 'Clear'), note = h('p', { class: 'lo-note' });
    const el = h('div', { class: 'lo-row' }, h('p', { class: 'lo-at' }, r.at, r.more ? h('span', { class: 'muted', title: 'Others in the game that say exactly this' }, ` +${N(r.more)} the same`) : null), h('div', { class: 'lo-from', onclick: () => box.focus() }, toBox(r.o)), h('div', { class: 'lo-to' }, box, h('div', { class: 'lo-row-buttons' }, keep, clear), note));
    boxes.set(key(r), { el, box, note, clear, keep });
    return el;
  }
  function draw() {
    boxes.clear();
    drawHead(); drawSide(); drawTools();
    for (const r of page.rows) r.game = r.o;
    fill(body, page.rows.length ? page.rows.map(rowOf) : h('p', { class: 'empty' }, find.value.trim() ? 'No text with that in it here.' : show === 'todo' ? 'Nothing left to do here.' : show === 'wrong' ? 'Nothing here looks wrong.' : show === 'done' ? (english() ? 'You have changed nothing here yet.' : 'Nothing is written here yet.') : 'There is no text here.'));
    for (const r of page.rows) { rowState(r); grow(boxes.get(key(r)).box); }
    const last = Math.min(page.total, from + page.rows.length), turn = (n) => async () => { if (await flush()) { from = n; load(); } };
    fill(foot, h('button', { type: 'button', disabled: !from, onclick: turn(Math.max(0, from - PAGE)) }, 'Back'), h('span', null, page.total ? `${N(from + 1)} to ${N(last)} of ${N(page.total)}` : 'None'), h('button', { type: 'button', disabled: last >= page.total, onclick: turn(from + PAGE) }, 'Next'),
      english() ? null : h('button', { type: 'button', class: 'quiet', onclick: nextToDo }, 'Go to the next to do'), h('span', { class: 'spacer' }), h('span', { class: 'muted lo-keys' }, 'Ctrl+Enter: the next one'));
    drawLook(); filesMoved();
  }
  async function nextToDo() { if (!await flush()) return; show = 'todo'; from = 0; find.value = ''; await load(); body.querySelector('textarea')?.focus(); }
  function drawTools() {
    fill(tools, find, h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which texts' }, SHOW.filter(([k]) => !(english() && k === 'todo')).map(([k, name, about]) => h('button', { type: 'button', class: show === k ? 'on' : null, 'aria-pressed': show === k, title: english() && k === 'done' ? 'Those you changed' : about, onclick: async () => { if (!await flush()) return; show = k; from = 0; load(); } }, english() && k === 'done' ? 'Changed' : name))),
      english() ? null : h('label', { class: 'check', title: 'The same words are often in many places: write them once' }, h('input', { type: 'checkbox', checked: same, onchange: (e) => { same = e.target.checked; } }), 'Fill in the same text everywhere'),
      part === 'talk' || part === 'messages' ? h('button', { type: 'button', onclick: addLine, title: 'A line your own scripts or server say that isn’t in the list' }, 'Add a line...') : null);
  }
  function drawLook() {
    if (!at) { fill(look, h('h3', null, 'How it looks'), h('p', { class: 'muted' }, 'Click a text to see it as the game shows it.'), codesHelp()); return; }
    const text = at.t ?? at.o, known = namesHere();
    fill(look, h('h3', null, 'How it looks'), h('div', { class: 'lo-talk', lang: at.t !== undefined && !english() ? lang()?.code : 'en' }, shown(text, known)),
      at.t === undefined && !english() ? h('p', { class: 'muted' }, 'Nothing is written yet: players see this.') : null,
      at.wrong?.length ? h('ul', { class: 'problems' }, at.wrong.map((w) => h('li', { class: 'bad' }, w))) : null,
      h('p', { class: 'muted' }, h('strong', null, PART[at.part]?.name || ''), ` ${at.at}`, h('br'), h('code', null, isLineFile(at.f) ? 'said by the game as it runs' : `${at.f} › ${at.p.split('/').join(' › ')}`)), codesHelp());
  }
  const codesHelp = () => h('details', { class: 'lo-codes' }, h('summary', null, 'What the codes mean'), h('ul', null, [['{1}, {2}', 'something that changes: a name, a number. Put them where your language wants them'], ['#b #r #g #d #k', 'blue, red, green, purple, black from here on'], ['#e #n', 'bold, and no longer bold'], ['#t2000000#', 'an item’s name (#o a monster’s, #p an NPC’s, #m a map’s)'], ['#i2000000#', 'its picture'], ['#h #', 'the player’s name'], ['#L0# ... #l', 'a choice to click'], ['\\n', 'a new line']].map(([c, w]) => h('li', null, h('code', null, c), ` ${w}`))), h('p', { class: 'muted' }, 'Keep them as they are, and write around them.'));

  // ---------------------------------------------------------------- what the buttons do
  const reload = async () => { await loadList(); await load({ keep: true }); };
  const url = (what) => `/c/locale/${id}${what}`;
  async function publish() {
    if (!await flush()) return;
    const l = lang();
    try {
      await api(url('/publish'), { method: 'POST', body: {} }); await reload();
      await dialog('It is published', (close) => [
        h('p', null, english() ? 'The game says what you wrote.' : `Players can play in ${l.name}.`), h('p', null, 'They have it the next time they open or reload the game. Nothing has to be restarted.'),
        english() ? null : h('p', null, 'Whose browser is in that language gets it by itself. Anyone else picks it in the game: Menu, System Options, Language.'),
        english() ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: lang().first, onchange: (e) => first(e.target.checked) }), `Everybody starts in ${l.name}, unless they pick another`),
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', class: 'primary', onclick: () => close(true) }, 'OK'))]);
    } catch (e) { say(e); }
  }
  async function first(on) { try { list = await api('/locale/first', { method: 'POST', body: { id: on ? id : 0 } }); drawSide(); } catch (e) { say(e); } }
  async function unpublish() {
    if (!await ask(english() ? 'Players get the game’s own English again. Your changes stay here as a draft.' : `Players can no longer play in ${lang().name}. It stays here as a draft.`, 'No longer publish it')) return;
    try { await flush(); if (!lang().draft) await api(url(''), { method: 'PUT', body: await api(url('')) }); await api(url('/live'), { method: 'DELETE' }); await reload(); toast('It is no longer published.'); } catch (e) { say(e); }
  }
  async function throwAway() { if (!await ask('What you changed since it was published goes.', 'Throw it away', true)) return; waiting.clear(); try { await api(url('/draft'), { method: 'DELETE' }); trail = []; ahead = []; await reload(); } catch (e) { say(e); } }
  async function remove() {
    const l = lang();
    if (!await ask(`${english() ? `Everything you changed in the English (${N(l.said)} texts) goes, and the game says what it said.` : `${l.name} goes, with the ${N(l.said)} texts written in it.`}${l.live ? ' Players no longer have it either.' : ''}\nThis can’t be taken back. Export a zip first if you may want it again.`, english() ? 'Put it all back' : 'Delete it', true)) return;
    waiting.clear();
    try { if (l.live) await api(url('/live'), { method: 'DELETE' }); if (l.draft) await api(url('/draft'), { method: 'DELETE' }); if (l.first) await api('/locale/first', { method: 'POST', body: { id: 0 } }); id = ENGLISH; trail = []; ahead = []; await all(); } catch (e) { say(e); }
  }
  async function exportZip() { if (!await flush()) return; try { await exportRecord({ ...await api(url('')), kind: 'locale' }); } catch (e) { toast(`It could not be exported: ${e.message}`, true); } }
  async function openJson() {
    if (!await flush()) return;
    try { editJson(title(), { ...await api(url('')), kind: 'locale' }, async (next) => { const got = { tree: cleanLocale(next.tree, id), words: next.words }; await api(url(''), { method: 'PUT', body: got }); await reload(); }); } catch (e) { say(e); }
  }
  async function sheet() {
    if (!await flush()) return;
    await dialog('Save as a spreadsheet', (close) => {
      const which = h('select', null, h('option', { value: '' }, 'Everything'), PARTS.map((p) => h('option', { value: p.id }, p.name))), what = h('select', null, [['all', 'Every text'], ['todo', 'Only those to do'], ['done', 'Only those done']].map(([v, n]) => h('option', { value: v }, n)));
      which.value = part;
      return [h('p', null, 'A CSV file: it opens in Excel, Google Sheets, Numbers and LibreOffice. Each row has what the game says, and an empty place for the translation. Send it to whoever translates, and bring it back in with More.'),
        h('label', null, 'Which part', which), h('label', null, 'Which texts', what),
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', class: 'primary', onclick: async (e) => { e.target.disabled = true; try { const r = await api(`/locale/${id}/csv?part=${which.value}&show=${what.value}`, { raw: true }); download(await r.blob(), `voyage-${lang().code}${which.value ? `-${which.value}` : ''}.csv`); close(true); } catch (x) { say(x); e.target.disabled = false; } } }, 'Save it'))];
    });
  }
  /** Texts from a spreadsheet, or from the String and Quest files of the game in another language. */
  async function bring() {
    if (!await flush()) return;
    const got = await dialog('Bring in texts', (close) => {
      const files = h('input', { type: 'file', multiple: true, accept: '.csv,.tsv,.txt,.json', 'aria-label': 'The files' }), fresh = h('input', { type: 'checkbox' }), go = h('button', { type: 'button', class: 'primary', onclick: () => { if (files.files.length) close({ files: [...files.files], fresh: fresh.checked }); else toast('Pick the files first.', true); } }, 'Bring them in');
      return [h('p', null, h('strong', null, 'A spreadsheet'), ' saved here and filled in (CSV).'),
        h('p', null, h('strong', null, 'The game’s own files in another language'), `: if you have the game from another country, take it apart with voyage-wz-extractor and pick its text files here (${FILES.filter((f) => /^String|^Quest/.test(f)).slice(0, 6).map((f) => `${f.split('/')[1]}.json`).join(', ')} and so on). Every text with the same number is filled in.`),
        h('p', { class: 'muted' }, 'A zip made with Export zip goes on the Import/Export tab.'), files, h('label', { class: 'check' }, fresh, 'Only fill in what is still to do'),
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close() }, 'Cancel'), go)];
    });
    if (!got) return;
    const set = [], odd = [];
    let plain = false;
    for (const f of got.files) {
      const text = await f.text();
      if (/\.json$/i.test(f.name)) {
        const name = f.name.replace(/\.json$/i, '').replace(/\.img$/i, ''), rel = FILES.find((x) => !isLineFile(x) && x.split('/')[1] === `${name}.img`);
        let tree = null;
        try { tree = JSON.parse(text); } catch { /* said below */ }
        if (!rel || !tree) { odd.push(f.name); continue; }
        plain = true; for (const [p, v] of textsOf(tree)) set.push([rel, p, v]);
      } else {
        const rows = fromCsv(text), head = rows[0] || [], o = head.findIndex((c) => /^original/i.test(c)), k = head.findIndex((c) => /^key/i.test(c)), t = head.length - 1;
        if (rows.length < 2 || t < 1 || (k < 0 && o < 0)) { odd.push(f.name); continue; }
        for (const r of rows.slice(1)) {
          const v = r[t]?.trim() ? r[t] : null, key = k >= 0 ? r[k] : '', was = o >= 0 ? r[o] : '';
          if (v === null) continue;
          const text = /\r\n/.test(was) ? v.replace(/\r?\n/g, '\r\n') : v, i = key.indexOf('|');
          if (i > 0) set.push([key.slice(0, i), key.slice(i + 1), text]); else if (isLineFile(key) && was) set.push([key, was, text]); else if (was) set.push([null, was, text]);
        }
      }
    }
    if (odd.length) toast(`${odd.join(', ')} couldn’t be read: it is no spreadsheet from here, and no text file of the game.`, true);
    if (!set.length) return;
    try {
      const all = { changed: 0, was: [], unknown: 0 };
      for (let i = 0; i < set.length; i += 40000) { const r = await api(`/locale/${id}/texts`, { method: 'POST', body: { set: set.slice(i, i + 40000), fresh: got.fresh, skipSame: plain } }); all.changed += r.changed; all.was.push(...r.was); all.unknown += r.unknown; }
      step(id, all); await reload();
      toast(`${N(all.changed)} text${all.changed === 1 ? ' was' : 's were'} brought in.${all.unknown ? ` ${N(all.unknown)} ${all.unknown === 1 ? 'isn’t' : 'aren’t'} in this game, and ${all.unknown === 1 ? 'was' : 'were'} left out.` : ''}`);
    } catch (e) { say(e); }
  }
  async function replace() {
    if (!await flush()) return;
    await dialog('Find and replace', (close) => {
      const what = h('input', { type: 'text', autofocus: true, oninput: () => { go.disabled = true; } }), by = h('input', { type: 'text', oninput: () => { go.disabled = true; } }), words = h('input', { type: 'checkbox', checked: true, onchange: () => { go.disabled = true; } }), exact = h('input', { type: 'checkbox', checked: true, onchange: () => { go.disabled = true; } }), where = h('select', { onchange: () => { go.disabled = true; } }, h('option', { value: '' }, 'Everything'), PARTS.map((p) => h('option', { value: p.id }, p.name))), out = h('div', { class: 'lo-found' });
      where.value = part;
      const run = async (dry) => {
        if (!what.value) { toast('Say what to find.', true); return; }
        try {
          const r = await api(`/locale/${id}/replace`, { method: 'POST', body: { find: what.value, put: by.value, words: words.checked, exact: exact.checked, part: where.value, dry } });
          if (dry) { fill(out, h('p', null, r.found ? `In ${N(r.found)} text${r.found === 1 ? '' : 's'}:` : 'Nowhere.'), r.some.map(([a, b, at]) => h('div', null, h('p', { class: 'muted' }, at), h('del', null, a), h('br'), h('ins', null, b)))); go.disabled = !r.found; return; }
          step(id, r); await reload(); toast(`${N(r.changed)} texts were changed. Undo takes it back.`); close(true);
        } catch (e) { say(e); }
      };
      const go = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => run(false) }, 'Replace them all');
      return [h('p', { class: 'muted' }, english() ? 'In everything the game says.' : `In what is written in ${lang().name}.`), h('label', null, 'Find', what), h('label', null, 'Put in its place', by), h('label', null, 'Where', where), h('label', { class: 'check' }, words, 'Whole words only'), h('label', { class: 'check' }, exact, 'Capitals as written'), out,
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => run(true) }, 'Show what changes'), go)];
    });
  }
  async function addLine() {
    const got = await dialog('Add a line', (close) => {
      const o = h('textarea', { rows: 3, autofocus: true }), t = h('textarea', { rows: 3 });
      return [h('p', null, 'For what your own scripts or server say. Write the line exactly as it is sent, with {1}, {2} for what changes in it: “Welcome back, {1}!”'), h('label', null, 'What is sent', o), h('label', null, english() ? 'What players see' : `In ${lang().name}`, t),
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close() }, 'Cancel'), h('button', { type: 'button', class: 'primary', onclick: () => { if (o.value.trim() && t.value.trim()) close([o.value.trim(), t.value.trim()]); else toast('Write both.', true); } }, 'Add it'))];
    });
    if (!got) return;
    try { const r = await api(`/locale/${id}/texts`, { method: 'POST', body: { set: [['Server.img', ...got]] } }); step(id, r); part = 'messages'; show = 'done'; from = 0; await all(); } catch (e) { say(e); }
  }
  /** The window for a new language, or for what one is called: resolves { name, code, like }. */
  function askLanguage(title, now, yes) {
    return dialog(title, (close) => {
      const pick = h('select', { onchange: () => { const k = KNOWN.find(([c]) => c === pick.value); if (k) { code.value = k[0]; name.value = k[1]; } code.closest('label').hidden = !!k; } }, KNOWN.map(([c, n, e]) => h('option', { value: c }, n === e ? n : `${n} (${e})`)), h('option', { value: '' }, 'Another one...'));
      const name = h('input', { type: 'text', maxLength: 40 }), code = h('input', { type: 'text', maxLength: 20, placeholder: 'pt-BR' }), like = h('select', null, h('option', { value: 0 }, 'Nothing: all of it is to do'), list.languages.filter((l) => l.id !== ENGLISH && l.done).map((l) => h('option', { value: l.id }, `A copy of ${l.name}`)));
      const k = KNOWN.find(([c]) => c === now?.code);
      pick.value = now ? (k ? k[0] : '') : KNOWN[0][0]; name.value = now?.name || KNOWN[0][1]; code.value = now?.code || KNOWN[0][0];
      const codeRow = h('label', { hidden: !!(now ? k : true), title: 'What browsers call it: two letters, and a country when it matters' }, 'Its code', code);
      return [h('label', null, 'Language', pick), h('label', null, 'What players see it called', name), codeRow, now ? null : h('label', null, 'Begin with', like),
        now ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: lang().first, onchange: (e) => first(e.target.checked) }), 'Everybody starts in it, unless they pick another (once it is published)') : null,
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close() }, 'Cancel'), h('button', { type: 'button', class: 'primary', onclick: () => { if (!isCode(code.value.trim())) { toast('Its code is two or three small letters, and a country if you like: pt or pt-BR.', true); return; } if (!name.value.trim()) { toast('Give it a name.', true); return; } close({ name: name.value.trim(), code: code.value.trim(), like: Number(like.value) }); } }, yes))];
    });
  }
  async function newOne() {
    if (!await flush()) return;
    const got = await askLanguage('A new language', null, 'Make it');
    if (!got) return;
    try {
      const n = (await api('/free/locale')).id, from2 = got.like ? await api(`/c/locale/${got.like}`) : null;
      await api(`/c/locale/${n}`, { method: 'PUT', body: { words: { name: got.name }, tree: { locale: { code: got.code, name: got.name }, texts: from2?.tree.texts || {} } } });
      id = n; from = 0; show = 'all'; part ||= 'mobs'; await all();
    } catch (e) { say(e); }
  }
  async function settings() {
    const got = await askLanguage(title(), lang(), 'Save');
    if (!got || !await flush()) return;
    try { const rec = await api(url('')); await api(url(''), { method: 'PUT', body: { ...rec, words: { name: got.name }, tree: { ...rec.tree, locale: { ...rec.tree.locale, code: got.code, name: got.name } } } }); await reload(); } catch (e) { say(e); }
  }

  fill(host, h('div', { class: 'things locale' }, h('aside', { class: 'thing-side lo-side' }, h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'primary', onclick: newOne }, 'New language...')), langs, parts), h('div', { class: 'thing-main lo-main' }, head, h('div', { class: 'lo-mid' }, h('div', { class: 'lo-work' }, tools, body, foot), look))));
  host.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); flush().then((ok) => { if (ok) toast('Kept.'); }); } });
  const take = () => { const a = askedToOpen(['locale'], 'locale'); if (a) { id = a.id; from = 0; part = ''; show = 'all'; } return !!a; };
  window.addEventListener('voyage-open', () => { if (host.isConnected && !host.hidden && take()) all(); });
  window.addEventListener('voyage-saved', (e) => { if (e.detail?.kind === 'locale' && !waiting.size) all(); });
  take(); all();
  return {
    show: () => { if (take()) all(); }, hide: () => { flush(); }, unsaved: () => waiting.size > 0 || failed,
    files: () => { const files = filesOfRecord({ kind: 'locale', id, tree: { texts: Object.fromEntries((page.files || []).map((f) => [f, {}])) } }); return { files, name: title(), none: 'Nothing is written yet. Publishing writes to voyage-assets/customs/Locale.' }; },
  };
}
