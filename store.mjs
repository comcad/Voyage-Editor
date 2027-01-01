/**
 * What you make with the editor: maps, NPCs, equips, items and quests of your own (or the game's, changed), and the
 * pictures you bring in for them. Your work is kept under Editor.DataDir; the assets folder is only ever read.
 *
 *   data/
 *     maps/     100000100.json     a map as you are working on it (only the editor sees it)
 *               published/         the maps you published
 *               pictures/          pictures brought in for maps: they are the "custom" object, tile and background sets
 *     npcs/     9901000.json ...   published/   pictures/
 *     equips/   01302999.json ...  published/   pictures/
 *     items/    02000999.json ...  published/   pictures/
 *     pets/     5000200.json ...   published/   pictures/     with what each says, wears and eats (src/editor/pets.js)
 *     hairs/    35000.json ...     published/   pictures/     hair, faces and skins of your own (src/editor/player.js)
 *     faces/    22050.json ...     published/   pictures/     with all their colours, and what each NPC's salon offers
 *     skins/    20.json ...        published/   pictures/
 *     salons/   1012103.json ...   published/
 *     reactors/ 9992000.json ...   published/   pictures/     reactors (src/editor/reactordata.js)
 *     quests/   29950.json ...     published/
 *     jobs/     4100.json ...      published/   pictures/     classes of your own (src/editor/made.js says how they
 *     skills/   1.json ...         published/   pictures/     and skills of your own are numbered and kept)
 *     mobskills/ 120177.json ...   published/   pictures/     what monsters can do: skills of yours, and the game's, changed
 *                                  (src/editor/mobskills.js says how they are numbered)
 *     logins/   1.json ...         published/                login screens, kept as looks are
 *     ui/       1.json ...         published/   pictures/     looks for the game's UI (src/editor/uilook.js): what each
 *                                  changes, and nothing else; one at a time is published
 *     music/    Theme.mp3 ...      music brought in for maps (lengths.json: each one's length): the music set
 *                                  BgmCustom, which a map plays as BgmCustom/<name>
 *     customs-written.json         the files of the customs folder the editor wrote
 *     editor-id                    a random name for this editor, to tell in a zip where a thing was made
 *
 * A file here is { id, kind, words (its name and the like), tree (the same tree the assets keep for one), folder, layout
 * (where its nodes sit in the node editor), dialogue (an NPC's: the graph its script is made from), origin (one that came
 * in a zip: where it was made, so a newer zip of it updates it) }; a pet has pet beside those (src/editor/pets.js).
 * A quest's tree has four parts, one for each of the game's files a quest is spread over: QuestInfo (its name and
 * what the quest window says), Check (what starting and finishing it take, and the NPC for each), Act (what it gives
 * and takes), Say (what the NPC says).
 *
 * Publishing writes the assets' customs folder (assets/customs, laid out like the assets), which Voyage-Client and
 * Voyage-Server read in place of the assets' own files: a published map, NPC or equip as its whole file; a published
 * item or quest put into the file the assets keep it in with its neighbours; the names put into the String file they
 * belong to; the pictures where the trees that use them say they are; the music as Sound/BgmCustom.img; a published
 * NPC's dialogue as its script, scripts/npc/<number>.js (Voyage-Server reads it in place of its own); classes as
 * Etc/CustomJobs.img, and skills in the book (Skill/<job>.img) of each job that has them; a look for the UI as each file of
 * UI it changes, whole, with its changes in it. Every such file is written whole, with
 * everything published in it, and one nothing published accounts for any more is taken out again. The editor only
 * ever takes out files it wrote (customs-written.json lists them): a file you put in the customs folder yourself
 * stays, and the editor builds on it (a String file of yours gets the names put into it).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import express from 'express';
import { compileDialogue } from './src/editor/dialogue-script.js';
import { SCRIPT_PATH } from './src/editor/scripts.js';
import { renumber } from './src/editor/refs.js';
import { WORDS, cleanWords, cleanDrops, cleanShop } from './src/editor/clean.js';
import { placeOf, ITEM_CATS, QUEST_PARTS } from './src/editor/files.js';
import { dressed, inline, isLook, isLookFile, lookProblem, ALL_FILES, MADE_PIC, OWN_UI } from './src/editor/uilook.js';
import { CASH_FILE } from './src/editor/shop.js';
import { PET_MAX, PET_MIN, PET_OWN, PET_FOOD, PET_WORDS, cleanPet, isPetId, numbered, petParts } from './src/editor/pets.js';
import { TOOL_NUMBERS, canBeClothes, canBeTool, clothesNumbers, isClothes, isPetEquip, isTool, petsFor, toolNumbers, wearersOf } from './src/editor/petwear.js';
import { addShop, shopRoutes } from './shop.mjs';
import { isStyle, makeStyle } from './src/editor/player.js';
import { CHANGED_FILE, emoteOf } from './src/editor/emotes.js';
import { HITS_FILE, GAME_HITS } from './src/editor/hits.js';
import { EFFECTS, MOBSKILL_FILE, OWN_LEVELS, canMake, describeMobSkill, gameSkillName, isSkillId, ownSkillNumbers, partsOfSkill, withMobSkills } from './src/editor/mobskills.js';
import { addReactors, reactorRoutes, scriptFile } from './reactorstore.mjs';
import { gameDataRoutes } from './gamedata.mjs';
import { REACTOR_DROPS, openLinks } from './src/editor/reactordata.js';
import { SOUND_FILE } from './src/editor/sounddata.js';
import { addPlayer, playerRoutes, PLAYER_FILE } from './playerstore.mjs';
import { addLocales, localeRoutes } from './localestore.mjs';
import { ENGLISH, LOCALE_DIR, LOCALE_INDEX, cleanLocale } from './src/editor/locales.js';
import { addPacks, packRoutes } from './packs.mjs';
import { packFileRoutes } from './packfiles.mjs';
import { CHAIR_OWN, isChair } from './src/editor/chairs.js';
import { EFFECT_OWN, isEffectItem } from './src/editor/effectitems.js';
import { THROWN, asSort, isThrowable, sortsFor, thrownKind } from './src/editor/throwables.js';
import { CALLED_BY, isMount, isSaddle, mountNumbers, riddenWith } from './src/editor/mounts.js';
import { OWN_PAGES, TOP_PAGE, isPageId, pageFile, pageId, pageName, pageProblem, rowsOf as pageRows } from './src/editor/worldmaps.js';
import { linesOf, gameQuests, gameBook, gameJobName, gameLevel, beforeGame, GAME_JOB_IDS, madeFiles, lineChecks, jobsOf, skillJobs, bookFile, isMadeJob, classNumbers, isPassive, topOf, listed, MOST_SKILLS, TIER } from './src/editor/made.js';

const pad = (id, n) => String(id).padStart(n, '0');
export const KINDS = {
  map: { dir: 'maps', digits: 9, family: 'Map', words: WORDS.map, min: 0, max: 999999999 },
  npc: { dir: 'npcs', digits: 7, family: 'Npc', words: WORDS.npc, min: 1, max: 9999999 },
  equip: { dir: 'equips', digits: 8, family: 'Character', words: WORDS.equip, min: 1000000, max: 1999999 },
  item: { dir: 'items', digits: 8, family: 'Item', words: WORDS.item, min: 2000000, max: 5999999 },
  pet: { dir: 'pets', digits: 7, family: 'Item', words: WORDS.pet, min: PET_MIN, max: PET_MAX },
  quest: { dir: 'quests', digits: 5, family: 'Quest', words: WORDS.quest, min: 1, max: 32767 },   // (the game keeps a quest's number in 16 bits)
  mob: { dir: 'mobs', digits: 7, family: 'Mob', words: WORDS.mob, min: 100000, max: 9999999 },
  reactor: { dir: 'reactors', digits: 7, family: 'Reactor', words: WORDS.reactor, min: 1, max: 9999999 },   // (its name is only for you: the game has no place for it)
  job: { dir: 'jobs', digits: 4, family: 'Skill', words: WORDS.job, min: 4100, max: 9500 },
  skill: { dir: 'skills', digits: 3, family: 'Skill', words: WORDS.skill, min: 1, max: MOST_SKILLS },
  gskill: { dir: 'gameskills', digits: 7, family: 'Skill', words: WORDS.gskill, min: 1, max: 99999999 },   // the game's own, changed
  gjob: { dir: 'gamejobs', digits: 4, family: 'Skill', words: WORDS.gjob, min: 0, max: 2112 },
  mobskill: { dir: 'mobskills', digits: 6, family: 'Skill', words: WORDS.mobskill, min: 100001, max: 200255 },   // what a monster can do, by what it is and its level (mobskills.js)
  ui: { dir: 'ui', digits: 3, family: 'UI', words: WORDS.ui, min: 1, max: 999 },   // a look for the whole UI
  cash: { dir: 'cashshop', digits: 8, family: null, words: [], min: 10000000, max: 89999999 },   // an entry of the Cash Shop, by its SN (shop.mjs)
  hair: { dir: 'hairs', digits: 5, family: 'Character', words: WORDS.hair, min: 30000, max: 49999 },   // (yours: player.js says which numbers)
  face: { dir: 'faces', digits: 5, family: 'Character', words: WORDS.face, min: 20000, max: 29999 },
  skin: { dir: 'skins', digits: 2, family: 'Character', words: WORDS.skin, min: 0, max: 99 },
  salon: { dir: 'salons', digits: 7, family: null, words: [], min: 1, max: 9999999 },   // what an NPC's salon offers, by the NPC's number
  emote: { dir: 'expressions', digits: 3, family: null, words: [], min: 1, max: 100 },   // one of the game's expressions, changed (emotes.js)
  hits: { dir: 'hitnumbers', digits: 3, family: null, words: [], min: 1, max: 1 },   // the game's own hit numbers, changed (hits.js)
  worldmap: { dir: 'worldmaps', digits: 4, family: 'Map', words: WORDS.worldmap, min: 1, max: 1999 },   // a page of the world map (worldmaps.js; it uses the pictures of maps)
  locale: { dir: 'locales', digits: 3, family: null, words: WORDS.locale, min: 1, max: 999 },   // the game in a language (locales.js); 1 is its own English, changed
  login: { dir: 'logins', digits: 3, family: 'UI', words: WORDS.login, min: 1, max: 999 },   // a login screen (it uses the pictures of ui)
};
/** The kinds the game has none of itself: what is published of them is put together by made.js (a look: uilook.js). */
const MADE = new Set(['job', 'skill', 'ui', 'login', 'salon', 'emote', 'hits', 'locale']);
/** The game's own skills and jobs, and what monsters can do: put together too, over what the assets have. */
const GAME = new Set(['gskill', 'gjob', 'mobskill']);
const PICTURED = Object.keys(KINDS).filter((k) => !['quest', 'login', 'cash', 'salon', 'emote', 'hits', 'locale', 'worldmap'].includes(k) && (!GAME.has(k) || k === 'mobskill'));   // (the game's skills and jobs use the pictures of yours)
/** Where published monsters' drops are written in the customs folder, for Voyage-Server (in place of its database's for each one listed). */
const DROPS_FILE = 'server/mob-drops.json';
/** Where published NPCs' shops are written in the customs folder, for Voyage-Server (talked to, an NPC with one opens it). */
const SHOPS_FILE = 'server/admin-shops.json';
const CLOTHES_NUMBERS = 'What a pet wears has a number from 1802000 to 1809099 whose last three digits are below 100: the game puts no others on a pet.';
const LABEL = { worldmap: 'A page of the world map', emote: 'An expression', hits: 'Hit numbers', locale: 'A language', map: 'A map', npc: 'An NPC', equip: 'An equip', item: 'An item', pet: 'A pet', quest: 'A quest', mob: 'A monster', reactor: 'A reactor', job: 'A class', skill: 'A skill', gskill: 'A skill of the game', mobskill: 'A monster skill', gjob: 'A job of the game', ui: 'A look', login: 'A login screen', cash: 'A Cash Shop entry', hair: 'A hair', face: 'A face', skin: 'A skin', salon: 'A salon' };
const PIC_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
const ORIGIN = /^[0-9a-f]{16}\/(?:map|npc|equip|item|pet|quest|mob|reactor|job|skill|gskill|gjob|mobskill|ui|login|cash|hair|face|skin|salon|emote|hits|worldmap|locale)\/\d{1,9}$/;
const FOLDER_NAME = /^[^\\/:*?"<>|\x00-\x1f]{1,40}$/;
const PIC_URL = /^\/[A-Za-z]+\/_custom\/(maps|npcs|equips|items|pets|mobs|mobskills|reactors|jobs|skills|ui|hairs|faces|skins)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/;
const SET = 'custom';   // the object, tile and background sets made of the pictures brought in for maps
const MUSIC = 'BgmCustom';   // the music set made of the tracks brought in: Sound/BgmCustom.img
const MOST_MUSIC_MS = 3 * 3600 * 1000;
/** Whether a file starts as an MP3 does: an ID3 tag, or an MPEG audio frame. */
const isMp3 = (buf) => Buffer.isBuffer(buf) && buf.length > 4 && (buf.toString('latin1', 0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0));

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
/** What a file is now, without reading it: when it was written, and its size; null when it isn't there. */
const standing = (file) => { try { const s = fs.statSync(file); return `${s.mtimeMs}:${s.size}:${s.ino}`; } catch { return null; } };
/** Told of each file about to be written or taken out: (file, own), own when it is no copy of something kept elsewhere (ai/history.mjs). */
let told = () => {};
export function watchWrites(fn) { told = fn; }
/** The assets folder. Its own files are never written, changed or taken out: only what is in its customs folder is. */
let originals = null;
/** The pictures the client brings itself, laid out as the assets are (the same folder as Voyage-Client's own). */
export const OWN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'own');
export function onlyCustoms(file) {
  if (!originals) return;
  const rel = path.relative(originals, path.resolve(file)), top = rel.split(path.sep)[0];
  if (top !== '..' && !path.isAbsolute(rel) && !(top === 'customs' && rel !== 'customs')) throw new Error(`The editor only writes to the customs folder, and this is one of the original assets: ${rel || '.'}`);
}
/** Before every write: refuses the original assets, then tells whoever watches. */
const onWrite = (file, own) => { onlyCustoms(file); told(file, own); };
function removeFile(file) { onWrite(file, false); fs.rmSync(file, { force: true }); }
function writeFile(file, data, own = false) {
  onWrite(file, own);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);   // (whole or not at all: a player never gets half a file)
}
const stamp = (file) => { try { return Math.round(fs.statSync(file).mtimeMs).toString(36); } catch { return '0'; } };
/** A PNG's width and height, from its header; null when it isn't one. */
function pngSize(buf) {
  if (!buf || buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a || buf.toString('latin1', 12, 16) !== 'IHDR') return null;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return w > 0 && h > 0 && w <= 8192 && h <= 8192 ? { w, h } : null;
}

/** A map's NPCs, monsters and reactors are named by text of digits alone, as the game's own are, however they were typed. */
function tidyMap(tree) {
  for (const part of ['life', 'reactor']) for (const n of Object.values(tree[part] || {})) if (n && typeof n === 'object' && !Array.isArray(n) && n.id !== undefined) n.id = String(n.id).trim();
}

