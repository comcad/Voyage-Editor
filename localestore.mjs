/**
 * The game in other languages (src/editor/locales.js says what a language's record is): what there is to translate, a
 * page of it at a time, changing many texts at once, and what publishing makes of it. The rest of what is kept, and how,
 * is in store.mjs.
 *
 * Publishing writes only Locale/... in the customs folder, never a file the assets have: languages.img (which there
 * are), and for each one the words it has for each file. Voyage-Client lays them over what it reads (data/locale.js).
 */
import fs from 'fs';
import path from 'path';
import { ENGLISH, FILES, LOCALE_DIR, LOCALE_INDEX, PART, PARTS, SERVER, checkText, cleanLocale, howMany, isLineFile, textsOf, toCsv } from './src/editor/locales.js';
import { linesOfScript } from './scripttext.mjs';

const MOST_ROWS = 500, FIRST_FILE = 'first.json';
/** What a text is, by the last name of its path. */
const FIELD = { name: 'name', desc: 'description', Desc: 'description', descD: 'description when it sleeps', func: 'what they are', mapName: 'name', streetName: 'street', mapDesc: 'description', bookName: 'name of the book', episode: 'Monster Book', Title: 'title', parent: 'chain of quests', summary: 'summary', demandSummary: 'what it needs', rewardSummary: 'rewards', type: 'type', msg: 'message', msgIn: 'message', title: 'title', q: 'question', d: 'answer', h: 'level' };
const QUEST_AT = { 0: 'before it', 1: 'while it goes on', 2: 'when done' };

