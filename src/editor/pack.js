/**
 * Zips: something of yours with everything of yours it needs, to keep or to pass on.
 *
 *   voyage.json                  what is in it: the thing exported (main), what a pack is called (pack: { name, about }), and it and every other thing of yours it leads
 *                                to (things: a map's NPCs, monsters and the maps its portals lead to, an NPC's quests and
 *                                what it sells, what a monster drops, a quest's items, a class's questlines and skills...), each with its names, its tree,
 *                                its dialogue, its drops and its shop; the folders its pictures are in
 *   pictures/<folder>/<name>.png the pictures of yours they use (<folder>: maps, npcs, mobs, equips, items, pets, hairs, faces, skins, jobs or skills)
 *                                too, unless left out, those they aren't drawn with now but are kept with (extras)
 *   music/<name>.mp3             the music of yours its maps play
 *   files/...                    sets of art (and, in older zips, reactors) made by hand in the customs folder, as they are there
 *
 *   scripts/<path>.js            the game server's scripts written by hand (customs/scripts) that they run
 *
 * What the game itself has stays out: whoever imports it has that too. A script runs on the game server of whoever
 * imports it, so the Import tab shows each one and says so before it is brought in.
 *
 * Importing (import.js shows it): readPack() reads a zip (also the older map.json and thing.json ones), plan() says which
 * number each thing gets here (each says where it was made, its origin, so one brought in before is updated), missing() what they name that is neither in the zip nor here, and bringIn() saves them
 * as your drafts, pointing at each other where they are now.
 */
import { api, sendPicture, sendLookPictures, sendFile, lookPictures } from './api.js';
import { pictureUrl, download } from './ui.js';
import { musicUrl, musicList, importTrack } from './music.js';
import { makeZip, readZip } from './zip.js';
import { refs, renumber, canvases, isObj, DIR_OF } from './refs.js';
import { cleanWords, cleanDrops, cleanShop } from './clean.js';
import { cleanSounds } from './sounddata.js';
import { cleanDoes } from './reactordata.js';
import { cleanEntry, entryProblem } from './shop.js';
import { emoteOf } from './emotes.js';
import { GAME_HITS, HITS, isHits } from './hits.js';
import { COUPONS, EXPRESSIONS, GAME_SKINS, HAIR_OWN, SKIN_OWN, isCoupon, isExpression, isOwn, isStyle, joinedSalon, ownNumbers, coloursOf, eachPicture, styleFile, styleOf } from './player.js';
import { canBeTool, clothesNumbers, isClothes, isTool, toolNumbers } from './petwear.js';
import { cleanPet, PET_MIN, PET_MAX, PET_OWN } from './pets.js';
import { MADE_PIC } from './uilook.js';
import { MOST_SKILLS, isMadeJob, kindOf, classOf, classNumbers } from './made.js';
import { OWN_PAGES, isOwnPage, isPageId } from './worldmaps.js';
import { isOwnSkill, isSkillId, ownSkillNumbers } from './mobskills.js';
import { isThrowable, throwableNumbers, thrownKind } from './throwables.js';
import { SCRIPT_PATH, scriptsOf, scriptLeads, movedPath, movedScript, namedScripts, renamedIn } from './scripts.js';

const FORMAT = 'voyage-pack', VERSION = 1, OWN_MUSIC = 'BgmCustom/', MOST = 300 * 1024 * 1024;
const NAME = '[A-Za-z0-9][A-Za-z0-9_-]{0,39}', PIC_KEY = new RegExp(`^(maps|npcs|equips|items|pets|mobs|mobskills|reactors|jobs|skills|ui|hairs|faces|skins)/(${NAME})$`);
export const KIND_NAMES = { map: 'Map', worldmap: 'World map page', npc: 'NPC', mob: 'Monster', mobskill: 'Monster skill', item: 'Item', equip: 'Equip', pet: 'Pet', quest: 'Quest', job: 'Class', skill: 'Skill', gjob: 'Game job', gskill: 'Game skill', ui: 'UI look', login: 'Login screen', cash: 'Shop entry', hair: 'Hair', face: 'Face', skin: 'Skin colour', salon: 'Beauty parlour', emote: 'Expression of the game', hits: 'Hit numbers of the game', locale: 'Language', reactor: 'Reactor', obj: 'Object set', tile: 'Tile set', back: 'Background set', picture: 'Picture', bgm: 'Music' };
const RANGE = { map: [0, 999999999], worldmap: [1, 1999], npc: [1, 9999999], mob: [100000, 9999999], reactor: [1, 9999999], mobskill: [100001, 200255], item: [2000000, 5999999], equip: [1000000, 1999999], pet: [PET_MIN, PET_MAX], quest: [1, 32767], job: [4100, 9500], skill: [1, MOST_SKILLS], gjob: [0, 2112], gskill: [1, 99999999], ui: [1, 999], login: [1, 999], cash: [10000000, 89999999], hair: [30000, HAIR_OWN[1]], face: [20000, 29999], skin: [0, SKIN_OWN[1]], salon: [1, 9999999], emote: [1, 100], hits: [1, 1], locale: [1, 999] };
const FIXED = new Set(['gjob', 'gskill', 'emote', 'hits']);   // the game's own, changed: they are what their number says
const FAMILY = { map: 'Map', worldmap: 'Map', npc: 'Npc', mob: 'Mob', reactor: 'Reactor', mobskill: 'Skill', item: 'Item', equip: 'Character', pet: 'Item', quest: 'Quest', job: 'Skill', skill: 'Skill', gjob: 'Skill', gskill: 'Skill', ui: 'UI', login: 'UI', hair: 'Character', face: 'Character', skin: 'Character' };
const PIC_DIRS = Object.entries(DIR_OF).filter(([k]) => k !== 'login' && k !== 'worldmap');   // (a login screen's pictures are the UI's)
const KIND_OF_DIR = Object.fromEntries(PIC_DIRS.map(([k, d]) => [d, k]));
const ART_DIR = { reactor: 'Reactor', obj: 'Map/Obj', tile: 'Map/Tile', back: 'Map/Back' };
export const isThing = (kind) => kind in RANGE;
const inRange = (kind, id) => Number.isInteger(id) && id >= RANGE[kind][0] && id <= RANGE[kind][1] && (kind !== 'job' || (isMadeJob(id) && id % 100 === 0)) && (kind !== 'mobskill' || isSkillId(id)) && (kind !== 'worldmap' || isPageId(id)) && (!isStyle(kind) || isOwn(kind, id) || (kind === 'skin' ? Object.hasOwn(GAME_SKINS, id) : styleOf(kind, id).id === id));   // (a style: one of yours, or one of the game's changed)
/** Whether a thing can have number `n` here: an equip's says what it is, a class's what it fights as. */
/** What the Player tab makes: each goes in a zip by itself, and what it has to do with the others there is only offered. */
const onPlayerTab = (kind, id) => isStyle(kind) || ['salon', 'emote', 'hits'].includes(kind) || (kind === 'item' && (isCoupon(id) || isExpression(id) || isHits(id)));
export const canBe = (t, n) => inRange(t.kind, n) && (t.kind !== 'locale' || (t.id === 1) === (n === 1)) && (!isStyle(t.kind) || n === t.id || isOwn(t.kind, n)) && (!FIXED.has(t.kind) || n === t.id) && (t.kind !== 'worldmap' || (isOwnPage(t.id) ? isOwnPage(n) : n === t.id)) && (t.kind !== 'equip' || Math.floor(n / 10000) === Math.floor(t.id / 10000)) && (t.kind !== 'item' || thrownKind(n) === thrownKind(t.id)) && (t.kind !== 'equip' || !isClothes(t.id) || isClothes(n)) && (t.kind !== 'equip' || !isTool(t.id) || (canBeTool(t.id) ? canBeTool(n) : n === t.id)) && (t.kind !== 'job' || kindOf(n) === kindOf(t.id)) && (t.kind !== 'mobskill' || (isOwnSkill(t.id) ? isOwnSkill(n) && Math.floor(n / 1000) === Math.floor(t.id / 1000) : n === t.id)) && (t.kind !== 'item' || (isCoupon(n) === isCoupon(t.id) && isExpression(n) === isExpression(t.id) && isHits(n) === isHits(t.id)));   // (a coupon, an expression and hit numbers are what their number says)