export class CustomStore {
  constructor(assetsDir, dataDir) {
    this.assets = assetsDir; this.dir = dataDir; originals = path.resolve(assetsDir);
    this.customs = path.join(assetsDir, 'customs');   // where publishing writes
    this.writtenFile = path.join(dataDir, 'customs-written.json');
    this.strings = {};       // String/<file>.img from the assets, read once each
    this.folders = null;     // an equip's folder of Character, by id
    this.index = null;       // what is published (see published())
    this.texts = new Map();  // a served file's text, made once per change
    this.kept = new Map();   // the customs folder's files as mirror() left them, and what each was made from
    this.pics = new Map();   // a pictures folder's listing
    this.trackList = null;   // the music folder's listing
    this.gameMusic = null;   // the assets' music sets, read once
  }
  kind(k) { const kind = KINDS[k]; if (!kind) throw bad('No such kind of thing.', 404); return kind; }
  draftFile(k, id) { return path.join(this.dir, KINDS[k].dir, `${pad(id, KINDS[k].digits)}.json`); }
  liveFile(k, id) { return path.join(this.dir, KINDS[k].dir, 'published', `${pad(id, KINDS[k].digits)}.json`); }
  /** The files of the customs folder the editor wrote (and may take out again). */
  written() { return (this.wrote ??= new Set(readJson(this.writtenFile) || [])); }
  /** The file (no .json) the editor builds on: one put in the customs folder by anyone but the editor, one that packs brought, else the assets' own. */
  baseFile(rel) {
    const own = path.join(this.customs, `${rel}.json`);
    if (!this.written().has(`${rel}.json`) && fs.existsSync(own)) return own;
    if (this.packs()?.files.has(rel)) return this.packFile(rel);
    const mine = path.join(OWN, `${rel}.json`), theirs = path.join(this.assets, `${rel}.json`);   // (the client's own pictures: no assets have them)
    return rel === OWN_UI && !fs.existsSync(theirs) ? mine : theirs;
  }
  baseJson(rel) { return this.withPacks(rel, readJson(this.baseFile(rel))); }
  /** The same as players have it: of what packs brought, only what is published. */
  playersJson(rel) { return this.withPacks(rel, readJson(this.baseFile(rel)), true); }
  string(file) { this.packs(); return (this.strings[file] ??= this.baseJson(`String/${file}.img`) || {}); }
  checkId(k, id) {
    const kind = this.kind(k);
    if (!Number.isInteger(id) || id < kind.min || id > kind.max) throw bad(`${LABEL[k]}'s number is between ${kind.min} and ${kind.max}.`);
    if (k === 'item' && !ITEM_CATS[Math.floor(id / 1000000)]) throw bad('An item’s number starts with 2 (use), 3 (set-up), 4 (etc) or 5 (cash).');
    if (k === 'item' && isPetId(id)) throw bad(`${PET_MIN} to ${PET_MAX} are pets: they are under Pets.`);
    if (k === 'job' && (id % 100 || !isMadeJob(id))) throw bad('A class’s number is 4100 to 9500: thousands from 4 to 9, then what it fights as (1 to 5), then 00.');
    if (k === 'worldmap' && !isPageId(id)) throw bad(`A page of the world map is ${TOP_PAGE} (the world) or 1000 to 1999; yours are ${OWN_PAGES[0]} and up.`);
    if (k === 'gjob' && !gameJobName(id)) throw bad(`The game has no job ${id}.`, 404);
    if (k === 'mobskill' && !isSkillId(id)) throw bad('A monster skill’s number is what it does (120 is Seal) and then its level in three digits, 001 to 255: 120003.');
    return id;
  }

  // ---------------------------------------------------------------- where a thing is kept in the assets
  /** An equip's folder of Character (Weapon, Cap...), from where its file is; null for one the assets don't have. */
  folderOf(id) {
    const packs = this.packs();
    if (!this.folders) {
      this.folders = new Map();
      for (const root of [this.assets, this.customs]) {   // (one put in the customs folder by hand is there too)
        let dirs = [];
        try { dirs = fs.readdirSync(path.join(root, 'Character'), { withFileTypes: true }); } catch { /* none */ }
        for (const e of dirs) {
          if (e.name.endsWith('.img') || e.name.startsWith('_') || !fs.statSync(path.join(root, 'Character', e.name)).isDirectory()) continue;
          for (const f of fs.readdirSync(path.join(root, 'Character', e.name))) { const m = /^(\d{8})\.img\.json$/.exec(f); if (m && (root === this.assets || !this.written().has(`Character/${e.name}/${f}`))) this.folders.set(Number(m[1]), e.name); }
        }
      }
      for (const rel of packs?.files.keys() || []) { const m = /^Character\/([A-Za-z]+)\/(\d{8})\.img$/.exec(rel); if (m) this.folders.set(Number(m[2]), m[1]); }   // (and those that packs brought)
    }
    return this.folders.get(id) || null;
  }
  /** Where a thing lives (files.js). */
  place(k, id, folder) { return placeOf(k, id, folder); }
  /** The asset files a thing is in: [{ rel, node (its key there, or none: the whole file), part (which part of its tree goes there) }]. */
  filesOf(k, id, folder) {
    if (MADE.has(k)) return [];
    if (k === 'mobskill') return [{ rel: MOBSKILL_FILE, part: null }];
    if (GAME.has(k)) return (k === 'gjob' ? ['Etc/CustomJobs.img', bookFile(id), 'String/Skill.img'] : [bookFile(gameBook(id)), 'String/Skill.img']).map((rel) => ({ rel, part: null }));
    if (k === 'cash') return [{ rel: CASH_FILE, part: null }];
    if (k === 'quest') return QUEST_PARTS.map((part) => ({ rel: `Quest/${part}.img`, node: String(id), part }));
    const p = this.place(k, id, folder);
    return [{ rel: p.rel, node: p.node, part: null }];
  }
  /** The assets' own: { tree, words, folder }, or null when they have none. */
  fromAssets(k, id) {
    if (MADE.has(k)) return null;
    if (isStyle(k)) { const n = this.packOf(k, id) ? this.packNumbers(k, id)[0] : this.gameFirst(k, id); return n === null ? null : this.styleFrom(k, n); }
    if (k === 'cash') { const tree = this.gameShop().items.get(id); return tree ? { tree: structuredClone(tree), words: {} } : null; }
    if (k === 'gjob') { const icon = this.bigJson(bookFile(id)).info?.icon; return this.inAssets(k, id) ? { tree: { info: icon ? { icon } : {}, level: gameLevel(id), quests: {} }, words: this.wordsOf(k, id) } : null; }
    if (k === 'mobskill') { const node = this.gameMobSkill(id); return node ? { tree: structuredClone(node), words: this.wordsOf(k, id) } : null; }
    if (k === 'gskill') { const book = this.bigJson(bookFile(gameBook(id))), node = book.skill?.[pad(id, 7)]; return node ? { tree: inline(node, [book, book.skill, node]), words: this.wordsOf(k, id) } : null; }
    if (k === 'quest') {
      const tree = {};
      for (const part of QUEST_PARTS) { const n = this.baseJson(`Quest/${part}.img`)?.[id]; if (n && typeof n === 'object') tree[part] = n; }
      return tree.QuestInfo ? { tree, words: {} } : null;
    }
    const folder = k === 'equip' ? this.folderOf(id) : undefined;
    if (k === 'equip' && !folder) return null;
    const p = this.place(k, id, folder), file = this.baseJson(p.rel);
    let tree = p.node ? file?.[p.node] : file;
    if (!tree || typeof tree !== 'object') return null;
    if (p.node) tree = inline(tree, [file, tree]);   // (an item's links lead to its neighbours: it takes copies, to stand alone)
    return { tree, words: this.wordsOf(k, id, folder), folder, pet: k === 'pet' ? this.gamePet(id) : undefined };
  }
  wordsOf(k, id, folder) {
    if (isStyle(k)) return { name: this.gameStyleName(k, id) };
    if (k === 'reactor') return { name: this.gameReactorName(id) };
    if (k === 'worldmap') return { name: this.gamePageNames().get(id) || '' };
    if (!KINDS[k].words.length || MADE.has(k)) return {};
    if (k === 'mobskill') return { name: gameSkillName(id), desc: '' };
    if (GAME.has(k)) { const n = this.string('Skill')[pad(id, k === 'gjob' ? 3 : 7)]; return cleanWords(k, k === 'gjob' ? { name: gameJobName(id), bookName: n?.bookName } : n); }
    let n = this.string(this.place(k, id, folder).string);
    if (k === 'map') { n = Object.values(n).find((region) => region?.[id])?.[id]; }
    else for (const key of this.place(k, id, folder).at) n = n?.[key];
    return Object.fromEntries(KINDS[k].words.map((w) => [w, typeof n?.[w] === 'string' ? n[w] : '']));
  }

