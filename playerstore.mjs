/**
 * Hair, faces and skins of your own, the salons that offer them and the coupons that give them (src/editor/player.js):
 * finding them, and what publishing makes of them. The rest of what is kept, and how, is in store.mjs.
 *
 * Publishing a style writes the files the game would have for it: one for each colour of a hair or a face, a body and a
 * head for a skin, the pictures of the colours made here (their names begin with made--), and its names into
 * String/Eqp.img. What only the game server needs, which salons offer what, what each coupon gives and which items are
 * expressions, is in one file it reads again when it changes: server/player.json.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { decodePng, encodePng } from './png.mjs';
import { GAME_SKINS, cleanCoupon, cleanSalon, cleanStyle, coloursOf, copyOfGame, inColourNo, isCoupon, isExpression, isOwn, isStyle, kindOfStyle, makeStyle, namesOfStyle, numbered, numbersOf, offeredTo, ownNumbers, paintPixels, styleFile, styleGender, styleOf, NUMBERS } from './src/editor/player.js';
import { CHANGED_FILE, GAME_EMOTES, changesFile, cleanChange, emoteOf } from './src/editor/emotes.js';
import { HITS_FILE, cleanHits, isHits, publishedHits } from './src/editor/hits.js';
import { MADE_PIC } from './src/editor/uilook.js';

export const PLAYER_FILE = 'server/player.json';
const FOLDER = { hair: 'Hair', face: 'Face' }, DIRS = { hair: 'hairs', face: 'faces', skin: 'skins' };

export function addPlayer(CustomStore, { readJson, bad }) {
  const stamp = (file) => { try { const s = fs.statSync(file); return `${Math.round(s.mtimeMs).toString(36)}.${s.size}`; } catch { return '0'; } };
  Object.assign(CustomStore.prototype, {
    /** Refuses a number a style of yours can't have. */
    checkStyle(k, id) { if (isStyle(k) && !isOwn(k, id) && !(styleOf(k, id).id === id && (this.packOf(k, id) || this.gameFirst(k, id) !== null))) throw bad(NUMBERS[k]); },
    /** The number of the first colour the game itself has of a style, or null when it isn't one of the game's. */
    gameFirst(k, id) {
      if (k === 'skin') return Object.hasOwn(GAME_SKINS, id) ? id : null;
      if (isOwn(k, id)) return null;
      for (let c = 0; c < 10; c++) if (fs.existsSync(path.join(this.assets, `${styleFile(k, inColourNo(k, id, c))}.json`))) return inColourNo(k, id, c);
      return null;
    },
    /** What is kept of a style, a salon or a coupon's item, made safe. */
    cleanPlayer(k, id, tree) {
      if (isStyle(k)) {
        // (an imported one can't take the number of one of the game's colours of the same face)
        if (!isOwn(k, id) && this.packOf(k, id)) for (const c of Object.keys(tree.own?.colours || {})) if (fs.existsSync(path.join(this.assets, `${styleFile(k, inColourNo(k, id, c))}.json`))) throw bad(`The game has ${k} ${inColourNo(k, id, c)} itself: that colour can’t be added here.`);
        return cleanStyle(k, tree);
      }
      if (k === 'salon') return cleanSalon(tree);
      if (k === 'emote' && !emoteOf(k, id)) throw bad('There is no such expression.');
      if (emoteOf(k, id) && (k === 'emote' || tree.own?.face)) tree.own = cleanChange(tree.own);
      if (k === 'item' && isCoupon(id) && tree.own?.style) tree.own.style = cleanCoupon(tree.own.style);
      if (k === 'hits' || (k === 'item' && isHits(id) && tree.own?.numbers)) tree.own = { ...tree.own, numbers: cleanHits(tree.own?.numbers, k) };
      return tree;
    },
    /** One of the game's skins as a record: it has no file of its own words. */
    gameStyleName(k, id) {
      if (k === 'skin') return GAME_SKINS[id] || '';
      return String(this.string('Eqp').Eqp?.[FOLDER[k]]?.[id]?.name || '');
    },
    freeStyle(k) { for (const id of ownNumbers(k)) { const s = this.state(k, id); if (!s.assets && !s.draft && !s.live) return id; } throw bad(`There is no number left for another ${k}.`); },
    freeItem(from, to) { for (let id = from; id <= to; id++) { const s = this.state('item', id); if (!s.assets && !s.draft && !s.live) return id; } throw bad('There is no number left for another one.'); },
    /** The game's styles by name or number, one row for each (not for each colour): [{ id, name, colours }]. `of`: only those that came in packs ('pack'), or only the game's own ('game'). */
    gameStyles(k, q = '', limit = 1500, of = '') {
      if (!isStyle(k)) throw bad('No such list.', 404);
      const words = String(q).trim().toLowerCase(), out = new Map(), came = this.packs()?.ids[k];
      if (k === 'skin') return of === 'pack' ? [] : Object.entries(GAME_SKINS).filter(([id, n]) => !words || id === words || n.toLowerCase().includes(words)).map(([id, name]) => ({ id: Number(id), name, colours: [Number(id)] }));
      for (const [key, n] of Object.entries(this.string('Eqp').Eqp?.[FOLDER[k]] || {})) {
        const no = Number(key);
        if (!Number.isInteger(no) || isOwn(k, styleOf(k, no).id) || (of && (of === 'pack') !== !!came?.has(no))) continue;
        const { id } = styleOf(k, no), pack = !!came?.has(no), key2 = `${id}${pack ? ' pack' : ''}`, name = String(n?.name || ''), row = out.get(key2);
        const plain = k === 'hair' ? name.replace(/^(black|red|orange|blonde?|yellow|green|blue|purple|brown)\s+/i, '').trim() : name.replace(/\s*\([^)]*\)\s*$/, '');
        if (row) { row.colours.push(no); if (!row.hit && (key.startsWith(words) || name.toLowerCase().includes(words))) row.hit = true; } else out.set(key2, { id, name: plain || name, ...(pack ? { pack: true, live: !this.packOff(k, id) } : this.packOf(k, id) ? { shared: true } : {}), colours: [no], hit: !words || key.startsWith(words) || name.toLowerCase().includes(words) });
      }
      return [...out.values()].filter((r) => r.hit && fs.existsSync(this.baseFile(styleFile(k, Math.min(...r.colours))))).sort((a, b) => a.id - b.id).slice(0, limit).map(({ hit, ...r }) => ({ ...r, colours: r.colours.sort((a, b) => a - b) }));
    },
    /** One of the game's as one of yours begins from it: { tree, words }. */
    styleFrom(k, n) {
      if (!isStyle(k)) throw bad('No such list.', 404);
      const tree = k === 'skin' ? (Object.hasOwn(GAME_SKINS, n) ? {} : null) : readJson(this.baseFile(styleFile(k, n)));
      if (!tree) throw bad(`The game has no ${k} ${n}.`, 404);
      const row = this.gameStyles(k, String(n)).find((r) => k === 'skin' ? r.id === n : r.colours.includes(n));
      // (of a face both have colours of, an imported one is the colours that were imported)
      const came = this.packs()?.ids[k], packs = came?.has(n);
      return { tree: copyOfGame(k, n, tree, (rel) => fs.existsSync(this.baseFile(rel)) && (!packs || came.has(Number(/(\d+)\.img$/.exec(rel)[1])))), words: { name: row?.name || '' } };
    },
    /** The bytes a picture of Character is painted from. */
    paintSource(canvas) {
      const own = /^_custom\/(hairs|faces|skins)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/.exec(canvas);
      const list = own ? [path.join(this.dir, own[1], 'pictures', `${own[2]}.png`)] : canvas.includes('..') ? [] : [this.packPicture(`Character/${canvas}`) || '', path.join(this.customs, 'Character', canvas), path.join(this.assets, 'Character', canvas)];
      for (const f of list) { try { return fs.readFileSync(f); } catch { /* the next */ } }
      return null;
    },
    /** A style's files with its colours painted: { files: Map(rel -> tree), pics: Map(rel -> bytes) }, made again only when it changed. */
    styleFiles(k, id, rec, key) {
      this.styleKept ??= new Map();
      const kept = this.styleKept.get(`${k}:${id}`);
      if (kept?.key === key) return kept;
      const files = new Map(), pics = new Map(), read = new Map(), tree = cleanStyle(k, structuredClone(rec.tree));
      const made = makeStyle(k, id, tree, (rel) => { if (!read.has(rel)) read.set(rel, readJson(this.baseFile(rel))); return read.get(rel); });
      const done = new Map();
      for (const p of made.paints) {
        const recipe = JSON.stringify([p.paint, p.only]), same = `${p.node._canvas}|${recipe}`;
        if (!done.has(same)) {
          const bytes = this.paintSource(p.node._canvas);
          let name = null;
          if (bytes) {
            name = `${MADE_PIC}${crypto.createHash('sha256').update(bytes).update(recipe).digest('hex').slice(0, 30)}`;
            try { const { w, h, data } = decodePng(bytes); pics.set(`Character/_custom/${DIRS[k]}/${name}.png`, encodePng(w, h, paintPixels(data, p.paint, p.only))); }
            catch (e) { console.error(`${p.node._canvas} could not be coloured (${e.message}): it is left as it is`); name = null; }
          }
          done.set(same, name);
        }
        if (done.get(same)) p.node._canvas = `_custom/${DIRS[k]}/${done.get(same)}.png`;
      }
      for (const f of made.files) files.set(f.rel, f.tree);
      const out = { key, files, pics };
      this.styleKept.set(`${k}:${id}`, out);
      return out;
    },
    /**
     * What everything published of this comes to, for published(): { files, pics, names: [{ file, names }], player (what
     * the game server is told, null when there is nothing) }.
     */
    playerFiles(made, items) {
      const files = new Map(), pics = new Map(), names = [], tell = { names: {}, skins: {}, salons: {}, coupons: {}, expressions: {} };
      for (const k of ['hair', 'face', 'skin']) for (const [id, rec] of made[k]) {
        // (a picture of yours painted over keeps its name, so the folder they are in is part of what it depends on)
        const s = this.styleFiles(k, id, rec, `${stamp(this.liveFile(k, id))}|${stamp(this.picDir(k))}|${this.picturesIn(k, rec.tree)}`);
        for (const [rel, tree] of s.files) files.set(rel, tree);
        for (const [rel, bytes] of s.pics) pics.set(rel, bytes);
        const list = namesOfStyle(k, id, rec.tree, rec.words);
        for (const [n, name] of list) (k === 'skin' ? tell.skins : tell.names)[n] = name;
        if (k !== 'skin') names.push({ k, id, file: this.liveFile(k, id), p: { string: 'Eqp' }, names: list.map(([n, name]) => [['Eqp', FOLDER[k], String(n)], { name }]) });
      }
      const treeOf = (style) => { const k = kindOfStyle(style), { id } = styleOf(k, style); return made[k].get(id)?.tree || null; };
      const list = (styles) => numbered(styles).map((i) => styles[i]).map((o) => ({ ids: numbersOf(o, treeOf(o.style)), gender: offeredTo(o, treeOf(o.style)), coupon: o.coupon, meso: o.meso })).filter((o) => o.ids.length && o.gender !== null).map((o) => ({ ...o, ids: Object.fromEntries(o.ids.map((n, i) => [i, n])) }));
      const byNo = (l) => Object.fromEntries(l.map((o, i) => [i, o]));
      for (const [npc, rec] of made.salon) { const s = cleanSalon(rec.tree); tell.salons[npc] = { says: s.says, closed: s.closed, styles: byNo(list(s.styles)) }; }
      for (const [id, tree] of items) {
        const s = isCoupon(id) ? cleanCoupon(tree.own?.style) : null;
        if (s) tell.coupons[id] = { styles: byNo(list(s.styles)), use: s.use, at: s.at };
        if (isExpression(id) && numbered(tree.own?.face).length) tell.expressions[id] = 1;
      }
      // the game's own expressions, changed: one file, laid over the faces by the client
      const changed = changesFile(GAME_EMOTES.map((e) => [e.key, (e.kind === 'emote' ? made.emote.get(e.id)?.tree : items.get(e.id))?.own]).filter(([, own]) => own?.face));
      if (changed) files.set(CHANGED_FILE, changed);
      const digits = publishedHits(made.hits.get(1)?.tree?.own?.numbers, 'hits');
      if (digits) files.set(HITS_FILE, digits);
      return { files, pics, names, player: Object.values(tell).some((o) => Object.keys(o).length) ? tell : null };
    },
    /** An item as the game gets it: a coupon says the numbers of what it gives, for the Cash Shop's window to try on; hit numbers go without what only the editor needs. */
    playerItem(id, tree) {
      if (isHits(id) && tree?.own?.numbers) { const { numbers, ...own } = tree.own; return { ...tree, own: { ...own, numbers: publishedHits(numbers) || {} } }; }
      const gives = isCoupon(id) && tree?.own?.style ? this.published().player.player?.coupons[id]?.styles : null;
      return gives ? { ...tree, own: { ...tree.own, style: { ...tree.own.style, gives } } } : tree;
    },
    /** When the pictures of yours a style uses were last changed. */
    picturesIn(k, tree) {
      const used = new Set([...JSON.stringify(tree).matchAll(/_custom\/(hairs|faces|skins)\/([A-Za-z0-9_-]+)\.png/g)].map((m) => `${m[1]}/pictures/${m[2]}.png`));
      return [...used].sort().map((f) => stamp(path.join(this.dir, f))).join();
    },
    /** What uses a style, a coupon's or a salon's: [{ kind, id, name }], drafts too. */
    usesOf(k, id) {
      const out = [], has = (styles) => numbered(styles).some((i) => { const n = styles[i]?.style; return kindOfStyle(n) === k && styleOf(k, n).id === id; });
      for (const npc of this.own('salon').keys()) if (has(this.mine('salon', npc)?.tree?.styles)) out.push({ kind: 'salon', id: npc, name: this.nameOf('npc', npc, this.state('npc', npc)) });
      for (const item of this.own('item').keys()) if (isCoupon(item)) { const r = this.mine('item', item); if (has(r?.tree?.own?.style?.styles)) out.push({ kind: 'item', id: item, name: r.words?.name || '' }); }
      return out;
    },
    /** Everything of this that is yours, for the tab: styles with their colours, coupons, expressions and salons. */
    playerList() {
      const row = (k, id, o) => { const r = this.mine(k, id); return { kind: k, id, name: r?.words?.name || '', draft: !!o.draft, live: !!o.live, waits: this.waits(k, id), ...(this.packOf(k, id) ? { pack: true, live: !this.packOff(k, id) } : {}), ...(r?.origin && r.origin !== this.originOf(k, id) ? { came: true } : {}), rec: r }; };
      const all = (k) => [...this.own(k)].sort(([a], [b]) => a - b).map(([id, o]) => row(k, id, o)), items = all('item').filter((r) => isCoupon(r.id) || isExpression(r.id) || isHits(r.id)), digits = this.own('hits').get(1);
      const cut = ({ rec, ...r }, more = {}) => ({ ...r, ...more });
      return {
        ...Object.fromEntries(['hair', 'face', 'skin'].map((k) => [k, all(k).map((r) => cut(r, { colours: k === 'skin' ? [] : coloursOf(r.rec?.tree).map(([c, s]) => [c, s.name]), gender: k === 'skin' ? -1 : styleGender(r.rec?.tree) }))])),
        coupons: items.filter((r) => isCoupon(r.id)).map((r) => cut(r, { style: cleanCoupon(r.rec?.tree?.own?.style), icon: r.rec?.tree?.info?.icon || null })),
        expressions: items.filter((r) => isExpression(r.id)).map((r) => cut(r, { icon: r.rec?.tree?.info?.icon || null })),
        hits: items.filter((r) => isHits(r.id)).map((r) => cut(r, { icon: r.rec?.tree?.info?.icon || null })),
        gameHits: digits ? cut(row('hits', 1, digits)) : null, hitsNow: this.published().made.get(HITS_FILE) || null,
        changed: GAME_EMOTES.flatMap((e) => { const o = this.own(e.kind).get(e.id); if (!o) return []; const r = row(e.kind, e.id, o); return [cut(r, { key: e.key, name: r.name || e.name, who: r.rec?.tree?.own?.face ? r.rec.tree.own.who || 'all' : null })]; }),
        changes: this.published().made.get(CHANGED_FILE) || null,
        salons: all('salon').map((r) => cut(r, { name: this.nameOf('npc', r.id, this.state('npc', r.id)), styles: numbered(r.rec?.tree?.styles).length, closed: !!r.rec?.tree?.closed })),
      };
    },
  });
}

/** The routes of the Player tab. */
export function playerRoutes(api, guard, store, bad) {
  const wrap = (fn) => (req, res, next) => { try { fn(req, res); } catch (e) { next(e); } };
  const no = (s) => { if (!/^\d{1,7}$/.test(s)) throw bad('That is not a number.'); return Number(s); };
  api.get('/player', guard, wrap((req, res) => res.json(store.playerList())));
  api.get('/player/game/:kind', guard, wrap((req, res) => res.json(store.gameStyles(req.params.kind, String(req.query.q || ''), undefined, String(req.query.of || '')))));
  api.get('/player/game/:kind/:id', guard, wrap((req, res) => res.json(store.styleFrom(req.params.kind, no(req.params.id)))));
  api.get('/player/uses/:kind/:id', guard, wrap((req, res) => res.json(store.usesOf(req.params.kind, no(req.params.id)))));
  api.get('/player/free-item/:from/:to', guard, wrap((req, res) => res.json({ id: store.freeItem(no(req.params.from), no(req.params.to)) })));
}