const urlOfPic = (key) => { const [dir, name] = key.split('/'); return pictureUrl(KIND_OF_DIR[dir], name); };
const bytesOf = async (url) => { const r = await fetch(url, { cache: 'no-store' }); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; };
const sameBytes = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const fileWord = (s) => String(s || '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 40);
const text = (bytes) => new TextDecoder().decode(bytes), utf8 = (s) => new TextEncoder().encode(s);
/** name, then name_2, name_3 ... (40 characters at most). */
const nameNo = (name, i) => (i < 2 ? name : `${name.slice(0, 39 - String(i).length)}_${i}`);
export const nameOf = (t) => (t.kind === 'map' ? [t.words?.streetName, t.words?.mapName].filter(Boolean).join(' : ') : t.kind === 'quest' ? t.tree?.QuestInfo?.name : t.kind === 'cash' || t.kind === 'salon' ? t.called : t.kind === 'emote' ? emoteOf('emote', t.id)?.name : t.kind === 'hits' ? GAME_HITS.name : t.words?.name) || '';
/** A few at a time, in order. */
async function each(list, fn, at = 6) { let i = 0; await Promise.all(Array.from({ length: at }, async () => { while (i < list.length) await fn(list[i++]); })); }

/** What is here of things by their keys (store.mjs here()), each asked for once. */
export function asker() {
  const known = new Map();
  return async (keys) => {
    const ask = [...new Set(keys)].filter((k) => !known.has(k));
    for (let i = 0; i < ask.length; i += 5000) for (const [k, v] of Object.entries(await api('/here', { method: 'POST', body: { keys: ask.slice(i, i + 5000) } }))) known.set(k, v);
    return known;
  };
}
// ---------------------------------------------------------------- exporting
/**
 * Everything of yours a thing (and `more`, others by [kind, id], exported with it) needs, itself first. `skip`: things to leave out, by key. Resolves { main, things (key ->
 * record, with game: whether it is the game's own, changed), pictures (key -> { url, folder, label }), extras (the same,
 * with by: whose they are, for those nothing is drawn with now), music (key ->
 * { name, url }), files ([{ kind, id, files }]), scripts (written by hand: path -> { js, by }), left (scripts it runs that
 * are left out), offers (key -> { kind, id, words, called }: styles and coupons that what was asked for from the Player
 * tab gives, which only go in when their keys are in `want`), missing ([{ key, by }]) }. `trees`: entries of the Cash Shop as a draft of it has them, by SN,
 * rather than as they are now.
 */
/**
 * A hair or a face as another editor can have it: a colour that is an imported one's as it came is only a number here, and
 * that editor hasn't what was imported. It gets its pictures instead (t.tree is changed in place).
 */
async function wholeStyle(t) {
  if (t.kind !== 'hair' && t.kind !== 'face') return;
  const came = new Map(), own = t.tree?.own, base = Number(own?.base) || 0;
  for (const [c, set] of coloursOf(t.tree)) {
    const n = Number(set.game), { id } = styleOf(t.kind, n || 0);
    if (!n || c === base || set.paint) continue;
    if (!came.has(id)) came.set(id, await api(`/c/${t.kind}/${id}/state`).then((s) => !!s.pack, () => false));
    if (!came.get(id)) continue;
    const its = await fetch(`/assets/${styleFile(t.kind, n)}.json?base=1`).then((r) => (r.ok ? r.json() : null), () => null);
    if (!its) continue;
    set.pics = isObj(set.pics) ? set.pics : {};
    eachPicture(its, (node, at) => { if (!Object.hasOwn(set.pics, at)) set.pics[at] = structuredClone(node); });
    set.game = 0;
  }
}
export function gatherer(main, more = [], trees = null) {
  const here = asker(), kept = new Map(), npcQuests = new Map(), read = new Map();
  let pics = null, numbers = null, origin = null, skills = null;
  const recordOf = async (kind, id, h) => {
    const key = `${kind}:${id}`;
    if (!kept.has(key)) {
      const mine = id === main.id && kind === main.kind, r = mine ? main : kind === 'cash' && trees?.has(id) ? { tree: trees.get(id), called: trees.called?.(id) } : await api(`/c/${kind}/${id}`);
      if (mine) origin ??= main.origin || (await api(`/c/${kind}/${id}/state`)).origin;
      const t = structuredClone({ kind, id, words: r.words || {}, folder: r.folder, tree: r.tree, layout: r.layout || null, dialogue: r.dialogue || null, drops: Array.isArray(r.drops) ? r.drops : null, shop: isObj(r.shop) ? r.shop : null, pet: isObj(r.pet) ? r.pet : undefined, sounds: isObj(r.sounds) ? r.sounds : undefined, does: isObj(r.does) ? r.does : undefined, called: r.called });
      await wholeStyle(t);
      t.game = !!h?.game; t.origin = mine ? origin : r.origin;
      for (const b of Object.values(t.tree.back || {})) if (kind === 'map' && b?.bS === 'custom' && numbers.has(Number(b.no))) b._pic = numbers.get(Number(b.no));
      kept.set(key, t);
    }
    return kept.get(key);
  };
  return async (skip = new Set(), want = new Set()) => {
    if (!pics) {
      pics = new Map();
      for (const [kind, dir] of PIC_DIRS) for (const p of await api(`/pictures/${kind}`)) pics.set(`${dir}/${p.name}`, p);
      numbers = new Map([...pics].filter(([k]) => k.startsWith('maps/')).map(([, p]) => [p.no, p.name]));
    }
    const mainKey = `${main.kind}:${main.id}`, asked = new Set([mainKey, ...more.map(([k, id]) => `${k}:${id}`)]), things = new Map(), pictures = new Map(), music = new Map(), files = new Map(), scripts = new Map(), left = new Set(), missing = new Map(), offers = new Map();
    let next = [[main.kind, main.id], ...more];
    /** The scripts at `paths` written by hand, those they lead to, and what of yours they name. */
    const addScripts = async (paths, by) => {
      const know = await here(paths.map((s) => `script:${s}`));
      for (const s of paths) {
        if (know.get(`script:${s}`)?.here !== 'hand') continue;
        if (scripts.has(s)) { scripts.get(s).by.add(by); continue; }
        if (skip.has(`script:${s}`)) { left.add(s); continue; }
        if (!read.has(s)) { const b = await bytesOf(`/assets/scripts/${s}.js`); read.set(s, b ? text(b) : null); }
        const js = read.get(s);
        if (js === null) continue;
        scripts.set(s, { js, by: new Set([by]) });
        const leads = scriptLeads(js), own = await here(leads.keys);
        for (const k of leads.keys) if (['own', 'hand'].includes(own.get(k)?.here) && !skip.has(k) && !things.has(k)) next.push([k.split(':')[0], Number(k.split(':')[1])]);
        await addScripts(leads.scripts, by);
      }
    };
    while (next.length) {
      let know = await here(next.map(([k, id]) => `${k}:${id}`));
      const batch = [];
      for (const [kind, id] of next) {
        const key = `${kind}:${id}`;
        if (things.has(key)) continue;
        const t = await recordOf(kind, id, know.get(key));
        things.set(key, t); batch.push([key, t]);
      }
      next = [];
      for (const [key, t] of batch) {
        // pictures that are files of the customs folder, put there by hand, go as pictures of yours
        const own = canvases(t.tree).filter(({ node }) => !node._canvas.startsWith('_custom/')).map(({ node }) => [node, `file:${FAMILY[t.kind]}/${node._canvas}`]);
        know = await here(own.map(([, f]) => f));
        for (const [node, f] of own) {
          if (know.get(f)?.here !== 'hand' || !DIR_OF[t.kind]) continue;
          const base = fileWord(`${t.id}_${node._canvas.replace(/^.*?\.img\//, '').replace(/\.png$/, '')}`);
          let name = base;
          for (let i = 2; pics.has(`${DIR_OF[t.kind]}/${name}`) && pics.get(`${DIR_OF[t.kind]}/${name}`).file !== f; i++) name = nameNo(base, i);
          pics.set(`${DIR_OF[t.kind]}/${name}`, { name, file: f, url: `/assets/${f.slice(5)}`, folder: '', label: name });
          node._canvas = `_custom/${DIR_OF[t.kind]}/${name}.png`;
        }
        const list = refs(t.kind, t), quests = [];
        // an NPC goes with the quests of yours it gives or takes back
        if (t.kind === 'npc') { if (!npcQuests.has(t.id)) npcQuests.set(t.id, await api(`/npc-quests/${t.id}`)); quests.push(...npcQuests.get(t.id).map((q) => ({ key: `quest:${q.id}`, kind: 'quest', id: q.id, soft: true }))); }
        // a class goes with the skills of yours its jobs have (when it is a skill that is exported, without the rest)
        if (t.kind === 'job' && (main.kind !== 'skill' || asked.has(key))) quests.push(...(skills ??= (await api('/made')).skills).filter((s) => s.jobs.some((j) => isMadeJob(j) && classOf(j) === t.id)).map((s) => ({ key: `skill:${s.id}`, kind: 'skill', id: s.id, soft: true })));
        // and one of the game's jobs with your changes to its skills, and the skills of yours it has
        if (t.kind === 'gjob' && asked.has(key)) {
          quests.push(...(await api(`/game-jobs/${t.id}/skills`)).filter((s) => s.draft || s.live).map((s) => ({ key: `gskill:${s.id}`, kind: 'gskill', id: s.id, soft: true, set() {} })));
          quests.push(...(skills ??= (await api('/made')).skills).filter((s) => s.jobs.includes(t.id)).map((s) => ({ key: `skill:${s.id}`, kind: 'skill', id: s.id, soft: true, set() {} })));
        }
        const named = [...list, ...quests];
        await addScripts(scriptsOf(t), key);
        know = await here(named.map((r) => r.key));
        for (const r of named) {
          const h = know.get(r.key), gone = () => { if (r.soft) return; const m = missing.get(r.key) || { key: r.key, kind: r.kind, id: r.id, by: new Set() }; m.by.add(key); missing.set(r.key, m); };
          if (r.kind === 'picture') { const p = pics.get(String(r.id)); if (p) pictures.set(String(r.id), p.url ? p : { ...p, url: urlOfPic(r.id) }); else gone(); continue; }
          if (!h?.here) { if (!things.has(r.key)) gone(); continue; }
          if (h.here === 'game') continue;
          if (r.kind === 'bgm') music.set(r.id, { name: fileWord(String(r.id).split('/').pop()) || 'track', url: musicUrl(r.id) });
          else if (ART_DIR[r.kind] && h.files) files.set(r.key, { kind: r.kind, id: r.id, files: h.files });
          else if (isThing(r.kind) && !skip.has(r.key) && !things.has(r.key)) {
            if (asked.has(key) && onPlayerTab(t.kind, t.id) && onPlayerTab(r.kind, r.id) && !want.has(r.key)) offers.set(r.key, await recordOf(r.kind, r.id, h));
            else next.push([r.kind, r.id]);
          }
        }
      }
    }
    // pictures it isn't drawn with now that are kept with it: in the folders its own are in, or called after it
    const extras = new Map(), loose = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const [key, t] of things) {
      const dir = DIR_OF[t.kind];
      if (!dir) continue;
      // (a folder of the Player tab's can have the pictures of many styles: only one called after it is its own)
      const folders = new Set(onPlayerTab(t.kind, t.id) ? [] : refs(t.kind, t).filter((r) => r.kind === 'picture').map((r) => pics.get(String(r.id))?.folder).filter(Boolean)), called = loose(t.kind === 'map' ? t.words?.mapName : t.words?.name);
      if (called) for (const p of pics.values()) if (p.folder && loose(p.folder) === called) folders.add(p.folder);
      for (const [k, p] of pics) if (k.startsWith(`${dir}/`) && !p.url && !pictures.has(k) && !p.name.startsWith(MADE_PIC) && (p.folder ? folders.has(p.folder) : new RegExp(`^${t.id}[-_]`).test(p.name) || (called.length > 3 && loose(p.label || p.name).startsWith(called)))) extras.set(k, { ...p, url: urlOfPic(k), by: [...(extras.get(k)?.by || []), key] });
    }
    for (const k of things.keys()) offers.delete(k);
    return { main: mainKey, things, pictures, extras, music, files, scripts, offers, left: [...left], missing: [...missing.values()] };
  };
}

