/**
 * The editor's door for AI apps: an MCP server at /mcp (the Model Context Protocol, which AI apps speak to use tools), and
 * what the page's AI tab asks. What the tools do is in ai/worker.mjs, on a thread of its own, so drawing a large map never
 * holds the editor up; they do it through the editor's own routes, so all that is checked for the page is checked for them.
 *
 * Each request stands by itself (revision 2026-07-28), and apps that begin with initialize (2025-11-25 and before) are
 * answered as they expect.
 */
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { Keys } from './keys.mjs';
import { History } from './history.mjs';
import { INSTRUCTIONS, PROMPTS, TOPICS, readTopic } from './guide.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NEW = ['2026-07-28'], OLD = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const META = 'io.modelcontextprotocol/', INFO = { name: 'voyage-editor', title: 'Voyage Editor', version: '1.0.0' };
const CALL_MS = 170000, IDLE_MS = 15 * 60000, LOCK_MS = 60000, TRIES = 20, UPLOAD_MS = 2 * 3600000, MOST_UPLOAD = 64 * 1024 * 1024;
const UPLOADS = /^(?:image\/(?:png|jpeg|gif|webp|bmp|svg\+xml|avif)|audio\/(?:mpeg|mp3)|application\/(?:zip|x-zip-compressed|octet-stream))$/;
const fault = (code, message, status = 200, data = undefined) => Object.assign(new Error(message), { code, http: status, data });

export class Ai {
  /** `worker`: the built file of ai/worker.mjs; `store`: what the editor keeps. */
  constructor({ store, dataDir, worker }) {
    this.dir = path.join(dataDir, 'ai'); this.workerFile = worker; this.store = store;
    this.keys = new Keys(this.dir); this.history = new History(store, this.dir);
    this.secret = crypto.randomBytes(24).toString('hex'); this.calls = new Map(); this.fails = new Map(); this.uploads = new Map(); this.links = new Map();
    this.pages = new Set(); this.shots = new Map(); this.nextCall = 1; this.worker = null; this.waiting = new Map(); this.tools = null;
    this.history.told = (e) => this.tell('changed', { ...e, files: e.files.length });
    fs.rmSync(path.join(this.dir, 'uploads'), { recursive: true, force: true });
  }
  /** Opens the way the tools reach the editor by: this machine only, and only with the secret made as it started. */
  listen(app) {
    return new Promise((res, rej) => { const s = http.createServer(app); s.on('error', rej); s.listen(0, '127.0.0.1', () => { this.port = s.address().port; res(); }); });
  }

