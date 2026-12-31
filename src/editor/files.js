/**
 * Which files a thing is in: in the game's assets, and in the customs folder once it is published. Used by the page
 * (the bar along its bottom, filebar.js) and by the server, which publishes to these places (store.mjs).
 */
import { LOCALE_DIR, LOCALE_INDEX, isLineFile } from './locales.js';
import { bookFile, gameBook, gameQuests, isMadeJob, jobsOf, skillAt, skillJobs } from './made.js';
import { CASH_FILE, isPackage } from './shop.js';
import { EVOLVE_ITEM, EVOLVE_QUEST, PET_BALLOONS, PET_FOOD, PET_OWN, PET_QUESTS, PET_TAGS, PET_WORDS, clothesFile } from './pets.js';
import { isLook, isLookFile, COLOURS, LOGIN, OWN_UI } from './uilook.js';
import { isStyle, makeStyle, styleFile } from './player.js';
import { HITS_FILE } from './hits.js';
import { CHANGED_FILE, emoteOf } from './emotes.js';
import { MOBSKILL_FILE, partsOfSkill } from './mobskills.js';
import { pageFile } from './worldmaps.js';
import { SOUND_FILE, soundPath } from './sounddata.js';
import { REACTOR_DROPS } from './reactordata.js';

const pad = (id, n) => String(id).padStart(n, '0');
/** An item's first digit: the folder of Item its file is in, and the String file its name is in. */
export const ITEM_CATS = { 2: ['Consume', 'Consume'], 3: ['Install', 'Ins'], 4: ['Etc', 'Etc'], 5: ['Cash', 'Cash'] };
/** The files of Quest a quest is spread over; a quest's tree has a part of each name. */
export const QUEST_PARTS = ['QuestInfo', 'Check', 'Act', 'Say'];

/** The part of String/Map.img the game server looks under for a map's name, by its id. */
export function regionOf(id) {
  if (id < 100000000) return 'maple';
  if (id < 200000000) return 'victoria';
  if (id < 300000000) return 'ossyria';
  if (id < 400000000) return 'elin';
  if (id >= 540000000 && id < 560000000) return 'singapore';
  if (id >= 600000000 && id < 620000000) return 'MasteriaGL';
  if (id >= 677000000 && id < 677100000) return 'Episode1GL';
  if (id >= 670000000 && id < 682000000) return (id >= 674030000 && id < 674040000) || (id >= 680100000 && id < 680200000) ? 'etc' : 'weddingGL';
  if (id >= 682000000 && id < 683000000) return 'HalloweenGL';
  if (id >= 683000000 && id < 684000000) return 'event';
  if (id >= 800000000 && id < 900000000) return id >= 889100000 && id < 889200000 ? 'etc' : 'jp';
  return 'etc';
}
/**
 * Where a map, NPC, monster, equip, item or quest lives: `rel` the asset file that holds it (no .json), `node` its key
 * in that file (an item, which shares a file with its neighbours), `family` the wz it is in, and where its words are in
 * String.
 */
export function placeOf(k, id, folder) {
  if (k === 'map') return { rel: `Map/Map/Map${Math.floor(id / 100000000)}/${pad(id, 9)}.img`, family: 'Map', string: 'Map', at: [regionOf(id), String(id)] };
  if (k === 'npc') return { rel: `Npc/${pad(id, 7)}.img`, family: 'Npc', string: 'Npc', at: [String(id)] };
  if (k === 'mob') return { rel: `Mob/${pad(id, 7)}.img`, family: 'Mob', string: 'Mob', at: [String(id)] };
  if (k === 'worldmap') return { rel: pageFile(id), family: 'Map', string: null, at: [] };
  if (k === 'reactor') return { rel: `Reactor/${pad(id, 7)}.img`, family: 'Reactor', string: null, at: [] };
  if (k === 'equip') return { rel: `Character/${folder}/${pad(id, 8)}.img`, family: 'Character', string: 'Eqp', at: ['Eqp', folder === 'TamingMob' ? 'Taming' : folder, String(id)] };
  if (k === 'pet') return { rel: `Item/Pet/${pad(id, 7)}.img`, family: 'Item', string: 'Pet', at: [String(id)] };
  if (isStyle(k)) return { rel: styleFile(k, id), family: 'Character', string: k === 'skin' ? null : 'Eqp', at: k === 'skin' ? [] : ['Eqp', k === 'hair' ? 'Hair' : 'Face', String(id)] };
  if (k === 'quest') return { rel: 'Quest/QuestInfo.img', node: String(id), family: 'Quest', string: null, at: [] };
  const [dir, str] = ITEM_CATS[Math.floor(id / 1000000)], d = pad(id, 8);
  return { rel: `Item/${dir}/${d.slice(0, 4)}.img`, node: d, family: 'Item', string: str, at: str === 'Etc' ? ['Etc', String(id)] : [String(id)] };
}