/** What gatherer() found, as a zip given to the browser to save. Resolves what couldn't be read. */
export async function savePack(g) {
  const out = [], lost = [], things = structuredClone([...g.things.values()]), names = new Map(), folders = {};
  const pics = [...g.pictures, ...(g.extras || [])], looks = new Map((await lookPictures(pics.filter(([k]) => k.startsWith('ui/')).map(([k]) => k.slice(3)))).map(([n, b]) => [`ui/${n}`, b]));   // (a look can have thousands)
  await each(pics, async ([key, p]) => {
    const bytes = looks.get(key) || await bytesOf(p.url);
    if (!bytes) { lost.push(`the picture ${p.label || key}`); return; }
    out.push([`pictures/${key}.png`, bytes]);
    if (p.folder || (p.label && p.label !== p.name)) folders[key] = [p.folder, p.label];
  });
  // (a track of a set made by hand goes as one of yours)
  for (const [bgm, m] of g.music) {
    let name = m.name;
    for (let i = 2; [...names.values()].includes(name); i++) name = nameNo(m.name, i);
    const bytes = await bytesOf(m.url);
    if (bytes) { names.set(bgm, name); out.push([`music/${name}.mp3`, bytes]); } else lost.push(`the music ${bgm}`);
  }
  for (const t of things) renumber(t.kind, t, (k, id) => (k === 'bgm' && names.has(id) ? OWN_MUSIC + names.get(id) : id));
  for (const f of g.files.values()) for (const rel of f.files) { const bytes = await bytesOf(`/assets/${rel}`); if (bytes) out.push([`files/${rel}`, bytes]); else lost.push(rel); }
  for (const [path, s] of g.scripts) out.push([`scripts/${path}.js`, utf8(s.js)]);
  out.sort(([a], [b]) => (a < b ? -1 : 1));
  out.unshift(['voyage.json', utf8(JSON.stringify({ format: FORMAT, version: VERSION, main: g.main, pack: g.pack || undefined, things, folders, extras: Object.fromEntries([...(g.extras || [])].map(([k, p]) => [k, p.by])), files: [...g.files.values()].map(({ kind, id }) => ({ kind, id })), scripts: [...g.scripts.keys(), ...g.left].sort() }, null, 1))]);
  if (out.reduce((n, [, b]) => n + b.length, 0) > MOST) throw new Error('It would be larger than 300 MB, which can’t be imported again. Make two packs of it.');
  const t = things[0], label = fileWord(nameOf(t));
  download(await makeZip(out), g.file || `${t.kind}-${t.id}${label ? `-${label}` : ''}.zip`);
  return lost;
}

