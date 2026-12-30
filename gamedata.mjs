/**
 * What the game server has of its own that isn't in the assets, read from its admin port (Editor.ServerUrl): monsters' and
 * reactors' drops, NPCs' shops, and scripts. The server knows the editor by a key the editor leaves in the customs folder
 * they share (customs/server/editor-key; Voyage-Client never hands it out). Nothing is written there but that key.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const KEY_FILE = 'server/editor-key', WAIT = 5000;
/** The kinds of script the game server has: the folders of its scripts folder. */
export const SCRIPT_KINDS = ['npc', 'quest', 'event', 'portal', 'reactor', 'item', 'map/onUserEnter', 'map/onFirstUserEnter'];

function keyOf(customs) {
  const file = path.join(customs, KEY_FILE);
  try { const k = fs.readFileSync(file, 'utf8').trim(); if (k.length >= 32) return k; } catch { /* none yet */ }
  const key = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${key}\n`);
  return key;
}

const fault = (message, status) => Object.assign(new Error(message), { status });
/** One of the server's lists: `what` (mob-drops, item-droppers, reactor-drops, shop, item-shops, scripts, script), its query. */
export async function gameData(store, what, query = {}) {
  const key = keyOf(store.customs), q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== null));
  let old = false;
  for (const base of store.serverUrls || []) {
    let r;
    try { r = await fetch(`${base.replace(/\/$/, '')}/api/gamedata/${what}?${q}`, { headers: { 'X-Voyage-Editor-Key': key }, signal: AbortSignal.timeout(WAIT) }); } catch { continue; }
    const body = await r.json().catch(() => ({}));
    if (r.ok) return body;
    if (r.status === 401) { old = true; continue; }   // (an older server, or one with another customs folder)
    throw fault(body.error || `the game server answered ${r.status}`, r.status === 404 || r.status === 400 ? r.status : 502);
  }
  throw fault(old ? 'The game server doesn’t know this editor: it is an older one, or it has another customs folder.'
    : 'The game server can’t be reached: is it running, with its admin page on? Editor.ServerUrl in conf/editor.conf says where it is.', 503);
}

export function gameDataRoutes(api, store) {
  const give = (what, pick) => (req, res) => { gameData(store, what, pick(req)).then((d) => res.json(d), (e) => res.status(e.status || 500).json({ error: e.message })); };
  const id = (req) => ({ id: Math.trunc(Number(req.params.id)) || 0 });
  api.get('/gamedata/mob-drops/:id', give('mob-drops', id));
  api.get('/gamedata/item-droppers/:id', give('item-droppers', id));
  api.get('/gamedata/reactor-drops/:id', give('reactor-drops', id));
  api.get('/gamedata/shop/:id', give('shop', id));
  api.get('/gamedata/item-shops/:id', give('item-shops', id));
  api.get('/gamedata/scripts', give('scripts', (req) => ({ kind: req.query.kind, q: req.query.q })));
  api.get('/gamedata/script', give('script', (req) => ({ kind: req.query.kind, name: req.query.name })));
}