export function addLocales(CustomStore, { readJson, writeFile, bad, KINDS }) {
  Object.assign(CustomStore.prototype, {
    // ---------------------------------------------------------------- what there is to translate
    /** An asset file as players have it now, and a mark that changes with it. */
    localeSource(rel) {
      for (const root of [this.customs, this.assets]) {
        const file = path.join(root, `${rel}.json`);
        try { const s = fs.statSync(file); return { file, mark: `${file}:${s.mtimeMs}:${s.size}` }; } catch { /* not there */ }
      }
      return { file: null, mark: '' };
    },
    /** The lines that are in no asset file, by where they come from: the game's own (own/words.json), and those of the scripts in the customs folder. */
    localeLines() {
      const dir = path.join(this.customs, 'scripts'), scripts = [], walk = (at) => {
        let list = [];
        try { list = fs.readdirSync(path.join(dir, at), { withFileTypes: true }); } catch { /* none */ }
        for (const e of list) { const r = at ? `${at}/${e.name}` : e.name; if (e.isDirectory()) walk(r); else if (r.endsWith('.js')) { try { scripts.push([r, fs.statSync(path.join(dir, r)).mtimeMs]); } catch { /* just gone */ } } }
      };
      walk('');
      const mark = JSON.stringify(scripts);
      if (this.lineList?.mark === mark) return this.lineList;
      this.gameLines ??= readJson(path.join(path.dirname(new URL(import.meta.url).pathname), 'own', 'words.json')) || { scripts: [], server: [], client: [] };
      const mine = scripts.flatMap(([r]) => { try { return linesOfScript(fs.readFileSync(path.join(dir, r), 'utf8')).map((l) => [l, r.slice(0, -3)]); } catch { return []; } });
      return (this.lineList = { mark, scripts: [...mine, ...this.gameLines.scripts], server: this.gameLines.server, client: this.gameLines.client });
    },
    /** Every text of the game: { rows: [{ f, p, o (what it says), part }], at: "file\npath" -> row, same: text -> rows }. Kept until a file it is from changes. */
    localeTexts() {
      const lines = this.localeLines(), files = FILES.filter((f) => !isLineFile(f)).map((rel) => [rel, this.localeSource(rel)]), mark = `${lines.mark}|${files.map(([, s]) => s.mark).join('|')}`;
      if (this.localeAll?.mark === mark) return this.localeAll;
      const rows = [], at = new Map(), same = new Map(), was = this.localeAll?.trees || new Map(), trees = new Map();
      const put = (part, f, p, o, from) => {
        const key = `${f}\n${p}`;
        if (at.has(key)) return;
        const row = { f, p, o, part, from };
        rows.push(row); at.set(key, row);
        if (same.has(o)) same.get(o).push(row); else same.set(o, [row]);
      };
      for (const [rel, s] of files) { const old = was.get(rel); trees.set(rel, old?.mark === s.mark ? old : { mark: s.mark, list: s.file ? textsOf(readJson(s.file)) : [] }); }
      for (const part of PARTS) {
        if (part.from) { for (const [l, from] of lines[part.from]) put(part.id, part.files[0][0], l, l, from); continue; }
        for (const [rel, which] of part.files) for (const [p, o] of trees.get(rel).list) { const keys = p.split('/'); if (!which || which(keys[keys.length - 1], keys)) put(part.id, rel, p, o); }
      }
      return (this.localeAll = { mark, rows, at, same, trees });
    },
    /** What a row is of, in words: "Red Potion, description". */
    localeWhere(row) {
      const { f, p } = row, keys = p.split('/'), last = keys[keys.length - 1], all = this.localeAll, text = (rel, at) => all?.at.get(`${rel}\n${at}`)?.o || '';
      if (isLineFile(f)) {
        const m = /^(npc|quest|item)\/(\d+)$/.exec(row.from || '');
        const name = m ? (m[1] === 'npc' ? text('String/Npc.img', `${Number(m[2])}/name`) : m[1] === 'quest' ? text('Quest/QuestInfo.img', `${Number(m[2])}/name`) : '') : '';
        return `${name || row.from || ''}${name ? ` (${row.from})` : ''}`;
      }
      const field = FIELD[last] || (/^h\d+$/.test(last) ? `level ${last.slice(1)}` : '');
      if (f === 'Quest/QuestInfo.img') return `${text(f, `${keys[0]}/name`) || `Quest ${keys[0]}`}, ${QUEST_AT[last] || field || last}`;
      if (f === 'Quest/Say.img') return `${text('Quest/QuestInfo.img', `${keys[0]}/name`) || `Quest ${keys[0]}`}, ${keys[1] === '0' ? 'given' : 'handed in'}${keys.length > 3 ? ` (${keys.slice(2, -1).join(' ')})` : ''}`;
      if (f === 'String/PetDialog.img') return `${text('String/Pet.img', `${keys[0]}/name`) || keys[0]}, ${/^c\d+$/.test(last) ? 'a command' : /_s/.test(last) ? 'does it' : /_f/.test(last) ? 'won’t' : 'says'}`;
      if (f === 'String/MonsterBook.img') return `${text('String/Mob.img', `${keys[0]}/name`) || keys[0]}, Monster Book`;
      if (f === 'String/Npc.img' && !field) return `${text(f, `${keys[0]}/name`) || `NPC ${keys[0]}`}, says`;
      const own = keys.slice(0, -1).join('/');
      if (last === 'mapName' || last === 'streetName') return `Map ${keys[keys.length - 2]}, ${field}`;
      const name = last !== 'name' ? text(f, `${own}/name`) || text(f, `${own}/mapName`) : '';
      const what = { 'String/Mob.img': 'Monster', 'String/Npc.img': 'NPC', 'String/Skill.img': 'Skill', 'String/Pet.img': 'Pet', 'String/Eqp.img': row.part === 'looks' ? (keys[1] === 'Hair' ? 'Hair' : 'Face') : 'Equip', 'String/Consume.img': 'Item', 'String/Ins.img': 'Item', 'String/Etc.img': 'Item', 'String/Cash.img': 'Item' }[f];
      return `${name || (keys.length > 1 ? `${what ? `${what} ` : ''}${keys[keys.length - 2]}` : '')}${name || field ? `${name || keys.length > 1 ? ', ' : ''}${field || last}` : ''}` || last;
    },

    // ---------------------------------------------------------------- the languages
    /** A language's record: the draft, else what is published; the game's own with nothing changed when it has neither. */
    localeRec(id) {
      this.checkId('locale', id);
      const st = this.state('locale', id), file = st.draft ? this.draftFile('locale', id) : st.live ? this.liveFile('locale', id) : null;
      if (!file) { if (id === ENGLISH) return { id, words: { name: 'English' }, tree: cleanLocale({}, ENGLISH) }; throw bad(`There is no language ${id}.`, 404); }
      const mark = `${file}:${fs.statSync(file).mtimeMs}`;
      if (this.localeOpen?.mark !== mark) this.localeOpen = { mark, rec: readJson(file) };
      const rec = this.localeOpen.rec;
      return { id, words: rec.words, tree: cleanLocale(rec.tree, id), origin: rec.origin };
    },
    localeFirst() { return Number(readJson(path.join(this.dir, KINDS.locale.dir, FIRST_FILE))?.id) || 0; },
    /** Which language everybody starts in who picked none (0: their browser's). It counts at once. */
    setLocaleFirst(id) { writeFile(path.join(this.dir, KINDS.locale.dir, FIRST_FILE), JSON.stringify({ id: Number(id) || 0 }), true); this.changed(); },
    /** A language was published that wasn't: from then on everybody starts in it, until they pick another or this is changed. */
    localeCame(id) { if (id !== ENGLISH) this.setLocaleFirst(id); },
    /** The languages there are, the game's own first: [{ id, name, code, draft, live, waits, done, came, first }], and how many texts there are of each part. */
    localeList() {
      const all = this.localeTexts(), own = this.own('locale'), first = this.localeFirst(), parts = {};
      for (const r of all.rows) parts[r.part] = (parts[r.part] || 0) + 1;
      const languages = [...new Set([ENGLISH, ...[...own.keys()].sort((a, b) => a - b)])].map((id) => {
        const rec = this.localeRec(id), o = own.get(id) || {};
        let done = 0;
        for (const [f, list] of Object.entries(rec.tree.texts)) for (const p in list) if (all.at.has(`${f}\n${p}`)) done++;
        return { id, name: rec.words?.name || rec.tree.locale.name, code: rec.tree.locale.code, draft: !!o.draft, live: !!o.live, waits: this.localeWaits(id, o), done, said: howMany(rec.tree), came: !!rec.origin && rec.origin !== this.originOf('locale', id), first: first === id };
      });
      return { languages, parts, total: all.rows.length };
    },
    /** Whether the draft says something else than what is published. */
    localeWaits(id, o) {
      if (!o?.draft || !o?.live) return !!o?.draft;
      const a = readJson(this.draftFile('locale', id)), b = readJson(this.liveFile('locale', id));
      return JSON.stringify([a?.words, cleanLocale(a?.tree, id)]) !== JSON.stringify([b?.words, cleanLocale(b?.tree, id)]);
    },
    /** What the game says as somebody translating sees it: with the changes made to the English. */
    localeOriginals(id) { const en = id === ENGLISH ? null : this.localeRec(ENGLISH).tree.texts; return (r) => en?.[r.f]?.[r.p] ?? r.o; },
    /**
     * Texts of a language: { rows: [{ f, p, o (original), t (what it says in the language), at, more (others that say the
     * same in the original), wrong }], total, parts: { <part>: [done, all] } }. `show`: all, todo, done, wrong; `q`: words of
     * either, or a number the thing has.
     */
    localePage(id, { part = '', q = '', show = 'all', from = 0, n = 100 } = {}) {
      const all = this.localeTexts(), rec = this.localeRec(id), texts = rec.tree.texts, orig = this.localeOriginals(id), want = String(q).trim().toLowerCase(), num = /^\d+$/.test(want), parts = {}, rows = [];
      const start = Math.max(0, Math.trunc(Number(from)) || 0), many = Math.min(MOST_ROWS, Math.max(1, Math.trunc(Number(n)) || 100));
      let total = 0;
      for (const r of all.rows) {
        const t = texts[r.f]?.[r.p], c = (parts[r.part] ??= [0, 0]);
        c[1]++; if (t !== undefined) c[0]++;
        if (part && r.part !== part) continue;
        if (show === 'todo' ? t !== undefined : show === 'done' || show === 'wrong' ? t === undefined : false) continue;
        const o = orig(r);
        if (want && !(num ? isLineFile(r.f) ? (r.from || '').includes(want) : r.p.split('/').some((k) => k.replace(/^0+/, '') === want.replace(/^0+/, '')) : false) && !o.toLowerCase().includes(want) && !(t && t.toLowerCase().includes(want))) continue;
        const wrong = t !== undefined && t !== o ? checkText(o, t) : [];
        if (show === 'wrong' && !wrong.length) continue;
        if (total++ < start || rows.length >= many) continue;
        rows.push({ f: r.f, p: r.p, part: r.part, o, t, at: this.localeWhere(r), more: (all.same.get(r.o)?.length || 1) - 1, wrong: wrong.length ? wrong : undefined });
      }
      // (lines somebody added by hand, or that the game no longer says: they are in no list of its own)
      if (!part || part === 'messages') for (const [p, t] of Object.entries(texts[SERVER] || {})) {
        if (all.at.has(`${SERVER}\n${p}`) || show === 'todo' || (want && !p.toLowerCase().includes(want) && !t.toLowerCase().includes(want))) continue;
        const wrong = checkText(p, t);
        if (show === 'wrong' && !wrong.length) continue;
        if (total++ >= start && rows.length < many) rows.push({ f: SERVER, p, part: 'messages', o: p, t, at: 'A line you added', more: 0, added: true, wrong: wrong.length ? wrong : undefined });
      }
      return { rows, total, parts, files: Object.keys(texts) };
    },
    /**
     * Changes texts: `set` is [[file, path, text or null (says nothing: the original again)]], or [null, original, text] for
     * whatever says that. `same`: those that say the same in the original, and had the same, get it too; `fresh`: only
     * those that say nothing yet; `skipSame`: not those that would say what the original does. Returns how
     * many were changed, and what they were: { changed, was: [[file, path, text or null]], unknown }.
     */
    setLocale(id, set, { same = false, fresh = false, skipSame = false } = {}) {
      if (!Array.isArray(set) || set.length > 200000) throw bad('That is not a list of texts.');
      const all = this.localeTexts(), rec = this.localeRec(id), texts = structuredClone(rec.tree.texts), was = rec.tree.was ? structuredClone(rec.tree.was) : {}, old = [], put = new Set();
      let unknown = 0;
      const give = (f, p, v, o) => {
        const key = `${f}\n${p}`, now = texts[f]?.[p] ?? null, to = typeof v === 'string' && v !== '' ? v.slice(0, 20000) : null;
        // (the English that says what it said already is no change)
        const next = id === ENGLISH && to === o ? null : to;
        if (next === now || put.has(key) || (fresh && now !== null) || (skipSame && next === o)) return;
        put.add(key); old.push([f, p, now]);
        if (next === null) { delete texts[f][p]; if (was[f]) delete was[f][p]; } else { (texts[f] ??= {})[p] = next; if (id === ENGLISH && !isLineFile(f)) (was[f] ??= {})[p] ??= o; }
      };
      const byText = id === ENGLISH ? null : this.localeOriginals(id), changedEnglish = new Map();
      if (byText && set.some((e) => e?.[0] === null)) for (const r of all.rows) { const o = byText(r); if (o !== r.o) (changedEnglish.get(o) || changedEnglish.set(o, []).get(o)).push(r); }
      for (const e of set) {
        if (!Array.isArray(e) || typeof e[1] !== 'string') { unknown++; continue; }
        const [f, p, v] = e;
        if (f === null) { const rows = [...(all.same.get(p) || []), ...(changedEnglish.get(p) || [])]; if (!rows.length) unknown++; for (const r of rows) give(r.f, r.p, v, r.o); continue; }
        const row = all.at.get(`${f}\n${p}`);
        if (!row && !(f === SERVER && p.trim() && p.length <= 4000 && !/^\s|\s$/.test(p)) && !(v === null && texts[f]?.[p] !== undefined)) { unknown++; continue; }
        const before = texts[f]?.[p];
        give(f, p, v, row?.o);
        if (same && row) for (const r of all.same.get(row.o)) if (r !== row && texts[r.f]?.[r.p] === before) give(r.f, r.p, v, r.o);
      }
      if (old.length) this.save('locale', id, { words: rec.words, origin: rec.origin, tree: { locale: rec.tree.locale, texts, was } });
      return { changed: old.length, was: old, unknown, state: this.state('locale', id) };
    },
    /** Finds words and puts others in their place, in all of a language or one part: { found, changed, some: [[before, after, where]], was }. `dry`: only looks. */
    replaceLocale(id, { find, put = '', part = '', words = false, exact = false, dry = false } = {}) {
      if (typeof find !== 'string' || !find || typeof put !== 'string') throw bad('Say what to find.');
      if (part && !PART[part]) throw bad('There is no such part.');
      const all = this.localeTexts(), texts = this.localeRec(id).tree.texts, set = [], some = [], safe = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const is = new RegExp(words ? `(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])` : safe, exact ? 'gu' : 'giu');
      const look = (f, p, t, r) => { const to = t.replace(is, () => put); if (to === t) return; set.push([f, p, to]); if (some.length < 12) some.push([t.slice(0, 300), to.slice(0, 300), r ? this.localeWhere(r) : 'A line you added']); };
      // (in the game's own, what it says is looked through, changed or not; in a language, what has been translated)
      for (const r of all.rows) { if (part && r.part !== part) continue; const t = texts[r.f]?.[r.p] ?? (id === ENGLISH ? r.o : undefined); if (t !== undefined) look(r.f, r.p, t, r); }
      if (dry || !set.length) return { found: set.length, changed: 0, some };
      const got = this.setLocale(id, set);
      return { found: set.length, changed: got.changed, some, was: got.was, state: got.state };
    },
    /** A language as a spreadsheet: where each text is, what it says, and what it says in the language. */
    localeCsv(id, { part = '', show = 'all' } = {}) {
      const all = this.localeTexts(), rec = this.localeRec(id), orig = this.localeOriginals(id), rows = [['Key (leave as it is)', 'Part', 'Where', 'Original', rec.words?.name || rec.tree.locale.name]];
      for (const r of all.rows) {
        const t = rec.tree.texts[r.f]?.[r.p];
        if ((part && r.part !== part) || (show === 'todo' && t !== undefined) || (show === 'done' && t === undefined)) continue;
        rows.push([isLineFile(r.f) ? r.f : `${r.f}|${r.p}`, PART[r.part].name, this.localeWhere(r), orig(r), t ?? '']);
      }
      return toCsv(rows);
    },
    /** What the codes in a text show, in the language: { "t2000000": "Red Potion" }. */
    localeNames(id, codes) {
      const all = this.localeTexts(), rec = this.localeRec(id), orig = this.localeOriginals(id), out = {};
      const at = (f, p) => { const r = all.at.get(`${f}\n${p}`); return r ? rec.tree.texts[f]?.[p] ?? orig(r) : null; };
      for (const c of (Array.isArray(codes) ? codes : []).slice(0, 400)) {
        const m = /^([tzopmqy@])(\d{1,9})$/.exec(c);
        if (!m) continue;
        const n = Number(m[2]);
        if (m[1] === 'o') out[c] = at('String/Mob.img', `${n}/name`); else if (m[1] === 'p' || m[1] === '@') out[c] = at('String/Npc.img', `${n}/name`); else if (m[1] === 'y') out[c] = at('Quest/QuestInfo.img', `${n}/name`);
        else if (m[1] === 'q') out[c] = at('String/Skill.img', `${String(n).padStart(7, '0')}/name`);
        else if (m[1] === 'm') { for (const r of all.trees.get('String/Map.img').list) if (r[0].endsWith(`/${n}/mapName`)) { out[c] = at('String/Map.img', r[0]); break; } } else {
          const cat = Math.floor(n / 1000000);
          if (cat === 1) { this.eqpAt ??= null; const hit = all.trees.get('String/Eqp.img').list.find(([p]) => p.endsWith(`/${n}/name`)); if (hit) out[c] = at('String/Eqp.img', hit[0]); }
          else out[c] = at(`String/${{ 2: 'Consume', 3: 'Ins', 4: 'Etc', 5: 'Cash' }[cat]}.img`, `${cat === 4 ? 'Etc/' : ''}${n}/name`) ?? at('String/Pet.img', `${n}/name`);
        }
      }
      return out;
    },

    // ---------------------------------------------------------------- publishing
    /** The files of the customs folder the published languages are: Map(file -> what is in it). What the English changed goes with what it said ([before, after]): it counts only while that is still what is there. */
    localeFiles(made) {
      const out = new Map(), index = {}, first = this.localeFirst();
      for (const [id, { tree, words }] of [...made].sort(([a], [b]) => a - b)) {
        const rec = cleanLocale(tree, id);
        index[id] = { code: rec.locale.code, name: words?.name || rec.locale.name, ...(first === id ? { first: 1 } : {}) };
        for (const [rel, list] of Object.entries(rec.texts)) out.set(`${LOCALE_DIR}/${id}/${rel}`, id === ENGLISH && !isLineFile(rel) ? Object.fromEntries(Object.entries(list).map(([p, t]) => [p, [rec.was?.[rel]?.[p] ?? '', t]])) : list);
      }
      if (made.size) out.set(LOCALE_INDEX, index);
      return out;
    },
  });
}