// ---------------------------------------------------------------- reading a zip
const plain = (v) => (isObj(v) ? v : null);
/** A thing of a zip, made safe; null when it isn't one. */
function thingOf(t) {
  if (!isObj(t) || !isThing(t.kind) || !inRange(t.kind, t.id) || !isObj(t.tree)) return null;
  if (t.kind === 'cash') return entryProblem(t.tree, t.id) ? null : { key: `cash:${t.id}`, kind: 'cash', id: t.id, words: {}, tree: cleanEntry(t.tree), layout: null, dialogue: null, drops: null, shop: null, called: String(t.called ?? '').slice(0, 100), game: typeof t.game === 'boolean' ? t.game : undefined, origin: typeof t.origin === 'string' ? t.origin : undefined };
  const dialogue = plain(t.dialogue) && Array.isArray(t.dialogue.nodes) && Array.isArray(t.dialogue.wires) ? { ...t.dialogue, nodes: t.dialogue.nodes.filter(isObj), wires: t.dialogue.wires.filter(isObj) } : null;
  return {
    key: `${t.kind}:${t.id}`, kind: t.kind, id: t.id, words: cleanWords(t.kind, t.words), folder: typeof t.folder === 'string' ? t.folder : undefined, tree: t.tree, layout: plain(t.layout),
    dialogue: t.kind === 'npc' ? dialogue : null, drops: t.kind === 'mob' ? cleanDrops(t.drops) : null, shop: t.kind === 'npc' ? cleanShop(t.shop) : null, pet: t.kind === 'pet' ? cleanPet(t.pet) : undefined, sounds: cleanSounds(t.kind, t.sounds) || undefined, does: t.kind === 'reactor' ? cleanDoes(t.does) || undefined : undefined, game: typeof t.game === 'boolean' ? t.game : undefined, origin: typeof t.origin === 'string' ? t.origin : undefined,
    called: t.kind === 'salon' ? String(t.called ?? '').slice(0, 100) : undefined,
  };
}
/** The older zips as the new kind: a map's (map.json) and one other thing's (thing.json). */
function older(name, was, files, base) {
  const things = [], pictures = new Map(), at = (dir, to) => { for (const [n, bytes] of files) { const m = n.startsWith(`${base}${dir}/`) ? new RegExp(`^(${NAME})\\.png$`).exec(n.slice(base.length + dir.length + 1)) : null; if (m) pictures.set(`${to}/${m[1]}`, bytes); } };
  if (name === 'thing.json') {
    if (was?.format !== 'voyage-thing') return null;
    for (const [, d] of PIC_DIRS) at(`pictures/${d}`, d);
    return { things: [was], pictures, main: `${was.kind}:${was.id}` };
  }
  if (was?.format !== 'voyage-map' || !isObj(was.tree)) return null;
  at('pictures', 'maps'); at('npc-pictures', 'npcs'); at('mob-pictures', 'mobs');
  for (const b of Object.values(was.tree.back || {})) if (b?.bS === 'custom' && typeof was.backPictures?.[b.no] === 'string') b._pic = was.backPictures[b.no];
  things.push({ kind: 'map', id: was.id, words: was.words, tree: was.tree });
  for (const n of was.npcs || []) things.push({ ...n, kind: 'npc' });
  for (const m of was.mobDrafts || []) things.push({ ...m, kind: 'mob' });
  // (monsters made by hand went as their files: they come in as monsters of the editor's)
  for (const m of was.mobs || []) {
    const file = (m?.files || []).find((f) => String(f).endsWith('.json'));
    let tree = null;
    try { tree = JSON.parse(text(files.get(`${base}customs/${file}`))); } catch { throw new Error(`monster ${m?.id}’s file isn’t in it`); }
    for (const { node } of canvases(tree)) {
      const bytes = files.get(`${base}customs/Mob/${node._canvas}`);
      if (!bytes) continue;
      const pic = fileWord(`${m.id}_${node._canvas.replace(/^.*?\.img\//, '').replace(/\.png$/, '')}`);
      pictures.set(`mobs/${pic}`, bytes); node._canvas = `_custom/mobs/${pic}.png`;
    }
    things.push({ kind: 'mob', id: m.id, words: { name: m.name }, tree });
  }
  return { things, pictures, main: `map:${was.id}` };
}

