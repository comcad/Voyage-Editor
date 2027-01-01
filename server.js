/**
 * Voyage-Editor's web server: the editor page (built from src/editor on start), the assets for it to draw with (the
 * customs folder first, then the assets' own), and the editor's own routes (store.mjs). What you publish is written
 * into the assets' customs folder, where Voyage-Client and Voyage-Server read it.
 */
import express from 'express';
import compression from 'compression';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { ConfigMgr, ConfigException, confDir } from './configmgr.mjs';
import { EditorConfigs } from './editorconfigs.mjs';
import { CustomStore, serveCustom, customRoutes, OWN } from './store.mjs';
import { Ai } from './ai/server.mjs';
import { build, BUNDLE, WORKER, AI_WORKER } from './build.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SESSION_MS = 12 * 60 * 60 * 1000, LOCK_MS = 60000, TRIES = 5;

try {
  ConfigMgr.load(confDir(process.argv.slice(2)));
} catch (e) {
  if (!(e instanceof ConfigException)) throw e;
  console.error(`Can't start: ${e.message}`);
  process.exit(1);
}
if (ConfigMgr.created) console.log(`Created ${ConfigMgr.files[0]} from ${ConfigMgr.DIST_FILE}`);
for (const f of ConfigMgr.files) console.log(`Loaded config file ${f}`);

const { HOST, PORT, PASSWORD, ASSETS_DIR, DATA_DIR, CLIENT_URL, GAME_URL, SERVER_URLS } = EditorConfigs;
if (!fs.existsSync(path.join(ASSETS_DIR, 'Map'))) {
  console.error(`Can't start: ${ASSETS_DIR} is not an assets folder (it has no Map). Set Editor.AssetsDir in conf/editor.conf to the folder the Voyage extractor made.`);
  process.exit(1);
}
const BUILD_ID = await build();
const store = new CustomStore(ASSETS_DIR, DATA_DIR);
store.clientUrl = CLIENT_URL;
store.serverUrls = SERVER_URLS;
try { store.mirror(); } catch (e) { console.error(`The customs folder could not be brought up to date (${e.message})`); }

// what AI apps connect to (/mcp), and the tools they get
const ai = new Ai({ store, dataDir: DATA_DIR, worker: AI_WORKER });

const local = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const cookieOf = (req) => /(?:^|;\s*)voyage_editor=([0-9a-f]{64})/.exec(req.headers.cookie || '')?.[1];
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest(), nameOf = (id) => digest(`${PASSWORD}\n${id}`).toString('hex');
// Who is signed in, kept over a restart: only a digest of each sign-in with the password, so that the file lets nobody
// in, and a new password signs everybody out.
const SESSIONS = path.join(DATA_DIR, 'sessions.json'), sessions = new Map(), fails = new Map();
try { for (const [k, until] of Object.entries(JSON.parse(fs.readFileSync(SESSIONS, 'utf8')))) if (until > Date.now()) sessions.set(k, until); } catch { /* none yet */ }
const keepSessions = () => { try { fs.writeFileSync(SESSIONS, JSON.stringify(Object.fromEntries(sessions)), { mode: 0o600 }); } catch (e) { console.error(`Who is signed in could not be kept (${e.message})`); } };
const signedIn = (req) => { if (ai.isTool(req)) return true; if (!PASSWORD) return local(req); const id = cookieOf(req); return !!id && (sessions.get(nameOf(id)) || 0) > Date.now(); };

