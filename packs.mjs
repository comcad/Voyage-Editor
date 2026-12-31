/**
 * Packs: a great many equips, items, pets, hairs and faces brought into the editor at once, from another game's files.
 * They are the editor's alone: the game client and server get one only when it is published, like anything of yours.
 *
 *   data/packs/<name>.json   { name, at (when), imgs: ["Character/Cap/01000024.img", ...] (the files it brought),
 *                              nodes: { "Item/Install/0301.img": { "03010020": {...} } } (what it adds to a file of
 *                              the game's that many share), strings: { "String/Eqp.img": {...} } (names, the same way) }
 *   data/packs/files/...     those files and every picture, laid out as the assets are
 *   data/packs/on.json       { numbers: [...] }: what is published (of hair and faces, the number of each colour)
 *
 * The editor builds on what a pack brought as on the game's own: it is found, opened, changed, sold and put in zips the
 * same. Publish puts it in the customs folder, as it came or as you changed it, with its pictures; Unpublish takes it out
 * again. Nothing of the game's own is replaced: a pack only adds.
 */
import fs from 'fs';
import path from 'path';
import { placeOf } from './src/editor/files.js';
import { isChair } from './src/editor/chairs.js';
import { isEffectItem } from './src/editor/effectitems.js';
import { isThrowable } from './src/editor/throwables.js';
import { isMount } from './src/editor/mounts.js';
import { isPetEquip } from './src/editor/petwear.js';
import { inColourNo, isStyle, styleOf } from './src/editor/player.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const MOST = 200;
/** What `more` has and `tree` hasn't, put into it. */
function addTo(tree, more) {
  for (const [k, v] of Object.entries(more)) {
    if (k === '_order') continue;
    if (!Object.hasOwn(tree, k)) { tree[k] = v; if (Array.isArray(tree._order)) tree._order.push(k); } else if (isObj(tree[k]) && isObj(v) && !v._canvas) addTo(tree[k], v);
  }
  return tree;
}