  // ---------------------------------------------------------------- opening, saving, publishing
  /** Whether the assets have one of this number (without reading it all: an item's file is looked through once). */
  inAssets(k, id) {
    if (MADE.has(k)) return false;
    if (k === 'cash') return this.gameShop().items.has(id);
    if (k === 'gjob') return !!gameJobName(id);
    if (k === 'gskill') return !!this.bigJson(bookFile(gameBook(id))).skill?.[pad(id, 7)];
    if (k === 'mobskill') return !!this.gameMobSkill(id);
    if (k === 'equip') return !!this.folderOf(id);
    if (isStyle(k) && this.gameFirst(k, id) !== null) return true;
    const p = this.place(k, id);
    if (!p.node) return fs.existsSync(this.baseFile(p.rel));
    this.groups ??= new Map();
    if (!this.groups.has(p.rel)) this.groups.set(p.rel, new Map(Object.entries(this.baseJson(p.rel) || {}).map(([key, v]) => [key, typeof v?.name === 'string' ? v.name : ''])));
    return this.groups.get(p.rel).has(p.node);
  }
  state(k, id) { const pack = this.packOf(k, id); return { assets: !!pack || this.inAssets(k, id), draft: fs.existsSync(this.draftFile(k, id)), live: fs.existsSync(this.liveFile(k, id)), pack, off: pack ? this.packOff(k, id) : undefined }; }
  /** What the editor opens: the draft if there is one, else what is published, else the assets' own. */
  open(k, id) {
    this.checkId(k, id);
    const state = this.state(k, id);
    for (const [from, file] of [['draft', this.draftFile(k, id)], ['live', this.liveFile(k, id)]]) {
      const rec = state[from] ? readJson(file) : null;
      if (rec?.tree) return { id, kind: k, tree: rec.tree, words: cleanWords(k, rec.words), folder: rec.folder, layout: rec.layout || null, dialogue: rec.dialogue || null, drops: k === 'mob' ? cleanDrops(rec.drops) : undefined, shop: k === 'npc' ? cleanShop(rec.shop) : undefined, pet: k === 'pet' ? cleanPet(rec.pet) : undefined, ...this.extrasOf(k, rec), files: MADE.has(k) || GAME.has(k) || isStyle(k) ? this.madeFilesOf(k, id, rec.tree) : this.filesOf(k, id, rec.folder).map((f) => f.rel), origin: rec.origin || this.originOf(k, id), line: k === 'quest' ? this.lineOf(id) : undefined, called: k === 'cash' ? this.shopName(id) : k === 'salon' ? this.nameOf('npc', id, this.state('npc', id)) : undefined, state, from, savedAt: rec.savedAt };
    }
    const own = this.fromAssets(k, id);
    if (!own) throw bad(`There is no ${{ job: 'class', ui: 'look', login: 'login screen', gskill: 'skill of the game’s', gjob: 'job of the game’s', mobskill: 'monster skill', cash: 'Cash Shop entry with SN', salon: 'salon at NPC', emote: 'change of the expression', hits: 'change of the hit numbers' }[k] || k} ${id}.`, 404);
    if (k === 'reactor') own.tree = openLinks(structuredClone(own.tree));
    return { id, kind: k, ...own, files: this.filesOf(k, id, own.folder).map((f) => f.rel), origin: this.originOf(k, id), called: k === 'cash' ? this.shopName(id) : k === 'salon' ? this.nameOf('npc', id, this.state('npc', id)) : undefined, state, from: 'assets' };
  }
  save(k, id, body) {
    this.checkId(k, id);
    if (!body?.tree || typeof body.tree !== 'object' || Array.isArray(body.tree)) throw bad('That is not something to save.');
    if (k === 'cash') { this.keepEntry(id, body.tree, ORIGIN.test(body.origin || '') && body.origin !== this.originOf(k, id) ? body.origin : this.originKept(k, id)); return this.state(k, id); }
    this.checkStyle(k, id); body.tree = this.cleanPlayer(k, id, body.tree);
    if (k === 'map') tidyMap(body.tree);
    if (k === 'locale') { body.tree = cleanLocale(body.tree, id); body.words = { name: body.words?.name || body.tree.locale.name }; body.tree.locale.name = body.words.name; }
    const why = isLook(k) ? lookProblem(body.tree, k) : k === 'worldmap' ? pageProblem(body.tree) : null;
    if (why) throw bad(why);
    let folder;
    if (k === 'equip') {
      folder = this.folderOf(id) || String(body.folder || '');
      if (!/^[A-Za-z]+$/.test(folder) || !fs.existsSync(path.join(this.assets, 'Character', folder))) throw bad('An equip of your own needs the kind it is (the folder of the one it was copied from).');
    }
    const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : undefined);
    const dialogue = k === 'npc' && plain(body.dialogue) && Array.isArray(body.dialogue.nodes) && Array.isArray(body.dialogue.wires) ? body.dialogue : undefined;
    const drops = k === 'mob' ? cleanDrops(body.drops) : undefined, shop = k === 'npc' ? cleanShop(body.shop) : undefined, pet = k === 'pet' ? cleanPet(body.pet) : undefined;
    const from = typeof body.origin === 'string' ? body.origin : this.originKept(k, id), origin = ORIGIN.test(from || '') && from !== this.originOf(k, id) ? from : undefined;
    writeFile(this.draftFile(k, id), JSON.stringify({ id, kind: k, origin, words: cleanWords(k, body.words), folder, tree: body.tree, layout: plain(body.layout), dialogue, drops, shop, pet, ...this.extrasOf(k, body), savedAt: Date.now() }));
    if (MADE_FOR[isLook(k) ? 'ui' : k === 'hits' ? 'item' : k]) this.tidyMade(isLook(k) ? 'ui' : 'item');
    return this.state(k, id);
  }
  /** This editor's name in zips: random, made once. */
  get editorId() {
    if (this.madeId) return this.madeId;
    const file = path.join(this.dir, 'editor-id');
    let id = '';
    try { id = fs.readFileSync(file, 'utf8').trim(); } catch { /* none yet */ }
    if (!/^[0-9a-f]{16}$/.test(id)) { id = crypto.randomBytes(8).toString('hex'); writeFile(file, id); }
    return (this.madeId = id);
  }
  originOf(k, id) { return `${this.editorId}/${k}/${id}`; }
  /** Where one of yours came from, when that was a zip. */
  originKept(k, id) { return readJson(this.draftFile(k, id))?.origin || readJson(this.liveFile(k, id))?.origin || null; }
  /** Where the things of a zip are here, by where they were made ({ origin: number }): ones brought in before, or made here. */
  origins(list) {
    const want = new Set((Array.isArray(list) ? list : []).filter((o) => ORIGIN.test(o))), out = {};
    for (const k of new Set([...want].map((o) => o.split('/')[1]))) for (const id of this.own(k).keys()) { const o = this.originKept(k, id) || this.originOf(k, id); if (want.has(o)) out[o] ??= id; }
    return out;
  }
  discard(k, id) {
    this.checkId(k, id);
    // a class thrown away for good takes the quests made for it along (those no other class has and nobody plays yet)
    const quests = !fs.existsSync(this.liveFile(k, id)) ? this.questsOf(k, id, readJson(this.draftFile(k, id))?.tree) : [];
    removeFile(this.draftFile(k, id));
    for (const q of quests) if (!this.lineOf(q) && !fs.existsSync(this.liveFile('quest', q))) removeFile(this.draftFile('quest', q));
    return this.state(k, id);
  }
  /** The draft becomes what players get. */
  publish(k, id) {
    this.checkId(k, id);
    const fresh = k === 'locale' && !this.state(k, id).live;
    const out = this.putLive(k, id);
    if (fresh) this.localeCame(id);
    return out;
  }
  putLive(k, id) {
    if (k === 'cash') { if (this.putEntry(id)) this.changedSoon(); return this.state(k, id); }
    const text = (() => { try { return fs.readFileSync(this.draftFile(k, id)); } catch { return null; } })();
    if (!text && this.packOf(k, id)) { this.setOn(this.packNumbers(k, id), true); this.changedSoon(); return this.state(k, id); }   // (imported, and not changed: as it came)
    if (!text) throw bad('Save it first.');
    // a class goes in with its quests; one it no longer has, or whose class goes, comes out
    if (MADE.has(k) || GAME.has(k)) {
      const gone = this.picturesGone(JSON.parse(text).tree);
      if (gone.length) throw bad(`${gone.length === 1 ? 'A picture it uses isn’t' : `${gone.length} pictures it uses aren’t`} here any more (${gone.slice(0, 3).join(', ')}${gone.length > 3 ? '...' : ''}). Give it others first.`);
      const now = new Set(this.questsOf(k, id, JSON.parse(text).tree)), was = this.questsOf(k, id, readJson(this.liveFile(k, id))?.tree);
      for (const q of now) { const f = this.draftFile('quest', q); if (fs.existsSync(f)) writeFile(this.liveFile('quest', q), fs.readFileSync(f)); }
      for (const q of was) if (!now.has(q)) removeFile(this.liveFile('quest', q));
    }
    // the game has one UI, and one login screen: one put in goes in place of the one that was
    const out = isLook(k) ? [...this.own(k)].filter(([n, o]) => o.live && n !== id).map(([n]) => n) : [];
    writeFile(this.liveFile(k, id), text);
    for (const n of out) this.takeOut(k, n);
    if (this.packOf(k, id)) this.packIn(k, id, JSON.parse(text).tree);
    this.changedSoon();
    return { ...this.state(k, id), instead: out.length ? readJson(this.draftFile(k, out[0]))?.words?.name || `${k === 'ui' ? 'look' : 'login screen'} ${out[0]}` : undefined };
  }
  /** Players get the assets' own again (or, for one of your own or an imported one, nothing). */
  unpublish(k, id) {
    this.checkId(k, id);
    if (k === 'cash') { this.takeEntry(id); this.changedSoon(); return this.state(k, id); }
    for (const q of this.questsOf(k, id, readJson(this.liveFile(k, id))?.tree)) removeFile(this.liveFile('quest', q));
    if (isLook(k) || this.packOf(k, id)) this.takeOut(k, id); else removeFile(this.liveFile(k, id));
    if (this.packOf(k, id)) this.setOn(this.packNumbers(k, id), false);
    this.changedSoon(); return this.state(k, id);
  }
  /** Takes a look out of the game; it is kept as a draft when it has none. */
  takeOut(k, id) {
    if (!fs.existsSync(this.draftFile(k, id)) && fs.existsSync(this.liveFile(k, id))) writeFile(this.draftFile(k, id), fs.readFileSync(this.liveFile(k, id)));
    removeFile(this.liveFile(k, id));
  }
  /** Puts files back as they were ([[file, its bytes, or null for none]]), and what players get with them. */
  putBack(list) {
    for (const [file, bytes] of list) if (bytes) writeFile(file, bytes, true); else { onWrite(file, true); fs.rmSync(file, { force: true }); }
    this.pics.clear(); this.trackList = null; this.changed();
  }
  changed() { this.index = null; this.texts.clear(); clearTimeout(this.later); this.later = null; this.mirror(); this.failed = false; }
  /**
   * The same a moment later: things published, pictures and music come and go many at a time, and the page is given them
   * from here anyway. When the last time went wrong it is done at once, for whoever asked to be told if it does again.
   */
  changedSoon() {
    if (this.failed) { this.changed(); return; }
    this.index = null; this.texts.clear(); clearTimeout(this.later);
    this.later = setTimeout(() => { this.later = null; try { this.mirror(); } catch (e) { this.failed = true; console.error(`The customs folder could not be brought up to date (${e.message})`); } }, 400);
  }

  // ---------------------------------------------------------------- the customs folder
  /**
   * Brings the customs folder in step with what is published: every asset file a published thing stands in for or
   * is put into, the String files with its names, the pictures brought in and the map sets made of them. A file
   * the editor wrote that nothing accounts for any more is taken out; a file it did not write is never touched.
   */
  mirror() {
    const pub = this.published(), want = new Map();
    for (const rel of new Set([...pub.files.keys(), ...pub.adds.keys()])) { const tree = this.fileTree(rel); if (tree) want.set(`${rel}.json`, JSON.stringify(tree)); }
    for (const file of pub.strings.keys()) { const tree = this.stringTree(file); if (tree) want.set(`String/${file}.img.json`, JSON.stringify(tree)); }
    // the pictures brought in, where the trees that use them say they are (a tree's own folder, then _custom/...)
    for (const [rel, tree] of pub.made) want.set(`${rel}.json`, JSON.stringify(tree));
    for (const k of PICTURED) {
      if (k === 'ui') continue;
      // (those the editor made for hit numbers: only what the published ones use)
      const made = k === 'item' ? this.madeUsed('item', true) : null;
      for (const p of this.pictures(k)) if (!made || !p.name.startsWith(MADE_PIC) || made.has(p.name)) want.set(`${KINDS[k].family}/_custom/${KINDS[k].dir}/${p.name}.png`, { file: path.join(this.picDir(k), `${p.name}.png`) });
      // (what a pet of yours looks like wearing something is in the equip's file: those are under Character)
      if (k === 'pet') for (const name of this.clothesPictures(pub)) want.set(`Character/_custom/pets/${name}.png`, { file: path.join(this.picDir(k), `${name}.png`) });
      // (its own name tag and balloon are among the UI's)
      if (k === 'pet') for (const name of this.clothesPictures(pub, ['tag', 'balloon'])) want.set(`UI/_custom/pets/${name}.png`, { file: path.join(this.picDir(k), `${name}.png`) });
    }
    // (a look's: only those the published one uses, under each family its files are of)
    for (const [rel, name] of this.lookPictures(pub.looks)) want.set(rel, { file: path.join(this.picDir('ui'), `${name}.png`) });
    for (const set of ['Obj', 'Tile', 'Back']) { const tree = this.pictureSet(set); if (tree) want.set(`Map/${set}/${SET}.img.json`, JSON.stringify(tree)); }
    // published monsters' drops, for the game server to use in place of its database's for each one listed
    const drops = {};
    for (const t of pub.things) {
      if (t.k !== 'mob') continue;
      const list = cleanDrops(readJson(t.file)?.drops);
      if (list) drops[t.id] = Object.fromEntries(list.map((d, i) => [String(i), d]));
    }
    if (Object.keys(drops).length) want.set(DROPS_FILE, JSON.stringify(drops));
    // published NPCs' shops, for the game server to open when one is talked to: what it sells at a price above 0,
    // then what it buys at the price it pays below or at 0, as the game's shop lists them
    const shops = {};
    for (const t of pub.things) {
      if (t.k !== 'npc') continue;
      const s = cleanShop(readJson(t.file)?.shop);
      if (!s) continue;
      const items = [...s.sells.map((e) => ({ item: e.item, price: e.price, max: e.max, off: e.off ? 1 : 0 })), ...s.buys.map((e) => ({ item: e.item, price: -e.price, max: 1, off: e.off ? 1 : 0 }))];
      shops[t.id] = { items: Object.fromEntries(items.map((e, i) => [String(i), e])), wish: s.wish ? 1 : 0, closed: s.closed ? 1 : 0 };
    }
    if (Object.keys(shops).length) want.set(SHOPS_FILE, JSON.stringify(shops));
    // a published NPC's dialogue, as the script the game server runs for it
    for (const t of pub.things) {
      if (t.k !== 'npc') continue;
      const rec = readJson(t.file), made = rec?.dialogue ? compileDialogue(rec.dialogue, t.id) : null;
      if (made?.script) want.set(`scripts/npc/${t.id}.js`, made.script);
    }
    this.reactorWants(want, pub.things);
    // the colours of hair, faces and skins of yours, and what the game server is told of them
    for (const [rel, data] of pub.player.pics) want.set(rel, { data });
    if (pub.player.player) want.set(PLAYER_FILE, JSON.stringify(pub.player.player));
    // the music brought in, as a music set of the game's kind: its tracks, and the file listing them
    const tracks = this.tracks();
    for (const t of tracks) want.set(`Sound/${MUSIC}.img/${t.name}.mp3`, { file: path.join(this.musicDir(), `${t.name}.mp3`) });
    if (tracks.length) want.set(`Sound/${MUSIC}.img.json`, JSON.stringify(Object.fromEntries(tracks.map((t) => [t.name, { _sound: `${MUSIC}.img/${t.name}.mp3`, _ms: t.ms }]))));
    this.packWants(want);
    for (const rel of this.written()) {
      if (want.has(rel)) continue;
      removeFile(path.join(this.customs, rel));
      for (let d = path.dirname(rel); d && d !== '.'; d = path.dirname(d)) { try { fs.rmdirSync(path.join(this.customs, d)); } catch { break; } }
    }
    const made = new Map();   // (a picture the editor made is called after what is in it: one that is there is the same)
    for (const [rel, what] of want) {
      const dir = path.dirname(rel), base = path.basename(rel);
      if (base.startsWith(MADE_PIC)) { if (!made.has(dir)) made.set(dir, namesIn(path.join(this.customs, dir))); if (made.get(dir).has(base)) continue; }
      // (a picture packs brought never changes: one that is there is the same)
      if (what.same) { try { if (fs.statSync(path.join(this.customs, rel)).size === fs.statSync(what.file).size) continue; } catch { /* not there yet */ } }
      const file = path.join(this.customs, rel), data = typeof what === 'string' ? Buffer.from(what) : what.data;
      // (neither what it is made from nor the file itself has changed since it was last looked at: nothing is read)
      const from = data ? crypto.createHash('sha1').update(data).digest('base64') : standing(what.file), was = this.kept.get(rel);
      if (was && from && was.from === from && was.to === standing(file)) continue;
      const bytes = data || fs.readFileSync(what.file);
      let same = false;
      try { same = fs.readFileSync(file).equals(bytes); } catch { /* not there yet */ }
      if (!same) writeFile(file, bytes);
      this.kept.set(rel, { from, to: standing(file) });
    }
    for (const rel of this.kept.keys()) if (!want.has(rel)) this.kept.delete(rel);
    this.wrote = new Set(want.keys());
    writeFile(this.writtenFile, JSON.stringify([...this.wrote].sort(), null, 1));
  }

  // ---------------------------------------------------------------- what is published, and serving it
  /** Every published thing by kind, and the asset files and String files they stand in for. */
  published() {
    if (this.index) return this.index;
    const things = [], extras = [], files = new Map(), adds = new Map(), strings = new Map(), made = { job: new Map(), skill: new Map(), gskill: new Map(), gjob: new Map(), mobskill: new Map(), ui: new Map(), login: new Map(), cash: new Map(), hair: new Map(), face: new Map(), skin: new Map(), salon: new Map(), emote: new Map(), hits: new Map(), locale: new Map() }, items = new Map();
    // (a quest of a class that isn't published isn't either: it would be there for everyone)
    const live = this.lines(true), waiting = this.lines();
    for (const k of Object.keys(KINDS)) {
      const dir = path.join(this.dir, KINDS[k].dir, 'published');
      let names = [];
      try { names = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)); } catch { /* none of this kind */ }
      for (const f of names) {
        const file = path.join(dir, f), id = Number(f.slice(0, -5));
        const rec = readJson(file);
        if (!rec?.tree || (k === 'equip' && !rec.folder) || (k === 'quest' && waiting.has(id) && !live.has(id))) continue;
        if (made[k]) { made[k].set(id, { tree: rec.tree, words: cleanWords(k, rec.words) }); things.push({ k, id, file, p: null, parts: [] }); continue; }
        const p = this.place(k, id, rec.folder), thing = { k, id, file, p, parts: this.filesOf(k, id, rec.folder) };
        things.push(thing);
        if (rec.sounds || rec.does) extras.push({ k, id, ...this.extrasOf(k, rec) });
        if (k === 'pet') { thing.adds = petParts(id, rec.pet, this.dressedFor(rec.pet?.like), rec.tree); for (const [rel, lay] of thing.adds) { if (!adds.has(rel)) adds.set(rel, []); adds.get(rel).push({ file, lay }); } }
        if (k === 'item' && rec.tree.own) items.set(id, rec.tree);
        for (const f of thing.parts) { if (!files.has(f.rel)) files.set(f.rel, []); files.get(f.rel).push(thing); }
        if (!p.string) continue;
        if (!strings.has(p.string)) strings.set(p.string, []);
        strings.get(p.string).push(thing);
      }
    }
    const written = madeFiles(made.job, made.skill, (rel) => this.baseJson(rel), made.gskill, made.gjob), looks = [...made.ui.values(), ...made.login.values()].map((l) => l.tree);
    for (const look of looks) for (const [rel, over] of Object.entries(look)) if (isLookFile(rel) && Object.keys(over || {}).length) written.set(rel, dressed(this.baseJson(rel), over));
    if (made.mobskill.size) written.set(MOBSKILL_FILE, withMobSkills(this.baseJson(MOBSKILL_FILE), made.mobskill));
    const shop = this.shopFileOf(new Map([...made.cash].map(([sn, c]) => [sn, c.tree])));
    if (shop) written.set(CASH_FILE, shop);
    if (made.locale.size) for (const [rel, tree] of this.localeFiles(made.locale)) written.set(rel, tree);
    const player = this.playerFiles(made, items);
    for (const [rel, tree] of [...player.files, ...this.extraTrees(extras)]) written.set(rel, tree);
    // (a file a look of yours is in may have something of a pet's too: its name tag, its balloon)
    for (const [rel, list] of adds) if (written.has(rel)) { const tree = structuredClone(written.get(rel)); for (const a of list) a.lay(tree); written.set(rel, tree); }
    if (player.names.length) strings.set('Eqp', [...(strings.get('Eqp') || []), ...player.names]);
    return (this.index = { things, files, adds, strings, classes: made.job, gameJobs: made.gjob, looks, made: written, player });
  }
  /** An asset file (no .json) as players get it, as a tree; null when nothing published touches it. `extra` adds one more thing ({ k, id, rec }) for an export. */
  fileTree(rel, extra = null) {
    const more = extra ? { ...extra, parts: this.filesOf(extra.k, extra.id, extra.rec.folder) } : null;
    const list = [...(this.published().files.get(rel) || []).map((t) => ({ ...t, rec: readJson(t.file) })), ...(more && more.parts.some((f) => f.rel === rel) ? [more] : [])];
    if (!list.length && !this.published().adds.has(rel)) return null;
    const at = (t) => t.parts.find((f) => f.rel === rel), adds = this.published().adds.get(rel) || [];
    /** What pets put into a file they share, laid over it. */
    const lay = (tree) => { for (const a of adds) a.lay(tree); return tree; };
    if (!list.length) return lay(this.playersJson(rel) || {});
    if (!at(list[0]).node) { const tree = list[list.length - 1].rec?.tree || null; return tree && adds.length ? lay(structuredClone(tree)) : tree; }
    // items and quests: the file the assets keep for these numbers (or an empty one), with yours in it
    const tree = this.playersJson(rel) || {};
    for (const t of list) {
      const f = at(t);
      let value = f.part ? t.rec?.tree?.[f.part] : t.rec?.tree;
      if (t.k === 'item') value = this.playerItem(t.id, value);
      if (!value || typeof value !== 'object') continue;
      tree[f.node] = value;
      if (Array.isArray(tree._order) && !tree._order.includes(f.node)) tree._order.push(f.node);
    }
    if (rel === 'Quest/Check.img') lineChecks(this.published().classes, tree, this.published().gameJobs);
    return lay(tree);
  }
  /** A String file with the published words in it (and `extra`'s), as a tree; null when none touch it. */
  stringTree(file, extra = null) {
    if (!file) return null;
    const list = [...(this.published().strings.get(file) || []).map((t) => ({ ...t, rec: readJson(t.file) })), ...(extra && this.place(extra.k, extra.id, extra.rec.folder).string === file ? [{ ...extra, p: this.place(extra.k, extra.id, extra.rec.folder) }] : [])];
    if (!list.length) return null;
    const tree = this.packs()?.adds.has(`String/${file}.img`) ? this.playersJson(`String/${file}.img`) : structuredClone(this.string(file));
    for (const t of list) {
      if (!t.rec) continue;
      for (const [at, words] of t.names || [[t.p.at, cleanWords(t.k, t.rec.words)]]) {
        if (t.k === 'map') for (const region of Object.values(tree)) if (region && typeof region === 'object') delete region[t.id];
        let n = tree;
        for (const key of at.slice(0, -1)) n = (n[key] ??= {});
        const last = at[at.length - 1], had = n[last] && typeof n[last] === 'object' ? n[last] : {};
        n[last] = { ...had, ...words };
        for (const w of ['desc', 'func']) if (n[last][w] === '' && !(w in had)) delete n[last][w];   // (no empty lines added to one that had none)
      }
    }
    return tree;
  }
  /** The sets made of the pictures brought in for maps: objects (custom / pictures / <name> / 0), tiles (custom / <name> / 0) and backgrounds. */
  pictureSet(which) {
    const pics = this.pictures('map');
    if (!pics.length) return null;
    const canvas = (p, origin) => ({ origin, z: 0, _w: p.w, _h: p.h, _canvas: `_custom/maps/${p.name}.png` });
    if (which === 'Obj') return { pictures: Object.fromEntries(pics.map((p) => [p.name, { 0: { 0: canvas(p, [Math.round(p.w / 2), p.h]) } }])) };
    if (which === 'Tile') return Object.fromEntries(pics.map((p) => [p.name, { 0: canvas(p, [0, 0]) }]));
    return { back: Object.fromEntries(pics.map((p) => [String(p.no), canvas(p, [0, 0])])) };
  }
  /** Whether an asset file (no .json) is one of yours: the sheets' route leaves those to resolve(). */
  isLive(rel) { return this.published().files.has(rel) || this.published().adds.has(rel); }
  /** What to send for a path under /assets: { text } (JSON), { file } (a picture), or null to go on to the assets. */
  resolve(url) {
    const pic = PIC_URL.exec(url);
    if (pic) { const file = path.join(this.dir, pic[1], 'pictures', `${pic[2]}.png`); return fs.existsSync(file) ? { file } : null; }
    // a track brought in, at once: it is only put with the assets a moment later
    const song = url.startsWith(`/Sound/${MUSIC}.img/`) && /^([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.mp3$/.exec(url.split('/').pop());
    if (song) { const file = path.join(this.musicDir(), `${song[1]}.mp3`); return fs.existsSync(file) ? { file } : null; }
    if (url.endsWith('.png')) { const file = this.packPicture(url.slice(1)); return file ? { file, pack: true } : null; }
    if (!url.endsWith('.img.json')) return null;
    // an NPC or a monster you have a draft of looks, and is called, as in the draft: on a map being edited it is seen
    // before it is published (players get none of this: it is the editor's page that asks here)
    const life = /^\/(?:(Npc|Mob|Reactor)\/(\d{7})|String\/(Npc|Mob))\.img\.json$/.exec(url), k = (life?.[1] || life?.[3])?.toLowerCase();
    if (life?.[1]) { const rec = readJson(this.draftFile(k, Number(life[2]))); if (rec?.tree) return { text: JSON.stringify(rec.tree) }; }
    if (life?.[3]) {
      const drafts = [...this.own(k)].filter(([, o]) => o.draft).map(([id]) => [id, readJson(this.draftFile(k, id))]).filter(([, r]) => r);
      if (drafts.length) { const tree = this.stringTree(life[3]) || { ...this.string(life[3]) }; for (const [id, r] of drafts) tree[id] = { ...tree[id], ...cleanWords(k, r.words) }; return { text: JSON.stringify(tree) }; }
    }
    const rel = url.slice(1, -5), pub = this.published(), set = /^Map\/(Obj|Tile|Back)\/custom\.img$/.exec(rel)?.[1] || null;
    if (!set && pub.made.has(rel)) return { text: JSON.stringify(pub.made.get(rel)) };
    if (!set && !pub.adds.has(rel) && !(rel.startsWith('String/') ? pub.strings.has(rel.slice(7, -4)) : pub.files.has(rel))) {
      // not one of yours: what packs brought, which the editor's page has whether it is in the game or not
      if (this.packs()?.files.has(rel)) return { file: this.baseFile(rel), pack: true };
      if (!this.packs()?.adds.has(rel)) return null;
      if (!this.texts.has(rel)) this.texts.set(rel, { text: JSON.stringify(this.baseJson(rel)) });
      return this.texts.get(rel);
    }
    if (this.texts.has(rel)) return this.texts.get(rel);
    const tree = set ? this.pictureSet(set) : rel.startsWith('String/') && !pub.adds.has(rel) ? this.stringTree(rel.slice(7, -4)) : this.fileTree(rel);
    const out = tree ? { text: JSON.stringify(this.packs()?.adds.has(rel) ? this.withPacks(rel, tree) : tree) } : null;
    this.texts.set(rel, out);
    return out;
  }
  /** The files players get from here, each with a version: what the client asks for them by. */
  versions() {
    const out = {}, pub = this.published();
    for (const [rel, list] of pub.files) out[rel] = list.length > 3 ? `${list.length}.${list.map((t) => stamp(t.file)).sort().pop()}` : list.map((t) => stamp(t.file)).join('.');
    for (const [rel, list] of pub.adds) out[rel] = [out[rel], ...list.map((t) => stamp(t.file))].filter(Boolean).join('.').slice(-120);
    for (const [file, list] of pub.strings) out[`String/${file}.img`] = list.map((t) => stamp(t.file)).sort().pop();
    if (this.pictures('map').length) { const v = stamp(path.join(this.dir, 'maps', 'pictures')); for (const set of ['Obj', 'Tile', 'Back']) out[`Map/${set}/${SET}.img`] = v; }
    return out;
  }

  // ---------------------------------------------------------------- finding
  own(k) {
    const own = new Map(), kind = KINDS[k];
    const scan = (dir, key) => { try { for (const f of fs.readdirSync(dir)) if (/^\d+\.json$/.test(f)) { const id = Number(f.slice(0, -5)); own.set(id, { ...(own.get(id) || {}), [key]: true }); } } catch { /* none yet */ } };
    scan(path.join(this.dir, kind.dir), 'draft'); scan(path.join(this.dir, kind.dir, 'published'), 'live');
    return own;
  }
  /** What the game's pages of the world map are called: by what the areas that open them say, else by where their first map is. */
  gamePageNames() {
    if (this.pageNames) return this.pageNames;
    const trees = new Map(), names = new Map(), out = new Map();
    let files = [];
    try { files = fs.readdirSync(path.join(this.assets, 'Map', 'WorldMap')); } catch { /* none */ }
    for (const f of files) { const id = /\.img\.json$/.test(f) ? pageId(f.slice(0, -9)) : null; if (id !== null) trees.set(id, this.baseJson(pageFile(id)) || {}); }
    for (const tree of trees.values()) for (const [, l] of pageRows(tree.MapLink)) if (l.toolTip && !names.has(pageId(l.link?.linkMap))) names.set(pageId(l.link?.linkMap), l.toolTip);
    for (const [id, tree] of [...trees].sort((a, b) => a[0] - b[0])) { const first = pageRows(tree.MapList).flatMap(([, s]) => Object.values(s.mapNo || {}))[0]; out.set(id, id === TOP_PAGE ? 'The world' : names.get(id) || this.wordsOf('map', first).streetName || pageName(id)); }
    return (this.pageNames = out);
  }
  /** Every page of the world map as it is here: [{ id, name, back (the page it goes back to), opens: [pages], maps: [their numbers], draft, live, game, came }]. */
  worldPages() {
    const own = this.own('worldmap'), out = [];
    for (const id of [...new Set([...this.gamePageNames().keys(), ...own.keys()])].sort((a, b) => a - b)) {
      const st = own.get(id) || {}, rec = own.has(id) ? readJson(st.draft ? this.draftFile('worldmap', id) : this.liveFile('worldmap', id)) : null, tree = rec?.tree || this.baseJson(pageFile(id)) || {};
      out.push({ id, name: rec?.words?.name || this.gamePageNames().get(id) || '', back: pageId(tree.info?.parentMap), opens: pageRows(tree.MapLink).map(([, l]) => pageId(l.link?.linkMap)).filter((n) => n !== null), maps: [...new Set(pageRows(tree.MapList).flatMap(([, s]) => Object.values(s.mapNo || {}).map(Number)))], draft: !!st.draft, live: !!st.live, game: this.gamePageNames().has(id), came: !!rec?.origin && rec.origin !== this.originOf('worldmap', id) });
    }
    return out;
  }
  /** How many of each kind are yours. */
  ownCounts() { return Object.fromEntries(Object.keys(KINDS).map((k) => [k, this.own(k).size])); }
  /**
   * Things of a kind by number or by a word in their name; with nothing asked for, your own. Rows: { id, name, sub, draft, live }.
   * `pets`: of the equips, only those pets wear ('1': the game's few are listed unasked), only mounts and saddles ('mounts'), or all but those ('0'). `all`: the game's too, unasked.
   */
  search(k, q, limit = 0, pets = null, all = false) {
    this.kind(k);
    const few = k === 'pet' || k === 'reactor' || k === 'worldmap' || (k === 'equip' && (pets === '1' || pets === 'mounts')) || (k === 'item' && ['chairs', 'effects', 'throwables'].includes(pets)), apart = k === 'item' && ['chairs', 'effects', 'throwables', 'others'].includes(pets) ? pets : null;
    const wanted = (id) => (apart ? (isChair(id) ? 'chairs' : isEffectItem(id) ? 'effects' : isThrowable(id) ? 'throwables' : 'others') === apart : k !== 'equip' ? true : pets === 'mounts' ? isMount(id) : pets === '1' ? isPetEquip(id) : pets !== '0' || (!isPetEquip(id) && !isMount(id)));
    limit ||= all || (apart && apart !== 'others') || pets === 'mounts' ? 800 : k === 'reactor' ? 1000 : k === 'gjob' || few ? 200 : 60;
    const own = this.own(k), lines = k === 'quest' ? this.lines() : null, words = String(q || '').trim().toLowerCase(), out = [], seen = new Set();
    const add = (id, name, sub) => { if (!seen.has(id) && out.length < limit && wanted(id)) { seen.add(id); out.push({ id, name: name || '', sub: sub || '', draft: !!own.get(id)?.draft, live: !!own.get(id)?.live, line: lines?.get(id)?.job }); } };
    const hit = (id, name, sub) => !words || String(id).startsWith(words) || `${sub || ''} ${name || ''}`.toLowerCase().includes(words);
    for (const id of [...own.keys()].sort((a, b) => a - b)) {
      const rec = readJson(own.get(id).draft ? this.draftFile(k, id) : this.liveFile(k, id)), w = rec?.words || {};
      const name = k === 'map' ? w.mapName : k === 'quest' ? rec?.tree?.QuestInfo?.name : k === 'cash' ? this.shopName(id) : k === 'emote' ? emoteOf(k, id)?.name : k === 'hits' ? GAME_HITS.name : w.name, sub = k === 'map' ? w.streetName : k === 'equip' ? rec?.folder : k === 'mobskill' ? this.mobSkillLine(id, rec?.tree) : k === 'quest' && lines.has(id) ? `${lines.get(id).className}: ${lines.get(id).name}` : '';
      if (hit(id, name, sub)) { add(id, name, sub); if (rec?.origin && rec.origin !== this.originOf(k, id) && out[out.length - 1]?.id === id) out[out.length - 1].came = true; }
    }
    if (k === 'gjob') { for (const id of GAME_JOB_IDS) { const n = gameJobName(id), before = beforeGame(id); if (hit(id, n, '')) add(id, n, before === null ? '' : `from ${gameJobName(before)}`); } return out; }
    if (k === 'cash') { if (words) for (const r of this.shopRows()) if (hit(r.sn, `${r.name} ${r.item}`, '')) add(r.sn, r.name, `item ${r.item}`); return out; }
    if ((!words && !few && !all) || MADE.has(k)) return out;   // (the game's pets and what they wear are few: all are listed)
    if (k === 'mobskill') { for (const [id, tree] of this.gameMobSkills()) { const n = gameSkillName(id), says = this.mobSkillLine(id, tree); if (hit(id, n, says)) add(id, n, says); } return out; }
    if (k === 'worldmap') { for (const [id, name] of this.gamePageNames()) if (hit(id, name, pageName(id))) add(id, name, pageName(id)); return out; }
    if (k === 'reactor') { for (const r of this.reactorRows().values()) if (hit(r.id, r.name, r.code)) add(r.id, r.name, r.code); return out; }
    if (isStyle(k)) { for (const r of this.gameStyles(k, words, limit)) add(r.id, r.name, `${r.colours.length} colours`); return out; }
    if (k === 'gskill') {
      for (const [d, n] of Object.entries(this.string('Skill'))) {
        if (!/^\d{7,8}$/.test(d)) continue;
        const job = gameJobName(gameBook(Number(d))) || '';
        if (hit(Number(d), n?.name, job) && this.inAssets(k, Number(d))) add(Number(d), n?.name, job);
      }
      return out;
    }
    if (k === 'map') { for (const region of Object.values(this.string('Map'))) for (const [id, n] of Object.entries(region || {})) if (n && typeof n === 'object' && hit(id, n.mapName, n.streetName)) add(Number(id), n.mapName, n.streetName); }
    else if (k === 'npc') { for (const [id, n] of Object.entries(this.string('Npc'))) if (hit(id, n?.name, n?.func)) add(Number(id), n?.name, n?.func); }
    else if (k === 'equip') { for (const [folder, list] of Object.entries(this.string('Eqp').Eqp || {})) for (const [id, n] of Object.entries(list || {})) if (hit(id, n?.name, folder)) add(Number(id), n?.name, folder === 'Taming' ? 'TamingMob' : folder); if (pets === 'mounts') { this.folderOf(0); for (const id of this.folders.keys()) if (isMount(id) && hit(id, CALLED_BY[id], 'TamingMob')) add(id, CALLED_BY[id], 'TamingMob'); } else if (few) for (const id of this.petEquips().keys()) if (hit(id, '', 'PetEquip') && this.folderOf(id)) add(id, '', 'PetEquip'); }   // (two of those have no name)
    else if (k === 'mob') { for (const [id, n] of Object.entries(this.string('Mob'))) if (/^\d+$/.test(id) && hit(id, n?.name, '')) add(Number(id), n?.name, ''); }
    else if (k === 'quest') { this.inAssets('quest', 1); for (const [id, name] of this.groups.get('Quest/QuestInfo.img')) if (/^\d+$/.test(id) && hit(id, name, '')) add(Number(id), name, ''); }
    else if (k === 'pet') { for (const [id, n] of Object.entries(this.string('Pet'))) if (/^\d+$/.test(id) && hit(id, n?.name, '') && this.inAssets(k, Number(id))) add(Number(id), n?.name, ''); }
    else for (const [dir, str] of Object.values(ITEM_CATS)) { const list = str === 'Etc' ? this.string('Etc').Etc : this.string(str); for (const [id, n] of Object.entries(list || {})) if (hit(id, n?.name, dir)) add(Number(id), n?.name, dir); }
    return out;
  }
  /** The names of the files in a folder of the assets (tile sets, object sets, backgrounds, reactors); your pictures' set first. */
  sets(rel) {
    const names = new Set();
    for (const dir of [this.assets, this.customs]) { try { for (const f of fs.readdirSync(path.join(dir, rel))) if (f.endsWith('.img.json') && f !== `${SET}.img.json`) names.add(f.slice(0, -9)); } catch { /* none */ } }
    const list = [...names].sort();
    return /^Map\/(Obj|Tile|Back)$/.test(rel) && this.pictures('map').length ? [SET, ...list] : list;
  }

  // ---------------------------------------------------------------- pictures
  picDir(k) { return path.join(this.dir, this.kind(k === 'login' ? 'ui' : k).dir, 'pictures'); }
  /** One picture of a folder, as pictures() lists it; null when it can't be read. */
  pictureRow(dir, name, folders, pics, numbers) {
    const file = path.join(dir, `${name}.png`);
    let size = null, st = null;
    try { st = fs.statSync(file); const fd = fs.openSync(file, 'r'), head = Buffer.alloc(33); fs.readSync(fd, head, 0, 33, 0); fs.closeSync(fd); size = pngSize(head); } catch { /* unreadable */ }
    const [folder, label] = pics[name] || ['', name];
    return size && { name, folder: folders.includes(folder) ? folder : '', label: String(label || name), ...size, bytes: st.size, at: Math.round(st.mtimeMs), no: numbers ? numbers[name] ?? null : undefined };
  }
  /** The pictures brought in for a kind: [{ name, folder ('' for none), label (what it is called there), w, h, bytes, at, no }] (no: its number in the background set, maps only). */
  pictures(k) {
    const dir = this.picDir(k), key = `${k}:${stamp(dir)}`;
    if (this.pics.get(k)?.key === key) return this.pics.get(k).list;
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.png') && PIC_NAME.test(f.slice(0, -4))).sort(); } catch { /* none yet */ }
    const numbers = k === 'map' ? readJson(path.join(dir, 'numbers.json')) || {} : null, { folders, pics } = this.picIndex(k);
    const list = names.map((f) => this.pictureRow(dir, f.slice(0, -4), folders, pics, numbers)).filter(Boolean);
    this.pics.set(k, { key, list });
    return list;
  }
  /**
   * The folders a kind's pictures are sorted into: { folders: [name], pics: { <picture>: [folder, what it is called
   * there] } }. They are only for finding pictures: each keeps its own name (no two of a kind have the same one), by
   * which everything uses it, so a picture can be moved without anything losing it.
   */
  picIndex(k) {
    const was = readJson(path.join(this.picDir(k), 'folders.json')), pics = Object.create(null);
    if (was?.pics && typeof was.pics === 'object') for (const [n, v] of Object.entries(was.pics)) if (Array.isArray(v)) pics[n] = v;
    return { folders: Array.isArray(was?.folders) ? was.folders : [], pics };
  }
  savePicIndex(k, index) { writeFile(path.join(this.picDir(k), 'folders.json'), JSON.stringify(index)); this.pics.delete(k); }
  folderName(name) {
    const n = String(name ?? '').trim().replace(/\s+/g, ' ');
    if (!FOLDER_NAME.test(n)) throw bad('A folder’s name is up to 40 characters, without / \\ : * ? " < > or |.');
    return n;
  }
  /**
   * A picture brought in. In a folder it is kept as <folder>_<name>, or with a number after it when another has that
   * name; one called the same in the same folder is replaced. `as`: it is kept by exactly `name`, called `label` (a zip's).
   */
  addPicture(k, name, buf, { folder = '', label = name, as = false } = {}) {
    if (!PIC_NAME.test(name) || !PIC_NAME.test(label)) throw bad('A picture’s name is letters, digits, - and _, up to 40 of them.');
    if (!Buffer.isBuffer(buf) || !pngSize(buf)) throw bad('That is not a PNG picture (or it is larger than 8192 pixels a side).');
    const dir = this.picDir(k), index = this.picIndex(k);
    folder = folder ? this.folderName(folder) : '';
    if (!as) {
      const list = this.pictures(k), there = list.find((p) => p.folder === folder && p.label === label), taken = new Set(list.map((p) => p.name));
      const base = (folder ? `${folder.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '') || 'folder'}_${label}` : label).slice(0, 40);
      name = there?.name ?? base;
      for (let i = 2; !there && taken.has(name); i++) name = `${base.slice(0, 39 - String(i).length)}_${i}`;
    }
    writeFile(path.join(dir, `${name}.png`), buf);
    if (folder || index.pics[name]) {
      if (folder && !index.folders.includes(folder)) index.folders.push(folder);
      if (folder || label !== name) index.pics[name] = [folder, label]; else delete index.pics[name];
      this.savePicIndex(k, index);
    }
    let numbers = null;
    if (k === 'map') {   // its number among the backgrounds is its own for good, so a map that uses it keeps pointing at it
      const file = path.join(dir, 'numbers.json');
      numbers = readJson(file) || {};
      if (!Object.hasOwn(numbers, name)) { numbers[name] = Object.values(numbers).reduce((m, n) => Math.max(m, n + 1), 0); writeFile(file, JSON.stringify(numbers)); }
    }
    this.pics.delete(k); this.changedSoon();
    return this.pictureRow(dir, name, index.folders, index.pics, numbers);   // (only this one is read: a zip can bring hundreds)
  }
  removePicture(k, name) {
    if (!PIC_NAME.test(name)) throw bad('No such picture.', 404);
    removeFile(path.join(this.picDir(k), `${name}.png`));
    const index = this.picIndex(k);
    if (index.pics[name]) { delete index.pics[name]; this.savePicIndex(k, index); }
    this.pics.delete(k); this.changedSoon();
  }
  addFolder(k, name) {
    const index = this.picIndex(k), n = this.folderName(name);
    if (index.folders.some((f) => f.toLowerCase() === n.toLowerCase())) throw bad(`There is a folder named ${n} already.`);
    index.folders.push(n); this.savePicIndex(k, index);
    return n;
  }
  /** Renames a folder; with no new name, takes it away (its pictures are then in no folder). */
  renameFolder(k, from, to) {
    const index = this.picIndex(k);
    if (!index.folders.includes(from)) throw bad('There is no such folder.', 404);
    const n = to ? this.folderName(to) : '';
    if (n && n !== from && index.folders.some((f) => f !== from && f.toLowerCase() === n.toLowerCase())) throw bad(`There is a folder named ${n} already.`);
    index.folders = n ? index.folders.map((f) => (f === from ? n : f)) : index.folders.filter((f) => f !== from);
    for (const v of Object.values(index.pics)) if (v[0] === from) v[0] = n;
    this.savePicIndex(k, index);
  }
  movePictures(k, names, to) {
    const index = this.picIndex(k), have = new Map(this.pictures(k).map((p) => [p.name, p]));
    if (to && !index.folders.includes(to)) throw bad('There is no such folder.', 404);
    for (const n of Array.isArray(names) ? names : []) { const p = have.get(n); if (p) index.pics[n] = [to || '', p.label]; }
    this.savePicIndex(k, index);
  }
}

// ---------------------------------------------------------------- pets
Object.assign(CustomStore.prototype, {
  /** The equips the assets have for pets: [number], each with the pets it has clothes for ({ equip: Set of pets }). */
  petEquips() {
    if (this.petWear) return this.petWear;
    this.petWear = new Map();
    for (const root of [this.assets, this.customs]) {
      let names = [];
      try { names = fs.readdirSync(path.join(root, 'Character/PetEquip')); } catch { /* none */ }
      for (const f of names) {
        const m = /^(018\d{5})\.img\.json$/.exec(f), rel = m && `Character/PetEquip/${m[1]}.img`;
        if (m && !this.petWear.has(Number(m[1]))) this.petWear.set(Number(m[1]), new Set(Object.keys(this.baseJson(rel) || {}).filter((n) => /^\d{7}$/.test(n)).map(Number)));
      }
    }
    for (const id of this.packs()?.ids.equip.keys() || []) if (this.folderOf(id) === 'PetEquip' && !this.petWear.has(id)) this.petWear.set(id, new Set(Object.keys(this.baseJson(`Character/PetEquip/${pad(id, 8)}.img`) || {}).filter((n) => /^\d{7}$/.test(n)).map(Number)));
    return this.petWear;
  },
  /** The mounts there are, and the saddles with the mounts each is drawn on: { mounts: [{ id, name }], saddles: [{ id, name, on }] }. */
  mountGear() {
    const of = this.packs();
    if (this.saddlesOn?.of !== of) this.saddlesOn = { of, at: new Map() };
    const own = this.own('equip'), all = this.search('equip', '', 0, 'mounts', true).filter((r) => { try { return own.has(r.id) || this.inAssets('equip', r.id); } catch { return false; } }).sort((a, b) => a.id - b.id), row = (r) => ({ id: r.id, name: r.name });
    const on = (id) => {
      if (own.has(id)) return riddenWith(this.mine('equip', id)?.tree);
      if (!this.saddlesOn.at.has(id)) this.saddlesOn.at.set(id, riddenWith(this.fromAssets('equip', id)?.tree));
      return this.saddlesOn.at.get(id);
    };
    return { mounts: all.filter((r) => [190, 193].includes(Math.floor(r.id / 10000))).map(row), saddles: all.filter((r) => isSaddle(r.id)).map((r) => ({ ...row(r), on: on(r.id) })) };
  },
  /** The equips there are clothes in for one of the game's pets: the game's, and those of yours that are published. */
  dressedFor(pet) {
    if (!pet) return [];
    const mine = new Map([...this.own('equip')].filter(([id, o]) => o.live && isClothes(id)).map(([id]) => [id, new Set(wearersOf(readJson(this.liveFile('equip', id))?.tree))]));
    return [...new Map([...this.petEquips(), ...mine])].filter(([, pets]) => pets.has(pet)).map(([equip]) => equip);
  },
  /** What the game has of one of its pets besides its file: what it says, and the Cash Shop foods it eats. */
  gamePet(id) {
    const food = Object.entries(this.baseJson(PET_FOOD) || {}).filter(([d, f]) => /^\d{8}$/.test(d) && numbered(f?.spec).some((k) => Number(f.spec[k]) === id)).map(([d]) => Number(d));
    return cleanPet({ lines: this.baseJson(PET_WORDS)?.[id], food });
  },
  /** The pictures of yours that published pets' clothes (or their tags and balloons: `parts`) are drawn with. */
  clothesPictures(pub, parts = ['clothes']) {
    const out = new Set(), have = new Set(this.pictures('pet').map((p) => p.name));
    for (const t of pub.things) if (t.k === 'pet') for (const m of JSON.stringify(parts.map((x) => readJson(t.file)?.pet?.[x] || {})).matchAll(/"_custom\/pets\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png"/g)) if (have.has(m[1])) out.add(m[1]);
    return [...out].sort();
  },
  /** What the page asks for about pets: the equips that dress them and the foods made for them, each with its name. */
  petThings() {
    const names = this.string('Eqp').Eqp?.PetEquip || {}, cash = this.string('Cash'), mine = this.own('equip'), own = [...mine.keys()].filter(isClothes);
    const trees = new Map(own.map((id) => [id, readJson(mine.get(id).draft ? this.draftFile('equip', id) : this.liveFile('equip', id))?.tree]));
    // (what is drawn for a pet on that pet's own board)
    const there = {}, icons = {}, likes = {};
    for (const [pet, o] of this.own('pet')) {
      const r = readJson(o.draft ? this.draftFile('pet', pet) : this.liveFile('pet', pet));
      for (const equip of Object.keys(r?.pet?.clothes || {})) (there[equip] ??= []).push(pet);
      if (typeof r?.tree?.info?.icon?._canvas === 'string') icons[pet] = r.tree.info.icon._canvas;
      if (r?.pet?.like) likes[pet] = r.pet.like;   // (it wears what that one of the game's wears)
    }
    const equips = [...new Set([...this.petEquips().keys(), ...own])].filter(isClothes).sort((a, b) => a - b);
    const foods = Object.keys(this.baseJson(PET_FOOD) || {}).filter((d) => /^\d{8}$/.test(d)).map(Number), ownFood = [...this.own('item').keys()].filter((id) => Math.floor(id / 10000) === 524);
    return {
      equips: equips.map((id) => ({ id, name: mine.has(id) ? this.nameOf('equip', id, { draft: !!mine.get(id).draft, live: !!mine.get(id).live }) : String(names[id]?.name || ''), pets: trees.has(id) ? wearersOf(trees.get(id)) : [...(this.petEquips().get(id) || [])], there: there[id] || [], own: mine.has(id), only: petsFor(trees.get(id)) })),
      icons, likes,
      foods: [...new Set([...foods, ...ownFood])].sort((a, b) => a - b).map((id) => ({ id, name: ownFood.includes(id) ? this.nameOf('item', id, this.state('item', id)) : String(cash[id]?.name || ''), own: ownFood.includes(id) })),
    };
  },
});

// ---------------------------------------------------------------- music
Object.assign(CustomStore.prototype, {
  musicDir() { return path.join(this.dir, 'music'); },
  /** The tracks brought in: [{ name, ms, bytes, at }]. */
  tracks() {
    const dir = this.musicDir(), key = `${stamp(dir)}:${stamp(path.join(dir, 'lengths.json'))}`;
    if (this.trackList?.key === key) return this.trackList.list;
    const lengths = readJson(path.join(dir, 'lengths.json')) || {};
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.mp3') && PIC_NAME.test(f.slice(0, -4))).sort(); } catch { /* none yet */ }
    const list = [];
    for (const f of names) {
      try { const st = fs.statSync(path.join(dir, f)), name = f.slice(0, -4); list.push({ name, ms: Number(lengths[name]) || 0, bytes: st.size, at: Math.round(st.mtimeMs) }); } catch { /* gone */ }
    }
    this.trackList = { key, list };
    return list;
  },
  /** A track brought in (an MP3), `ms` long; one of the same name is replaced. */
  addTrack(name, buf, ms) {
    if (!PIC_NAME.test(name)) throw bad('A track’s name is letters, digits, - and _, up to 40 of them.');
    if (!isMp3(buf)) throw bad('That is not an MP3 file.');
    const dir = this.musicDir();
    writeFile(path.join(dir, `${name}.mp3`), buf);
    const file = path.join(dir, 'lengths.json'), lengths = readJson(file) || {};
    lengths[name] = Number.isFinite(ms) && ms > 0 && ms <= MOST_MUSIC_MS ? Math.round(ms) : 0;
    writeFile(file, JSON.stringify(lengths));
    this.trackList = null; this.changedSoon();
    return this.tracks().find((t) => t.name === name);
  },
  removeTrack(name) {
    if (!PIC_NAME.test(name)) throw bad('No such track.', 404);
    const dir = this.musicDir(), file = path.join(dir, 'lengths.json'), lengths = readJson(file) || {};
    removeFile(path.join(dir, `${name}.mp3`));
    if (name in lengths) { delete lengths[name]; writeFile(file, JSON.stringify(lengths)); }
    this.trackList = null; this.changedSoon();
  },
  /** The music a map can play: the game's sets (Sound/Bgm*.img), each with its tracks, and the tracks brought in. */
  music() {
    if (!this.gameMusic) {
      const sets = new Map();
      for (const dir of [this.assets, this.customs]) {
        let files = [];
        try { files = fs.readdirSync(path.join(dir, 'Sound')).filter((f) => /^Bgm.*\.img\.json$/.test(f) && f !== `${MUSIC}.img.json`); } catch { /* none */ }
        for (const f of files) {
          if (dir === this.customs && this.written().has(`Sound/${f}`)) continue;
          const tree = readJson(path.join(dir, 'Sound', f)) || {};
          sets.set(f.slice(0, -9), Object.keys(tree).filter((k) => !k.startsWith('_') && tree[k]?._sound).sort((a, b) => a.localeCompare(b)));
        }
      }
      this.gameMusic = [...sets].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([set, names]) => ({ set, names })).filter((s) => s.names.length);
    }
    return { own: MUSIC, tracks: this.tracks(), sets: this.gameMusic };
  },
});