const app = express();
app.disable('x-powered-by');
// text (the page, lists, asset files) goes out packed, to whoever isn't on this machine; what is told as it happens never waits for it
app.use(compression({ level: 4, filter: (req, res) => !local(req) && !/event-stream/.test(String(res.getHeader('Content-Type') || '')) && compression.filter(req, res) }));
/** Where the game's page is, the one thing the editor shows in a frame (the UI tab): Editor.GameUrl, or port 3000 of the host asked for. */
const gameOrigin = (req) => { if (GAME_URL) return new URL(GAME_URL).origin; const host = /^(\[[0-9a-f:]+\]|[\w.-]+)(:\d+)?$/i.exec(req.headers.host || '')?.[1]; return host ? `http://${host}:3000 https://${host}:3000` : "'none'"; };
app.use((req, res, next) => {
  res.set({
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; frame-ancestors 'none'; frame-src " + gameOrigin(req),
  });
  // without a password only the machine itself gets anything at all
  if (!PASSWORD && !local(req)) { res.status(403).type('text').send('The editor has no password set (Editor.Password), so it only answers the machine it runs on.\n'); return; }
  next();
});
// anything that changes something must come from the page itself: a header no other site's form can send
const guard = (req, res, next) => {
  if (!signedIn(req)) { res.status(401).json({ error: 'sign in' }); return; }
  if (req.method !== 'GET' && req.get('X-Voyage-Admin') !== '1') { res.status(403).json({ error: 'not from the editor page' }); return; }
  next();
};
const api = express.Router();
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
api.use(ai.watch());
api.use(['/c/locale', '/locale'], guard, express.json({ limit: '64mb' }));   // (a whole language is large)
api.use(express.json({ limit: '8mb' }));
api.get('/session', (req, res) => res.json({ in: signedIn(req), password: !!PASSWORD, game: GAME_URL }));
api.post('/login', (req, res) => {
  if (!PASSWORD) { res.json({ in: signedIn(req) }); return; }
  const ip = req.socket.remoteAddress || '', f = fails.get(ip);
  if (f && f.n >= TRIES && Date.now() - f.at < LOCK_MS) { res.status(429).json({ error: 'Too many tries. Wait a minute.' }); return; }
  if (req.get('X-Voyage-Admin') !== '1' || !crypto.timingSafeEqual(digest(req.body?.password ?? ''), digest(PASSWORD))) {
    fails.set(ip, { n: (f && Date.now() - f.at < LOCK_MS ? f.n : 0) + 1, at: Date.now() });
    console.warn(`a wrong password from ${ip.replace(/^::ffff:/, '')}`);
    res.status(401).json({ error: 'Wrong password.' });
    return;
  }
  fails.delete(ip);
  const id = crypto.randomBytes(32).toString('hex');
  sessions.set(nameOf(id), Date.now() + SESSION_MS);
  for (const [k, until] of sessions) if (until < Date.now()) sessions.delete(k);
  keepSessions();
  res.set('Set-Cookie', `voyage_editor=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`);
  console.log(`signed in from ${ip.replace(/^::ffff:/, '')}`);
  res.json({ in: true });
});
api.post('/logout', (req, res) => {
  if (cookieOf(req)) { sessions.delete(nameOf(cookieOf(req))); keepSessions(); }
  res.set('Set-Cookie', 'voyage_editor=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0').json({ in: false });
});
api.get('/info', guard, (req, res) => res.json({ build: BUILD_ID, assets: ASSETS_DIR, customs: store.customs, data: DATA_DIR }));
customRoutes(api, guard, store);
ai.pageRoutes(api, guard);
api.use((req, res) => res.status(404).json({ error: 'no such thing' }));
api.use((err, req, res, next) => { res.status(err.status || 500).json({ error: err.expose || err.status ? err.message : 'It went wrong on the server (see its console).' }); if (!err.status) console.error(err); });
app.use('/api', api);
ai.routes(app);
await ai.listen(app);

// what the drawing code asks for its settings: no sheets here, every file as it is
app.get('/config.json', (req, res) => res.set('Cache-Control', 'no-store').json({ sheets: false }));
// the page itself (it shows the sign-in until signed in: nothing in it is secret)
app.get(['/', '/index.html'], (req, res) => {
  let html;
  try { html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'); } catch { res.status(404).end(); return; }
  const v = encodeURIComponent(BUILD_ID);
  res.set('Cache-Control', 'no-store').type('html').send(html.replace('src="/Editor.js"', `src="/Editor.js?v=${v}"`).replace('href="/editor.css"', `href="/editor.css?v=${v}"`));
});
app.get('/Editor.js', (req, res) => res.set('Cache-Control', req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache').sendFile(BUNDLE));
// the game's windows as the UI tab shows them: which picture goes where (made by drawing each and writing it down)
app.get('/LookWorker.js', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(WORKER));
app.get('/ui-mobile.json', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(ROOT, 'public', 'ui-mobile.json')));
app.get('/ui-screens.json', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(ROOT, 'public', 'ui-screens.json')));
app.get('/editor.css', (req, res) => res.set('Cache-Control', req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache').sendFile(path.join(ROOT, 'public', 'editor.css')));
// the assets, to draw with: a signed-in page only. Pictures brought in and what is published first, then the customs
// folder, then the assets' own; each asked again rather than kept, since they change here.
const assetGuard = (req, res, next) => (signedIn(req) ? next() : res.status(401).end());
serveCustom(app, store, assetGuard);
app.use('/assets', assetGuard, express.static(store.customs, { maxAge: 0, dotfiles: 'allow' }));
app.use('/assets', assetGuard, express.static(OWN, { maxAge: 0 }));
app.use('/assets', assetGuard, express.static(ASSETS_DIR, { maxAge: 0, fallthrough: false, dotfiles: 'allow' }), (err, req, res, next) => {
  if (err.status !== 404) { next(err); return; }
  res.status(404).end();
});

const server = http.createServer(app);
server.on('error', (e) => { console.error(`Can't listen on ${HOST}:${PORT} (${e.message})`); process.exit(1); });
server.keepAliveTimeout = 10 * 60 * 1000;   // (the AI tools draw for longer than the 5 s of before between two requests: the second went into a connection that was gone)
server.listen(PORT, HOST, () => {
  console.log(`Voyage editor on http://${HOST}:${PORT} (${PASSWORD ? 'sign in with Editor.Password' : 'no password set: this machine only'})`);
  console.log(`Assets: ${ASSETS_DIR}; publishing to ${store.customs}; drafts in ${DATA_DIR}`);
});