/**
 * A zip, read: { main (key), things ([{ key, kind, id, ... }]), pictures (key -> { bytes, folder, label }), music (name
 * -> bytes), files ([{ kind, id, files: [[path, bytes]] }]), scripts (path -> its text, or null when it is only
 * named) }. Throws saying why it can't be.
 */
export async function readPack(file) {
  if (file.size > MOST) throw new Error('it is larger than 300 MB');
  const files = await readZip(file);
  // (zipped again as a folder, everything is a folder down: it is read from there)
  const at = ['voyage.json', 'map.json', 'thing.json'].flatMap((name) => [...files.keys()].filter((n) => n === name || n.endsWith(`/${name}`)).sort((a, b) => a.length - b.length).slice(0, 1).map((n) => [name, n]))[0];
  if (!at) throw new Error('it isn’t a zip made with Export zip');
  const [name, path] = at, base = path.slice(0, -name.length);
  let was;
  try { was = JSON.parse(text(files.get(path))); } catch { throw new Error(`its ${name} can’t be read`); }
  const pack = { main: '', things: [], pictures: new Map(), music: new Map(), files: [], scripts: new Map() };
  let list = [], pics = new Map();
  if (name === 'voyage.json') {
    if (was?.format !== FORMAT || !Array.isArray(was.things)) throw new Error('it isn’t a zip made with Export zip');
    if (was.version > VERSION) throw new Error('it was exported by a newer editor');
    list = was.things; pack.main = String(was.main ?? '');
    if (isObj(was.pack) && was.pack.name) pack.called = { name: String(was.pack.name).slice(0, 60), about: String(was.pack.about ?? '').slice(0, 500) };
    for (const [n, bytes] of files) { const m = n.startsWith(`${base}pictures/`) && n.endsWith('.png') ? n.slice(base.length + 9, -4) : ''; if (PIC_KEY.test(m)) pics.set(m, bytes); }
    for (const s of (Array.isArray(was.scripts) ? was.scripts : []).slice(0, 2000)) if (SCRIPT_PATH.test(s)) pack.scripts.set(s, null);
    for (const [n, bytes] of files) { const m = n.startsWith(`${base}scripts/`) && n.endsWith('.js') ? n.slice(base.length + 8, -3) : ''; if (SCRIPT_PATH.test(m) && bytes.length <= 2 * 1024 * 1024) pack.scripts.set(m, text(bytes)); }
    for (const f of Array.isArray(was.files) ? was.files : []) {
      if (!ART_DIR[f?.kind] || !/^[A-Za-z0-9_-]{1,60}$/.test(String(f.id))) continue;
      const rel = `${ART_DIR[f.kind]}/${f.kind === 'reactor' ? String(f.id).padStart(7, '0') : f.id}.img`;
      const own = [...files].filter(([n]) => n === `${base}files/${rel}.json` || n.startsWith(`${base}files/${rel}/`)).map(([n, b]) => [n.slice(base.length + 6), b]);
      if (own.some(([n]) => n === `${rel}.json`)) pack.files.push({ key: `${f.kind}:${f.id}`, kind: f.kind, id: f.id, rel, files: own });
    }
  } else {
    const o = older(name, was, files, base);
    if (!o) throw new Error('it isn’t a zip made with Export zip');
    list = o.things; pics = o.pictures; pack.main = o.main;
  }
  const folders = plain(was.folders) || {}, seen = new Set();
  for (const [key, bytes] of pics) {
    const f = Object.hasOwn(folders, key) && Array.isArray(folders[key]) ? folders[key] : [], name2 = key.slice(key.indexOf('/') + 1);
    pack.pictures.set(key, { bytes, folder: typeof f[0] === 'string' ? f[0].slice(0, 40) : '', label: new RegExp(`^${NAME}$`).test(f[1]) ? f[1] : name2 });
  }
  for (const [n, bytes] of files) { const m = n.startsWith(base) ? new RegExp(`^music/(${NAME})\\.mp3$`).exec(n.slice(base.length)) : null; if (m) pack.music.set(m[1], bytes); }
  for (const t of list.map(thingOf)) if (t && !seen.has(t.key)) { seen.add(t.key); pack.things.push(t); }
  const extras = plain(was.extras) || {};
  for (const [k, pic] of pack.pictures) if (Object.hasOwn(extras, k) && Array.isArray(extras[k])) pic.by = extras[k].map(String);
  if (!pack.things.length) throw new Error('there is nothing in it');
  if (!seen.has(pack.main)) pack.main = pack.things[0].key;
  return pack;
}

// ---------------------------------------------------------------- where everything goes
/** The pictures, music and art of a zip: what each is called here ({ to: key -> name here, fresh: the keys to bring in }). */
async function placeFiles(pack, here) {
  const to = new Map(), fresh = new Set(), claimed = new Set();
  const settle = async (key, kind, id, urlAt, bytes, naming) => {
    for (let i = 1; ; i++) {
      const as = naming(i), k = `${kind}:${as}`;
      if (claimed.has(k)) continue;
      const h = (await here([k])).get(k);
      if (!h?.here) { claimed.add(k); fresh.add(key); if (as !== id) to.set(key, as); return; }
      if (h.here !== 'game' && await bytes(await bytesOf(urlAt(as)), as)) { if (as !== id) to.set(key, as); return; }
    }
  };
  await here([...pack.pictures.keys()].map((k) => `picture:${k}`));
  await each([...pack.pictures], ([id, p]) => { const [dir, name] = id.split('/'); return settle(`picture:${id}`, 'picture', id, urlOfPic, (b) => sameBytes(b, p.bytes), (i) => `${dir}/${nameNo(name, i)}`); });
  for (const [name, bytes] of pack.music) await settle(`bgm:${OWN_MUSIC}${name}`, 'bgm', OWN_MUSIC + name, musicUrl, (b) => sameBytes(b, bytes), (i) => OWN_MUSIC + nameNo(name, i));
  for (const f of pack.files) {
    const relOf = (id) => `${ART_DIR[f.kind]}/${f.kind === 'reactor' ? String(id).padStart(7, '0') : id}.img`;
    // the same one: its file and every picture of it, as they are called under that name
    const same = async (b, id) => { for (const [rel, bytes] of movedFiles(f, id)) if (!sameBytes(rel === `${relOf(id)}.json` ? b : await bytesOf(`/assets/${rel}`), bytes)) return false; return true; };
    await settle(f.key, f.kind, f.id, (id) => `/assets/${relOf(id)}.json`, same, (i) => (i < 2 ? f.id : f.kind === 'reactor' ? Number(f.id) + i - 1 : `${f.id}_${i}`));
  }
  return { to, fresh };
}

