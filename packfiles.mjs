/**
 * What was imported in packs, as files to keep or to give someone, and such files brought in again. There are thousands of
 * things with hundreds of thousands of pictures, so the server makes and opens these, not the page: one file for each sort
 * of thing (SORTS), made into data/packs/made/. A file is a zip of
 *
 *   voyage-packs.json    { format, version, name, things: { equip: 120, ... } }
 *   pack.json            what data/packs/<name>.json says of them (packs.mjs)
 *   files/0001.bin ...   the files, many in one: how long the list is (4 bytes), the list ([[path, size]]), the files
 *
 * Bringing one in puts it with what was imported: players get none of it until it is published. A number that is taken
 * here, by the game, by something of yours or by another pack, stays with what has it.
 */
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { promisify } from 'util';
import { pipeline } from 'stream/promises';
import { only } from './packs.mjs';
import { isChair } from './src/editor/chairs.js';
import { isEffectItem } from './src/editor/effectitems.js';
import { isThrowable } from './src/editor/throwables.js';

const FORMAT = 'voyage-imported', VERSION = 1, INFO = 'voyage-packs.json', BIN = 24 * 1024 * 1024, AT_ONCE = 48, MOST = 3.9e9;
const deflate = promisify(zlib.deflateRaw), inflate = promisify(zlib.inflateRaw);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), numberOf = (rel) => Number(/(\d+)\.img$/.exec(rel)[1]);
const PATH = /^(?:Character|Item)\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:png|img\.json)$/, IMG = /^(?:Character\/[A-Za-z]+\/\d{8}|Item\/Pet\/\d{7})\.img$/, SHARED = /^(?:Item|String)\/[A-Za-z0-9/]+\.img$/;
const canvases = (text) => new Set([...text.matchAll(/"_canvas":"([^"\\]+)"/g)].map((m) => m[1]));
/** The sorts there is a file of: [its name, the folders of Character it has, or what says whether an item is one]. */
const SORTS = [['Hats', ['Cap']], ['Clothes', ['Coat', 'Longcoat', 'Pants']], ['Shoes, gloves and capes', ['Shoes', 'Glove', 'Cape']], ['Accessories', ['Accessory', 'Ring']], ['Weapons and shields', ['Weapon', 'Shield']], ['Mounts', ['TamingMob']],
  ['Pets and pet equips', ['PetEquip', 'Pet']], ['Hair', ['Hair']], ['Faces', ['Face']], ['Chairs', isChair], ['Effects', isEffectItem], ['Throwables', isThrowable], ['Items', (id) => !isChair(id) && !isEffectItem(id) && !isThrowable(id)]];
const slug = (s) => String(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'pack';
async function each(list, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(AT_ONCE, list.length) }, async () => { while (i < list.length) await fn(list[i++]); })); }