/** What a pack adds to a file, only what is published: the items' nodes, or their names. */
export function only(rel, more, on) {
  const is = (k) => on.has(Number(k)), out = {};
  if (rel.startsWith('Item/')) return Object.fromEntries(Object.entries(more).filter(([k]) => is(k)));
  for (const [k, v] of Object.entries(more)) if (/^\d{4,8}$/.test(k)) { if (is(k)) out[k] = v; } else if (isObj(v)) { const has = only(rel, v, on); if (Object.keys(has).length) out[k] = has; }
  return out;
}
/** Every picture a tree names. */
const picturesOf = (text) => new Set([...text.matchAll(/"_canvas":"([^"\\]+)"/g)].map((m) => m[1]));

export function addPacks(Store, { writeFile, removeFile, bad }) { Object.assign(Store.prototype, {
  /** What came in packs: { files (each .img, with the pack's name), adds (each file added to: [what]), ids: { equip, item, pet, hair, face: Map(id -> pack's name; hair and faces by the number of each colour) } }; null when there are none. */
  packs() {
    const now = Date.now();
    if (this.packsRead && now - this.packsRead < 2000) return this.packList;
    this.packsRead = now;
    const dir = path.join(this.dir, 'packs');
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'on.json').sort(); } catch { /* none */ }
    const key = names.map((f) => { try { return `${f}:${fs.statSync(path.join(dir, f)).mtimeMs}`; } catch { return f; } }).join('|');
    if (key === (this.packKey ?? '')) return this.packList ?? null;
    this.packKey = key;
    // (what was read of the files they add to isn't so any more)
    this.strings = {}; this.folders = null; this.groups = null; this.petWear = null; this.big = null; this.index = null; this.texts.clear();
    const out = { on: new Set((readJson(path.join(dir, 'on.json'))?.numbers || []).map(Number)), pics: new Map(), files: new Map(), adds: new Map(), ids: { equip: new Map(), item: new Map(), pet: new Map(), hair: new Map(), face: new Map() } };
    for (const f of names) {
      const p = readJson(path.join(dir, f));
      if (!isObj(p)) continue;
      const name = String(p.name || f.slice(0, -5));
      for (const rel of Array.isArray(p.imgs) ? p.imgs : []) {
        const m = /^(?:Character\/[A-Za-z]+\/(\d{8})|Item\/Pet\/(\d{7}))\.img$/.exec(rel);
        if (!m || fs.existsSync(path.join(this.assets, `${rel}.json`))) continue;
        out.files.set(rel, name); out.ids[/^Character\/(Hair|Face)\//.exec(rel)?.[1].toLowerCase() || (m[1] ? 'equip' : 'pet')].set(Number(m[1] || m[2]), name);
      }
      for (const [part, items] of [[p.nodes, true], [p.strings, false]]) for (const [rel, more] of Object.entries(isObj(part) ? part : {})) {
        if (!isObj(more) || !/^(?:Item|String)\/[A-Za-z0-9/]+\.img$/.test(rel)) continue;
        if (!out.adds.has(rel)) out.adds.set(rel, []);
        out.adds.get(rel).push(more);
        if (items) for (const id of Object.keys(more)) if (/^\d{8}$/.test(id)) out.ids.item.set(Number(id), name);
      }
    }
    return (this.packList = names.length ? out : null);
  },
  /** The pack a thing came in, or undefined. */
  packOf(k, id) { const ids = this.packs()?.ids[k]; return ids?.get(isStyle(k) ? this.packNumbers(k, id)[0] : id); },
  /** The numbers of a thing that packs brought: of a hair or a face, those of its colours. */
  packNumbers(k, id) {
    const ids = this.packs()?.ids[k];
    return !ids ? [] : k === 'hair' || k === 'face' ? [...Array(10).keys()].map((c) => inColourNo(k, styleOf(k, id).id, c)).filter((n) => ids.has(n)) : ids.has(id) ? [id] : [];
  },
  /** Whether it came in a pack and isn't in the game. */
  packOff(k, id) { const list = this.packNumbers(k, id), on = list.length ? this.packs().on : null; return !!on && !list.some((n) => on.has(n)); },
  /** Says of numbers that packs brought whether they are in the game. (changed() then brings the customs folder in step.) */
  setOn(numbers, is) {
    const on = this.packs()?.on, turn = numbers.filter((n) => on.has(n) !== is);
    if (!turn.length) return;
    for (const n of turn) if (is) on.add(n); else on.delete(n);
    writeFile(path.join(this.dir, 'packs', 'on.json'), JSON.stringify({ numbers: [...on].sort((a, b) => a - b) }));
    this.shopFacts = null;
  },
  /** What is published of an imported thing is all there is of it: the colours it no longer has aren't in the game. */
  packIn(k, id, tree) {
    const list = this.packNumbers(k, id), has = isStyle(k) ? new Set(Object.keys(tree?.own?.colours || {}).map((c) => inColourNo(k, id, c))) : null;
    this.setOn(list.filter((n) => !has || has.has(n)), true); if (has) this.setOn(list.filter((n) => !has.has(n)), false);
  },
  /** An imported thing as it came: your draft of it goes, and what is published of it is as it came too. */
  asImported(k, id) {
    this.checkId(k, id);
    if (!this.packOf(k, id)) throw bad('That wasn’t imported with a pack.');
    const was = !this.packOff(k, id);
    removeFile(this.draftFile(k, id)); removeFile(this.liveFile(k, id));
    if (was) this.setOn(this.packNumbers(k, id), true);
    this.changed();
    return this.state(k, id);
  },
  /** Where a file that packs brought is: an .img's JSON (`rel` without .json). */
  packFile(rel) { return this.packPath(`${rel}.json`); },
  packPath(file) { return path.join(this.dir, 'packs', 'files', file); },
  /** Where a picture that packs brought is ("Character/Cap/01000024.img/info.icon.png"), or null when they brought none such. */
  packPicture(pic) {
    const list = this.packs(), m = list && !pic.includes('..') && /^((?:Character|Item)\/.+?\.img)\/(?:.*\/)?([^/]+)\.png$/.exec(pic);
    if (!m || !(list.files.has(m[1]) || list.adds.has(m[1]))) return null;
    if (!list.pics.has(pic)) { const file = this.packPath(pic); list.pics.set(pic, fs.existsSync(file) ? file : null); }
    return list.pics.get(pic);
  },
  /** Puts what is published of the packs with what the customs folder is to have: `want`, file -> what is in it. */
  packWants(want) {
    const list = this.packs();
    if (!list) return;
    for (const rel of list.adds.keys()) if (!want.has(`${rel}.json`) && list.adds.get(rel).some((m) => Object.keys(only(rel, m, list.on)).length)) want.set(`${rel}.json`, JSON.stringify(this.playersJson(rel)));
    // (which pictures a pack's own file names is read once)
    const uses = (this.packUses?.of === list ? this.packUses : (this.packUses = { of: list, at: new Map() })).at, pictures = (rel, names) => { const root = rel.split('/')[0]; for (const c of names) { const pic = `${root}/${c}`, file = want.has(pic) ? null : this.packPicture(pic); if (file) want.set(pic, { file, same: true }); } };
    for (const [file, what] of [...want]) if (typeof what === 'string' && /^(?:Character|Item)\//.test(file)) pictures(file, picturesOf(what));
    if (list.on.size) for (const rel of list.files.keys()) {
      if (want.has(`${rel}.json`) || !list.on.has(Number(/(\d+)\.img$/.exec(rel)[1]))) continue;
      want.set(`${rel}.json`, { file: this.packFile(rel) });
      if (!uses.has(rel)) uses.set(rel, picturesOf(JSON.stringify(readJson(this.packFile(rel)))));
      pictures(rel, uses.get(rel));
    }
  },
  /** A file of the game's with what packs add to it; `players`: only what is published of that. */
  withPacks(rel, tree, players = false) {
    const more = this.packs()?.adds.get(rel);
    if (!more) return tree;
    const out = tree || {};
    for (const m of more) addTo(out, structuredClone(players ? only(rel, m, this.packs().on) : m));
    return out;
  },
  /**
   * What came in packs, by number or name: { rows: [{ id, name, sub, draft, live, icon }], all (how many there are of
   * what is asked for), types: [[the first digits of their numbers, how many]] }. `type`: only those of these digits.
   */
  packSearch(k, q, type = '', from = 0, only = '') {
    const sort = (id) => (isChair(id) ? 'chair' : isEffectItem(id) ? 'effect' : isThrowable(id) ? 'throwable' : 'others'), ofItem = ['chair', 'effect', 'throwable'].includes(k), apart = ofItem ? k : k === 'item' && only === 'others' ? only : null;
    if (ofItem) k = 'item';
    const ids = this.packs()?.ids[this.kind(k) && k], words = String(q || '').trim().toLowerCase(), own = this.own(k), types = new Map(), hits = [];
    for (const id of [...(ids?.keys() || [])].sort((a, b) => a - b)) {
      if (apart && sort(id) !== apart) continue;
      const t = String(Math.floor(id / 10000)), name = this.packNames(k).get(id) || '';
      if (words && !String(id).startsWith(words) && !name.toLowerCase().includes(words)) continue;
      types.set(t, (types.get(t) || 0) + 1);
      if (!type || type === t) hits.push([id, name]);
    }
    const rows = hits.slice(from, from + MOST).map(([id, name]) => ({ id, name: this.nameOf(k, id, this.state(k, id)) || name, sub: '', draft: !!own.get(id)?.draft, live: !!own.get(id)?.live || !this.packOff(k, id), icon: this.packIcon(k, id) }));
    return { rows, all: hits.length, types: [...types] };
  },
  /**
   * What there is of a kind, a part at a time: `whose` is 'all', 'game' (the game's own), 'mine' (what you made or changed)
   * or 'pack' (what packs brought). `k` may be 'chair', 'effect' or 'throwable' (of the items), 'petequip' or 'mount' (of the equips), which the lists of
   * items and equips then leave out. Gives { rows, all (how many), types (of equips: [[first digits, how many]]) }.
   */
  browse(k, q, whose = 'all', type = '', from = 0) {
    const real = k === 'chair' || k === 'effect' || k === 'throwable' ? 'item' : k === 'petequip' || k === 'mount' ? 'equip' : k, only = { chair: 'chairs', effect: 'effects', throwable: 'throwables', item: 'others', petequip: '1', mount: 'mounts', equip: '0' }[k] ?? null, types = new Map(), hits = [];
    const there = (r) => { try { return this.inAssets(r.kind, r.id); } catch { return false; } };   // (some have a name and nothing else)
    const is = { all: (r) => r.draft || r.live || there(r), game: (r) => !this.packOf(r.kind, r.id) && there(r), mine: (r) => (r.changed ?? (r.draft || r.live)) && !r.came, pack: (r) => r.came || !!this.packOf(r.kind, r.id) }[whose];
    if (!is) throw Object.assign(new Error('No such list.'), { status: 404 });
    // (a class or a skill of yours is of another kind than the game's: they are listed together)
    const found = [real, { job: 'gjob', skill: 'gskill' }[k]].filter(Boolean).flatMap((kind) => this.search(kind, q, 1e6, only, true).map((r) => ({ ...r, kind, ...(this.packOf(kind, r.id) ? { changed: r.draft || r.live, live: !this.packOff(kind, r.id) } : {}) })));
    for (const r of found) {
      if ((k === 'equip' && r.id < 1000000) || !is(r)) continue;   // (hair and faces are on the Player tab)
      const t = k === 'equip' ? String(Math.floor(r.id / 10000)) : '';
      if (t) types.set(t, (types.get(t) || 0) + 1);
      if (!type || type === t) hits.push(r);
    }
    const own = (r) => (whose !== 'game' && (r.draft || r.live) ? 0 : 1);
    return { rows: hits.sort((a, b) => own(a) - own(b) || a.id - b.id).slice(from, from + MOST), all: hits.length, types: [...types].sort((a, b) => a[0] - b[0]) };
  },
  packNames(k) {
    const list = this.packs();
    if (this.packWords?.of !== list) this.packWords = { of: list };
    return (this.packWords[k] ??= new Map([...(list?.ids[k].keys() || [])].map((id) => [id, this.wordsOf(k, id, k === 'equip' ? this.folderOf(id) : undefined).name || ''])));
  },
  /** The address of a thing's icon under /assets, or ''. */
  packIcon(k, id) {
    const list = this.packs();
    if (this.packIcons?.of !== list) this.packIcons = { of: list, at: new Map() };
    const key = `${k}${id}`;
    if (!this.packIcons.at.has(key)) {
      const p = placeOf(k, id, k === 'equip' ? this.folderOf(id) : undefined), tree = p.node ? list?.adds.get(p.rel)?.map((m) => m[p.node]).find(Boolean) : this.baseJson(p.rel), pic = tree?.info?.icon?._canvas || tree?.info?.iconRaw?._canvas;
      this.packIcons.at.set(key, typeof pic === 'string' ? `${p.rel.split('/')[0]}/${pic}` : '');
    }
    return this.packIcons.at.get(key);
  },
  /**
   * The little picture of a thing for the lists, as its address under /assets, or '': its icon, or how it stands. Yours as
   * it is now (the draft first), else the game's or a pack's, which is kept once found.
   */
  thumb(k, id, deep = 0) {
    const file = [this.draftFile(k, id), this.liveFile(k, id)].find((f) => fs.existsSync(f)), list = this.packs();
    if (this.thumbsKept?.of !== list) this.thumbsKept = { of: list, at: new Map() };
    const key = `${k} ${id} ${file ? `${file} ${fs.statSync(file).mtimeMs}` : ''}`, kept = this.thumbsKept.at;
    if (kept.has(key)) return kept.get(key);
    let out = '';
    if (k === 'quest' && !file) {
      // (who gives each of the game's quests, read once: the file holds them all)
      this.givers ??= new Map(Object.entries(this.baseJson('Quest/Check.img') || {}).map(([n, c]) => [Number(n), Number(c?.[0]?.npc || c?.[1]?.npc) || 0]));
      const npc = this.givers.get(id); kept.set(key, npc ? this.thumb('npc', npc, 1) : ''); return kept.get(key);
    }
    const tree = (file ? readJson(file) : this.fromAssets(k, id))?.tree;
    if (k === 'map') { const c = tree?.miniMap?.canvas?._canvas; out = typeof c === 'string' ? `Map/${c}` : ''; }
    else if (k === 'quest') { const npc = Number(tree?.Check?.[0]?.npc || tree?.Check?.[1]?.npc); out = npc && !deep ? this.thumb('npc', npc, 1) : ''; }
    else if (tree) {
      const root = { equip: 'Character', item: 'Item', pet: 'Item', npc: 'Npc', mob: 'Mob', reactor: 'Reactor' }[k] || 'Skill', pic = pictureOf(tree), link = Number(tree.info?.link);
      out = pic ? `${root}/${pic}` : link && link !== id && deep < 3 ? this.thumb(k, link, deep + 1) : '';
    }
    kept.set(key, out);
    return out;
  },
}); }
/** The picture that stands for a thing: its icon, how it stands, or the first there is. */
function pictureOf(tree) {
  const is = (n) => (typeof n?._canvas === 'string' ? n._canvas : ''), i = tree.info || {};
  const first = is(i.icon) || is(i.iconRaw) || is(tree.icon) || is(tree.stand?.[0]) || is(tree.stand0?.[0]) || is(tree.fly?.[0]) || is(tree.move?.[0]) || is(tree[0]?.[0]);
  if (first) return first;
  const look = (n, left) => { if (!n || typeof n !== 'object' || left < 0) return ''; if (is(n)) return n._canvas; for (const [k, v] of Object.entries(n)) if (k !== 'info' || left < 4) { const got = look(v, left - 1); if (got) return got; } return ''; };
  return look(tree, 4);
}
/** The routes for finding what packs brought. */
export function packRoutes(api, guard, store) {
  api.get('/packs/:kind(equip|item|pet|chair|effect|throwable)', guard, (req, res, next) => { try { res.json(store.packSearch(req.params.kind, req.query.q, String(req.query.type || ''), Math.max(0, Number(req.query.from) || 0), String(req.query.only || ''))); } catch (e) { next(e); } });
  api.get('/browse/:kind(equip|petequip|mount|item|chair|effect|throwable|pet|npc|mob|reactor|quest|job|skill|mobskill|map)', guard, (req, res, next) => { try { res.json(store.browse(req.params.kind, req.query.q, String(req.query.whose || 'all'), String(req.query.type || ''), Math.max(0, Number(req.query.from) || 0))); } catch (e) { next(e); } });
  api.post('/thumbs/:kind(map|equip|item|pet|npc|mob|reactor|quest|job|skill|gjob|gskill|mobskill)', guard, (req, res) => {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).slice(0, 60).map(Number).filter(Number.isSafeInteger);
    res.json(Object.fromEntries(ids.map((id) => { try { return [id, store.thumb(req.params.kind, id)]; } catch { return [id, '']; } })));
  });
  api.post('/c/:kind(equip|item|pet|hair|face)/:id(\\d{1,9})/imported', guard, (req, res, next) => { try { res.json(store.asImported(req.params.kind, Number(req.params.id))); } catch (e) { next(e); } });
  api.get('/own-counts', guard, (req, res, next) => { try { res.json(store.ownCounts()); } catch (e) { next(e); } });
  api.get('/packs', guard, (req, res) => { const p = store.packs(); const chair = [...(p?.ids.item.keys() || [])].filter(isChair).length, effect = [...(p?.ids.item.keys() || [])].filter(isEffectItem).length, throwable = [...(p?.ids.item.keys() || [])].filter(isThrowable).length, petequip = [...(p?.ids.equip.keys() || [])].filter(isPetEquip).length, mount = [...(p?.ids.equip.keys() || [])].filter(isMount).length; res.json({ petequip, mount, ...Object.fromEntries(['equip', 'item', 'pet', 'hair', 'face'].map((k) => [k, p?.ids[k].size || 0])), chair, effect, throwable }); });
}