/** Whether what is here is left as it is. */
export const stays = (was) => was === 'same' || was === 'mine';
const canonTree = (t) => JSON.stringify(t);
/** What makes a record what it is, to tell whether two are the same. */
const canon = (t) => JSON.stringify([t.tree, cleanWords(t.kind, t.words), (t.dialogue?.nodes?.length || 0) > 1 ? [t.dialogue.nodes, t.dialogue.wires] : null, t.kind === 'mob' ? cleanDrops(t.drops) : null, t.kind === 'npc' ? cleanShop(t.shop) : null, ...(t.kind === 'pet' ? [cleanPet(t.pet)] : []), cleanSounds(t.kind, t.sounds), t.kind === 'reactor' ? cleanDoes(t.does) : null]);
/** Whether a script `now` is the one called `was`, by itself or with a number after it (the name was taken). */
const isCalled = (now, was) => now === was || (now.startsWith(`${was}_`) && /^\d+$/.test(now.slice(was.length + 1)));
/** A copy of a zip's thing as it is saved here: naming what it names by what that is called here (`names`: scripts, path -> path). */
function shaped(t, to, numbers, names = new Map()) {
  const c = structuredClone(t);
  for (const s of namedScripts(c)) { const now = names.get(s.path); if (now) s.set(now.slice(now.lastIndexOf('/') + 1)); }
  renumber(c.kind, c, to);
  if (c.kind === 'map') for (const b of Object.values(c.tree.back || {})) if (b?._pic !== undefined) { b.no = numbers.get(b._pic) ?? -1; delete b._pic; }
  return c;
}
/** The numbers one of a kind may move to: an equip and an item keep what says what they are, a quest stays small. */
function* numbersFrom(kind, id) {
  yield id;
  const [lo, hi] = RANGE[kind];
  if (FIXED.has(kind)) return;
  if (kind === 'job') { for (const n of classNumbers(kindOf(id))) if (n !== id) yield n; return; }
  if (kind === 'mobskill') { if (isOwnSkill(id)) for (const n of ownSkillNumbers(Math.floor(id / 1000))) if (n !== id) yield n; return; }   // (its number says what it does; the game's own is what it is)
  if (kind === 'worldmap') { if (isOwnPage(id)) for (let n = OWN_PAGES[0]; n <= OWN_PAGES[1]; n++) if (n !== id) yield n; return; }   // (a page of the game's is the one it is)
  if (isStyle(kind)) { for (const n of ownNumbers(kind)) if (n !== id) yield n; return; }
  if (kind === 'item' && (isCoupon(id) || isExpression(id) || isHits(id))) { const [a, b] = isCoupon(id) ? COUPONS : isHits(id) ? HITS : EXPRESSIONS; for (let n = a; n <= b; n++) if (n !== id) yield n; return; }
  if (kind === 'equip' && isClothes(id)) { for (const n of clothesNumbers()) if (n !== id) yield n; return; }   // (the game puts no others on a pet)
  if (kind === 'equip' && isTool(id)) { if (canBeTool(id)) for (const n of toolNumbers()) if (n !== id) yield n; return; }   // (the game's own tools are what their number says)
  if (kind === 'item' && isThrowable(id)) { for (const n of throwableNumbers(id)) if (n !== id) yield n; return; }   // (its number says what throws it)
  if (kind === 'equip' || kind === 'item') { const start = Math.floor(id / 10000) * 10000; for (let i = 1; i < 10000; i++) yield start + ((id - start + i) % 10000); return; }
  if (kind === 'cash') { const start = Math.floor(id / 100000) * 100000; for (let i = 1; i < 100000; i++) yield start + ((id - start + i) % 100000); return; }   // (its number says its tab)
  for (let n = kind === 'pet' ? Math.max(id + 1, PET_OWN) : id + 1; n <= hi; n++) yield n;
  for (let n = kind === 'quest' ? 30000 : kind === 'pet' ? PET_OWN : lo; n < id; n++) yield n;
}

/** The first number that is free here for a thing of a zip, and isn't in `used`; null when there is none. */
export async function freeNumber(t, used, here) {
  let ahead = 0;
  for (const n of numbersFrom(t.kind, t.id)) {
    if (--ahead < 0) { ahead = 40; await here(Array.from({ length: 40 }, (_, i) => `${t.kind}:${n + i}`)); }
    if (!used.has(n) && inRange(t.kind, n) && canBe(t, n) && !(await here([`${t.kind}:${n}`])).get(`${t.kind}:${n}`).here) return n;
  }
  return null;
}

/**
 * Which number each thing of a zip gets here. `asked` (key -> a number you gave), `off` (keys left out), `replace`:
 * one that has the number of a different one of yours takes its place, rather than the next free number. Resolves {
 * rows: [{ t, on, id, was: 'new' | 'same' | 'game' (changes the game's own) | 'yours' (takes the place of yours) |
 * 'update' (takes the place of the one brought in before) | 'join' (what a beauty parlour offers goes beside what it offers here) | 'mine' (a Cash Shop entry of the game's you changed too: yours stays) | 'bad' (no such number) | 'full' (no number is free) | 'twice' }], to(kind, id), files, here, clash (whether any had a different one's number) }.
 * A row with `clash` ({ id, name, game }) has a number that something different has here: the person is asked about it.
 */