// ---------------------------------------------------------------- the quests an NPC gives or takes back
Object.assign(CustomStore.prototype, {
  /** A big file of the assets (or the customs folder's own), read once and again only when it changes. */
  bigJson(rel) {
    const file = this.baseFile(rel), at = stamp(file);
    this.big ??= new Map();
    const kept = this.big.get(rel);
    if (kept?.file === file && kept.at === at) return kept.tree;
    const tree = readJson(file) || {};
    this.big.set(rel, { file, at, tree });
    return tree;
  },
  /**
   * The quests NPC `npc` gives (Check 0 names it) or takes back (Check 1): the game's, and your own drafts and
   * published ones in place of theirs. [{ id, name, gives, takes, draft, live }]
   */
  npcQuests(npc) {
    if (!Number.isInteger(npc) || npc < 1 || npc > 9999999) throw bad('That is not an NPC’s number.');
    const check = this.bigJson('Quest/Check.img'), info = this.bigJson('Quest/QuestInfo.img'), own = this.own('quest'), out = [];
    const ids = new Set([...Object.keys(check).filter((k) => /^\d+$/.test(k)).map(Number), ...own.keys()]);
    for (const id of ids) {
      const o = own.get(id), rec = o ? readJson(o.draft ? this.draftFile('quest', id) : this.liveFile('quest', id)) : null;
      const c = rec?.tree?.Check || check[id], gives = Number(c?.[0]?.npc) === npc, takes = Number(c?.[1]?.npc) === npc;
      if (!gives && !takes) continue;
      out.push({ id, name: String((rec?.tree?.QuestInfo || info[id])?.name ?? ''), gives, takes, draft: !!o?.draft, live: !!o?.live });
    }
    return out.sort((a, b) => a.id - b.id);
  },
});

