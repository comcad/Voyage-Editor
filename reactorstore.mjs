/**
 * Reactors of your own (src/editor/reactordata.js) and the sounds of monsters and reactors (src/editor/sounddata.js):
 * finding them, and what publishing makes of them. The rest of what is kept, and how, is in store.mjs.
 *
 * A published reactor is its file (Reactor/<number>.img), as a monster is. What it does, when it has that of its own, is
 * for the game server only: its drops in server/reactor-drops.json, and a script that gives them and does the rest,
 * scripts/reactor/<number>.js. One you wrote there by hand stays, and is what the reactor does. Sounds of your own go
 * into the game's files of sounds (Sound/Mob.img, Sound/Reactor.img), whole, with yours in them.
 */
import fs from 'fs';
import path from 'path';
import { REACTOR_DROPS, NOTHING, cleanDoes, fieldSounds, movesOf, reactorScript, statesOf } from './src/editor/reactordata.js';
import { cleanSounds, gameSounds, hasSounds, isSound, soundFiles, soundNode } from './src/editor/sounddata.js';

const isPic = (v) => typeof v?._canvas === 'string';
export const scriptFile = (id) => `scripts/reactor/${id}.js`;

export function addReactors(CustomStore, { readJson, bad }) {
  Object.assign(CustomStore.prototype, {
    /** What is kept of a record for these: what a reactor does, and what a monster or a reactor sounds like. */
    extrasOf(k, rec) { return { does: k === 'reactor' ? cleanDoes(rec?.does) : undefined, sounds: hasSounds(k) ? cleanSounds(k, rec?.sounds) : undefined }; },
    /** What a reactor of the game's is called there. */
    gameReactorName(id) { return this.reactorRows().get(Number(id))?.name || ''; },
    /** The game's reactors, read once: number -> { id, name, code, pic, link, moves, states }. */
    reactorRows() {
      if (this.reactorList) return this.reactorList;
      const list = new Map();
      for (const name of this.sets('Reactor')) {
        const rel = `Reactor/${name}.img`, t = /^\d{7}$/.test(name) && !this.written().has(`${rel}.json`) ? this.baseJson(rel) : null;
        if (t) list.set(Number(name), { ...this.reactorRow(Number(name), t), name: String(t.info?.info || ''), code: String(t.action || '') });
      }
      return (this.reactorList = list);
    },
    /** One, in short: its picture and what moves it on (from the one whose states it uses). */
    reactorRow(id, tree) {
      const link = Number(tree.info?.link) || 0, t = link ? readJson(this.draftFile('reactor', link))?.tree || this.baseJson(`Reactor/${String(link).padStart(7, '0')}.img`) || tree : tree;
      let pic = null;
      for (const s of statesOf(t)) { pic = Object.entries(t[s]).find(([k, v]) => /^\d+$/.test(k) && isPic(v))?.[1]?._canvas || null; if (pic) break; }
      return { id, link, pic, states: statesOf(t).length, moves: [...new Set(statesOf(t).flatMap((s) => movesOf(t[s]).map((m) => m.way || String(m.node.type))))] };
    },
    /** Every reactor there is, yours first: [{ id, name, pic, moves, states, draft, live, own, back }]. */
    reactors() {
      const own = this.own('reactor'), out = [];
      for (const [id, o] of [...own].sort(([a], [b]) => a - b)) { const rec = this.mine('reactor', id); if (rec?.tree) out.push({ ...this.reactorRow(id, rec.tree), name: rec.words?.name || '', draft: !!o.draft, live: !!o.live, own: true, back: cleanDoes(rec.does)?.back }); }
      return [...out, ...[...this.reactorRows().values()].filter((r) => !own.has(r.id))];
    },
    /** The sounds the game has for one: { name: where it comes from }. */
    soundsOfGame(k, id) { if (!hasSounds(k)) throw bad('Only monsters and reactors have sounds of their own.', 404); return gameSounds(k, id, (rel) => this.bigJson(rel)); },
    /** Where a sound's file is, and how long it is: { file, ms }. */
    soundOf(ref) {
      const n = isSound(ref) && ref ? soundNode(ref, (rel) => this.bigJson(rel), this.tracks()) : null;
      if (!n) throw bad(`There is no sound ${ref}.`, 404);
      return { file: `/assets/Sound/${n._sound}`, ms: n._ms || 0 };
    },
    /** The files of the assets these make, as trees. things: [{ k, id, sounds, does }]. */
    extraTrees(things) {
      const base = (rel) => this.bigJson(rel), tracks = this.tracks();
      return new Map([...soundFiles(things, base, tracks), ...fieldSounds(things.filter((t) => t.k === 'reactor' && t.does), base, tracks)]);
    },
    /** What the game server does for a published reactor: its own (null), or what the editor's say; one of yours that says nothing does nothing. */
    doesOf(id, rec) { return cleanDoes(rec?.does) || (fs.existsSync(path.join(this.assets, `Reactor/${String(id).padStart(7, '0')}.img.json`)) ? null : NOTHING()); },
    /** Whether a script written by hand says what a reactor does. */
    ownScript(id) { return fs.existsSync(path.join(this.customs, scriptFile(id))) && !this.written().has(scriptFile(id)); },
    /** What only the game server reads, put into `want` (file -> text). */
    reactorWants(want, things) {
      const drops = {};
      for (const t of things) {
        const does = t.k === 'reactor' ? this.doesOf(t.id, readJson(t.file)) : null;
        if (!does) continue;
        drops[t.id] = Object.fromEntries(does.drops.map((d, i) => [String(i), d]));
        if (!this.ownScript(t.id)) want.set(scriptFile(t.id), reactorScript(t.id, does));
      }
      if (Object.keys(drops).length) want.set(REACTOR_DROPS, JSON.stringify(drops));
    },
  });
}

export function reactorRoutes(api, guard, store) {
  const wrap = (fn) => (req, res, next) => { try { res.json(fn(req)); } catch (e) { next(e); } }, num = (v) => (/^\d{1,9}$/.test(v) ? Number(v) : -1);
  api.get('/reactors', guard, wrap(() => store.reactors()));
  api.get('/reactors/:id/script', guard, wrap((req) => ({ own: store.ownScript(num(req.params.id)) })));
  api.get('/sounds/:kind/:id', guard, wrap((req) => store.soundsOfGame(req.params.kind, num(req.params.id))));
  api.get('/sound', guard, wrap((req) => store.soundOf(String(req.query.of || ''))));
}