export async function plan(pack, { asked = new Map(), off = new Set(), replace = false, files = null, origins = null, here = asker() } = {}) {
  files ??= await placeFiles(pack, here);
  origins ??= await api('/origins', { method: 'POST', body: { list: pack.things.map((t) => t.origin).filter(Boolean) } });
  const numbers = new Map((pack.things.some((t) => t.kind === 'map') ? await api('/pictures/map') : []).map((p) => [p.name, p.no]));
  const at = new Map(pack.things.map((t) => [t.key, t.id])), records = new Map();
  const to = (kind, id) => { const key = `${kind}:${id}`; return isThing(kind) ? (off.has(key) ? id : at.get(key) ?? files.to.get(key) ?? id) : files.to.get(key) ?? id; };
  const isSame = async (t, n) => { const key = `${t.kind}:${n}`; if (!records.has(key)) records.set(key, { ...(await api(`/c/${t.kind}/${n}`)), kind: t.kind });
    const mine = records.get(key), names = new Map(namedScripts(t).flatMap(({ path }) => { const s = namedScripts(mine).find((m) => isCalled(m.path, path)); return s ? [[path, s.path]] : []; }));
    return canon(mine) === canon(shaped(t, to, numbers, names)); };
  let rows = [], clash = false;
  // (one is the same as one here only when what it names is where that one's is, so numbers are looked for until they stay)
  for (let round = 0; round < 6; round++) {
    const taken = new Set(), before = JSON.stringify([...at]);
    rows = []; clash = false;
    await here(pack.things.map((t) => t.key));
    for (const t of pack.things) {
      const row = { t, on: !off.has(t.key), id: t.id, was: 'new' };
      rows.push(row);
      if (!row.on) continue;
      if (t.kind === 'salon') {   // (it is where its NPC is, and joins what that one offers already)
        const n = to('npc', t.id), h = (await here([`salon:${n}`])).get(`salon:${n}`);
        if (h.here) { const mine = (await api(`/c/salon/${n}`)).tree, both = joinedSalon(mine, shaped(t, to, numbers).tree); row.was = canonTree(both) === canonTree(mine) ? 'same' : replace ? 'yours' : 'join'; }
        row.id = n; taken.add(`salon:${n}`); at.set(t.key, n); continue;
      }
      if (asked.has(t.key)) {
        const n = asked.get(t.key), h = canBe(t, n) ? (await here([`${t.kind}:${n}`])).get(`${t.kind}:${n}`) : null;
        Object.assign(row, { id: n, was: !h ? 'bad' : taken.has(`${t.kind}:${n}`) ? 'twice' : !h.here ? 'new' : h.here === 'game' ? 'game' : await isSame(t, n) ? 'same' : 'yours' });
        if (row.was === 'yours' || (row.was === 'game' && (t.game === false || n !== t.id))) row.clash = { id: n, name: h.name || '', game: h.here === 'game' };
      } else if (t.origin && !(t.kind === 'cash' && t.game) && Object.hasOwn(origins, t.origin) && !taken.has(`${t.kind}:${origins[t.origin]}`)) {
        const n = origins[t.origin];
        await here([`${t.kind}:${n}`]);
        Object.assign(row, { id: n, was: await isSame(t, n) ? 'same' : 'update' });
      } else {
        let ahead = 0;
        for (const n of numbersFrom(t.kind, t.id)) {
          const key = `${t.kind}:${n}`;
          if (taken.has(key)) continue;
          if (--ahead < 0) { ahead = 40; await here(Array.from({ length: 40 }, (_, i) => `${t.kind}:${n + i}`)); }
          const h = (await here([key])).get(key), first = n === t.id;
          if (!h.here && inRange(t.kind, n)) { row.id = n; break; }
          if (h.here === 'game') { if (first && t.game !== false) { row.was = 'game'; break; } if (first) row.clash = { id: n, name: h.name || '', game: true }; continue; }
          if (await isSame(t, n)) { Object.assign(row, { id: n, was: 'same' }); break; }
          if (first) { clash = true; if (!(t.kind === 'cash' && h.game && !replace)) row.clash = { id: n, name: h.name || '', game: false }; }
          if (first && replace) { row.was = 'yours'; break; }
          if (first && t.kind === 'cash' && h.game) { row.was = 'mine'; break; }
        }
        if (row.was === 'new' && (await here([`${t.kind}:${row.id}`])).get(`${t.kind}:${row.id}`).here) row.was = 'full';
      }
      taken.add(`${t.kind}:${row.id}`); at.set(t.key, row.id);
    }
    if (JSON.stringify([...at]) === before) break;
  }
  return { rows, to, files, origins, here, clash, scripts: await planScripts(pack, rows, to, here, async (r) => { const key = `${r.t.kind}:${r.id}`; if (!records.has(key)) records.set(key, { ...(await api(`/c/${r.t.kind}/${r.id}`)), kind: r.t.kind }); return records.get(key); }) };
}
/**
 * The scripts that what is coming in runs: [{ path (in the zip), to (here), js (null: it isn't in the zip), was: 'new' |
 * 'same' | 'other' (you have a different one there) | 'made' (the editor made one there, from a dialogue), unsure }].
 * One that goes by a name you have another script under gets a name of its own (portal/door -> portal/door_2), unless it
 * is of something you had from the zip before: then it is the newer one of that.
 */
async function planScripts(pack, rows, to, here, recordAt) {
  const out = new Map(), has = (kind, id) => rows.some((r) => r.on && r.t.kind === kind && r.t.id === id) || pack.files.some((f) => f.kind === kind && Number(f.id) === id);
  const next = rows.filter((r) => r.on).flatMap((r) => scriptsOf(r.t));
  while (next.length) {
    const path = next.pop();
    if (out.has(path) || !pack.scripts.has(path)) continue;
    const was = pack.scripts.get(path), moved = was === null ? { text: null, unsure: [] } : movedScript(was, to, has);
    out.set(path, { path, to: movedPath(path, to), js: moved.text, unsure: moved.unsure, was: 'new' });
    if (was !== null) next.push(...scriptLeads(was).scripts);
  }
  const list = [...out.values()].sort((a, b) => (a.path < b.path ? -1 : 1)), know = await here(list.map((s) => `script:${s.to}`));
  const read = new Map(), textAt = async (path) => { if (!read.has(path)) { const b = await bytesOf(`/assets/scripts/${path}.js`); read.set(path, b ? text(b) : null); } return read.get(path); }, names = new Map(), used = new Set(list.map((s) => s.to));
  for (const s of list) {
    if (s.js === null || s.path.startsWith('event/') || /\/\d+$/.test(s.path)) continue;
    let mine = null;   // (what the one here, brought in before, calls it)
    for (const r of rows) if (r.on && ['same', 'update'].includes(r.was) && namedScripts(r.t).some((x) => x.path === s.path)) mine ??= namedScripts(await recordAt(r)).find((x) => isCalled(x.path, s.path))?.path || null;
    if (mine) s.to = mine;
    else for (let i = 1; ; i++) {
      const as = i < 2 ? s.path : `${s.path.slice(0, 90)}_${i}`;
      if (i > 1 && used.has(as)) continue;
      const h = (await here([`script:${as}`])).get(`script:${as}`)?.here;
      if (!h || (h === 'hand' && await textAt(as) === s.js)) { s.to = as; break; }
    }
    if (s.to !== s.path) names.set(s.path, s.to);
    used.add(s.to);
  }
  if (names.size) for (const s of list) if (s.js !== null) s.js = renamedIn(s.js, names);
  await here(list.map((s) => `script:${s.to}`));
  for (const s of list) {
    const h = know.get(`script:${s.to}`)?.here;
    if (h === 'made') s.was = 'made';
    if (h === 'hand') { const b = s.js === null ? null : await bytesOf(`/assets/scripts/${s.to}.js`); s.was = s.js === null || (b && text(b) === s.js) ? 'same' : 'other'; }
  }
  return list.filter((s) => s.js !== null || s.was === 'new');
}