// ---------------------------------------------------------------- classes and skills of your own
Object.assign(CustomStore.prototype, {
  /** One of yours as it is now: the draft, else what is published. */
  mine(k, id) { return readJson(this.draftFile(k, id)) || readJson(this.liveFile(k, id)); },
  /** The quests one's questlines are made of. */
  questsOf(k, id, tree) { return k === 'job' ? jobsOf(id, tree).flatMap((j) => j.quests) : k === 'gjob' ? gameQuests(tree) : []; },
  /** The pictures of yours a tree uses that aren't here, by name. */
  picturesGone(tree) {
    const gone = new Set(), walk = (o) => {
      for (const v of Object.values(o)) {
        if (!v || typeof v !== 'object') continue;
        const m = typeof v._canvas === 'string' ? /^_custom\/([a-z]+)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/.exec(v._canvas) : null;
        if (m && !fs.existsSync(path.join(this.dir, m[1], 'pictures', `${m[2]}.png`)) && !fs.existsSync(path.join(this.customs, 'Skill', v._canvas))) gone.add(m[2]);
        walk(v);
      }
    };
    if (tree && typeof tree === 'object') walk(tree);
    return [...gone];
  },
  /** The quests that are part of a class's questlines, or of one to a job of the game's: number -> { kind, job (the class or that job), className, id, name (the job it leads to), tier, from, level, at, of, before, live }. `live`: as published. */
  lines(live = false) {
    const out = new Map(), all = (k) => new Map([...this.own(k).keys()].sort((a, b) => a - b).map((id) => [id, live ? readJson(this.liveFile(k, id)) : this.mine(k, id)]).filter(([, rec]) => rec?.tree)), classes = all('job');
    const list = linesOf(classes, all('gjob'));
    for (const j of list) {
      const from = list.find((x) => x.kind === j.kind && x.owner === j.owner && x.id === j.from)?.name || gameJobName(j.from) || 'Beginner';
      j.quests.forEach((q, i) => { if (!out.has(q)) out.set(q, { kind: j.kind, job: j.owner, className: j.ownerName, id: j.id, name: j.name, tier: j.tier, from, level: j.level, at: i + 1, of: j.quests.length, before: j.quests[i - 1] || null, live: fs.existsSync(this.liveFile(j.kind, j.owner)) }); });
    }
    return out;
  },
  lineOf(quest) { return this.lines().get(quest) || null; },
  /** The files of the customs folder one of yours goes into. */
  madeFilesOf(k, id, tree) {
    if (k === 'cash') return [CASH_FILE];
    if (k === 'salon') return [];
    if (k === 'mobskill') return [MOBSKILL_FILE];
    if (k === 'emote') return [CHANGED_FILE];
    if (k === 'hits') return [HITS_FILE];
    if (k === 'locale') return [LOCALE_INDEX, ...Object.keys(tree?.texts || {}).map((rel) => `${LOCALE_DIR}/${id}/${rel}`)];
    if (isStyle(k)) return makeStyle(k, id, tree || {}, () => ({})).files.map((f) => f.rel);
    if (isLook(k)) return Object.keys(tree || {}).filter(isLookFile);
    if (GAME.has(k)) return [...this.filesOf(k, id).map((f) => f.rel), ...(tree?.own?.sound ? ['Sound/Skill.img'] : [])];
    return k === 'job' ? ['Etc/CustomJobs.img', ...jobsOf(id, tree).map((j) => bookFile(j.id)), 'String/Skill.img'] : [...skillJobs(tree).map(bookFile), 'String/Skill.img'];
  },
  /**
   * What players really get of one of yours: { live, draft, waits (its draft was changed since), at, files: [{ file, same,
   * why, client }], client, clientDown }. `same`: the customs folder has what was published; `client`: what the game
   * client's own address hands out ("same", or what is wrong), where Editor.ClientUrl says where that is.
   */
  async served(k, id) {
    this.checkId(k, id);
    const live = this.liveFile(k, id), out = { live: fs.existsSync(live), draft: fs.existsSync(this.draftFile(k, id)), waits: false, at: null, files: [], client: !!this.clientUrl };
    if (!out.live) return out;
    out.at = fs.statSync(live).mtimeMs; out.waits = this.waits(k, id);
    const rec = readJson(live), pub = this.published(), thing = pub.things.find((t) => t.k === k && t.id === id), rels = new Map();
    if (thing?.p) { for (const f of thing.parts) rels.set(`${f.rel}.json`, () => this.fileTree(f.rel)); for (const [rel] of thing.adds || []) rels.set(`${rel}.json`, () => this.fileTree(rel)); if (thing.p.string) rels.set(`String/${thing.p.string}.img.json`, () => this.stringTree(thing.p.string)); if (rec?.sounds) rels.set(`${SOUND_FILE[k]}.json`, () => pub.made.get(SOUND_FILE[k])); if (k === 'reactor' && this.doesOf(id, rec)) for (const f of [REACTOR_DROPS, scriptFile(id)]) rels.set(f, null); }
    else for (const rel of this.madeFilesOf(k, id, rec?.tree)) if (pub.made.has(rel)) rels.set(`${rel}.json`, () => pub.made.get(rel));
    // the pictures of the person's own it uses, and on a map the sets they are in
    const text = JSON.stringify(rec?.tree || {}), pics = new Set([...text.matchAll(/_custom\/[^"]+?\.png/g)].map((m) => m[0]));
    if (k === 'map') for (const [set, key] of [['Obj', 'oS'], ['Tile', 'tS'], ['Back', 'bS']]) if (text.includes(`"${key}":"${SET}"`)) rels.set(`Map/${set}/${SET}.img.json`, () => this.pictureSet(set));
    if (KINDS[k].family && k !== 'ui' && k !== 'login') for (const p of [...pics].slice(0, 60)) rels.set(`${KINDS[k].family}/${p}`, null);
    for (const [file, want] of rels) {
      const here = (() => { try { return fs.readFileSync(path.join(this.customs, file)); } catch { return null; } })(), f = { file, same: true };
      if (!here) Object.assign(f, { same: false, why: 'it isn’t there' });
      else if (want) { const tree = want(); if (tree && here.toString('utf8') !== JSON.stringify(tree)) Object.assign(f, { same: false, why: 'something else is in it' }); }
      out.files.push(f);
      if (!this.clientUrl || out.clientDown || !here) continue;
      try {
        const r = await fetch(`${this.clientUrl.replace(/\/$/, '')}/assets/${file.split('/').map(encodeURIComponent).join('/')}`, { signal: AbortSignal.timeout(6000), cache: 'no-store' });
        f.client = !r.ok ? `answers ${r.status}` : Buffer.from(await r.arrayBuffer()).equals(here) ? 'same' : 'not the same file';
      } catch (e) { out.clientDown = e.name === 'TimeoutError' ? 'no answer in 6 seconds' : e.cause?.code || e.message; }
    }
    return out;
  },
  /** One of the game's own monster skills, with every picture in it; null when it has none of that number. */
  gameMobSkill(id) { return this.gameMobSkills().get(id) || null; },
  /** All of them: number -> its part of the file. */
  gameMobSkills() {
    const file = this.bigJson(MOBSKILL_FILE);
    if (this.mobSkillsOf?.file === file) return this.mobSkillsOf.all;
    const all = new Map();
    for (const type of Object.keys(EFFECTS)) for (const [level, node] of Object.entries(file[type]?.level || {})) if (/^\d+$/.test(level) && node && typeof node === 'object') all.set(Number(type) * 1000 + Number(level), inline(node, [file, file[type], file[type].level, node]));
    this.mobSkillsOf = { file, all };
    return all;
  },
  /** The pictures a new one starts with: those the game's own of that kind have, from the first that has each. */
  mobSkillStart(type) {
    if (!canMake(type)) throw bad('Monsters can’t do that.', 404);
    const out = {};
    for (const [id, tree] of this.gameMobSkills()) if (partsOfSkill(id).type === type) for (const k of EFFECTS[type].looks) if (!out[k] && tree[k] && typeof tree[k] === 'object') out[k] = structuredClone(tree[k]);
    return out;
  },
  mobSkillLine(id, tree) { return tree ? describeMobSkill(id, tree, (n) => this.string('Mob')[n]?.name || this.nameOf('mob', n, this.state('mob', n)) || `monster ${n}`) : ''; },
  /** Every monster of yours that uses each monster skill: number -> [{ id, name }] (what a skill of yours does with others counts too). */
  mobSkillUsers(id) {
    const { type, level } = partsOfSkill(id), out = [];
    for (const mob of this.own('mob').keys()) {
      const rec = this.mine('mob', mob), info = rec?.tree?.info || {}, is = (s, k = 'skill') => Number(s?.[k]) === type && Number(s?.level) === level;
      if (Object.values(info.skill || {}).some((s) => is(s)) || Object.entries(rec?.tree || {}).some(([p, v]) => /^attack/.test(p) && is(v?.info, 'disease'))) out.push({ kind: 'mob', id: mob, name: rec.words?.name || '' });
    }
    for (const other of this.own('mobskill').keys()) { const rec = this.mine('mobskill', other); if (Object.values(rec?.tree?.also || {}).some((a) => Number(a?.skill) === type && Number(a?.level) === level)) out.push({ kind: 'mobskill', id: other, name: rec.words?.name || '' }); }
    return out;
  },
  /** Whether one has a draft that differs from what is published. */
  waits(k, id) { const a = this.draftFile(k, id), b = this.liveFile(k, id); return fs.existsSync(a) && (!fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b))); },
  /** Every class of yours with its jobs and their quests, and every skill of yours with the jobs that have it. */
  made() {
    const quest = (id) => {
      const rec = this.mine('quest', id) || (this.inAssets('quest', id) ? this.fromAssets('quest', id) : null), c = rec?.tree?.Check || {};
      return { id, here: !!rec, name: String(rec?.tree?.QuestInfo?.name ?? ''), gives: Number(c[0]?.npc) || 0, takes: Number(c[1]?.npc) || 0, live: fs.existsSync(this.liveFile('quest', id)), waits: this.waits('quest', id) };
    };
    const list = (k) => [...this.own(k)].sort(([a], [b]) => a - b).map(([id, o]) => ({ id, o, rec: this.mine(k, id) })).filter((x) => x.rec?.tree);
    return {
      gameJobs: list('gjob').map(({ id, o, rec }) => ({ id, name: rec.words?.name || gameJobName(id), draft: !!o.draft, live: !!o.live, quests: gameQuests(rec.tree).map(quest) })),
      classes: list('job').map(({ id, o, rec }) => ({ id, name: rec.words?.name || '', ...(Number(rec.tree?.wears) ? { wears: Number(rec.tree.wears) } : null), draft: !!o.draft, live: !!o.live, jobs: jobsOf(id, rec.tree).map((j) => ({ ...j, quests: j.quests.map(quest) })) })),
      skills: list('skill').map(({ id, o, rec }) => ({ id, name: rec.words?.name || '', type: rec.tree.own?.type || '', passive: isPassive(rec.tree), max: topOf(rec.tree), jobs: skillJobs(rec.tree), draft: !!o.draft, live: !!o.live, waits: this.waits('skill', id) })),
    };
  },
  /** The skills the game gives one of its jobs, as they are now: [{ id, name, max, icon, hidden, draft, live }]. */
  gameJobSkills(job) {
    if (!gameJobName(job)) throw bad(`The game has no job ${job}.`, 404);
    const own = this.own('gskill');
    return Object.keys(this.bigJson(bookFile(job)).skill || {}).filter((d) => /^\d+$/.test(d)).map((d) => {
      const id = Number(d), o = own.get(id), rec = o ? this.mine('gskill', id) : null, t = rec?.tree || this.bigJson(bookFile(job)).skill[d];
      return { id, name: (rec ? rec.words?.name : this.string('Skill')[d]?.name) || '', max: topOf(t), game: topOf(this.bigJson(bookFile(job)).skill[d]), icon: t.icon && typeof t.icon._canvas === 'string' ? t.icon : null, hidden: !!t.invisible, draft: !!o?.draft, live: !!o?.live };
    });
  },
  /** What the Skills window shows of a job, the game's or one of yours: { name, icon, skills: [{ name, icon }] }, its first four. */
  jobWindow(job) {
    let book = null; try { const file = path.join(this.customs, `${bookFile(job)}.json`); book = isMadeJob(job) ? JSON.parse(fs.readFileSync(file, 'utf8')) : this.bigJson(bookFile(job)); } catch { /* (one of yours that isn't published) */ }
    const pic = (n) => (typeof n?._canvas === 'string' ? `Skill/${n._canvas.replace(/\.png$/, '')}` : null), icon = book?.info?.icon, words = isMadeJob(job) && book ? JSON.parse(fs.readFileSync(path.join(this.customs, 'String/Skill.img.json'), 'utf8')) : this.bigJson('String/Skill.img'), made = isMadeJob(job) ? this.made() : null, own = made?.classes.flatMap((c) => c.jobs).find((j) => j.id === job);
    if (book?.skill) return { name: words[pad(job, 3)]?.bookName || own?.name || gameJobName(job) || `Job ${job}`, icon: pic(icon) ? { p: pic(icon), w: icon._w, h: icon._h } : null, skills: (Array.isArray(book.skill._order) ? book.skill._order : Object.keys(book.skill)).filter((d) => /^\d+$/.test(d) && book.skill[d] && !book.skill[d].invisible).slice(0, 4).map((d) => ({ name: words[d]?.name || '', icon: pic(book.skill[d].icon) })) };
    return { name: own?.name || `Job ${job}`, icon: null, skills: (made?.skills || []).filter((s) => s.jobs.includes(job)).slice(0, 4).map((s) => ({ name: s.name, icon: null })) };
  },
  /** A free number for a new one: `from` is a quest's lowest, or what a class fights as (1 to 5). */
  free(k, from) {
    if (k === 'wear' || k === 'tool') { for (const n of k === 'tool' ? toolNumbers() : clothesNumbers()) { const s = this.state('equip', n); if (!s.assets && !s.draft && !s.live) return n; } throw bad('There is no number left for another one.'); }
    if (isStyle(k)) return this.freeStyle(k);
    if (k === 'worldmap') { for (let n = OWN_PAGES[0]; n <= OWN_PAGES[1]; n++) { const s = this.state(k, n); if (!s.assets && !s.draft && !s.live) return n; } throw bad('There is no number left for another page.'); }
    if (k === 'locale') { const own = this.own(k); for (let n = ENGLISH + 1; n <= KINDS.locale.max; n++) if (!own.has(n)) return n; throw bad('There is no number left for another one.'); }
    if (k === 'chair') return this.freeItem(...CHAIR_OWN);
    if (k === 'effect') return this.freeItem(...EFFECT_OWN);
    if (THROWN[k]) return this.freeItem(...THROWN[k].own);
    if (k === 'mount' || k === 'saddle') { for (const n of mountNumbers(k === 'saddle')) { const s = this.state('equip', n); if (!s.assets && !s.draft && !s.live) return n; } throw bad('There is no number left for another one.'); }
    if (k === 'mobskill') {
      if (!canMake(from)) throw bad('Say what it does first: the number of one of the things a monster can do.');
      const n = ownSkillNumbers(from).find((x) => { const s = this.state(k, x); return !s.assets && !s.draft && !s.live; });
      if (!n) throw bad(`There are ${OWN_LEVELS[1] - OWN_LEVELS[0] + 1} skills of yours that do that already, which is all there is room for.`);
      return n;
    }
    if (k === 'npc') { for (let n = 9991000; n < 9999000; n++) { const s = this.state(k, n); if (!s.assets && !s.draft && !s.live) return n; } throw bad('There is no number left for another one.'); }
    const all = k === 'job' ? classNumbers(from) : Array.from({ length: k === 'skill' ? MOST_SKILLS : isLook(k) ? KINDS[k].max : 2767 }, (_, i) => (k === 'quest' ? 30000 : k === 'pet' ? PET_OWN : 1) + i).filter((n) => k !== 'pet' || n <= PET_MAX);
    if (!['pet', 'job', 'skill', 'quest', 'ui', 'login', 'locale'].includes(k)) throw bad('No such list.', 404);
    const id = all.find((n) => { const s = this.state(k, n); return !s.assets && !s.draft && !s.live; });
    if (!id) throw bad(k === 'job' ? 'You have six classes that fight as that already, which is all there is room for.' : 'There is no number left for another one.');
    return id;
  },
  /** The game's own skills by number or name, to borrow looks and sounds from: [{ id, name, sounds }]. */
  gameSkills(q, limit = 80) {
    const words = String(q || '').trim().toLowerCase(), out = [], sound = this.bigJson('Sound/Skill.img');
    for (const [k, n] of Object.entries(this.bigJson('String/Skill.img'))) {
      if (!/^\d{7,8}$/.test(k) || !n?.name || (words && !k.replace(/^0+/, '').startsWith(words) && !n.name.toLowerCase().includes(words))) continue;
      out.push({ id: Number(k), name: n.name, book: this.bigJson('String/Skill.img')[String(Math.floor(Number(k) / 10000)).padStart(3, '0')]?.bookName || '', sounds: ['Use', 'Hit'].filter((s) => sound[k]?.[s]) });
      if (out.length >= limit) break;
    }
    return out;
  },
  /** The pictures of one of the game's skills, as a skill of yours keeps them: { icon..., effect, effect0, ball, hit, affected, action }. */
  gameSkill(id) {
    const d = pad(id, 7), book = this.baseJson(bookFile(Math.floor(id / 10000))), node = book?.skill?.[d];
    if (!node) throw bad(`The game has no skill ${id}.`, 404);
    const t = inline(node, [book, book.skill, node]), out = {}, isPic = (v) => typeof v?._canvas === 'string';
    /** The frames of a group: its own, or those of the first group in it that has some. */
    const framesIn = (g, depth = 0) => {
      if (!g || typeof g !== 'object') return null;
      if (isPic(g)) return { 0: g };
      const own = listed(g).filter(isPic);
      if (own.length) return Object.fromEntries(own.map((f, i) => [i, f]));
      if (depth < 3) for (const v of Object.values(g)) { const f = v && typeof v === 'object' ? framesIn(v, depth + 1) : null; if (f) return f; }
      return null;
    };
    const levels = listed(t.level), last = levels[levels.length - 1], tier = Object.values(t.CharLevel || {}).pop();
    for (const k of ['effect', 'effect0', 'ball', 'hit', 'affected']) { const f = framesIn(t[k]) || framesIn(last?.[k]) || framesIn(tier?.[k]); if (f) out[k] = f; }
    if (!out.effect) { const f = framesIn(t.special) || framesIn(t.finish) || framesIn(t.keydown) || framesIn(t.prepare); if (f) out.effect = f; }
    for (const k of ['icon', 'iconMouseOver', 'iconDisabled']) if (isPic(t[k])) out[k] = t[k];
    if (typeof t.action?.[0] === 'string') out.action = { 0: t.action[0] };
    return { name: this.string('Skill')[d]?.name || '', looks: out, sounds: ['Use', 'Hit'].filter((s) => this.bigJson('Sound/Skill.img')[d]?.[s]) };
  },
});

// ---------------------------------------------------------------- what is here, for zips
/** Reactors and sets of art: files of the assets, or ones made by hand in the customs folder, which a map's zip takes along. */
const ART = { reactor: 'Reactor', obj: 'Map/Obj', tile: 'Map/Tile', back: 'Map/Back' };
const ART_FILE = /^(?:Reactor\/\d{7}|Map\/(?:Obj|Tile|Back)\/[A-Za-z0-9_-]{1,60})\.img(?:\.json|(?:\/[A-Za-z0-9_-]+)+\.png)$/;
Object.assign(CustomStore.prototype, {
  /** Whether the game itself (the assets, not the customs folder) has one of this number. */
  inGame(k, id) {
    if (MADE.has(k)) return false;
    if (k === 'cash') return this.inAssets(k, id);
    if (GAME.has(k)) return this.inAssets(k, id);
    const folder = k === 'equip' ? this.folderOf(id) : undefined;
    if (k === 'equip' && !folder) return false;
    const p = this.place(k, id, folder), file = path.join(this.assets, `${p.rel}.json`);
    if (!p.node) return fs.existsSync(file);
    this.gameKeys ??= new Map();
    if (!this.gameKeys.has(p.rel)) this.gameKeys.set(p.rel, new Set(Object.keys(readJson(file) || {})));
    return this.gameKeys.get(p.rel).has(p.node);
  },
  /** Whether one was made by hand as a file (or in a file) of the customs folder. */
  byHand(k, id) {
    if (MADE.has(k) || GAME.has(k) || k === 'cash') return false;
    if (this.packOf(k, id)) return true;
    const folder = k === 'equip' ? this.folderOf(id) : undefined;
    if (k === 'equip' && !folder) return false;
    return this.filesOf(k, id, folder).some(({ rel, node }) => {
      const file = this.baseFile(rel), theirs = path.join(this.assets, `${rel}.json`);
      if (file === theirs) return false;
      return !node || JSON.stringify(readJson(file)?.[node]) !== JSON.stringify(readJson(theirs)?.[node]);
    });
  },
  nameOf(k, id, st) {
    if (k === 'cash') return this.shopName(id);
    if (k === 'emote') return emoteOf(k, id)?.name || '';
    if (k === 'hits') return GAME_HITS.name;
    const rec = st.draft || st.live ? readJson(st.draft ? this.draftFile(k, id) : this.liveFile(k, id)) : null;
    if (k === 'quest') return String(rec ? rec.tree?.QuestInfo?.name ?? '' : this.groups?.get('Quest/QuestInfo.img')?.get(String(id)) ?? '');
    const w = rec ? rec.words || {} : this.wordsOf(k, id, k === 'equip' ? this.folderOf(id) : undefined);
    return k === 'map' ? [w.streetName, w.mapName].filter(Boolean).join(' : ') : String(w.name ?? '');
  },
  /** The files of the customs folder, made by hand, or that packs brought, that are `rel` (no .json): its JSON and its pictures; none when it isn't. */
  handFiles(rel) {
    const pack = this.packs()?.files.has(rel), root = pack ? this.packPath('') : this.customs;
    if (!pack && (!fs.existsSync(path.join(root, `${rel}.json`)) || this.written().has(`${rel}.json`))) return [];
    const files = [`${rel}.json`];
    const walk = (at) => {
      let list = [];
      try { list = fs.readdirSync(path.join(root, at), { withFileTypes: true }); } catch { return; }
      for (const e of list) { const r = `${at}/${e.name}`; if (e.isDirectory()) walk(r); else if (e.name.endsWith('.png') && (pack || !this.written().has(r))) files.push(r); }
    };
    walk(rel);
    return files;
  },
  /**
   * What is here of a list of things named as refs.js names them ("npc:9999100", "picture:maps/Palm",
   * "bgm:Bgm00/GoPicnic", "obj:house"; also "file:Npc/9999100.img/stand/0.png" and "script:npc/9999100"): for each,
   * { here: 'own' (the editor's), 'hand' (made by hand in the customs folder), 'game' or null, game (whether the game
   * itself has one of that number; a script the editor made from a dialogue is 'made'), name, files (art made by hand: what it is made of) }.
   */
  here(list) {
    if (!Array.isArray(list) || list.length > 20000) throw bad('That is not a list of things.');
    const out = {};
    for (const key of list) {
      const m = /^([a-z]+):(.{1,200})$/.exec(String(key));
      if (!m || m[2].includes('..')) { out[key] = { here: null }; continue; }
      const [, k, id] = m;
      if (KINDS[k]) {
        const n = /^\d{1,9}$/.test(id) ? Number(id) : -1;
        if (n < KINDS[k].min || n > KINDS[k].max || (k === 'item' && (isPetId(n) || !ITEM_CATS[Math.floor(n / 1000000)])) || (k === 'job' && (n % 100 || !isMadeJob(n))) || (k === 'gjob' && !gameJobName(n)) || (k === 'worldmap' && !isPageId(n)) || (k === 'mobskill' && !isSkillId(n))) { out[key] = { here: null }; continue; }
        const st = this.state(k, n), own = st.draft || st.live;
        out[key] = !own && !st.assets ? { here: null } : { here: own ? 'own' : this.byHand(k, n) ? 'hand' : 'game', game: this.inGame(k, n), name: this.nameOf(k, n, st) };
      } else if (k === 'picture') {
        const p = /^(maps|npcs|equips|items|pets|mobs|mobskills|reactors|jobs|skills|ui|hairs|faces|skins)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})$/.exec(id);
        out[key] = { here: p && fs.existsSync(path.join(this.dir, p[1], 'pictures', `${p[2]}.png`)) ? 'own' : null };
      } else if (k === 'bgm') {
        const [set, ...rest] = id.split('/'), name = rest.join('/');
        out[key] = { here: set === MUSIC ? (this.tracks().some((t) => t.name === name) ? 'own' : null) : !this.baseJson(`Sound/${set}.img`)?.[name] ? null : this.handFiles(`Sound/${set}.img`).length ? 'hand' : 'game' };
      } else if (ART[k]) {
        const rel = `${ART[k]}/${k === 'reactor' ? pad(id, 7) : id}.img`, files = this.handFiles(rel), game = fs.existsSync(path.join(this.assets, `${rel}.json`));
        out[key] = { here: files.length ? 'hand' : game ? 'game' : null, game, files: files.length ? files : undefined };
      } else if (k === 'script') {
        const rel = `scripts/${id}.js`;
        out[key] = { here: !SCRIPT_PATH.test(id) || !fs.existsSync(path.join(this.customs, rel)) ? null : this.written().has(rel) ? 'made' : 'hand' };
      } else if (k === 'file') {
        const rel = id;
        out[key] = { here: this.packPicture(rel) || (fs.existsSync(path.join(this.customs, rel)) && !this.written().has(rel)) ? 'hand' : fs.existsSync(path.join(this.assets, rel)) ? 'game' : null };
      } else out[key] = { here: null };
    }
    return out;
  },
  /**
   * Gives a map of yours another number: its draft and what is published of it move there, and with `links` whatever
   * else of yours names it (portals, dialogues, quests, items...) names the new one. The game's own of the old number
   * is what players get there again. Returns { id, state, live (whether it was published), links: [{ kind, id, name }],
   * scripts: those written by hand that say the old number (they are left as they are) }.
   */
  moveMap(from, to, links = true) { return this.moveThing('map', from, to, links); },
  /** The same for one of another kind (a pet). */
  moveThing(kind, from, to, links = true, whole = false) {
    const called = LABEL[kind].replace(/^An? /, '');
    this.checkId(kind, from); this.checkId(kind, to); this.checkStyle(kind, to);
    if (kind === 'equip' && !(isTool(from) ? canBeTool(from) && canBeTool(to) : isClothes(from) && canBeClothes(to))) throw bad(isTool(from) ? `A pet tool of your own has a number from ${TOOL_NUMBERS}.` : CLOTHES_NUMBERS);
    if (kind === 'mobskill' && (partsOfSkill(from).level < OWN_LEVELS[0] || partsOfSkill(to).level < OWN_LEVELS[0])) throw bad(`Skills of yours have the levels ${OWN_LEVELS[0]} to ${OWN_LEVELS[1]}: the last three digits.`);
    if (kind === 'item' && !sortsFor(from).includes(thrownKind(to))) throw bad(isThrowable(from) ? 'That is not the number of anything thrown or shot like it.' : 'Only stars, arrows and bullets of yours can have another number.');
    const was = this.state(kind, from), there = this.state(kind, to);
    if (kind === 'item' && was.assets) throw bad('It is one of the game’s own, which keeps its number. Make a copy of it.');
    // (one that does something else from now on comes with everything in it, and nobody has the old one yet)
    if (kind === 'mobskill' && partsOfSkill(from).type !== partsOfSkill(to).type && (!whole || was.live)) throw bad(`The first three digits say what it does, so they stay ${partsOfSkill(from).type}${was.live ? ' while it is published' : ''}.`);
    if (from === to) throw bad(`It is ${called} ${to} already.`);
    if (kind === 'map' && to === 999999999) throw bad('999999999 is what the game calls “no map”. Pick another number.');
    if (!was.draft && !was.live) throw bad('Save it first.');
    if (there.assets || there.draft || there.live) throw bad(`${called[0].toUpperCase()}${called.slice(1)} ${to} is there already. Pick a free number.`);
    const now = (k, id) => (k === kind && id === from ? to : id), writes = [], linked = [];
    for (const [has, file, next] of [[was.draft, this.draftFile(kind, from), this.draftFile(kind, to)], [was.live, this.liveFile(kind, from), this.liveFile(kind, to)]]) {
      const rec = has ? readJson(file) : null;
      if (has && !rec?.tree) throw bad(`${path.basename(file)} can’t be read, so nothing was changed.`);
      if (rec) { if (kind === 'item') rec.tree = asSort(rec.tree, from, to); rec.id = to; renumber(kind, rec, now); writes.push([next, rec]); }
    }
    if (links) for (const k of Object.keys(KINDS)) for (const [id, own] of this.own(k)) {
      if (k === kind && id === from) continue;
      let name = null;
      for (const file of [own.draft && this.draftFile(k, id), own.live && this.liveFile(k, id)]) {
        const rec = file ? readJson(file) : null, text = JSON.stringify(rec);
        // (a monster names a skill by what it does and its level: the number itself is nowhere in it)
        if (!rec?.tree || (kind !== 'mobskill' && !text.includes(String(from)))) continue;
        renumber(k, rec, now);
        if (JSON.stringify(rec) !== text) { writes.push([file, rec]); name ??= (k === 'map' ? rec.words?.mapName : k === 'quest' ? rec.tree.QuestInfo?.name : rec.words?.name) || ''; }
      }
      if (name !== null) linked.push({ kind: k, id, name });
    }
    for (const [file, rec] of writes) writeFile(file, JSON.stringify(rec));   // (the new ones are there before the old ones go)
    removeFile(this.draftFile(kind, from)); removeFile(this.liveFile(kind, from));
    this.changed();
    return { id: to, state: this.state(kind, to), live: was.live, links: linked, scripts: this.scriptsSaying(from, kind) };
  },
  /** The scripts written by hand in the customs folder that say a map's number, or are called by it. */
  scriptsSaying(id, kind = 'map') {
    const out = [], word = new RegExp(`(?<![\\w.])${id}(?![\\w.])`);
    const look = (dir) => {
      let list = [];
      try { list = fs.readdirSync(path.join(this.customs, dir), { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) look(rel);
        else if (e.name.endsWith('.js') && !this.written().has(rel) && ((kind === 'map' && /^scripts\/map\//.test(rel) && e.name === `${id}.js`) || word.test(fs.readFileSync(path.join(this.customs, rel), 'utf8')))) out.push(rel);
      }
    };
    look('scripts');
    return out;
  },
  /** Puts a script a zip brought in customs/scripts, as one of yours; a different one there is kept beside it as .bak. */
  putScript(name, buf) {
    if (!SCRIPT_PATH.test(name)) throw bad('That is not where a script goes.');
    if (!Buffer.isBuffer(buf) || !buf.length) throw bad('That script is empty.');
    const rel = `scripts/${name}.js`, file = path.join(this.customs, rel);
    if (this.written().has(rel)) throw bad(`The editor made ${rel} from a dialogue: unpublish that NPC first.`);
    if (fs.existsSync(file)) { if (fs.readFileSync(file).equals(buf)) return; fs.copyFileSync(file, `${file}.bak`); }
    writeFile(file, buf, true);
  },
  /** Puts a reactor's or an art set's file, or one of its pictures, in the customs folder as one of yours (the editor never takes it out again). */
  putArtFile(rel, buf) {
    if (!ART_FILE.test(rel)) throw bad('Only a reactor or a set of art is put in this way.');
    if (fs.existsSync(path.join(this.customs, rel)) || fs.existsSync(path.join(this.assets, rel))) throw bad('There is one of that name already.');
    if (rel.endsWith('.json')) {
      let tree = null;
      try { tree = JSON.parse(Buffer.isBuffer(buf) ? buf.toString('utf8') : ''); } catch { /* not JSON */ }
      if (!tree || typeof tree !== 'object' || Array.isArray(tree)) throw bad('That is not a file of the game’s kind.');
    } else if (!pngSize(buf)) throw bad('That is not a PNG picture.');
    writeFile(path.join(this.customs, rel), buf, true);
  },
});

// ---------------------------------------------------------------- looks for the UI
Object.assign(CustomStore.prototype, {
  /** Where the pictures of these looks go in the customs folder: [[the file, the picture's name]]. */
  lookPictures(looks) {
    const out = new Map(), here = looks.length ? namesIn(this.picDir('ui')) : null;
    for (const look of looks) for (const [rel, over] of Object.entries(look)) for (const name of picturesIn(over)) if (here.has(`${name}.png`)) out.set(`${rel.split('/')[0]}/_custom/ui/${name}.png`, name);
    return out;
  },
  /** One of the UI's files as it is without a look: the game's, or the one put in the customs folder by hand. */
  uiFile(rel) {
    if (!Object.hasOwn(ALL_FILES, rel)) throw bad('There is no such file of the UI.', 404);
    return this.baseFile(rel);
  },
  /** Every picture of one of the UI's files in one go: how long the list is (4 bytes), the list ([[its _canvas, size]]), then the pictures. */
  uiPictures(rel) {
    const tree = readJson(this.uiFile(rel)) || {}, family = rel.split('/')[0], list = [], bytes = [], walk = (o) => {
      for (const v of Object.values(o)) {
        if (!v || typeof v !== 'object') continue;
        if (typeof v._canvas === 'string' && !v._canvas.includes('..')) for (const dir of [this.customs, this.assets, OWN]) { try { const b = fs.readFileSync(path.join(dir, family, v._canvas)); list.push([v._canvas, b.length]); bytes.push(b); break; } catch { /* not in this one */ } }
        walk(v);
      }
    };
    walk(tree);
    return framed(list, bytes);
  },
  /** The same of pictures of yours for looks, by name. */
  async ownPictures(names) {
    const want = lookNames(names), got = new Array(want.length);
    let i = 0;
    await Promise.all(Array.from({ length: 24 }, async () => { while (i < want.length) { const at = i++; got[at] = await fs.promises.readFile(path.join(this.picDir('ui'), `${want[at]}.png`)).catch(() => null); } }));
    const here = want.map((n, at) => [n, got[at]]).filter(([, b]) => b);
    return framed(here.map(([n, b]) => [n, b.length]), here.map(([, b]) => b));
  },
  /**
   * Those pictures in parcels of a few megabytes, and what each is called: the same as long as none of the pictures in it
   * changes, so the browser can keep them (it keeps nothing that is too large).
   */
  async pictureParcels(names) {
    const want = lookNames(names), is = new Array(want.length), dir = this.picDir('ui'), keys = [];
    let i = 0, some = [], size = 0;
    await Promise.all(Array.from({ length: 24 }, async () => { while (i < want.length) { const at = i++; is[at] = await fs.promises.stat(path.join(dir, `${want[at]}.png`)).catch(() => null); } }));
    const close = () => {
      if (!some.length) return;
      const key = crypto.createHash('sha1').update(some.map(([n, s]) => `${n}:${s.size}:${s.mtimeMs}`).join('\n')).digest('hex');
      this.asked ??= new Map(); this.asked.delete(key); this.asked.set(key, some.map(([n]) => n)); keys.push(key); some = []; size = 0;
    };
    want.forEach((n, at) => { if (!is[at]) return; if (size + is[at].size > 2 * 1024 * 1024) close(); some.push([n, is[at]]); size += is[at].size; });
    close();
    while (this.asked?.size > 2000) this.asked.delete(this.asked.keys().next().value);
    return keys;
  },
  /**
   * Many pictures at once: [{ name, label, folder, bytes }] (`fresh`: none in the place of one that is there). Those the editor made (MADE_PIC) are in no
   * folder and are called after what is in them, so one that is there already is the same.
   */
  async addPictures(k, list, { fresh = false } = {}) {
    const dir = this.picDir(k), index = this.picIndex(k), here = namesIn(dir), todo = [];
    let sorted = false;
    for (const p of list) if (!PIC_NAME.test(p.name) || !PIC_NAME.test(p.label || p.name) || !pngSize(p.bytes)) throw bad(`${p.name} is not a PNG picture, or its name isn’t one a picture can have.`);
    if (fresh) for (const p of list) if (here.has(`${p.name}.png`) && !p.name.startsWith(MADE_PIC)) throw bad(`There is a picture called ${p.name} already, and this key may not put another in its place.`, 403);
    for (const p of list) {
      const file = path.join(dir, `${p.name}.png`), folder = p.folder ? this.folderName(p.folder) : '', label = p.label || p.name;
      if (!(p.name.startsWith(MADE_PIC) && here.has(`${p.name}.png`))) todo.push([file, p.bytes]);
      if (!folder && label === p.name && !index.pics[p.name]) continue;
      if (folder && !index.folders.includes(folder)) index.folders.push(folder);
      index.pics[p.name] = [folder, label]; sorted = true;
    }
    fs.mkdirSync(dir, { recursive: true });
    await Promise.all(Array.from({ length: 24 }, async () => { while (todo.length) { const [file, bytes] = todo.pop(), tmp = `${file}.${process.pid}.tmp`; onWrite(file, false); await fs.promises.writeFile(tmp, bytes); await fs.promises.rename(tmp, file); } }));
    if (sorted) this.savePicIndex(k, index);
    this.pics.delete(k);
    if (k !== 'ui') this.changedSoon();   // (a look's: players get them when one that uses them is published)
    return list.length;
  },
  /** The pictures the editor made that the things with pictures of kind `k` are drawn with (`live`: the published ones only). */
  madeUsed(k, live = false) {
    const used = new Set();
    for (const of of MADE_FOR[k]) for (const id of this.own(of).keys()) for (const f of live ? [this.liveFile(of, id)] : [this.draftFile(of, id), this.liveFile(of, id)]) for (const name of picturesIn(readJson(f)?.tree, KINDS[k].dir)) if (name.startsWith(MADE_PIC)) used.add(name);
    return used;
  },
  /**
   * Takes out pictures the editor made that nothing has used for a day (a colour tried and not kept). They stay that
   * long so that a page still open can undo back to them. The ones you brought in are never taken out.
   */
  tidyMade(k = 'ui') {
    const file = path.join(this.picDir(k), 'unused.json'), was = readJson(file) || {}, now = {};
    let names = [];
    try { names = fs.readdirSync(this.picDir(k)).filter((f) => f.startsWith(MADE_PIC) && f.endsWith('.png')).map((f) => f.slice(0, -4)); } catch { return; }
    if (!names.length && !Object.keys(was).length) return;
    const used = this.madeUsed(k);
    for (const name of names) {
      if (used.has(name)) continue;
      if (Date.now() - (was[name] || Date.now()) > 86400000) removeFile(path.join(this.picDir(k), `${name}.png`)); else now[name] = was[name] || Date.now();
    }
    if (Object.keys(now).length || Object.keys(was).length) writeFile(file, JSON.stringify(now));
    this.pics.delete(k);
  },
});
const lookNames = (names) => (Array.isArray(names) ? names : []).filter((n) => PIC_NAME.test(n)).slice(0, 20000);
/** Files in one: how long the list is (4 bytes), the list ([[name, size]]), then the files. */
function framed(list, bytes) { const head = Buffer.from(JSON.stringify(list)), n = Buffer.alloc(4); n.writeUInt32BE(head.length); return Buffer.concat([n, head, ...bytes]); }
const namesIn = (dir) => { try { return new Set(fs.readdirSync(dir)); } catch { return new Set(); } };
/** Whose pictures the editor makes itself: the kind they are kept with, and the kinds that are drawn with them. */
const MADE_FOR = { ui: ['ui', 'login'], item: ['item', 'hits'] };
/** The names of the pictures of yours in folder `dir` that are in a tree. */
function picturesIn(tree, dir = 'ui') {
  const out = new Set(), walk = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') { const m = typeof v._canvas === 'string' ? /^_custom\/([a-z]+)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/.exec(v._canvas) : null; if (m?.[1] === dir) out.add(m[2]); walk(v); } };
  if (tree && typeof tree === 'object') walk(tree);
  return out;
}

addPlayer(CustomStore, { readJson, bad });
addLocales(CustomStore, { readJson, writeFile, bad, KINDS });
addPacks(CustomStore, { writeFile, removeFile, bad });
addReactors(CustomStore, { readJson, bad });
addShop(CustomStore, { readJson, writeFile, removeFile });

/** Puts the pictures brought in, and what is published, in front of the assets on the editor's web server. */
export function serveCustom(app, store, guard = (req, res, next) => next()) {
  app.use('/assets', guard, (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { next(); return; }
    let hit = null;
    // (what a hair, a face or a skin of yours is made from, not what is published in its place)
    const base = req.query.base !== undefined && /^\/(Character\/(?:[A-Za-z]+\/)?\d{8}\.img)\.json$/.exec(req.path)?.[1];
    if (base) { res.set('Cache-Control', 'no-cache'); res.sendFile(store.baseFile(base), { dotfiles: 'allow', cacheControl: false }, (e) => { if (e && !res.headersSent) res.status(404).end(); }); return; }
    try { hit = store.resolve(decodeURIComponent(req.path)); } catch (e) { console.error(`Custom: ${req.path} left to the assets (${e.message})`); }
    if (!hit) { next(); return; }
    res.set('X-Yours', hit.pack ? 'pack' : 'yes');   // (mapplay.js: the running game hasn't got it, or not as it is here)
    res.set('Cache-Control', req.query.v ? 'public, max-age=31536000, immutable' : 'no-cache');
    if (hit.file) res.sendFile(hit.file, { dotfiles: 'allow', cacheControl: false }); else res.type('json').send(hit.text);
  });
}

/** The editor page's routes for all of it. */
export function customRoutes(api, guard, store) {
  const wrap = (fn) => (req, res, next) => { try { fn(req, res); } catch (e) { next(e); } };
  const ids = (req) => { if (!/^\d{1,9}$/.test(req.params.id)) throw bad('That is not a number.'); return [req.params.kind, Number(req.params.id)]; };
  api.get('/c/:kind', guard, wrap((req, res) => {
    // (own: only yours, all of them)
    if (req.query.own === '1') { res.json(store.search(req.params.kind, req.query.q, 5000, req.query.pets ?? req.query.only).filter((r) => r.draft || r.live)); return; }
    res.json(store.search(req.params.kind, req.query.q, 0, req.query.pets ?? req.query.only, req.params.kind === 'mobskill' && req.query.all === '1'));
  }));
  api.get('/c/:kind/:id', guard, wrap((req, res) => res.json(store.open(...ids(req)))));
  api.get('/c/:kind/:id/state', guard, wrap((req, res) => { const [k, id] = ids(req); store.checkId(k, id); res.json({ ...store.state(k, id), waits: k === 'mobskill' ? store.waits(k, id) : undefined, folder: k === 'equip' ? store.folderOf(id) : undefined, origin: store.originKept(k, id) || store.originOf(k, id) }); }));
  api.get('/c/:kind/:id/served', guard, (req, res, next) => { Promise.resolve().then(() => store.served(...ids(req))).then((r) => res.json(r), next); });
  api.put('/c/:kind/:id', guard, wrap((req, res) => res.json(store.save(...ids(req), req.body))));
  api.delete('/c/:kind/:id/draft', guard, wrap((req, res) => res.json(store.discard(...ids(req)))));
  api.post('/c/:kind/:id/publish', guard, wrap((req, res) => { const [k, id] = ids(req); if (req.body?.tree) store.save(k, id, req.body); res.json(store.publish(k, id)); console.log(`${k} ${id} published to ${store.customs}`); }));
  api.delete('/c/:kind/:id/live', guard, wrap((req, res) => { const [k, id] = ids(req); res.json(store.unpublish(k, id)); console.log(`${k} ${id} no longer published`); }));
  api.get('/custom', guard, wrap((req, res) => res.json({ dir: store.dir, customs: store.customs, kinds: Object.fromEntries(Object.keys(KINDS).map((k) => { const own = [...store.own(k).values()]; return [k, { drafts: own.filter((o) => o.draft).length, published: own.filter((o) => o.live).length, pictures: store.pictures(k).length }]; })) })));
  api.get('/sets/:kind', guard, wrap((req, res) => {
    const rel = { tile: 'Map/Tile', obj: 'Map/Obj', back: 'Map/Back', reactor: 'Reactor' }[req.params.kind];
    if (!rel) throw bad('No such list.', 404);
    res.json(store.sets(rel));
  }));
  // monsters by number or name (the map editor's picker): yours first, then the game's
  api.get('/names/mob', guard, wrap((req, res) => {
    res.json(store.search('mob', String(req.query.q || '')).map((r) => ({ id: r.id, name: r.name, own: r.draft || r.live })));
  }));
  api.get('/pictures/:kind', guard, wrap((req, res) => res.json(store.pictures(req.params.kind))));
  api.put('/pictures/:kind/:name', guard, express.raw({ type: 'image/png', limit: '12mb' }), wrap((req, res) => { store.kind(req.params.kind); res.json(store.addPicture(req.params.kind, req.params.name, req.body, { folder: String(req.query.folder || ''), label: req.query.label ? String(req.query.label) : undefined, as: !!req.query.label })); console.log(`picture ${req.params.name} brought in for ${KINDS[req.params.kind].dir}`); }));
  api.delete('/pictures/:kind/:name', guard, wrap((req, res) => { store.removePicture(req.params.kind, req.params.name); res.json({ ok: true }); }));
  // looks for the UI: a file of the UI as it is without one, and many pictures sent as one: how long the list of them is
  // (4 bytes), the list ([{ name, label, folder, size }]), then each one's bytes
  api.get(/^\/ui-file\/(.+)$/, guard, wrap((req, res) => { const file = store.uiFile(req.params[0]); if (!fs.existsSync(file)) { res.json({}); return; } res.type('json').send(fs.readFileSync(file)); }));
  api.get(/^\/ui-pictures\/(.+)$/, guard, wrap((req, res) => res.type('application/octet-stream').send(store.uiPictures(req.params[0]))));
  api.post('/picture-batch/ui', guard, (req, res, next) => { store.ownPictures(req.body?.names).then((b) => res.type('application/octet-stream').send(b), next); });
  // (the same in two steps, which lets the browser keep them: what parcels they are in, then each of those)
  api.post('/picture-parcels/ui', guard, (req, res, next) => { store.pictureParcels(req.body?.names).then((keys) => res.json({ keys }), next); });
  api.get('/picture-batch/ui/:key', guard, (req, res, next) => {
    const names = store.asked?.get(req.params.key);
    if (!names) { res.status(404).json({ error: 'Those pictures have to be asked for again.' }); return; }
    store.ownPictures(names).then((b) => res.set('Cache-Control', 'private, max-age=31536000, immutable').type('application/octet-stream').send(b), next);
  });
  api.put('/picture-batch/:kind', guard, express.raw({ type: 'application/octet-stream', limit: '64mb' }), (req, res, next) => wrap(() => {
    const k = req.params.kind, buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), n = buf.length > 4 ? buf.readUInt32BE(0) : 0;
    let list = null, at = 4 + n;
    try { list = JSON.parse(buf.toString('utf8', 4, 4 + n)); } catch { /* not one */ }
    store.kind(k);
    if (k === 'map' || !Array.isArray(list) || list.length > 5000) throw bad('That is not a list of pictures.');   // (a map's are numbered as they come: one by one)
    list = list.map((p) => { const bytes = buf.subarray(at, at + Number(p?.size)); at += Number(p?.size) || 0; return { name: String(p?.name), label: p?.label ? String(p.label) : '', folder: p?.folder ? String(p.folder) : '', bytes }; });
    store.addPictures(k, list, { fresh: !!req.onlyNew }).then((added) => res.json({ added }), next);
  })(req, res, next));
  // classes and skills of your own
  api.get('/pet-things', guard, wrap((req, res) => res.json(store.petThings())));
  api.get('/mount-gear', guard, wrap((req, res) => res.json(store.mountGear())));
  api.get('/job-window/:job', guard, wrap((req, res) => { if (!/^\d{1,4}$/.test(req.params.job)) throw bad('That is not a number.'); res.json(store.jobWindow(Number(req.params.job))); }));
  api.get('/made', guard, wrap((req, res) => res.json(store.made())));
  api.get('/mob-skill-looks/:type', guard, wrap((req, res) => res.json(store.mobSkillStart(Number(req.params.type)))));
  api.get('/mob-skills/:id/users', guard, wrap((req, res) => { const id = Number(req.params.id); store.checkId('mobskill', id); res.json(store.mobSkillUsers(id)); }));
  api.post('/c/:kind(map|pet|equip|hair|face|skin|mobskill|item)/:id/number', guard, wrap((req, res) => {
    const { kind } = req.params, id = Number(req.params.id), to = req.body?.to, called = { map: 'Map', pet: 'Pet', equip: 'Equip', hair: 'Hair', face: 'Face', skin: 'Skin', mobskill: 'Monster skill', item: 'Item' }[kind];
    if (!/^\d{1,9}$/.test(req.params.id) || !Number.isInteger(to)) throw bad('That is not a number.');
    if (req.body.tree) { const s = store.state(kind, store.checkId(kind, to)); if (s.assets || s.draft || s.live) throw bad(`${called} ${to} is there already. Pick a free number.`); store.save(kind, id, req.body); }
    res.json(store.moveThing(kind, id, to, req.body.links !== false, !!req.body.tree)); console.log(`${kind} ${id} is ${kind} ${to} now`);
  }));
  api.get('/world-pages', guard, wrap((req, res) => res.json(store.worldPages())));
  api.get('/free/:kind', guard, wrap((req, res) => res.json({ id: store.free(req.params.kind, Number(req.query.from)) })));
  api.get('/game-skills', guard, wrap((req, res) => res.json(store.gameSkills(req.query.q))));
  api.get('/game-skills/:id', guard, wrap((req, res) => { if (!/^\d{1,8}$/.test(req.params.id)) throw bad('That is not a number.'); res.json(store.gameSkill(Number(req.params.id))); }));
  api.get('/game-jobs/:id/skills', guard, wrap((req, res) => { if (!/^\d{1,4}$/.test(req.params.id)) throw bad('That is not a number.'); res.json(store.gameJobSkills(Number(req.params.id))); }));
  api.get('/npc-quests/:id', guard, wrap((req, res) => { if (!/^\d{1,7}$/.test(req.params.id)) throw bad('That is not a number.'); res.json(store.npcQuests(Number(req.params.id))); }));
  // the folders the pictures are sorted into
  api.get('/folders/:kind', guard, wrap((req, res) => { store.kind(req.params.kind); res.json(store.picIndex(req.params.kind).folders); }));
  api.post('/folders/:kind', guard, wrap((req, res) => { store.kind(req.params.kind); res.json({ name: store.addFolder(req.params.kind, req.body?.name) }); }));
  api.post('/folders/:kind/rename', guard, wrap((req, res) => { store.kind(req.params.kind); store.renameFolder(req.params.kind, String(req.body?.from ?? ''), String(req.body?.to ?? '')); res.json({ ok: true }); }));
  api.post('/folders/:kind/move', guard, wrap((req, res) => { store.kind(req.params.kind); store.movePictures(req.params.kind, req.body?.names, String(req.body?.to ?? '')); res.json({ ok: true }); }));
  // what a zip takes and brings: what is here of a list of things, and reactors and art made by hand
  api.post('/here', guard, wrap((req, res) => res.json(store.here(req.body?.keys))));
  api.post('/origins', guard, wrap((req, res) => res.json(store.origins(req.body?.list))));
  api.put(/^\/scripts\/(.+)$/, guard, express.raw({ type: () => true, limit: '2mb' }), wrap((req, res) => { store.putScript(req.params[0], req.body); res.json({ ok: true }); console.log(`script ${req.params[0]}.js brought in`); }));
  api.put(/^\/customs\/(.+)$/, guard, express.raw({ type: () => true, limit: '20mb' }), wrap((req, res) => { store.putArtFile(req.params[0], req.body); res.json({ ok: true }); }));
  // music for maps: the game's and your own; an MP3 brought in (its length, measured by the page, in ?ms)
  api.get('/music', guard, wrap((req, res) => res.json(store.music())));
  api.put('/music/:name', guard, express.raw({ type: 'audio/mpeg', limit: '40mb' }), wrap((req, res) => { res.json(store.addTrack(req.params.name, req.body, Number(req.query.ms))); console.log(`music ${req.params.name} brought in`); }));
  reactorRoutes(api, guard, store);
  packRoutes(api, guard, store);
  packFileRoutes(api, guard, store, bad);
  gameDataRoutes(api, store);
  shopRoutes(api, guard, store);
  playerRoutes(api, guard, store, bad);
  localeRoutes(api, guard, store, bad);
  api.delete('/music/:name', guard, wrap((req, res) => { store.removeTrack(req.params.name); res.json({ ok: true }); }));
}