/** The folders the pictures of a tree are in, under `wz`: the game's (Mob/0100100.img) and yours (Mob/_custom/mobs). */
function pictureFolders(tree, wz) {
  const game = new Set(), own = new Set();
  (function walk(o) {
    for (const v of Object.values(o)) {
      if (!v || typeof v !== 'object') continue;
      const c = v._canvas, m = typeof c === 'string' && /^(?:(_custom\/[^/]+)\/|(.*?\.img)\/)/.exec(c);
      if (m) (m[1] ? own : game).add(`${wz}/${m[1] || m[2]}/`);
      walk(v);
    }
  })(tree || {});
  return { game: [...game], own: [...own] };
}

/** Where the game has a file: what the client brings itself is in no assets. */
const homeOf = (rel) => (rel === OWN_UI ? 'Voyage-Client/own' : 'voyage-assets');
const IN_DB = (what) => `the game’s own: ${what} in Voyage-Server’s database`;
/**
 * Every file of a record as it is in the editor: [{ what (is in it), at (where in it, from the top; none: all of it),
 * game (its path in the game's assets, null when the game has none), own (what publishing writes, null: nothing), note }].
 * The paths start at the assets folder (voyage-assets), or at Voyage-Server for a script of the server's.
 */
export function filesOfRecord(rec) {
  const { kind: k, id, tree } = rec, has = !!rec.state?.assets, out = [];
  /** A file of the assets, `has` it when the game has one there. */
  const file = (rel, what, at = [], there = true, more = {}) => out.push({ what, at, game: there ? `${homeOf(rel)}/${rel}.json` : null, own: `voyage-assets/customs/${rel}.json`, ...more });
  const pictures = (wz) => { const p = pictureFolders(tree, wz); for (const f of p.game) out.push({ what: 'Pictures', at: [], game: `voyage-assets/${f}`, own: null }); for (const f of p.own) out.push({ what: 'Pictures of yours', at: [], game: null, own: `voyage-assets/customs/${f}` }); };
  if (isLook(k)) {
    for (const rel of Object.keys(tree || {}).filter((rel) => isLookFile(rel) && Object.keys(tree[rel] || {}).length)) file(rel, rel === COLOURS || rel === LOGIN ? 'What a look adds' : 'Changed by this look', [], rel !== COLOURS && rel !== LOGIN);
    if (JSON.stringify(tree || {}).includes('_custom/ui/')) for (const wz of new Set(Object.keys(tree).filter((rel) => isLookFile(rel) && JSON.stringify(tree[rel]).includes('_custom/ui/')).map((rel) => rel.split('/')[0]))) out.push({ what: 'Pictures of yours', at: [], game: null, own: `voyage-assets/customs/${wz}/_custom/ui/` });
    return out;
  }
  if (k === 'cash') {
    file(CASH_FILE, 'What differs from the game’s', ['items', String(id)], false);
    if (has) out.unshift({ what: 'The game’s own entry', at: [`SN ${id}`], game: 'voyage-assets/Etc/Commodity.img.json', own: null });
    if (isPackage(tree?.ItemId)) out.push({ what: 'What is in the game’s packages', at: [String(tree.ItemId), 'SN'], game: 'voyage-assets/Etc/CashPackage.img.json', own: null }, { what: 'Its picture and name', at: [String(tree.ItemId)], game: 'voyage-assets/Item/Special/0910.img.json', own: null });
    return out;
  }
  if (k === 'job' || k === 'gjob') {
    const jobs = k === 'job' ? jobsOf(id, tree) : [{ id, name: rec.words?.name }];
    for (const j of jobs) file(bookFile(j.id), `The skills${j.name ? ` of ${j.name}` : ''}, and the book’s icon`, [], k === 'gjob');
    file('Etc/CustomJobs.img', 'Its name, level and quests', jobs.length === 1 ? [String(jobs[0].id)] : [], false);
    file('String/Skill.img', 'The name of its book', jobs.length === 1 ? [pad(jobs[0].id, 3)] : []);
    if (k === 'job' ? jobs.some((j) => j.quests.length) : gameQuests(tree).length) for (const part of QUEST_PARTS) file(`Quest/${part}.img`, 'The quests of its questline');
    return out;
  }
  if (k === 'mobskill') { const { type, level } = partsOfSkill(id); file(MOBSKILL_FILE, 'What it does and its looks', [String(type), 'level', String(level)], has); pictures('Skill'); return out; }
  if (k === 'gskill') { file(bookFile(gameBook(id)), 'What it does and its looks', ['skill', pad(id, 7)]); file('String/Skill.img', 'Its name and what it says', [pad(id, 7)]); if (tree?.own?.sound) file('Sound/Skill.img', 'Its sounds', [pad(id, 7)]); pictures('Skill'); return out; }
  if (k === 'skill') {
    for (const job of skillJobs(tree)) file(bookFile(job), `What it does and its looks, in the book of job ${job}`, ['skill', pad(skillAt(id, tree, job), 7)], !isMadeJob(job));
    const first = skillJobs(tree)[0];
    if (first !== undefined) file('String/Skill.img', 'Its name and what it says', [pad(skillAt(id, tree, first), 7)]);
    pictures('Skill');
    return out;
  }
  if (k === 'quest') {
    const what = { QuestInfo: 'Its name and what the quest window says', Check: 'What it takes to start and finish it', Act: 'What it gives and takes', Say: 'What the NPCs say' };
    for (const part of QUEST_PARTS) file(`Quest/${part}.img`, what[part], [String(id)]);
    return out;
  }
  if (k === 'emote') return [{ what: 'Its pictures and times, for the faces that show it', at: [], game: 'voyage-assets/Character/Face/ (each face has its own: they stay as they are)', own: `voyage-assets/customs/${CHANGED_FILE}.json` }];
  if (k === 'locale') return Object.keys(tree?.texts || {}).length ? [...Object.keys(tree.texts).map((rel) => (isLineFile(rel) ? { what: rel === 'Server.img' ? 'What the server says' : 'The client’s own words', at: [], game: null, own: `voyage-assets/customs/${LOCALE_DIR}/${id}/${rel}.json` } : { what: `What it says for ${rel}`, at: [], game: `voyage-assets/${rel}.json`, own: `voyage-assets/customs/${LOCALE_DIR}/${id}/${rel}.json` })), { what: 'Which languages there are', at: [String(id)], game: null, own: `voyage-assets/customs/${LOCALE_INDEX}.json` }] : [];
  if (k === 'hits') return [{ what: 'The digits you changed', at: [], game: 'voyage-assets/Effect/BasicEff.img.json (it stays as it is)', own: `voyage-assets/customs/${HITS_FILE}.json` }];
  if (k === 'salon') return [{ what: 'What it offers', at: ['salons', String(id)], game: null, own: 'voyage-assets/customs/server/player.json' }, { what: 'What it says as the game’s', at: [], game: `Voyage-Server/scripts/npc/${id}.js`, own: null, note: 'if the server has a script for it: it stays as it is' }];
  if (isStyle(k)) {
    if (has) { file(styleFile(k, id), k === 'skin' ? 'The body' : 'Its looks'); if (k === 'skin') file(styleFile(k, id, 'head'), 'The head'); else file('String/Eqp.img', 'Its name', placeOf(k, id).at); return out; }
    for (const f of makeStyle(k, id, tree, () => ({})).files) file(f.rel, k === 'skin' ? (f.rel === styleFile(k, id) ? 'The body' : 'The head') : `Its looks, ${tree.own.colours[f.colour].name || `colour ${f.colour}`}`, [], false);
    if (k !== 'skin') file('String/Eqp.img', 'Its names', ['Eqp', k === 'hair' ? 'Hair' : 'Face']);
    file('server/player.json', 'Its names, for the game server', [], false, { own: 'voyage-assets/customs/server/player.json' });
    pictures('Character');
    return out;
  }
  const p = placeOf(k, id, rec.folder);
  file(p.rel, { map: 'The map', worldmap: 'This page of the world map', npc: 'Its looks', mob: 'Its looks and stats', reactor: 'Its states, their pictures and what moves it on', equip: 'Its looks and stats', item: 'Its icon and what it does', pet: 'Its looks, its settings and what it answers' }[k], p.node ? [p.node] : [], p.node ? true : has);
  if (p.string) file(`String/${p.string}.img`, { map: 'Its name', item: 'Its name and description', pet: 'Its name and description', equip: 'Its name and description' }[k] || 'Its name', k === 'map' ? [String(id)] : p.at);
  if (k === 'map') {
    const text = JSON.stringify(tree || {});
    for (const [set, key, what] of [['Obj', 'oS', 'objects'], ['Tile', 'tS', 'tiles'], ['Back', 'bS', 'backgrounds']]) if (text.includes(`"${key}":"custom"`)) file(`Map/${set}/custom.img`, `Your pictures as ${what}`, [], false);
    if (/^BgmCustom\//.test(tree?.info?.bgm || '')) file('Sound/BgmCustom.img', 'Your music', [tree.info.bgm.slice(10)], false);
    return out;
  }
  if (k === 'mob') out.push({ what: 'What it drops', at: [String(id)], game: null, own: rec.drops ? 'voyage-assets/customs/server/mob-drops.json' : null, note: IN_DB('drop_data') });
  if (rec.sounds) file(SOUND_FILE[k], 'Its sounds', [soundPath(k, id, '')[0]]);
  if (k === 'reactor') {
    const own = rec.does || !has;
    out.push({ what: 'What it does', at: [], game: has ? `Voyage-Server/scripts/reactor/${id}.js` : null, own: own ? `voyage-assets/customs/scripts/reactor/${id}.js` : null, note: has ? 'if the server has a script for it' : '' });
    out.push({ what: 'What it drops', at: [String(id)], game: null, own: own ? `voyage-assets/customs/${REACTOR_DROPS}` : null, note: has ? IN_DB('reactordrops') : '' });
    if (rec.does?.acts?.some((a) => a.what === 'sound')) file('Sound/Field.img', 'The sounds it plays', ['reactor'], false);
  }
  if (k === 'npc') {
    out.push({ what: 'What it says', at: [], game: has ? `Voyage-Server/scripts/npc/${id}.js` : null, own: rec.dialogue?.nodes?.length > 1 ? `voyage-assets/customs/scripts/npc/${id}.js` : null, note: has ? 'if the server has a script for it' : '' });
    out.push({ what: 'What it sells', at: [String(id)], game: null, own: rec.shop ? 'voyage-assets/customs/server/admin-shops.json' : null, note: has ? IN_DB('shops and shopitems') : '' });
  }
  if (k === 'pet') {
    if (Object.keys(rec.pet?.lines || {}).length) file(PET_WORDS, 'What it says, and the words of its commands', [String(id)], has);
    if (id >= PET_OWN && Number(rec.tree?.info?.evolReqItemID) === EVOLVE_ITEM) file(PET_QUESTS, 'The quest it evolves by', [EVOLVE_QUEST], has);
    for (const equip of Object.keys(rec.pet?.clothes || {})) file(clothesFile(equip), `What it looks like wearing ${equip}`, [String(id)], has);
    if (rec.pet?.like) out.push({ what: `The clothes of pet ${rec.pet.like}, for it too`, at: [String(id)], game: null, own: 'voyage-assets/customs/Character/PetEquip/' });
    if (rec.pet?.tag) file(PET_TAGS, 'Its own name tag', ['pet', String(id)], has);
    if (rec.pet?.balloon) file(PET_BALLOONS, 'Its own balloon', ['pet', String(id)], has);
    if (rec.pet?.food) file(PET_FOOD, 'The Cash Shop foods it eats', ['spec'], has);
  }
  pictures(p.family);
  return out.filter((f) => f.game || f.own || f.note);
}
/** The file of one piece of the UI (`rel`, with the keys `at` that lead to it there), and its picture. */
export function filesOfPiece(rel, at, node) {
  const c = node?._canvas;
  return [{ what: 'The piece selected', at, game: `${homeOf(rel)}/${rel}.json`, own: `voyage-assets/customs/${rel}.json` },
    ...(typeof c === 'string' ? [{ what: 'Its picture', at: [], game: c.startsWith('_custom/') ? null : `${homeOf(rel)}/${rel.split('/')[0]}/${c}`, own: c.startsWith('_custom/') ? `voyage-assets/customs/${rel.split('/')[0]}/${c}` : null }] : [])];
}