/** What the things coming in name that is neither in the zip nor here: [{ key, kind, id, by: thing, count, fix }] (fix null: it can't be done without). */
export async function missing(pack, p) {
  const coming = new Set([...p.rows.filter((r) => r.on).map((r) => r.t.key), ...[...pack.pictures.keys()].map((k) => `picture:${k}`), ...[...pack.music.keys()].map((n) => `bgm:${OWN_MUSIC}${n}`), ...pack.files.map((f) => f.key)]);
  const found = new Map(), need = [];
  for (const { t, on, was } of p.rows) if (on && !stays(was)) for (const r of refs(t.kind, t)) if (!r.soft && !coming.has(r.key)) need.push([t, r]);
  const know = await p.here(need.map(([, r]) => r.key));
  for (const [t, r] of need) {
    if (know.get(r.key)?.here) continue;
    const k = `${t.key} ${r.key} ${r.fix}`, m = found.get(k);
    if (m) m.count++; else found.set(k, { key: r.key, kind: r.kind, id: r.id, by: t, count: 1, fix: r.fix || null });
  }
  return [...found.values()];
}

// ---------------------------------------------------------------- bringing it in
/** Moves a reactor's or a set's files to another name: their paths, and the pictures' in its JSON. */
function movedFiles(f, id) {
  const pad = (n) => (f.kind === 'reactor' ? String(n).padStart(7, '0') : n), was = `${pad(f.id)}.img`, now = `${pad(id)}.img`, dir = f.kind === 'reactor' ? '' : `${ART_DIR[f.kind].slice(4)}/`;
  if (was === now) return f.files;
  return f.files.map(([rel, bytes]) => {
    if (rel.endsWith('.json')) { const tree = JSON.parse(text(bytes)); for (const { node } of canvases(tree)) if (node._canvas.startsWith(`${dir}${was}/`)) node._canvas = dir + now + node._canvas.slice(dir.length + was.length); bytes = utf8(JSON.stringify(tree)); }
    return [rel.replace(`/${was}`, `/${now}`), bytes];
  });
}
/**
 * Saves what a zip has as your drafts, by the plan. `out`: what to take out first, as missing() gives them. `say(text)`
 * is told how far it is. `scripts`: the ones of the plan to bring in; they are in use as soon as the game server next
 * reads them. Resolves the rows brought in.
 */
export async function bringIn(pack, p, out = [], say = () => {}, scripts = []) {
  const rows = p.rows.filter((r) => r.on && !stays(r.was)), things = new Map();
  for (const { t } of rows) {
    const c = structuredClone(t), cut = out.filter((m) => m.by.key === t.key);
    if (cut.length) { const list = refs(c.kind, c); for (const r of list) if (r.remove && !r.soft && cut.some((m) => m.key === r.key && m.fix === r.fix)) r.remove(); list.tidy(); }
    things.set(t.key, c);
  }
  const used = new Set([...things.values()].flatMap((t) => refs(t.kind, t).map((r) => r.key)));
  const pics = [...pack.pictures].filter(([id, pic]) => p.files.fresh.has(`picture:${id}`) && (used.has(`picture:${id}`) || pic.by?.some((k) => p.rows.some((r) => r.on && r.t.key === k))));
  let n = 0;
  const looks = pics.filter(([id]) => id.startsWith('ui/'));   // (a look can have thousands)
  await sendLookPictures(looks.map(([id, pic]) => ({ name: p.to('picture', id).split('/')[1], label: pic.label, folder: pic.folder, blob: new Blob([pic.bytes]) })), (done, all) => say(`Pictures: ${done} of ${all}`));
  await each(pics.filter((x) => !looks.includes(x)), async ([id, pic]) => {
    const [dir, name] = p.to('picture', id).split('/');
    await sendPicture(`/pictures/${KIND_OF_DIR[dir]}/${name}?label=${pic.label}&folder=${encodeURIComponent(pic.folder)}`, new Blob([pic.bytes], { type: 'image/png' }));
    say(`Pictures: ${++n} of ${pics.length}`);
  }, 4);
  for (const [name, bytes] of pack.music) {
    const key = `bgm:${OWN_MUSIC}${name}`;
    if (p.files.fresh.has(key) && used.has(key)) { say('Music'); await importTrack(new File([bytes], `${p.to('bgm', OWN_MUSIC + name).slice(OWN_MUSIC.length)}.mp3`, { type: 'audio/mpeg' })); }
  }
  for (const f of pack.files) if (p.files.fresh.has(f.key) && [...used].some((k) => k === f.key || (f.kind === 'reactor' && k === `reactor:${Number(f.id)}`))) for (const [rel, bytes] of movedFiles(f, p.to(f.kind, f.id))) await sendFile(`/customs/${rel}`, new Blob([bytes]), 'application/octet-stream');
  // (a script left out leaves its name as it was)
  const names = new Map(p.scripts.filter((s) => s.js !== null && s.to !== s.path && (s.was === 'same' || scripts.includes(s))).map((s) => [s.path, s.to]));
  const numbers = new Map((rows.some((r) => r.t.kind === 'map') ? await api('/pictures/map') : []).map((x) => [x.name, x.no]));
  for (const { t, id, was } of rows) {
    say(`${KIND_NAMES[t.kind]} ${id}`);
    const c = shaped(things.get(t.key), p.to, numbers, names);
    if (was === 'join') c.tree = joinedSalon((await api(`/c/salon/${id}`)).tree, c.tree);
    try { await api(`/c/${t.kind}/${id}`, { method: 'PUT', body: { origin: c.origin, tree: c.tree, words: c.words, folder: c.folder, layout: c.layout, dialogue: c.dialogue, drops: c.drops, shop: c.shop, pet: c.pet, sounds: c.sounds, does: c.does } }); }
    catch (e) { throw new Error(`${KIND_NAMES[t.kind]} ${id} could not be saved (${e.message})`); }
  }
  for (const s of scripts) { say('Scripts'); await sendFile(`/scripts/${s.to}`, new Blob([s.js]), 'text/javascript'); }
  if (pack.music.size) musicList(true);
  return rows;
}
