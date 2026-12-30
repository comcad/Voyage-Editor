/**
 * Packs: a great many equips, items, pets, hairs and faces brought in at once, from another game's files. They are in the customs
 * folder as if put there by hand (an equip's file with its pictures, a pet's), and one file says what came:
 *
 *   customs/_packs/<name>.json   { name, at (when), imgs: ["Character/Cap/01000024.img", ...] (the files it brought),
 *                                  nodes: { "Item/Install/0301.img": { "03010020": {...} } } (what it adds to a file of
 *                                  the game's that many share), strings: { "String/Eqp.img": {...} } (names, the same way) }
 *   customs/_packs/kept/...      a pack's own file, while something published is in its place
 *
 * The editor builds on what a pack brought as on the game's own: it is found, opened, changed, sold and put in zips the
 * same, and Unpublish gives it back as it came. Nothing of the game's own is replaced: a pack only adds.
 */
import fs from 'fs';
import path from 'path';
import { placeOf } from './src/editor/files.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const KEPT = '_packs/kept', MOST = 200;
/** What `more` has and `tree` hasn't, put into it. */
function addTo(tree, more) {
  for (const [k, v] of Object.entries(more)) {
    if (k === '_order') continue;
    if (!Object.hasOwn(tree, k)) { tree[k] = v; if (Array.isArray(tree._order)) tree._order.push(k); } else if (isObj(tree[k]) && isObj(v) && !v._canvas) addTo(tree[k], v);
  }
  return tree;
}

export function addPacks(Store) { Object.assign(Store.prototype, {
  /** What came in packs: { files (each .img, with the pack's name), adds (each file added to: [what]), ids: { equip, item, pet, hair, face: Map(id -> pack's name; hair and faces by the number of each colour) } }; null when there are none. */
  packs() {
    const now = Date.now();
    if (this.packsRead && now - this.packsRead < 2000) return this.packList;
    this.packsRead = now;
    const dir = path.join(this.customs, '_packs');
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(); } catch { /* none */ }
    const key = names.map((f) => { try { return `${f}:${fs.statSync(path.join(dir, f)).mtimeMs}`; } catch { return f; } }).join('|');
    if (key === (this.packKey ?? '')) return this.packList ?? null;
    this.packKey = key;
    // (what was read of the files they add to isn't so any more)
    this.strings = {}; this.folders = null; this.groups = null; this.petWear = null; this.big = null; this.index = null; this.texts.clear();
    const out = { files: new Map(), adds: new Map(), ids: { equip: new Map(), item: new Map(), pet: new Map(), hair: new Map(), face: new Map() } };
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
  packOf(k, id) { return this.packs()?.ids[k]?.get(id); },
  /** Where a pack's own file is while something published is in its place. */
  packFile(rel) { return path.join(this.customs, KEPT, `${rel}.json`); },
  /** A file of the game's with what packs add to it. */
  withPacks(rel, tree) {
    const more = this.packs()?.adds.get(rel);
    if (!more) return tree;
    const out = tree || {};
    for (const m of more) addTo(out, structuredClone(m));
    return out;
  },
  /**
   * What came in packs, by number or name: { rows: [{ id, name, sub, draft, live, icon }], all (how many there are of
   * what is asked for), types: [[the first digits of their numbers, how many]] }. `type`: only those of these digits.
   */
  packSearch(k, q, type = '', from = 0) {
    const ids = this.packs()?.ids[this.kind(k) && k], words = String(q || '').trim().toLowerCase(), own = this.own(k), types = new Map(), hits = [];
    for (const id of [...(ids?.keys() || [])].sort((a, b) => a - b)) {
      const t = String(Math.floor(id / 10000)), name = this.packNames(k).get(id) || '';
      if (words && !String(id).startsWith(words) && !name.toLowerCase().includes(words)) continue;
      types.set(t, (types.get(t) || 0) + 1);
      if (!type || type === t) hits.push([id, name]);
    }
    const rows = hits.slice(from, from + MOST).map(([id, name]) => ({ id, name: this.nameOf(k, id, this.state(k, id)) || name, sub: '', draft: !!own.get(id)?.draft, live: !!own.get(id)?.live, icon: this.packIcon(k, id) }));
    return { rows, all: hits.length, types: [...types] };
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
}); }
/** The routes for finding what packs brought. */
export function packRoutes(api, guard, store) {
  api.get('/packs/:kind(equip|item|pet)', guard, (req, res, next) => { try { res.json(store.packSearch(req.params.kind, req.query.q, String(req.query.type || ''), Math.max(0, Number(req.query.from) || 0))); } catch (e) { next(e); } });
  api.get('/own-counts', guard, (req, res, next) => { try { res.json(store.ownCounts()); } catch (e) { next(e); } });
  api.get('/packs', guard, (req, res) => { const p = store.packs(); res.json(Object.fromEntries(['equip', 'item', 'pet', 'hair', 'face'].map((k) => [k, p?.ids[k].size || 0]))); });
}