  // ---------------------------------------------------------------- the tools' own requests to the editor
  callOf(req) {
    const m = /^([0-9a-f]{48})\.(\d+)$/.exec(req.get('X-Voyage-Ai') || '');
    return m && crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(this.secret)) ? this.calls.get(Number(m[2])) || null : null;
  }
  isTool(req) { return !!this.callOf(req); }
  /** In front of the editor's routes: what a key may not do is refused, and what a tool changes is noted for undo. */
  watch() {
    return (req, res, next) => {
      const call = this.callOf(req);
      if (!call) { next(); return; }
      const no = (why) => res.status(403).json({ error: why });
      if (/^\/(?:ai|login|logout|session)(?:\/|$)/.test(req.path)) { no('That is for the editor’s page.'); return; }
      if (req.method !== 'GET') {
        const shop = /^\/shop(?:\/(publish|discard|icons))?$/.exec(req.path), thing = /^\/c\/([a-z]+)\/(\d+)(?:\/([a-z]+))?$/.exec(req.path), file = /^\/(pictures|music)\/(?:([a-z]+)\/)?([^/]+)$/.exec(req.path);
        if (!call.key.publish) {
          if (shop?.[1] === 'publish' || /^\/shop\/kept\/[^/]+\/publish$/.test(req.path) || (thing && (thing[3] === 'publish' || thing[3] === 'live'))) { no('This key may not publish: what it makes stays a draft, for the person to publish in the editor (or they can let the key publish, on the editor’s AI tab).'); return; }
          if (file && (req.method === 'DELETE' || this.isThere(file))) { no('This key may not publish, so it can’t replace or delete a picture or a track that is there: players may be seeing it. Use another name.'); return; }
        }
        req.onlyNew = !call.key.publish;   // (many pictures at once: the same, looked at by the store)
        if (!call.key.scripts && /^\/scripts\//.test(req.path)) { no('This key may not write scripts (they run on the game server). The person can allow it on the editor’s AI tab.'); return; }
        const did = thing ? { kind: thing[1], id: Number(thing[2]), did: { publish: 'published', live: 'unpublished', draft: 'discarded', number: 'renumbered' }[thing[3]] || 'saved' } : file ? { kind: file[1] === 'music' ? 'music' : 'picture', of: file[2], id: decodeURIComponent(file[3]), did: req.method === 'DELETE' ? 'deleted' : 'saved' } : /^\/scripts\//.test(req.path) ? { kind: 'script', id: req.path.slice(9), did: 'saved' } : shop && shop[1] !== 'icons' ? { kind: 'cash', did: { publish: 'published', discard: 'discarded' }[shop[1]] || 'saved' } : null;
        if (did) res.on('finish', () => {
          if (did.kind === 'cash' && did.id === undefined) did.id = Number((shop[1] ? req.body?.sns : Object.keys(req.body?.entries || {}))?.[0]);   // (many at once: the first; what was sent is read by now)
          if (res.statusCode < 300 && !call.entry.done.some((d) => d.kind === did.kind && d.id === did.id && d.did === did.did)) call.entry.done.push(did);
        });
      }
      this.history.during(call.entry, next);
    };
  }
  isThere([, what, kind, name]) {
    try { return what === 'music' ? this.store.tracks().some((t) => t.name === decodeURIComponent(name)) : this.store.pictures(kind).some((p) => p.name === decodeURIComponent(name)); } catch { return false; }
  }

  // ---------------------------------------------------------------- the thread the tools are on
  start() {
    if (this.worker) return;
    const w = this.worker = new Worker(this.workerFile, { workerData: { port: this.port, secret: this.secret, uploads: path.join(this.dir, 'uploads') }, resourceLimits: { maxOldGenerationSizeMb: 1536 } });
    const over = (why) => { if (this.worker === w) { this.worker = null; this.tools = null; } for (const [id, x] of this.waiting) if (x.w === w) { this.waiting.delete(id); x.rej(new Error(why)); } };
    w.on('message', ({ id, result, error }) => { const x = this.waiting.get(id); if (!x) return; this.waiting.delete(id); if (error) x.rej(new Error(error)); else x.res(result); });
    w.on('error', (e) => { console.error('The AI tools stopped:', e); over('The editor’s tools stopped while doing that; they have been started again. Try it once more, in smaller parts if it was large.'); });
    w.on('exit', () => over('The editor’s tools were stopped.'));
    w.unref();
  }
  ask(message, ms = CALL_MS) {
    this.start();
    clearTimeout(this.idle);
    this.idle = setTimeout(() => { if (!this.waiting.size) this.worker?.terminate(); }, IDLE_MS); this.idle.unref();
    const id = message.id || this.nextCall++, w = this.worker;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { if (this.waiting.delete(id)) rej(new Error('That took too long, so it was stopped. Do it in smaller parts.')); w.terminate(); }, ms);
      this.waiting.set(id, { w, res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
      w.postMessage({ ...message, id });
    });
  }
  async toolsFor(key) {
    this.tools ??= await this.ask({ what: 'tools' });
    return this.tools.filter((t) => !t.needs || key[t.needs]).map(({ needs, ...t }) => t);
  }
  async callTool(key, name, args, app, base) {
    const tools = await this.toolsFor(key);
    if (!tools.some((t) => t.name === name)) throw fault(-32602, `There is no tool ${String(name).slice(0, 80)}.`);
    const id = this.nextCall++, entry = this.history.begin(key.name, name, ''), call = { key, entry };
    this.calls.set(id, call);
    this.tell('working', { id, tool: name, who: key.name });
    try {
      if (name === 'history') return this.historyTool(args || {});
      if (name === 'undo') return this.undoTool(args || {}, key);
      if (name === 'upload_link') return this.linkTool(key, base);
      const r = await this.ask({ what: 'call', id, tool: name, args: args || {}, may: { publish: key.publish, scripts: key.scripts }, base });
      entry.says = r.says || name;
      if (r.isError || r.preview) this.history.back(entry);
      if (r.offer) { const at = base + this.offer(r.offer.file, r.offer.name); for (const c of r.content) if (c.text) c.text = c.text.replaceAll('{{file}}', at); }
      const e = this.history.end(entry);
      if (e && r.content[0]?.type === 'text') r.content[0].text += `\n(Change #${e.id}: history with change ${e.id} shows what it did, undo takes it back.)`;
      return { content: r.content, ...(r.isError ? { isError: true } : {}) };
    } catch (e) {
      this.history.back(entry);
      return { content: [{ type: 'text', text: e.message }], isError: true };
    } finally { this.calls.delete(id); this.tell('working', { id, tool: name, who: key.name, over: true }); }
  }
  historyTool({ limit = 20, change, path: under }) {
    if (change !== undefined) { const text = this.history.diff(Number(change), under); return { content: [{ type: 'text', text: text || `There is no change #${change}.` }], ...(text ? {} : { isError: true }) }; }
    const list = this.history.shown(Math.min(100, Math.max(1, Number(limit) || 20)));
    return { content: [{ type: 'text', text: list.length ? list.map((e) => `#${e.id}  ${new Date(e.at).toISOString().slice(0, 16).replace('T', ' ')}  ${e.who}: ${e.says}${e.undone ? '  [undone]' : ''}`).join('\n') : 'No AI app has changed anything yet.' }] };
  }
  undoTool({ changes, last, force = false }, key) {
    const ids = Array.isArray(changes) && changes.length ? changes.map(Number) : this.history.list.filter((e) => !e.undone && !e.undid && e.who === key.name).slice(-Math.min(50, Math.max(1, Number(last) || 1))).map((e) => e.id);
    if (!ids.length) return { content: [{ type: 'text', text: 'There is nothing to undo.' }], isError: true };
    // (a key that may not publish doesn't take back what is in the game now)
    if (!key.publish && this.history.list.some((e) => ids.includes(e.id) && e.files.some(([n]) => /^customs\/|\/published\//.test(n)))) return { content: [{ type: 'text', text: 'This key may not publish, and that change is of what players have. The person can undo it on the editor’s AI tab.' }], isError: true };
    if (!key.scripts && this.history.list.some((e) => ids.includes(e.id) && e.files.some(([n]) => n.startsWith('customs/scripts/')))) return { content: [{ type: 'text', text: 'That change is of a script, which this key may not write. The person can undo it on the editor’s AI tab.' }], isError: true };
    const r = this.history.undo(ids, key.name, !!force), lines = [];
    if (r.undone.length) lines.push(`Undid ${r.undone.map((n) => `#${n}`).join(', ')}.${r.entry ? ` (Undoing #${r.entry.id} brings it back.)` : ''}`);
    for (const l of r.left) lines.push(`#${l.id} was left: ${l.why}`);
    for (const id of ids) if (!this.history.list.some((e) => e.id === id)) lines.push(`There is no change #${id}.`);
    return { content: [{ type: 'text', text: lines.join('\n') }], ...(r.undone.length ? {} : { isError: true }) };
  }
  linkTool(key, base) {
    const token = crypto.randomBytes(18).toString('hex');
    for (const [k, l] of this.links) if (l.until < Date.now()) this.links.delete(k);
    this.links.set(token, { until: Date.now() + 30 * 60000, key: key.id });
    const at = `${base}/mcp/upload/${token}`;
    return { content: [{ type: 'text', text: `Send a picture (PNG, JPEG, GIF, WebP, BMP, SVG), an MP3 or a zip here within 30 minutes, one file a request, as many as you like:\n${at}?name=FILENAME\n\nFor example:\ncurl --data-binary @sword.png "${at}?name=sword.png"\n\nThe answer has "upload": give that to a tool as { "upload": "..." } where it takes a source.` }] };
  }

  // ---------------------------------------------------------------- files sent in
  /** Keeps a file sent for a tool to use, for a while. */
  takeFile(req) {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) throw Object.assign(new Error('There is no file in that. Send its bytes as the body (curl --data-binary @file).'), { status: 400 });
    const dir = path.join(this.dir, 'uploads'), id = `up_${crypto.randomBytes(12).toString('hex')}`;
    fs.mkdirSync(dir, { recursive: true });
    for (const [k, u] of this.uploads) if (u.at < Date.now() - UPLOAD_MS) { this.uploads.delete(k); fs.rmSync(path.join(dir, k), { force: true }); }
    if ([...this.uploads.values()].reduce((n, u) => n + u.size, 0) + buf.length > 1024 * 1024 * 1024) throw Object.assign(new Error('Too much was sent and not used yet. Wait a while.'), { status: 429 });
    fs.writeFileSync(path.join(dir, id), buf);
    this.uploads.set(id, { at: Date.now(), size: buf.length });
    return { upload: id, bytes: buf.length, name: String(req.query.name || '').slice(0, 120) };
  }

  // ---------------------------------------------------------------- the protocol
  keyOf(req) {
    const m = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') || '');
    return this.keys.find(m ? m[1] : req.params.key || '');
  }
  routes(app) {
    const json = express.json({ limit: '32mb', type: () => true });
    const cors = (req, res, next) => {   // (another site's page has no business here: its browser says where it is from)
      res.set('Cache-Control', 'no-store');
      const from = req.get('Origin');
      if (from) { let host = null; try { host = new URL(from).host; } catch { /* "null", an app's own */ } if (host && host !== req.get('Host')) { res.status(403).json({ error: 'Not from that page.' }); return; } }
      next();
    };
    const locked = (req) => { const f = this.fails.get(req.socket.remoteAddress); return !!f && f.n >= TRIES && Date.now() - f.at < LOCK_MS; };
    const door = (req, res, next) => {
      const ip = req.socket.remoteAddress || '';
      if (locked(req)) { res.status(429).json({ error: 'Too many tries with a wrong key. Wait a minute.' }); return; }
      const key = this.keyOf(req);
      if (!key) {
        const f = this.fails.get(ip);
        this.fails.set(ip, { n: (f && Date.now() - f.at < LOCK_MS ? f.n : 0) + 1, at: Date.now() });
        res.status(401).set('WWW-Authenticate', 'Bearer').json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'The key is missing or wrong. Make one on the editor’s AI tab, and send it as "Authorization: Bearer voyage_...".' } });
        return;
      }
      this.fails.delete(ip); req.key = key; next();
    };
    const raw = express.raw({ type: () => true, limit: MOST_UPLOAD });
    const take = (req, res, next) => { try { res.json(this.takeFile(req)); } catch (e) { next(e); } };
    app.get('/voyage-mcp.mjs', (req, res) => res.set({ 'Cache-Control': 'no-cache', 'Content-Disposition': 'attachment; filename="voyage-mcp.mjs"' }).type('text/javascript').sendFile(path.join(HERE, 'bridge.mjs')));
    app.post('/mcp/upload', cors, door, raw, take);
    app.post('/mcp/upload/:token', cors, (req, res, next) => {
      const l = this.links.get(req.params.token);
      if (!l || l.until < Date.now() || !this.keys.list.some((k) => k.id === l.key)) { res.status(403).json({ error: 'That address is used up. Ask for another with upload_link.' }); return; }
      next();
    }, raw, take);
    app.get('/mcp/file/:token', cors, (req, res) => {   // (a zip or a picture a tool made, to download)
      const l = this.links.get(req.params.token);
      if (!l?.file || l.until < Date.now()) { res.status(404).type('text').send('That address is used up.\n'); return; }
      res.set('Content-Disposition', `attachment; filename="${l.name}"`).type(/\.png$/.test(l.name) ? 'image/png' : 'application/zip').sendFile(l.file, { dotfiles: 'allow' });
    });
    app.post(['/mcp', '/mcp/k/:key'], cors, door, json, (req, res, next) => { this.answer(req, res).catch(next); });
    app.all(['/mcp', '/mcp/k/:key'], cors, (req, res) => res.status(405).set('Allow', 'POST').json({ error: 'AI apps talk to this address (POST). To set one up, open the editor’s AI tab.' }));
    app.use('/mcp', (err, req, res, next) => {
      const bad = err.type === 'entity.parse.failed';
      if (!err.status) console.error(err);
      res.status(err.status || 500).json({ jsonrpc: '2.0', id: null, error: { code: bad ? -32700 : err.status ? -32600 : -32603, message: bad ? 'That is not JSON.' : err.status ? err.message : 'It went wrong on the editor’s server (see its console).' } });
    });
  }
  async answer(req, res) {
    const m = req.body, base = this.baseOf(req);
    if (Array.isArray(m)) {   // (2025-03-26 could send several in one)
      if (!m.length || m.length > 50) { res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'That is not a request.' } }); return; }
      const all = [];
      for (const x of m) { const r = await this.one(x, req, base); if (r) all.push(r.body); }
      if (all.length) res.json(all); else res.status(202).end();
      return;
    }
    const r = await this.one(m, req, base);
    if (!r) res.status(202).end(); else res.status(r.status).json(r.body);
  }
  baseOf(req) { return `${req.get('X-Forwarded-Proto')?.split(',')[0].trim() === 'https' || req.secure ? 'https' : 'http'}://${req.get('Host')}`; }
  /** Answers one message: { status, body }, or null for one that wants no answer. */
  async one(m, req, base) {
    const id = m?.id ?? null;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || (typeof m.method !== 'string' && !('result' in m) && !('error' in m))) return { status: 400, body: { jsonrpc: '2.0', id, error: { code: -32600, message: 'That is not a request.' } } };
    if (typeof m.method !== 'string' || m.id === undefined) return null;
    const meta = m.params?._meta, version = meta?.[`${META}protocolVersion`], modern = version !== undefined;
    try {
      if (modern) this.checkModern(m, req, version, meta);
      else if (NEW.includes(req.get('MCP-Protocol-Version'))) throw fault(-32021, `A request has to have _meta with ${META}protocolVersion and ${META}clientCapabilities.`, 400);
      const info = modern ? meta[`${META}clientInfo`] : m.method === 'initialize' ? m.params?.clientInfo : null;
      this.keys.touch(req.key, info?.title || info?.name);
      const r = await this.result(m, req.key, modern, base);
      if (modern) { r.resultType = 'complete'; r._meta = { ...r._meta, [`${META}serverInfo`]: INFO }; }
      return { status: 200, body: { jsonrpc: '2.0', id, result: r } };
    } catch (e) {
      if (!e.code || typeof e.code !== 'number') { console.error(e); return { status: 200, body: { jsonrpc: '2.0', id, error: { code: -32603, message: 'It went wrong on the editor’s server (see its console).' } } }; }
      return { status: modern || e.http === 400 ? e.http : 200, body: { jsonrpc: '2.0', id, error: { code: e.code, message: e.message, ...(e.data ? { data: e.data } : {}) } } };
    }
  }
  checkModern(m, req, version, meta) {
    if (!NEW.includes(version)) throw fault(-32022, 'Unsupported protocol version', 400, { supported: NEW, requested: String(version) });
    if (!meta[`${META}clientCapabilities`] || typeof meta[`${META}clientCapabilities`] !== 'object') throw fault(-32021, `_meta has no ${META}clientCapabilities.`, 400);
    const want = [['MCP-Protocol-Version', version], ['Mcp-Method', m.method], ...(m.method === 'tools/call' || m.method === 'prompts/get' ? [['Mcp-Name', m.params?.name]] : m.method === 'resources/read' ? [['Mcp-Name', m.params?.uri]] : [])];
    for (const [h, v] of want) { const has = req.get(h); if (has !== v) throw fault(-32020, `The header ${h} ${has === undefined ? 'is missing' : `is ${has}, but the request says ${v}`}.`, 400); }
  }
  async result(m, key, modern, base) {
    const p = m.params || {}, kept = (r, ms = 300000) => (modern ? { ...r, ttlMs: ms, cacheScope: 'private' } : r);
    const can = { tools: {}, resources: {}, prompts: {} }, may = `\n\nThis key ${key.publish ? 'may publish (put things in the game)' : 'may NOT publish: save drafts, and tell the person to publish them in the editor'}${key.scripts ? ', and may write scripts' : ''}.`;
    switch (m.method) {
      case 'server/discover': return kept({ supportedVersions: NEW, capabilities: can, instructions: INSTRUCTIONS + may });
      case 'initialize': return { protocolVersion: OLD.includes(p.protocolVersion) ? p.protocolVersion : OLD[0], capabilities: can, serverInfo: INFO, instructions: INSTRUCTIONS + may };
      case 'ping': return {};
      case 'tools/list': return kept({ tools: await this.toolsFor(key) });
      case 'tools/call': return this.callTool(key, p.name, p.arguments, null, base);
      case 'resources/list': return kept({ resources: Object.entries(TOPICS).map(([k, t]) => ({ uri: `voyage://guide/${k}`, name: k, title: t.title, description: t.about, mimeType: 'text/markdown' })) });
      case 'resources/templates/list': return kept({ resourceTemplates: [] });
      case 'resources/read': {
        const k = /^voyage:\/\/guide\/([a-z_]+)$/.exec(String(p.uri))?.[1];
        if (!k || !Object.hasOwn(TOPICS, k)) throw fault(-32602, 'There is no such page.');
        return kept({ contents: [{ uri: p.uri, mimeType: 'text/markdown', text: readTopic(k) }] });
      }
      case 'prompts/list': return kept({ prompts: PROMPTS.map(({ text, ...x }) => x) });
      case 'prompts/get': {
        const x = PROMPTS.find((y) => y.name === p.name);
        if (!x) throw fault(-32602, 'There is no such prompt.');
        for (const a of x.arguments || []) if (a.required && !p.arguments?.[a.name]) throw fault(-32602, `It needs ${a.name}.`);
        return { description: x.description, messages: [{ role: 'user', content: { type: 'text', text: x.text(p.arguments || {}) } }] };
      }
      default: throw fault(-32601, `There is no ${String(m.method).slice(0, 80)}.`, 404);
    }
  }

  // ---------------------------------------------------------------- the page's AI tab
  /** Tells every open page: 'changed' (an entry of the history) or 'working' (a tool that runs). */
  tell(what, data) { for (const res of this.pages) res.write(`event: ${what}\ndata: ${JSON.stringify(data)}\n\n`); }
  /** One of the phone's screens as a browser shows it, from a page that is open: { png } or { error }. */
  phonePicture(screen, look) {
    if (!this.pages.size) return Promise.resolve({ error: 'no page' });
    const token = crypto.randomBytes(12).toString('hex');
    return new Promise((res) => {
      const done = (r) => { clearTimeout(late); this.shots.delete(token); res(r); }, late = setTimeout(() => done({ error: 'no answer' }), 15000);
      this.shots.set(token, { want: { screen, look }, done });
      [...this.pages].at(-1).write(`event: phone\ndata: ${JSON.stringify({ token })}\n\n`);
    });
  }
  pageRoutes(api, guard) {
    const wrap = (fn) => (req, res, next) => { try { fn(req, res); } catch (e) { next(e); } };
    api.get('/ai', guard, wrap((req, res) => res.json({ keys: this.keys.shown(), history: this.history.shown(80) })));
    api.post('/ai/keys', guard, wrap((req, res) => res.json(this.keys.make(req.body || {}))));
    api.post('/ai/keys/:id', guard, wrap((req, res) => { this.keys.change(req.params.id, req.body || {}); res.json({ ok: true }); }));
    api.delete('/ai/keys/:id', guard, wrap((req, res) => { this.keys.remove(req.params.id); res.json({ ok: true }); }));
    api.post('/ai/undo', guard, wrap((req, res) => { const { entry, ...r } = this.history.undo((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number), 'You', req.body?.force === true); res.json(r); }));
    api.post('/phone-picture', guard, (req, res, next) => { this.phonePicture(String(req.body?.screen || ''), req.body?.look || {}).then((r) => res.json(r), next); });
    api.get('/ai/phone/:token', guard, wrap((req, res) => { const s = this.shots.get(req.params.token); if (!s) { res.status(404).json({ error: 'It isn’t waited for any more.' }); return; } res.json(s.want); }));
    api.post('/ai/phone/:token', guard, wrap((req, res) => { this.shots.get(req.params.token)?.done(typeof req.body?.png === 'string' && req.body.png.startsWith('data:image/png;base64,') ? { png: req.body.png } : { error: String(req.body?.error || 'no picture') }); res.json({ ok: true }); }));
    api.get('/ai/events', guard, (req, res) => {
      res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }); res.flushHeaders();
      res.write(': here\n\n');
      this.pages.add(res);
      const beat = setInterval(() => res.write(': still here\n\n'), 25000);
      req.on('close', () => { clearInterval(beat); this.pages.delete(res); });
    });
  }
  /** Gives a file the tools made an address to download it from, for half an hour. */
  offer(file, name) { const token = crypto.randomBytes(18).toString('hex'); this.links.set(token, { until: Date.now() + 30 * 60000, file, name }); return `/mcp/file/${token}`; }
}