/** Writes a zip a file at a time. */
async function zipTo(file) {
  const out = await fsp.open(file, 'w'), central = [];
  let at = 0;
  const put = async (b) => { await out.write(b); at += b.length; };
  return {
    async add(name, data) {
      const packed = await deflate(data, { level: 6 }), method = packed.length < data.length * 0.97 ? 8 : 0, body = method ? packed : data, n = Buffer.from(name), crc = zlib.crc32(data), local = Buffer.alloc(30), c = Buffer.alloc(46);
      local.writeUInt32LE(0x04034b50, 0); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4);
      for (const [b, o] of [[local, 4], [c, 6]]) { b.writeUInt16LE(20, o); b.writeUInt16LE(0x0800, o + 2); b.writeUInt16LE(method, o + 4); b.writeUInt16LE(0x5a21, o + 8); b.writeUInt32LE(crc, o + 10); b.writeUInt32LE(body.length, o + 14); b.writeUInt32LE(data.length, o + 18); b.writeUInt16LE(n.length, o + 22); }
      c.writeUInt32LE(at, 42); central.push(c, n);
      await put(Buffer.concat([local, n])); await put(body);
      if (at > MOST) throw new Error('It is too large for one file.');
    },
    async end() {
      const dir = Buffer.concat(central), e = Buffer.alloc(22), n = central.length / 2;
      e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16);
      await put(Buffer.concat([dir, e])); await out.close();
    },
    async stop() { await out.close().catch(() => {}); await fsp.rm(file, { force: true }); },
  };
}
/** Opens a zip: { names, read(name), close() }. */
async function zipFrom(file, bad) {
  const f = await fsp.open(file, 'r'), size = (await f.stat()).size, at = async (from, n) => { const b = Buffer.alloc(n), r = await f.read(b, 0, n, from); if (r.bytesRead !== n) throw bad('The file is damaged.'); return b; };
  try {
    const tail = await at(Math.max(0, size - 66000), Math.min(size, 66000)), e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    if (e < 0) throw bad('It isn’t a zip file.');
    const dir = await at(tail.readUInt32LE(e + 16), tail.readUInt32LE(e + 12)), has = new Map();
    for (let p = 0; p + 46 <= dir.length && dir.readUInt32LE(p) === 0x02014b50;) {
      const nl = dir.readUInt16LE(p + 28);
      has.set(dir.toString('utf8', p + 46, p + 46 + nl), { method: dir.readUInt16LE(p + 10), crc: dir.readUInt32LE(p + 16), size: dir.readUInt32LE(p + 20), full: dir.readUInt32LE(p + 24), at: dir.readUInt32LE(p + 42) });
      p += 46 + nl + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
    }
    return {
      names: [...has.keys()], close: () => f.close(),
      async read(name) {
        const z = has.get(name);
        if (!z || z.full > 512 * 1024 * 1024) throw bad('The file is damaged.');
        const l = await at(z.at, 30), body = await at(z.at + 30 + l.readUInt16LE(26) + l.readUInt16LE(28), z.size), data = z.method === 0 ? body : z.method === 8 ? await inflate(body, { maxOutputLength: z.full + 1 }) : null;
        if (!data || data.length !== z.full || zlib.crc32(data) !== z.crc) throw bad('The file is damaged.');
        return data;
      },
    };
  } catch (e) { await f.close().catch(() => {}); throw e; }
}