/** The page's routes for it. */
export function localeRoutes(api, guard, store, bad) {
  const wrap = (fn) => (req, res, next) => { try { res.json(fn(req, res)); } catch (e) { next(e); } }, id = (req) => Number(req.params.id);
  api.get('/locale', guard, wrap(() => store.localeList()));
  api.post('/locale/first', guard, wrap((req) => { store.setLocaleFirst(req.body?.id); return store.localeList(); }));
  api.get('/locale/:id(\\d{1,3})/texts', guard, wrap((req) => store.localePage(id(req), req.query)));
  api.post('/locale/:id(\\d{1,3})/texts', guard, wrap((req) => store.setLocale(id(req), req.body?.set, { same: !!req.body?.same, fresh: !!req.body?.fresh, skipSame: !!req.body?.skipSame })));
  api.post('/locale/:id(\\d{1,3})/replace', guard, wrap((req) => store.replaceLocale(id(req), req.body || {})));
  api.post('/locale/:id(\\d{1,3})/names', guard, wrap((req) => store.localeNames(id(req), req.body?.codes)));
  api.get('/locale/:id(\\d{1,3})/csv', guard, (req, res, next) => {
    try { const csv = store.localeCsv(id(req), req.query); res.type('text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="voyage-${store.localeRec(id(req)).tree.locale.code}${/^[a-z]+$/.test(req.query.part || '') ? `-${req.query.part}` : ''}.csv"`).send(csv); } catch (e) { next(e); }
  });
}
