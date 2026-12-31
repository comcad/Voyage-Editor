/**
 * The tools for AI apps, on a thread of their own (ai/server.mjs starts it): each does its work through the editor's own
 * routes, as the page does, one call after another. build.mjs makes public/AiWorker.mjs of it.
 */
import { running } from './shim.mjs';
import { parentPort } from 'worker_threads';
import { config } from '../src/config.js';
import { Answer, Wrong, read } from './kit.mjs';
import { fresh } from './draw.mjs';
import { forget, settle } from './pics.mjs';
import general from './tools/general.mjs';
import people from './tools/people.mjs';
import maps from './tools/maps.mjs';
import art from './tools/art.mjs';
import gear from './tools/gear.mjs';
import reactors from './tools/reactors.mjs';
import mobskills from './tools/mobskills.mjs';
import gameserver from './tools/gameserver.mjs';
import skills from './tools/skills.mjs';
import ui from './tools/ui.mjs';
import shop from './tools/shop.mjs';
import pets from './tools/pets.mjs';
import player from './tools/player.mjs';
import locale from './tools/locale.mjs';

config.sheets = false;   // (the editor's server sends every file as it is)
const ALL = [...general, ...people, ...maps, ...gear, ...mobskills, ...gameserver, ...reactors, ...pets, ...player, ...locale, ...skills, ...ui, ...shop, ...art], TOOLS = new Map(ALL.map((t) => [t.name, t]));
const PRIVATE = new Set(['plain', 'nulls', 'short']);
/**
 * A schema as it is told: without what only read() looks at, and what many tools take (a picture, an animation, other
 * colours) in short, all of it only where `full`: apps give every tool's to their AI each time.
 */
function told(s, full) {
  if (Array.isArray(s)) return s.map((x) => told(x, full));
  if (!s || typeof s !== 'object') return s;
  if (s.short && !full) return { type: 'object', description: s.short, additionalProperties: true };
  if (s.short) full = false;   // (what is in it in short again)
  return Object.fromEntries(Object.entries(s).filter(([k, v]) => v !== undefined && !PRIVATE.has(k)).map(([k, v]) => [k, k === 'properties' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, told(x, full)])) : told(v, full)]));
}
const list = () => ALL.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: told(t.input, t.name === 'make_picture'), annotations: { title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: !!t.destructive, idempotentHint: !!(t.readOnly || t.idempotent), openWorldHint: false }, ...(t.needs ? { needs: t.needs } : {}) }));

async function call({ id, tool, args, may, base }) {
  const t = TOOLS.get(tool), a = new Answer(may, base);
  running.id = id; fresh(); forget();
  try { await t.run(read(t.input, args, ''), a); await settle(); }
  catch (e) {
    if (!(e instanceof Wrong) && !e.status) console.error(`${tool} went wrong:`, e);
    // (the editor puts back what it had changed by then)
    return { says: '', content: [{ type: 'text', text: e instanceof Wrong || e.status ? e.message : `It went wrong: ${e.message}` }], isError: true };
  }
  return { says: a.says, content: a.content(), ...(a.offer ? { offer: a.offer } : {}), ...(a.preview ? { preview: true } : {}) };
}
let line = Promise.resolve();
parentPort.on('message', (m) => {
  if (m.what === 'tools') { parentPort.postMessage({ id: m.id, result: list() }); return; }
  line = line.then(() => call(m)).then((result) => parentPort.postMessage({ id: m.id, result }), (e) => parentPort.postMessage({ id: m.id, error: e.message }));
});