export function packFiles(store, bad) {
  const root = path.join(store.dir, 'packs'), made = path.join(root, 'made'), coming = path.join(root, 'coming');
  let job = null, last = '';   // what is being done: { what: 'make' | 'bring', done, all }; why the last one failed
  const read = async (f) => JSON.parse(await fsp.readFile(f, 'utf8'));
  const run = (what, fn) => { if (job) throw bad('It is still busy with the one before. Try again in a moment.', 409); job = { what, done: 0, all: 1 }; last = ''; return fn(job).catch((e) => { last = e.message; throw e; }).finally(() => { job = null; }); };
  const listed = async () => { let names = []; try { names = (await fsp.readdir(made)).filter((n) => n.endsWith('.json')); } catch { /* none */ } return (await Promise.all(names.map((n) => read(path.join(made, n)).catch(() => null)))).filter(Boolean).sort((a, b) => a.no - b.no); };
  /** What is kept of a pack for these numbers. */
  const part = (p, on) => { const pick = (o) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([rel, m]) => SHARED.test(rel) && isObj(m)).map(([rel, m]) => [rel, only(rel, m, on)]).filter(([, m]) => Object.keys(m).length)); return { imgs: [...new Set(p.imgs)].filter((rel) => on.has(numberOf(rel))), nodes: pick(p.nodes), strings: pick(p.strings) }; };
  /** How many of each kind there are in it: hair and faces by style, not by colour. */
  const count = (p) => {
    const n = {}, seen = new Set(), add = (k, id) => { if (!seen.has(`${k}${id}`)) { seen.add(`${k}${id}`); n[k] = (n[k] || 0) + 1; } };
    for (const rel of p.imgs) { const id = numberOf(rel), dir = rel.split('/')[1]; if (dir === 'Hair') add('hair', id - (id % 10)); else if (dir === 'Face') add('face', id - (Math.floor(id / 100) % 10) * 100); else add(dir === 'Pet' ? 'pet' : dir === 'PetEquip' ? 'petequip' : dir === 'TamingMob' ? 'mount' : 'equip', id); }
    for (const m of Object.values(p.nodes)) for (const id of Object.keys(m)) add(isChair(Number(id)) ? 'chair' : isEffectItem(Number(id)) ? 'effect' : isThrowable(Number(id)) ? 'throwable' : 'item', Number(id));
    return n;
  };
  const nodeNumbers = (p) => Object.values(isObj(p.nodes) ? p.nodes : {}).filter(isObj).flatMap((m) => Object.keys(m)).filter((k) => /^\d{8}$/.test(k)).map(Number);

  const make = () => run('make', async (j) => {
    const names = (await fsp.readdir(root)).filter((f) => f.endsWith('.json') && f !== 'on.json').sort(), all = await Promise.all(names.map((f) => read(path.join(root, f)))), called = String(all[0]?.name || 'Imported'), todo = [];
    for (const [i, [sort, of]] of SORTS.entries()) {
      const out = { imgs: [], nodes: {}, strings: {} };
      for (const p of all) {
        const on = new Set(typeof of === 'function' ? nodeNumbers(p).filter(of) : p.imgs.filter((rel) => of.includes(rel.split('/')[1])).map(numberOf)), some = part(p, on);
        out.imgs.push(...some.imgs);
        for (const what of ['nodes', 'strings']) for (const [rel, m] of Object.entries(some[what])) { const into = (a, b) => { for (const [k, v] of Object.entries(b)) if (isObj(a[k]) && isObj(v)) into(a[k], v); else a[k] ??= v; }; into((out[what][rel] ??= {}), structuredClone(m)); }
      }
      if (out.imgs.length || Object.keys(out.nodes).length) todo.push({ no: i, sort, p: out });
    }
    if (!todo.length) throw bad('Nothing was imported in a pack.');
    j.all = todo.reduce((n, t) => n + t.p.imgs.length + nodeNumbers(t.p).length, 0);
    await fsp.rm(made, { recursive: true, force: true }); await fsp.mkdir(made, { recursive: true });
    for (const { no, sort, p } of todo) {
      const name = `${called} ${sort.toLowerCase()}`, file = `pack-${slug(name)}.zip`, zip = await zipTo(path.join(made, `${file}.part`)), info = { format: FORMAT, version: VERSION, name, things: count(p) };
      try {
        await zip.add('pack.json', Buffer.from(JSON.stringify({ name, at: Date.now(), ...p })));
        let n = 0, size = 0, bin = [];
        const flush = async () => { if (!bin.length) return; const some = bin; bin = []; size = 0; const head = Buffer.from(JSON.stringify(some.map(([rel, b]) => [rel, b.length]))), len = Buffer.alloc(4); len.writeUInt32BE(head.length); await zip.add(`files/${String(++n).padStart(4, '0')}.bin`, Buffer.concat([len, head, ...some.map(([, b]) => b)])); };
        const had = new Set(), take = async (rels) => { const got = await Promise.all(rels.filter((r) => !had.has(r) && had.add(r)).map(async (r) => { try { return [r, await fsp.readFile(path.join(root, 'files', r))]; } catch { return null; } })); for (const g of got) if (g) { bin.push(g); size += g[1].length; } };
        const pictures = (rel, tree) => [...canvases(tree)].map((c) => `${rel.split('/')[0]}/${c}`).filter((r) => PATH.test(r));
        for (let i = 0; i < p.imgs.length; i += AT_ONCE) {
          const some = p.imgs.slice(i, i + AT_ONCE);
          await take((await Promise.all(some.map(async (rel) => {
            const there = await fsp.readdir(path.join(root, 'files', rel), { recursive: true }).catch(() => []), json = await fsp.readFile(path.join(root, 'files', `${rel}.json`), 'utf8').catch(() => '');
            return [`${rel}.json`, ...there.filter((f) => f.endsWith('.png')).map((f) => `${rel}/${f.split(path.sep).join('/')}`), ...pictures(rel, json)];
          }))).flat());
          j.done += some.length; if (size > BIN) await flush();
        }
        for (const [rel, m] of Object.entries(p.nodes)) for (const node of Object.values(m)) { await take(pictures(rel, JSON.stringify(node))); j.done++; if (size > BIN) await flush(); }
        await flush();
        await zip.add(INFO, Buffer.from(JSON.stringify(info)));
        await zip.end();
      } catch (e) { await zip.stop(); throw e; }
      await fsp.rename(path.join(made, `${file}.part`), path.join(made, file));
      await fsp.writeFile(path.join(made, `${file}.json`), JSON.stringify({ no, file, name, things: info.things, size: (await fsp.stat(path.join(made, file))).size }));
    }
    return listed();
  });

  /** A file that was sent, read: what it says, and what of it can come in. */
  async function open(file) {
    const zip = await zipFrom(file, bad);
    try {
      if (!zip.names.includes(INFO)) throw bad('It isn’t a pack of imported things.');
      const json = async (n) => { try { return JSON.parse((await zip.read(n)).toString('utf8')); } catch { throw bad('The file is damaged.'); } }, info = await json(INFO), p = await json('pack.json');
      if (info?.format !== FORMAT || !isObj(p)) throw bad('It isn’t a pack of imported things.');
      if (info.version > VERSION) throw bad('It was made by a newer editor.');
      p.imgs = (Array.isArray(p.imgs) ? p.imgs : []).filter((rel) => IMG.test(rel));
      const here = store.packs(), on = new Set(), own = Object.fromEntries(['equip', 'item', 'pet', 'hair', 'face'].map((k) => [k, store.own(k)]));
      let had = 0, taken = 0;
      const take = (k, id, game) => { if (here?.ids[k].has(id)) had++; else if (game || own[k].has(k === 'hair' ? id - (id % 10) : k === 'face' ? id - (Math.floor(id / 100) % 10) * 100 : id)) taken++; else on.add(id); };
      for (const rel of new Set(p.imgs)) { const dir = rel.split('/')[1]; take({ Hair: 'hair', Face: 'face', Pet: 'pet' }[dir] || 'equip', numberOf(rel), fs.existsSync(path.join(store.assets, `${rel}.json`)) || fs.existsSync(path.join(store.customs, `${rel}.json`))); }
      for (const id of nodeNumbers(p)) take('item', id, store.inAssets('item', id));
      const some = part(p, on);
      return { zip, info, some, says: { name: String(info.name || 'Imported').slice(0, 80), things: count(part(p, new Set([...p.imgs.map(numberOf), ...nodeNumbers(p)]))), fresh: count(some), had, taken } };
    } catch (e) { await zip.close(); throw e; }
  }
  const comingFile = (key) => { if (!/^[0-9a-f]{16}$/.test(key)) throw bad('There is no such file.', 404); return path.join(coming, key); };
  const bring = (key) => run('bring', async (j) => {
    const file = comingFile(key), { zip, some, says } = await open(file);
    try {
      if (!some.imgs.length && !Object.keys(some.nodes).length) throw bad('Everything in it is here already.');
      const bins = zip.names.filter((n) => /^files\/\d+\.bin$/.test(n)).sort(), dirs = new Set(some.imgs), pics = new Set(Object.entries(some.nodes).flatMap(([rel, m]) => [...canvases(JSON.stringify(m))].map((c) => `${rel.split('/')[0]}/${c}`))), there = new Set();
      j.all = bins.length;
      for (const b of bins) {
        const data = await zip.read(b), n = data.readUInt32BE(0), list = JSON.parse(data.toString('utf8', 4, 4 + n)), put = [];
        let at = 4 + n;
        for (const [rel, size] of list) {
          const bytes = data.subarray(at, at + size); at += size;
          const img = /^(.+?\.img)[/.]/.exec(rel)?.[1];
          if (typeof rel === 'string' && PATH.test(rel) && !rel.includes('..') && bytes.length === size && (dirs.has(img) || pics.has(rel)) && (rel.endsWith('.json') || bytes.readUInt32BE(0) === 0x89504e47)) put.push([rel, bytes]);
        }
        for (const dir of new Set(put.map(([rel]) => path.dirname(rel)))) if (!there.has(dir)) { there.add(dir); await fsp.mkdir(path.join(root, 'files', dir), { recursive: true }); }
        await each(put, ([rel, bytes]) => fsp.writeFile(path.join(root, 'files', rel), bytes));
        j.done++;
      }
      // (said last, so that nothing is listed whose files aren't all here)
      let name = slug(says.name); for (let i = 2; fs.existsSync(path.join(root, `${name}.json`)); i++) name = `${slug(says.name)}-${i}`;
      await fsp.writeFile(path.join(root, `${name}.json`), JSON.stringify({ name: says.name, at: Date.now(), ...some }));
    } finally { await zip.close(); }
    await fsp.rm(file, { force: true });
    store.packsRead = 0; store.packs(); store.changed();
    return says;
  });
  return {
    make, bring, listed, state: () => ({ job, last }),
    file: (name) => { if (!/^pack-[a-z0-9-]+\.zip$/.test(name) || !fs.existsSync(path.join(made, name))) throw bad('There is no such file.', 404); return path.join(made, name); },
    /** Keeps a file as it is being sent, and says what is in it. */
    async take(req) {
      await fsp.mkdir(coming, { recursive: true });
      for (const f of await fsp.readdir(coming)) { const s = await fsp.stat(path.join(coming, f)).catch(() => null); if (s && Date.now() - s.mtimeMs > 6 * 3600e3) await fsp.rm(path.join(coming, f), { force: true }); }
      const key = crypto.randomBytes(8).toString('hex'), file = comingFile(key);
      let size = 0;
      try {
        await pipeline(req, async function* (src) { for await (const b of src) { size += b.length; if (size > MOST) throw bad('It is too large.'); yield b; } }, fs.createWriteStream(file));
        const { zip, says } = await open(file); await zip.close();
        if (!Object.keys(says.fresh).length) await fsp.rm(file, { force: true });   // (all of it is here: there is nothing to bring in)
        return { key, ...says };
      } catch (e) { await fsp.rm(file, { force: true }); throw e; }
    },
    async drop(key) { await fsp.rm(comingFile(key), { force: true }); },
  };
}

export function packFileRoutes(api, guard, store, bad) {
  const files = packFiles(store, bad), wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };
  api.get('/pack-files', guard, wrap(async (req, res) => res.json({ files: await files.listed(), ...files.state() })));
  api.post('/pack-files', guard, wrap(async (req, res) => { files.make().then((l) => console.log(`${l.length} packs made of what was imported`), (e) => console.error(`Packs not made: ${e.message}`)); res.json(files.state()); }));
  api.get('/pack-files/:name', guard, wrap(async (req, res) => { const f = files.file(req.params.name); res.download(f, req.params.name, { dotfiles: 'allow' }); }));
  api.put('/pack-files/coming', guard, wrap(async (req, res) => res.json(await files.take(req))));
  api.post('/pack-files/coming/:key', guard, wrap(async (req, res) => { const r = await files.bring(req.params.key); console.log(`${r.name} brought in`); res.json(r); }));
  api.delete('/pack-files/coming/:key', guard, wrap(async (req, res) => { await files.drop(req.params.key); res.json({ ok: true }); }));
}
