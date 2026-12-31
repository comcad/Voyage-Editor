/**
 * Items (with equips), NPCs and quests, as boards of nodes: change one of the game's, or make one of your own from a
 * copy. Each opens as a board whose nodes are its parts, wired together the way they hang together; picking a node
 * shows what it holds beside the board, to change.
 *
 *   an equip   Equip -> Stats, Icon, Worn look -> one node for each pose. A pose wired "same as" another takes that
 *              one's frames (cut the wire and it has a copy of its own); a pose's frames are its parts, each with its
 *              picture, its point, the points it is joined to the character by and its layer. Beside: a character
 *              wearing it, in the pose picked.
 *   an item    Item -> Stats, Icon, What using it does.
 *   a pet      Its settings, icon, commands, food, clothes and animations (petboard.js); Try it has it follow a character.
 *   a reactor  Its settings, what it does, its sounds, and its states, each wired to the next (reactors.js).
 *   an NPC     Looks: NPC -> Settings, poses (their frames). Dialogue: what it says and does when talked to, made into
 *              its script on the game server when it is published (dialogue-script.js).
 *   a quest    Quest -> Given by -> To start -> Start lines -> Start gives -> Handed in to -> To finish -> End lines
 *              -> End gives, with the items to bring, monsters to hunt, quests needed and items given wired in.
 *   a class, a skill   of your own: their boards are in classes.js. A class's quests are changed on its own tab.
 *
 * As with maps: Save keeps a draft only this page sees, Publish writes it into the assets' customs folder (which the
 * client and the server read) and Unpublish takes it out again. Export zip carries one to another editor.
 */
import { wearersSide } from './wearers.js';
import { h, fill, toast, dialog, settled, pickFromList, restartNotice, openOnTab, askedToOpen, savedElsewhere, menuInView, DIRS, TAB_OF } from './ui.js';
import { filesMoved } from './filebar.js';
import { filesOfRecord } from './files.js';
import { picturesWindow } from './pictures.js';
import { exportRecord } from './import.js';
import { api, sendPicture } from './api.js';
import { nodeBoard, arrange } from './nodes.js';
import { wornPreview, npcPreview, putLive } from './preview.js';
import { studio as studioView } from './studio.js';
import { skillPreview, standing, framesOf } from './skillview.js';
import { pointFor } from './effects.js';
import { jobSpec, skillSpec, newClass, newSkillRecord } from './classes.js';
import { newPet, petSpec, poseLabel } from './petboard.js';
import { tryPet } from './pettry.js';
import { newWear, wearSpec } from './petequip.js';
import { chairEditor, chairProblems, newChair } from './chair.js';
import { topBar } from './topbar.js';
import { noneWords, whosePick } from './whose.js';
import { petGif } from './petextras.js';
import { isChair } from './chairs.js';
import { effectEditor, effectProblems, newEffect } from './cashfx.js';
import { isEffectItem } from './effectitems.js';
import { newThrowable, throwAnim, throwGif, throwableEditor, throwableProblems } from './throwable.js';
import { THROWN, asSort, isThrowable, thrownKind } from './throwables.js';
import { mountEditor, newMount } from './mount.js';
import { isMount, isSaddle, mountProblems } from './mounts.js';
import { petToDress } from './petfit.js';
import { TOOL_NUMBERS, canBeTool, isForPet, isClothes, isPetEquip, isTool, ownPose, petFrameAt, wearProblems, wearersOf, wornAt } from './petwear.js';
import { hasFrames, numbered, petFrame, petPoint, petPoses, petProblems } from './pets.js';
import { gameSkillSpec, gameJobSpec } from './gameboards.js';
import { mobSkillSpec, newMobSkillRecord, mobSkillsBody, mobSkillsPanel, cursePanel, skillsToPublish } from './mobskillboard.js';
import { mobSkillPreview } from './mobskillview.js';
import { alsoOf, giveSkill, isOwnSkill, mobSkillLooks, mobSkillProblems, partsOfSkill, retypeMobSkill, skillId } from './mobskills.js';
import { gameLooks, atPath, WEAPONS } from './made.js';
import { TYPES, LOOKS } from './made.js';
import { startEdit, remake, turns, pngOf } from './picedit.js';
import { boardWith, pixelEditor } from './drawboard.js';
import { compileDialogue, CHECKS, ACTS, outsOf } from './dialogue-script.js';
import { editJson } from './jsonedit.js';
import { flatReactor, reactorAnim, reactorFrom, reactorSpec } from './reactors.js';
import { tryReactor } from './reactortry.js';
import { reactorProblems } from './reactordata.js';
import { copiedSounds, gameSoundsOf, soundsBody, soundsPanel } from './sounds.js';

const FAMILY = { equip: 'Character', item: 'Item', pet: 'Item', npc: 'Npc', quest: 'Quest', mob: 'Mob', reactor: 'Reactor', job: 'Skill', skill: 'Skill', gjob: 'Skill', gskill: 'Skill', mobskill: 'Skill' };
const NAMES = { equip: 'Equip', item: 'Item', pet: 'Pet', npc: 'NPC', quest: 'Quest', mob: 'Monster', reactor: 'Reactor', job: 'Class', skill: 'Skill', gjob: 'Job', gskill: 'Skill', mobskill: 'Monster skill' };
/** Whose pictures a kind uses: the game's skills and jobs, those of yours. */
const PICS = { gjob: 'job', gskill: 'skill' }, picsOf = (k) => PICS[k] || k;
const MADE = new Set(['job', 'skill', 'gjob', 'gskill']);   // (their boards know of each other)
/** A quest of your own to start from: the four parts the game keeps for one, each with its start (0) and its end (1). */
const EMPTY_QUEST = () => ({ QuestInfo: { name: 'A new quest', 0: '', 1: '', 2: '' }, Check: { 0: { npc: 0, lvmin: 1 }, 1: { npc: 0 } }, Act: { 0: {}, 1: { exp: 0 } }, Say: { 0: { 0: '' }, 1: { 0: '' } } });
const WORDS = { name: 'Name', desc: 'Description', descD: 'Description once it is a doll', func: 'Line under its name' };
/** What each may be given besides what it has (offered under "Add a field"). */
const MORE = {
  equip: ['reqLevel', 'reqJob', 'reqSTR', 'reqDEX', 'reqINT', 'reqLUK', 'incSTR', 'incDEX', 'incINT', 'incLUK', 'incPAD', 'incMAD', 'incPDD', 'incMDD', 'incACC', 'incEVA', 'incSpeed', 'incJump', 'incMHP', 'incMMP',
    'tuc', 'price', 'cash', 'attackSpeed', 'tradeBlock', 'only', 'notSale', 'timeLimited', 'knockback', 'equipTradeBlock', 'expireOnLogout', 'reqPOP'],
  item: ['price', 'slotMax', 'tradeBlock', 'only', 'quest', 'notSale', 'cash', 'timeLimited', 'success', 'cursed', 'incSTR', 'incDEX', 'incINT', 'incLUK', 'incPAD', 'incMAD', 'incPDD', 'incMDD', 'incACC', 'incEVA', 'incSpeed', 'incJump', 'incMHP', 'incMMP', 'reqLevel', 'unitPrice', 'rechargeable'],
  spec: ['hp', 'mp', 'hpR', 'mpR', 'time', 'pad', 'mad', 'pdd', 'mdd', 'acc', 'eva', 'speed', 'jump', 'moveTo', 'thaw', 'prob'],
  npc: [],
  mob: ['level', 'maxHP', 'maxMP', 'exp', 'speed', 'flySpeed', 'PADamage', 'PDDamage', 'MADamage', 'MDDamage', 'acc', 'eva', 'pushed', 'bodyAttack', 'undead', 'boss', 'firstAttack', 'noFlip', 'hpRecovery', 'mpRecovery',
    'explosiveReward', 'publicReward', 'invincible', 'fs', 'elemAttr', 'link'],
};
const HINTS = {
  reqLevel: 'The level needed to wear or use it.', reqJob: 'Which jobs may wear it (0: all).', reqSTR: 'STR needed.', reqDEX: 'DEX needed.', reqINT: 'INT needed.', reqLUK: 'LUK needed.',
  incSTR: 'STR it adds.', incDEX: 'DEX it adds.', incINT: 'INT it adds.', incLUK: 'LUK it adds.', incPAD: 'Weapon attack it adds.', incMAD: 'Magic attack it adds.', incPDD: 'Weapon defense it adds.', incMDD: 'Magic defense it adds.',
  incACC: 'Accuracy it adds.', incEVA: 'Avoidability it adds.', incSpeed: 'Speed it adds.', incJump: 'Jump it adds.', incMHP: 'Max HP it adds.', incMMP: 'Max MP it adds.',
  tuc: 'How many scrolls it can take.', price: 'What it sells for.', cash: '1: a Cash item.', attackSpeed: 'How fast it swings (lower is faster).', tradeBlock: '1: can’t be traded.', only: '1: only one can be owned.',
  notSale: '1: can’t be sold.', slotMax: 'How many fit in one slot.', unitPrice: 'What a shop asks for each one it fills up.', rechargeable: 'For stars, arrows and bullets. 1: a stack that runs out stays, to be filled up at a shop. 0: it is gone.', success: 'A scroll’s chance to work, in percent.', cursed: 'A scroll’s chance to destroy the item, in percent.',
  hp: 'HP it restores.', mp: 'MP it restores.', hpR: 'HP it restores, in percent.', mpR: 'MP it restores, in percent.', time: 'How long it lasts, in milliseconds.',
  pad: 'Weapon attack while it lasts.', mad: 'Magic attack while it lasts.', pdd: 'Weapon defense while it lasts.', mdd: 'Magic defense while it lasts.', acc: 'Accuracy while it lasts.', eva: 'Avoidability while it lasts.',
  speed: 'Speed while it lasts.', jump: 'Jump while it lasts.', moveTo: 'The map it takes you to.',
};
/** What a value is called here (its own name, the game's, is shown small beside it). */
const LABELS = {
  reqLevel: 'Level needed', reqJob: 'Jobs that can use it', reqSTR: 'STR needed', reqDEX: 'DEX needed', reqINT: 'INT needed', reqLUK: 'LUK needed', reqPOP: 'Fame needed',
  incSTR: 'STR', incDEX: 'DEX', incINT: 'INT', incLUK: 'LUK', incPAD: 'Weapon attack', incMAD: 'Magic attack', incPDD: 'Weapon defense', incMDD: 'Magic defense', incACC: 'Accuracy', incEVA: 'Avoidability',
  incSpeed: 'Speed', incJump: 'Jump', incMHP: 'Max HP', incMMP: 'Max MP', tuc: 'Upgrade slots', price: 'Sells for', cash: 'Cash item', attackSpeed: 'Attack speed', tradeBlock: 'Can’t be traded',
  only: 'One of a kind', notSale: 'Can’t be sold', timeLimited: 'Has an expiry', knockback: 'Knockback chance', equipTradeBlock: 'Can’t be traded once worn', expireOnLogout: 'Gone on logging out',
  slotMax: 'Most in one slot', unitPrice: 'Recharging, each', rechargeable: 'Rechargeable', quest: 'Quest item', success: 'Works, % of the time', cursed: 'Destroys it, % of the time', hp: 'HP restored', mp: 'MP restored', hpR: 'HP restored (%)', mpR: 'MP restored (%)',
  time: 'Lasts (ms)', pad: 'Weapon attack', mad: 'Magic attack', pdd: 'Weapon defense', mdd: 'Magic defense', acc: 'Accuracy', eva: 'Avoidability', speed: 'Speed', jump: 'Jump', moveTo: 'Takes you to map',
  thaw: 'Warms you up', prob: 'Chance (%)', level: 'Level', maxHP: 'Max HP', maxMP: 'Max MP', exp: 'EXP it gives', flySpeed: 'Flying speed', PADamage: 'Weapon attack', PDDamage: 'Weapon defense',
  MADamage: 'Magic attack', MDDamage: 'Magic defense', pushed: 'Damage that knocks it back', bodyAttack: 'Hurts on touch', undead: 'Undead', boss: 'A boss', firstAttack: 'Attacks first', noFlip: 'Never turns round',
  hpRecovery: 'HP it gets back', mpRecovery: 'MP it gets back', explosiveReward: 'Drops scatter wide', publicReward: 'Drops are for everyone', invincible: 'Can’t be hurt', fs: 'Friction', elemAttr: 'Elements', link: 'Looks of monster', islot: 'Where it is worn', vslot: 'What it covers', walk: 'Walk style', stand: 'Stand style', attack: 'Attack style', afterImage: 'Swing trail', sfx: 'Sound',
};
/** Values that are yes (1) or no (0): a tick box. */
const FLAGS = new Set(['rechargeable', 'cash', 'tradeBlock', 'only', 'notSale', 'timeLimited', 'equipTradeBlock', 'expireOnLogout', 'quest', 'accountSharable', 'tradeAvailable', 'bodyAttack', 'undead', 'boss', 'firstAttack', 'noFlip', 'explosiveReward', 'publicReward', 'invincible']);
const labelOf = (k) => h('span', null, LABELS[k] || k, LABELS[k] ? h('small', { class: 'key' }, ` ${k}`) : null);
/** The poses a character takes, in a few words. */
const POSES = {
  stand1: 'standing', stand2: 'standing, two hands', walk1: 'walking', walk2: 'walking, two hands', alert: 'on guard', jump: 'jumping', prone: 'lying down', proneStab: 'attacking lying down',
  fly: 'flying', ladder: 'on a ladder', rope: 'on a rope', sit: 'sitting', heal: 'healing', dead: 'dead', shoot1: 'shooting a bow', shoot2: 'shooting a crossbow', shot: 'shooting a gun',
  swingO1: 'swing, one hand', swingO2: 'swing, one hand 2', swingO3: 'swing, one hand 3', swingOF: 'swing, one hand, final', swingT1: 'swing, two hands', swingT2: 'swing, two hands 2', swingT3: 'swing, two hands 3',
  swingTF: 'swing, two hands, final', swingP1: 'swing, polearm', swingP2: 'swing, polearm 2', swingPF: 'swing, polearm, final', stabO1: 'stab, one hand', stabO2: 'stab, one hand 2', stabOF: 'stab, one hand, final',
  stabT1: 'stab, two hands', stabT2: 'stab, two hands 2', stabTF: 'stab, two hands, final',
};
/** The poses a monster takes, in a few words. */
const MOB_POSES = { stand: 'standing', move: 'walking', fly: 'flying', jump: 'jumping', hit1: 'hit', die1: 'dying', attack1: 'attack', attack2: 'attack 2', attack3: 'attack 3', skill1: 'skill', skill2: 'skill 2', regen: 'appearing', chase: 'chasing' };
/** The points a part is joined to the character by. */
const POINTS = ['navel', 'neck', 'hand', 'handMove', 'brow', 'earOverHead', 'earBelowHead'];
const isCanvas = (v) => v !== null && typeof v === 'object' && typeof v._canvas === 'string';
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const numKeys = (o) => Object.keys(o || {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
const nextKey = (o) => String(numKeys(o).reduce((m, k) => Math.max(m, Number(k) + 1), 0));
/** A node's own poses: its keys (besides info) that hold frames. */
const posesOf = (t) => Object.keys(t || {}).filter((k) => k !== 'info' && !k.startsWith('_') && !/^\d+$/.test(k) && isObj(t[k]));
/** The pose a pose takes all its frames from ("same as"), or null: each frame a link ../<that pose>/<the same number>. */
function linkOf(t, pose) {
  const fs = numKeys(t[pose]);
  if (!fs.length) return null;
  let to = null;
  for (const f of fs) {
    const m = /^\.\.\/([^/]+)\/(\d+)$/.exec(t[pose][f]?._uol || '');
    if (!m || m[2] !== f || (to && to !== m[1])) return null;
    to = m[1];
  }
  return to;
}
/** What a link in a tree leads to (`chain`: the nodes from the root down to the one holding it). */
function follow(chain, uol) {
  const stack = chain.slice();
  for (const seg of uol.split('/')) { if (seg === '..') stack.pop(); else if (seg && seg !== '.') stack.push(stack[stack.length - 1]?.[seg]); if (!stack[stack.length - 1]) return null; }
  return stack[stack.length - 1];
}
/** A pose's frames with every link put through (a copy), for a pose that stops being "same as" another. */
function ownFrames(t, pose, depth = 0) {
  const out = {};
  for (const f of numKeys(t[pose])) {
    let v = t[pose][f];
    for (let i = 0; i < 4 && typeof v?._uol === 'string'; i++) v = follow([t, t[pose]], v._uol);
    if (isObj(v)) out[f] = structuredClone(v);
  }
  return depth < 4 ? out : {};
}

/*
 * An equip's shared looks. A cap keeps its pictures once, in looks of their own: default (seen from the front) and
 * backDefault (from behind, on a ladder or a rope), each holding its layers (default, defaultAc...: a picture each,
 * drawn at its own depth, joined to the character by its point). Its poses' frames only link to them, part by part
 * (../../default/default), so it looks the same in every pose.
 */
const LOOK_NAMES = { default: 'front look', backDefault: 'back look' };
/** Whether a key of an equip holds a look (its pictures as they are) rather than a pose (numbered frames). */
const isLook = (t, k) => k !== 'info' && isObj(t[k]) && (k in LOOK_NAMES || Object.values(t[k]).some(isCanvas));
const looksOf = (t) => posesOf(t).filter((k) => isLook(t, k));
const framePosesOf = (t) => posesOf(t).filter((k) => !isLook(t, k));
const lookName = (k) => LOOK_NAMES[k] || `look ${k}`;
/** A look's layers: its pictures, by name. */
const layersOf = (t, look) => Object.entries(t[look] || {}).filter(([, v]) => isCanvas(v));
const partLink = (look, part) => ({ _uol: `../../${look}/${part}` });
/** The look all of a pose's frames link to (every part ../../<look>/<part>), or null. */
function lookUse(t, pose) {
  const fs = numKeys(t[pose]);
  if (!fs.length) return null;
  let look = null;
  for (const f of fs) {
    const fr = t[pose][f];
    if (!isObj(fr) || typeof fr._uol === 'string') return null;
    const parts = Object.values(fr).filter(isObj);
    if (!parts.length) return null;
    for (const v of parts) {
      const m = /^\.\.\/\.\.\/([^/]+)\/[^/]+$/.exec(v._uol || '');
      if (!m || !isLook(t, m[1]) || (look && look !== m[1])) return null;
      look = m[1];
    }
  }
  return look;
}
/** A pose's frame as it is drawn, and the nodes down to it (a frame that is "the same as" another pose's is put through). */
function frameAt(t, pose, f) {
  let fr = t[pose]?.[f], chain = [t, t[pose]];
  for (let i = 0; i < 4 && typeof fr?._uol === 'string'; i++) {
    const m = /^\.\.\/([^/]+)\/(\d+)$/.exec(fr._uol);
    if (!m) return { fr: null, chain };
    chain = [t, t[m[1]]]; fr = t[m[1]]?.[m[2]];
  }
  return { fr: isObj(fr) ? fr : null, chain: [...chain, fr] };
}
/** A frame's part as it is drawn: the picture itself, or the one its link leads to ({ c, from }: from names the look). */
function partAt(chain, v) {
  if (isCanvas(v)) return { c: v, from: null };
  if (typeof v?._uol !== 'string') return { c: null, from: null };
  const c = follow(chain, v._uol), m = /^\.\.\/\.\.\/([^/]+)\/([^/]+)$/.exec(v._uol);
  return { c: isCanvas(c) ? c : null, from: m ? `${m[1]}/${m[2]}` : v._uol };
}
/** A pose's frames each a copy with every link put through, parts too (for a pose that stops using a look). */
function ownFramesDeep(t, pose) {
  const out = {};
  for (const f of numKeys(t[pose])) {
    const { fr, chain } = frameAt(t, pose, f);
    if (!fr) continue;
    out[f] = Object.fromEntries(Object.entries(fr).map(([k, v]) => [k, isObj(v) && typeof v._uol === 'string' ? structuredClone(partAt(chain, v).c ?? v) : structuredClone(v)]));
  }
  return out;
}
/** Makes a pose use a look: `count` frames (its own number of them, or 1), each linking to every layer of the look. */
function useLook(t, pose, look, count) {
  const parts = layersOf(t, look).map(([k]) => k), n = count || Math.max(1, numKeys(t[pose]).length);
  t[pose] = Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i), Object.fromEntries(parts.map((p) => [p, partLink(look, p)]))]));
}
/** A picture's address on the page. */
const src = (kind, c) => `/assets/${FAMILY[kind]}/${c._canvas}`;
/** The layers a part may be drawn in (Base/zmap.img), asked for once. */
let layers = null;
const zLayers = () => (layers ??= fetch('/assets/Base/zmap.img.json').then((r) => r.json()).then((z) => Object.keys(z).filter((k) => !k.startsWith('_'))).catch(() => []));

/** What an equip or an NPC can be shown as (`wear`: what a pet wears). */
/** The kinds whose animations are poses of numbered frames, any of which can be saved as a GIF. */
const POSED = new Set(['pet', 'mob', 'npc', 'reactor']);
const VIEWS = {
  mount: [['mount', 'Mount', 'Somebody riding it, and everything there is to set'], ['look', 'Board', 'Every value the game keeps of it']],
  effect: [['effect', 'Effect', 'Somebody with it on, and everything there is to set'], ['look', 'Board', 'Every value the game keeps of it']],
  throwable: [['throwable', 'Throwable', 'Somebody throwing it, and everything there is to set'], ['studio', 'Animate', 'Large and live: move, turn and paint each frame'], ['look', 'Board', 'Every value the game keeps of it']],
  chair: [['chair', 'Chair', 'Somebody sitting on it, and everything there is to set'], ['look', 'Board', 'Every value the game keeps of it']],
  wear: [['look', 'Board', 'How it is made: its stats, its icon and the pets that wear it'], ['studio', 'Animate', 'Worn by a pet, large: move, turn and paint it, frame by frame'], ['try', 'Try it', 'See it on a pet that follows you about, before it is in the game']],
  equip: [['look', 'Board', 'How it is made: its stats, icon, looks and poses'], ['studio', 'Animate', 'Worn by a character, large: move, turn and paint its parts, live']],
  pet: [['look', 'Board', 'How it is made: what it obeys and says, what it eats and wears, and its animations'], ['studio', 'Animate', 'Large and live: move, turn and paint each frame'], ['try', 'Try it', 'Have it follow you about, obey and eat, before it is in the game']],
  mob: [['look', 'Looks', 'How it is made: its stats, drops and poses'], ['studio', 'Animate', 'Large and live: move, turn and paint its frames']],
  reactor: [['look', 'Board', 'How it is made: its states, what moves each on, and what it does'], ['studio', 'Animate', 'Large and live: move, turn and paint its frames'], ['try', 'Try it', 'Hit it, step into it, and see what it does, before it is in the game']],
  skill: [['look', 'Board', 'How it is made: what it does, its levels, looks and sounds'], ['studio', 'Animate', 'Large and live: move, turn and paint each frame']],
  gskill: [['look', 'Board', 'How it is made: its levels, looks and sounds'], ['studio', 'Animate', 'Large and live: move, turn and paint each frame']],
  mobskill: [['look', 'Board', 'How it is made: what it does, when, how far it reaches and its looks'], ['studio', 'Animate', 'Large and live: move, turn and paint each frame']],
  npc: [['look', 'Looks', 'How it is made: its settings, quests and poses'], ['studio', 'Animate', 'Large and live: move, turn and paint its frames'], ['dialogue', 'Dialogue', 'What it says and does when talked to']],
};
/** What a quest's start or end most often gives. */
const GIVES = [['exp', 'EXP'], ['money', 'Mesos (below 0 takes)'], ['pop', 'Fame']];
/** The three steps, for a tab with nothing open. */
const HOW = (own) => h('ol', { class: 'how' },
  h('li', null, h('strong', null, own ? 'Make one' : 'Find one'), h('span', null, own ? 'Use New... on the left, or pick one that is listed there.' : 'Pick it on the left, or type its number or name. New... makes one of your own.')),
  h('li', null, h('strong', null, 'Change it'), h('span', null, 'Pick a box on its board to change it. Animate shows it large, to move, turn and paint its pictures live.')),
  h('li', null, h('strong', null, 'Save, then Publish'), h('span', null, 'Save keeps it as your draft. Publish puts it in the game, after a restart.')));
/** `kinds`: the kinds this tab works on ([['item', 'Items'], ['equip', 'Equips']]); `blurb`: a line about them, or a kind's own as its third. */
const WORN = { 100: 'Hat', 101: 'Face accessory', 102: 'Eye accessory', 103: 'Earrings', 104: 'Top', 105: 'Overall', 106: 'Bottom', 107: 'Shoes', 108: 'Gloves', 109: 'Shield', 110: 'Cape', 111: 'Ring', 112: 'Pendant', 113: 'Belt', 114: 'Medal', 170: 'Weapon cover', 180: 'Pet equip', 181: 'Pet equip', 182: 'Pet equip', 183: 'Pet equip', 190: 'Mount', 191: 'Saddle' };
/** What an equip is by the first digits of its number: 130 is a one-handed sword. */
const equipKind = (t) => WORN[t] || WEAPONS[t - 100] || `${t}`;
export function thingsTab(host, kinds, blurb) {
  const tab = TAB_OF[kinds[0][0]], own = tab === 'jobs' || tab === 'skills';   // (own: a new one of yours is made from nothing)
  let gameTop = 0, jobSkills = null, gameSounds = null;   // a game skill's levels as the game has it; a game job's skills
  const petThings = { equips: [], foods: [] };   // what pets wear and eat (filled in once it is asked for: a board open already has it too)
  /** What pets wear is stored with the equips, and has a list and a board of its own here. */
  const real = (k) => (k === 'petequip' || k === 'mount' ? 'equip' : k === 'chair' || k === 'effect' || k === 'throwable' ? 'item' : k), wear = (r = rec) => r?.kind === 'equip' && isPetEquip(r.id), seat = (r = rec) => r?.kind === 'item' && isChair(r.id), glow = (r = rec) => r?.kind === 'item' && isEffectItem(r.id), thrown = (r = rec) => r?.kind === 'item' && isThrowable(r.id), ride = (r = rec) => r?.kind === 'equip' && isMount(r.id), called = (r = rec) => (wear(r) ? 'Pet equip' : seat(r) ? 'Chair' : glow(r) ? 'Effect' : thrown(r) ? THROWN[thrownKind(r.id)].name : ride(r) ? (isSaddle(r.id) ? 'Saddle' : 'Mount') : NAMES[r.kind]);
  const wearList = kinds.some((k) => k[0] === 'petequip'), listOf2 = (k, q) => `/c/${real(k)}?q=${encodeURIComponent(q)}${k === 'petequip' ? '&pets=1' : k === 'mount' ? '&pets=mounts' : k === 'equip' && wearList ? '&pets=0' : k === 'chair' ? '&only=chairs' : k === 'effect' ? '&only=effects' : k === 'throwable' ? '&only=throwables' : k === 'item' && wearList ? '&only=others' : ''}`;
  let onPet = null;   // the pet one of them is shown on, read (petfit.js)
  let mine = null;   // your classes and skills, as the boards of either list them
  let kind = kinds[0][0], rec = null, changed = false, view = 'look', picked = null, board = null, spec = null, preview = null, npcQuests = null, npcSalon = null, anim = null, animPose = null, skillUsers = null, alsoRead = null;
  const edits = new Map();   // pictures being changed (picedit.js) by their node, until Save makes them pictures of yours
  const list = h('div', { class: 'thing-list' }), editor = h('div', { class: 'thing-editor nodes-editor' });
  const inspect = h('aside', { class: 'thing-inspect' });

  // ---------------------------------------------------------------- finding
  // what came in packs (packs.mjs), listed by itself: with its icons, and by what kind of equip it is
  let from4 = 'all', packType = '';   // (whose are listed; the kind of equip)
  const TWIN = { gjob: 'job', gskill: 'skill' };   // (the game's jobs and skills are listed with yours)
  const thumbOf = new Map();   // (kind and number -> its little picture's address; '' for none)
  /** One line of the list: its picture, its name, and under it its number and how it stands. */
  const listRow = (r, run, k = r.kind || real(kind)) => h('button', { type: 'button', 'data-id': r.id, class: rec && rec.id === r.id && rec.kind === k ? 'on' : null, onclick: run },
    h('span', { class: 'pack-pic' }, thumbImg(thumbOf.get(`${k}${r.id}`))), h('span', { class: 'pk-name', title: r.name || null }, h('span', { class: 'pk-words' }, r.name || '(no name)'),
      h('span', { class: 'pk-under' }, h('span', { class: 'pk-id' }, r.id, r.sub && !['petequip', 'chair', 'effect', 'throwable', 'mount'].includes(kind) ? `  ${r.sub}` : ''), r.live ? h('span', { class: 'chip on' }, 'published') : null, r.draft ? h('span', { class: 'chip' }, 'draft') : null)));
  const thumbImg = (src) => (src ? h('img', { src: `/assets/${src}`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }) : null);
  /** The little pictures of the rows listed, a part at a time; what is listed anew meanwhile is left to its own. */
  async function thumbsIn(rows) {
    const mine = asked;
    for (const k of new Set(rows.map((r) => r.kind || real(kind)))) {
      const of = rows.filter((r) => (r.kind || real(kind)) === k);
      for (let i = 0; i < of.length; i += 60) {
        let got; try { got = await api(`/thumbs/${k}`, { method: 'POST', body: { ids: of.slice(i, i + 60).map((r) => r.id) } }); } catch { return; }
        if (mine !== asked) return;
        for (const [id, src] of Object.entries(got)) { thumbOf.set(`${k}${id}`, src); const at = list.querySelector(`[data-id="${id}"] .pack-pic`), now = at?.firstChild; if (at && (now?.getAttribute('src') || '') !== (src ? `/assets/${src}` : '')) fill(at, thumbImg(src)); }
      }
    }
  }
  const typePick = h('select', { 'aria-label': 'Which kind of equip', hidden: true, onchange: () => { packType = typePick.value; lookup(find.value); } });
  const whose = whosePick((v) => { from4 = v; lookup(find.value); });
  let asked = 0;
  /** Lists what there is of the kind picked, a part of it, and the next with a button. */
  async function browse(q, from = 0) {
    const mine2 = (asked += 1), k = kind, got = await api(`/browse/${k}?whose=${from4}&q=${encodeURIComponent(q)}&type=${k === 'equip' ? packType : ''}&from=${from}`);
    if (mine2 !== asked) return;
    const left = got.all - from - got.rows.length, more = left > 0 ? h('button', { type: 'button', class: 'pack-more', onclick: () => { more.disabled = true; browse(q, from + got.rows.length).catch((e) => toast(e.message, true)); } }, `Show more (${left.toLocaleString('en')} left)`) : null;
    const rows = got.rows.map((r) => listRow(r, () => (r.line ? openOnTab('quest', r.id, 'jobs') : open(r.kind, r.id))));
    if (!from) {
      const sum = got.types.reduce((n, [, c]) => n + c, 0), top = list.scrollTop, same = list.dataset.of === `${k} ${from4} ${packType} ${q}`;
      typePick.hidden = k !== 'equip';
      fill(typePick, h('option', { value: '' }, `Every kind (${sum.toLocaleString('en')})`), got.types.map(([t, n]) => h('option', { value: t }, `${equipKind(Number(t))} (${n.toLocaleString('en')})`)));
      if (packType && !got.types.some(([t]) => t === packType)) typePick.append(h('option', { value: packType }, `${equipKind(Number(packType))} (0)`));
      typePick.value = packType;
      fill(list, rows.length ? [h('p', { class: 'list-count' }, `${got.all.toLocaleString('en')} ${got.all === 1 ? 'thing' : 'things'}`), rows, more] : h('p', { class: 'empty' }, noneWords(from4, q) || 'You have none yet. Make one with New..., or change one of the game’s.'));
      list.dataset.of = `${k} ${from4} ${packType} ${q}`; list.scrollTop = same ? top : 0;
    } else { list.querySelector('.pack-more')?.remove(); list.append(...rows, ...(more ? [more] : [])); }
    thumbsIn(got.rows);
  }
  const lookup = settled(async (q) => {
    if (kind !== 'equip') typePick.hidden = true;
    whose.set(from4);
    try { await browse(q); } catch (e) { toast(e.message, true); }
  });
  const find = h('input', { type: 'search', placeholder: 'Number or name', oninput: (e) => lookup(e.target.value) });
  const pickKind = kinds.length > 1 && !own ? h('div', { class: 'segmented kind-pick', role: 'group', 'aria-label': 'Which kind' }, kinds.map(([k, name]) => h('button', {
    type: 'button', class: k === kind ? 'on' : null, 'aria-pressed': k === kind,
    onclick: (e) => { kind = k; for (const b of pickKind.children) { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', b === e.currentTarget); } if (!rec) draw(); lookup(find.value); },
  }, name))) : null;

  /** Lists the kind `k`, when it is one of this tab's. */
  function toKind(k, id = 0) { k = TWIN[k] || k; if (k === 'equip' && wearList && isPetEquip(id)) k = 'petequip'; if (k === 'equip' && wearList && isMount(id)) k = 'mount'; if (k === 'item' && wearList && isChair(id)) k = 'chair'; if (k === 'item' && wearList && isEffectItem(id)) k = 'effect'; if (k === 'item' && wearList && isThrowable(id)) k = 'throwable'; if (!kinds.some((x) => x[0] === k)) return; kind = k; if (pickKind) for (const b of pickKind.children) { const on = b.textContent === kinds.find((x) => x[0] === k)[1]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
  const leave = () => !changed || confirm('It has changes that aren’t saved. Leave them?');
  async function open(k, id) {
    if (!leave()) return;
    try {
      const next = await api(`/c/${k}/${id}`);
      if (k === 'quest' && next.line && tab !== 'jobs') { openOnTab('quest', id, 'jobs'); return; }   // (part of a class: it is changed there)
      show(next); changed = false; draw(); lookup(find.value);
    } catch (e) { toast(e.message, true); }
  }
  const reloadMade = async () => { try { mine = await api('/made'); } catch (e) { toast(e.message, true); } };
  /** Puts a record in the editor: a new board for it. */
  function show(next) {
    preview?.stop?.(); anim?.stop(); anim = null; animPose = null; edits.clear();
    rec = next; picked = null; view = seat(next) ? 'chair' : glow(next) ? 'effect' : thrown(next) ? 'throwable' : ride(next) ? 'mount' : 'look'; board = null; spec = null;
    rec.layout = isObj(rec.layout) ? rec.layout : {};
    if (rec.kind === 'npc') rec.dialogue = isObj(rec.dialogue) && Array.isArray(rec.dialogue.nodes) ? rec.dialogue : { nodes: [{ id: 'start', type: 'start', x: 0, y: 0, data: {} }], wires: [] };
    if (rec.kind === 'mob') rec.drops = Array.isArray(rec.drops) ? rec.drops : null;
    if (rec.kind === 'npc') { const s = rec.shop; rec.shop = isObj(s) ? { sells: Array.isArray(s.sells) ? s.sells : [], buys: Array.isArray(s.buys) ? s.buys : [], wish: !!s.wish, closed: !!s.closed } : null; }
    onPet = null;
    preview = wear() || ride() ? null : rec.kind === 'equip' ? wornPreview() : rec.kind === 'npc' || rec.kind === 'mob' || rec.kind === 'reactor' || rec.kind === 'pet' ? npcPreview(FAMILY[rec.kind]) : rec.kind === 'skill' ? skillPreview(picSrc) : rec.kind === 'mobskill' ? mobSkillPreview(picSrc) : null;
    skillUsers = null;
    if (rec.kind === 'mobskill') loadSkillUsers();
    gameTop = 0; jobSkills = null; gameSounds = null;
    if (rec.kind === 'mob' || rec.kind === 'reactor') { const r = rec; gameSoundsOf(r.kind, r.id).then((s) => { if (rec === r) { gameSounds = s; if (board) { showBoard(); side(); } } }, (e) => toast(e.message, true)); }
    if (rec.kind === 'gjob') { const r = rec; api(`/game-jobs/${r.id}/skills`).then((l) => { if (rec === r) { jobSkills = l; if (board) { showBoard(); side(); } } }, (e) => toast(e.message, true)); }
    if (rec.kind === 'gskill') { const r = rec; api(`/game-jobs/${Math.floor(r.id / 10000)}/skills`).then((l) => { if (rec === r) { jobSkills = l; gameTop = l.find((x) => x.id === r.id)?.game || 0; if (board) side(); } }, () => {}); }
    if (MADE.has(rec.kind)) { const r = rec; reloadMade().then(() => { if (rec === r && board) { showBoard(); side(); } }); }
    if (rec.kind === 'pet') { rec.pet = { lines: {}, like: 0, clothes: {}, food: null, ...rec.pet }; }
    if (rec.kind === 'pet' || wear()) { const r = rec; api('/pet-things').then((x) => { Object.assign(petThings, x); if (rec === r && board) { showBoard(); side(); } }, (e) => toast(e.message, true)); }
    npcQuests = null;
    npcSalon = null;
    if (rec.kind === 'npc') { loadNpcQuests(); loadNpcSalon(); }
  }
  /** Who uses the monster skill open: they are listed on its board, and the first shows it in the preview. */
  function loadSkillUsers() {
    const r = rec;
    api(`/mob-skills/${r.id}/users`).then((l) => { if (rec !== r) return; skillUsers = l; showWith(); if (board && view === 'look') { showBoard(); side(); } }, () => { /* the board says it is looking */ });
  }
  /** Tells the preview of a monster skill who uses it, and the skills it does with it. */
  async function showWith() {
    const r = rec, p = preview, also = alsoOf(r.tree).map((a) => skillId(a.skill, a.level)), key = also.join();
    if (also.length && alsoRead?.key !== key) alsoRead = { key, list: (await Promise.all(also.map((id) => api(`/c/mobskill/${id}`).then((x) => ({ id, tree: x.tree }), () => null)))).filter(Boolean) };
    if (rec === r && preview === p) p.with(skillUsers?.find((x) => x.kind === 'mob')?.id, also.length ? alsoRead.list : []);
  }
  /** The quests the NPC open gives or takes back, asked for again after one is attached or let go. */
  /** What this NPC offers of your hair, faces and skin colours: kept on the Player tab, told here. */
  function loadNpcSalon() {
    const r = rec;
    api('/player').then((l) => { if (rec !== r) return; npcSalon = l.salons.find((s) => s.id === r.id) || null; if (board && view === 'look') { showBoard(); if (picked === 'salon') side(); } }, () => { /* the board says none */ });
  }
  function salonInspector() {
    const saved = rec.state?.assets || rec.state?.draft || rec.state?.live;
    return [h('h3', null, 'Beauty parlour'),
      h('p', null, npcSalon ? `It offers ${npcSalon.styles} of your looks${npcSalon.closed ? ', and is closed for now' : ''}.` : 'It offers none of your looks.'),
      h('button', { type: 'button', class: 'primary', disabled: !saved, onclick: () => openOnTab('salon', rec.id, 'player') }, npcSalon ? 'Open its beauty parlour' : 'Make it a beauty parlour'),
      h('p', { class: 'muted' }, saved ? 'It gives players hair, faces and skin colours of your own, for mesos or a coupon. That is set on the Player tab. Whatever it does already, its dialogue or its shop, it goes on doing: players are asked what they want.' : 'Save it first.')];
  }
  function loadNpcQuests() {
    const id = rec.id;
    api(`/npc-quests/${id}`).then((list2) => { if (rec?.id === id && rec.kind === 'npc') { npcQuests = list2; if (board && view === 'look') { showBoard(); if (picked === 'quests') side(); } } }, (e) => toast(e.message, true));
  }
  const soon = settled(() => { if (board && spec) { showBoard(); if (rec?.kind === 'mobskill') showWith(); if (preview && rec) preview.show(shownRec(), posePicked()); } }, 450);
  /** The record as it looks now, for a preview: a copy whose changed pictures are drawn as they are now (edits). */
  function shownRec() {
    const flat2 = (t) => (rec.kind === 'reactor' ? flatReactor(t) : t);
    if (!edits.size || rec.kind === 'skill' || rec.kind === 'mobskill') return { ...rec, tree: flat2(rec.tree) };   // (a skill's preview asks for each picture as it is now)
    const tree = structuredClone(rec.tree), wz = FAMILY[rec.kind];
    const walk = (a, b, path) => {
      for (const k of Object.keys(a)) {
        const v = a[k];
        if (!v || typeof v !== 'object' || !b?.[k]) continue;
        if (!isCanvas(v)) { walk(v, b[k], `${path}${k}/`); continue; }
        const live = edits.get(v)?.live;
        if (!live) continue;
        const key = `_live/${rec.id}/${path}${k}`;
        putLive(`${wz}/${key}`, live.canvas);
        Object.assign(b[k], { _canvas: key, _w: live.w, _h: live.h, origin: [...live.origin] });
        if (live.map) b[k].map = structuredClone(live.map);
        delete b[k]._at;
      }
    };
    walk(rec.tree, tree, '');
    return { ...rec, tree: flat2(tree) };
  }
  const touch = () => { if (!changed) { changed = true; drawHead(); } soon(); };
  const body = () => ({ tree: rec.tree, words: rec.words, folder: rec.folder, layout: rec.layout, dialogue: rec.dialogue, drops: rec.kind === 'mob' ? rec.drops : undefined, shop: rec.kind === 'npc' ? rec.shop : undefined, pet: rec.pet, sounds: rec.sounds, does: rec.does });

  /** Whether it is an imported one with nothing of yours in it: publishing it puts it in the game as it came. */
  const asCame = () => !!rec.state.pack && !changed && !rec.state.draft && !rec.state.live;

  // ---------------------------------------------------------------- saving, publishing, zips
  async function save() { if (!(await flush())) return false; try { rec.state = await api(`/c/${rec.kind}/${rec.id}`, { method: 'PUT', body: body() }); changed = false; drawHead(); lookup(find.value); toast('Saved as a draft.'); return true; } catch (e) { toast(e.message, true); return false; } }
  async function publish() {
    if (rec.kind === 'npc') {
      const made = compileDialogue(rec.dialogue, rec.id);
      if (made.problems.length && made.script && !confirm(`Its dialogue has problems:\n\n${made.problems.join('\n')}\n\nPublish anyway?`)) return;
    }
    if (rec.kind === 'job' || rec.kind === 'gjob') await reloadMade();
    const wrong = MADE.has(rec.kind) ? makeSpec().problems() : rec.kind === 'pet' ? petProblems(rec).stop : wear() ? wearProblems(rec).stop : seat() ? chairProblems(rec) : glow() ? effectProblems(rec) : thrown() ? throwableProblems(rec) : ride() ? mountProblems(rec) : rec.kind === 'mobskill' ? mobSkillProblems(rec).stop : rec.kind === 'reactor' ? reactorProblems(rec).stop : [];
    if (wrong.length && !confirm(`Not all of it is ready:\n\n${wrong.join('\n')}\n\nPublish anyway?`)) return;
    if (!(await flush())) return;
    if (rec.kind === 'job' || rec.kind === 'skill') { await publishMade(); return; }
    if (rec.kind === 'quest' && rec.line && !rec.line.live) { if (await save()) toast(`Saved. It goes in with ${rec.line.kind === 'gjob' ? 'its job' : 'its class'}: publish ${rec.line.className}.`); return; }
    try {
      // (skills of yours it uses that aren't in the game yet: it could do nothing with them)
      const skills = rec.kind === 'mob' || rec.kind === 'mobskill' ? await skillsToPublish(rec) : [];
      if (skills.length && confirm(`It uses ${skills.length === 1 ? 'a skill of yours that isn’t' : `${skills.length} skills of yours that aren’t`} published as ${skills.length === 1 ? 'it is' : 'they are'} now:\n\n${skills.map((s) => s.name || s.id).join('\n')}\n\nPublish ${skills.length === 1 ? 'it' : 'them'} too?`)) for (const s of skills) await api(`/c/mobskill/${s.id}/publish`, { method: 'POST', body: {} });
      rec.state = await api(`/c/${rec.kind}/${rec.id}/publish`, { method: 'POST', body: asCame() ? {} : body() }); changed = false; drawHead(); lookup(find.value);
      if (rec.kind === 'gjob') { await reloadMade(); if (board) { showBoard(); side(); } }
      restartNotice(`${NAMES[rec.kind]} ${rec.id} is published to the customs folder${rec.kind === 'gjob' && Object.keys(rec.tree.quests || {}).length ? ', with its questline' : ''}${rec.kind === 'npc' && compileDialogue(rec.dialogue, rec.id).script ? ', with its dialogue as its script (customs/scripts/npc)' : ''}${rec.kind === 'npc' && rec.shop ? '. Its shop is read by the game server at once, without a restart' : ''}.`);
    } catch (e) { toast(e.message, true); }
  }
  /** Publishes a class (its quests go with it) or a skill, and offers what goes with it: a class's skills, a skill's classes. */
  async function publishMade() {
    try {
      const r = rec;
      r.state = await api(`/c/${r.kind}/${r.id}/publish`, { method: 'POST', body: body() }); changed = false; drawHead(); lookup(find.value);
      await reloadMade();
      const with2 = [], name = r.words?.name || `${NAMES[r.kind]} ${r.id}`;
      const left = r.kind === 'job' ? mine.skills.filter((s) => s.waits && s.jobs.some((j) => j >= r.id && j < r.id + 100)) : mine.classes.filter((x) => !x.live && x.jobs.some((j) => Object.values(r.tree.info?.jobs || {}).includes(j.id)));
      if (left.length && confirm(r.kind === 'job' ? `Its jobs have ${left.length === 1 ? 'a skill that isn’t' : `${left.length} skills that aren’t`} published as they are now:\n\n${left.map((s) => s.name).join('\n')}\n\nPublish ${left.length === 1 ? 'it' : 'them'} too?` : `It is for a class that isn’t published, so nobody can have it there yet:\n\n${left.map((x) => x.name).join('\n')}\n\nPublish ${left.length === 1 ? 'it' : 'them'} too, with the quests?`)) {
        for (const x of left) { await api(`/c/${r.kind === 'job' ? 'skill' : 'job'}/${x.id}/publish`, { method: 'POST', body: {} }); with2.push(x.name); }
        await reloadMade();
      }
      if (rec === r && board) { showBoard(); side(); }
      restartNotice(`${[name, ...with2].join(', ')} ${with2.length ? 'are' : 'is'} published to the customs folder${r.kind === 'job' || with2.length ? ', with the class’s quests' : ''}.`);
    } catch (e) { toast(e.message, true); }
  }
  async function discard() {
    if (!confirm(rec.state.draft ? 'Throw away your draft? What is published stays.' : 'Throw away the changes made since it was opened?')) return;
    try {
      if (rec.state.draft) await api(`/c/${rec.kind}/${rec.id}/draft`, { method: 'DELETE' });
      const { kind: k, id } = rec, there = rec.state.assets || rec.state.live;
      changed = false; rec = null; preview?.stop?.();
      if (there) await open(k, id); else { draw(); lookup(find.value); }
    } catch (e) { toast(e.message, true); }
  }
  async function unpublish() {
    if (!inGame()) return;
    if (!confirm(rec.state.pack ? 'Unpublish it? Players will no longer have it. It stays here, under Imported, to publish again.' : rec.state.assets ? 'Unpublish it? Players get the game’s own again.' : 'Unpublish it? Players will no longer have it.')) return;
    try {
      rec.state = await api(`/c/${rec.kind}/${rec.id}/live`, { method: 'DELETE' });
      if (rec.state.pack) { drawHead(); lookup(find.value); restartNotice(`${NAMES[rec.kind]} ${rec.id} is unpublished: players no longer have it. Publish puts it back.`); return; }
      // with no draft and nothing unsaved, what players now get is opened: the game's own, or nothing
      if (!rec.state.draft && !changed) {
        const { kind: k, id } = rec, there = rec.state.assets;
        rec = null;
        if (there) { await open(k, id); restartNotice(`${NAMES[k]} ${id} is unpublished: players get the game’s own, which is what is open now.`); } else { draw(); lookup(find.value); restartNotice(`${NAMES[k]} ${id} is unpublished: players no longer have it.`); }
        return;
      }
      drawHead(); lookup(find.value); restartNotice(`${NAMES[rec.kind]} ${rec.id} is unpublished. Your draft is still open here: throw it away to see the game’s own.`);
    } catch (e) { toast(e.message, true); }
  }
  /** Whether players have it: published, or imported and not taken out. */
  const inGame = () => !!rec.state.live || (!!rec.state.pack && !rec.state.off);
  /** An imported one as it came: without your changes, and in the game. */
  async function asImported() {
    if (!confirm('Put it back as it was imported? Your changes to it are thrown away.')) return;
    try {
      const { kind: k, id } = rec;
      await api(`/c/${k}/${id}/imported`, { method: 'POST' });
      changed = false; preview?.stop?.();
      await open(k, id); lookup(find.value); if (rec.state.off) toast('It is as it was imported again.'); else restartNotice(`${NAMES[k]} ${id} is as it was imported again.`);
    } catch (e) { toast(e.message, true); }
  }
  async function exportZip() {
    if (!(await flush())) return;
    try { await exportRecord(rec); } catch (e) { toast(`It could not be exported: ${e.message}`, true); }
  }
  /** Its JSON, to change by hand: applied, it is the record open here, not saved yet. */
  async function openJson() {
    if (!(await flush())) return;
    editJson(`The JSON of ${NAMES[rec.kind]} ${rec.id}`, rec, (values) => {
      const was = { rec, view, changed };
      const put = (next, isChanged) => { show(next); view = was.view; changed = isChanged; draw(); };
      try { put({ ...rec, ...values }, true); } catch (e) { put(was.rec, was.changed); throw new Error(`It can’t be shown like that, so it was left as it was (${e.message}).`); }
    }, view === 'dialogue' ? 'dialogue' : 'tree');
  }
  // ---------------------------------------------------------------- a new one
  /** Its pictures' folder: the one the pictures of yours it uses are in, for the window to open there. */
  function ownFolder() {
    const m = rec && /_custom\/[a-z]+\/([A-Za-z0-9_-]+)\.png/.exec(JSON.stringify(rec.tree));
    return m ? api(`/pictures/${picsOf(rec.kind)}`).then((l) => l.find((p) => p.name === m[1])?.folder || null, () => null) : Promise.resolve(null);
  }
  const pickPicture = async (k) => picturesWindow(picsOf(k), { pick: true, folder: rec?.kind === k ? await ownFolder() : null });
  async function openPictures(k) { await picturesWindow(picsOf(k), { folder: rec?.kind === k ? await ownFolder() : null }); if (rec && board) { side(); showBoard(); } }
  const canvasOf = (k, p, origin) => ({ origin, _w: p.w, _h: p.h, _canvas: `_custom/${DIRS[k]}/${p.name}.png` });
  /** A monster's frame of a picture: stood on the middle of its bottom edge, its body (lt to rb, what is hit) the whole picture. */
  const mobFrame = (p, delay) => { const ox = Math.round(p.w / 2); return { ...canvasOf('mob', p, [ox, p.h]), delay, lt: [-ox, -p.h], rb: [p.w - ox, 0] }; };
  /** A monster made of one picture: it stands, moves, is hit and dies in it, with the stats of a weak monster to change. */
  const mobFromPicture = (p) => ({
    info: { level: 1, maxHP: 10, maxMP: 0, exp: 3, speed: -50, PADamage: 10, PDDamage: 0, MADamage: 0, MDDamage: 0, acc: 10, eva: 0, pushed: 1, bodyAttack: 1, fs: 10 },
    stand: { 0: mobFrame(p, 500) }, move: { 0: mobFrame(p, 200) }, hit1: { 0: mobFrame(p, 500) }, die1: { 0: mobFrame(p, 600) },
  });
  /** A pet of your own: from pictures, or a copy of `like`. */
  /** Gives a pet of yours, or something of yours that pets wear, another number; what of yours names it goes along. */
  async function changeNumber() {
    if (rec.kind === 'mobskill') { changeSkillNumber(); return; }
    const was = rec.id, kept = rec.state.draft || rec.state.live, k = rec.kind, what = called().toLowerCase(), What = called(), to = h('input', { type: 'number', min: isTool(was) ? 1812008 : wear() ? 1802000 : 5000200, max: isTool(was) ? 1812999 : wear() ? 1809099 : 5000999, required: true }), note = h('p', { class: 'error', role: 'alert' }), go = h('button', { class: 'primary', type: 'submit' }, 'Change it');
    api(`/free/${isTool(was) ? 'tool' : wear() ? 'wear' : 'pet'}`).then((r) => { if (!to.value) to.value = r.id; }, () => {});
    if (!(await flush())) return;
    const done = await dialog(`Another number for ${what} ${was}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = ''; go.disabled = true;
      try {
        const n = Number(to.value), there = await api(`/c/${k}/${n}/state`);
        if (n === was || there.assets || there.draft || there.live) throw new Error(`${What} ${n} is there already. Pick a free number.`);
        if (isTool(was) ? !canBeTool(n) : k === 'equip' && !isClothes(n)) throw new Error(isTool(was) ? `A tool’s number is one from ${TOOL_NUMBERS}.` : 'Its last three digits have to be below 100: the game puts no others on a pet.');
        if (!kept) close({ id: n }); else close(await api(`/c/${k}/${was}/number`, { method: 'POST', body: { to: n, ...(changed ? body() : {}) } }));
      } catch (err) { note.textContent = err.message; } finally { go.disabled = false; }
    } }, h('label', null, 'New number', to), h('p', { class: 'muted' }, isTool(was) ? `${TOOL_NUMBERS}. What of yours gives or sells it names the new one.` : k === 'equip' ? '1802064 to 1802099, or 1803000 to 1809099 with the last three digits below 100. What of yours gives or sells it names the new one.' : '5000200 to 5000999. What of yours gives, sells or wears it names the new one.'),
    rec.state.live ? h('p', { class: 'muted' }, `It is published: ${k === 'equip' ? 'those' : 'pets'} ${was} that players have already will be gone from sight, as they keep the old number.`) : null, note, h('div', { class: 'dialog-foot' }, go)));
    await numbered2(k, what, done);
  }
  /** Turns a star, an arrow or a bullet into one of another sort, with a free number of that sort (one of the game's: a copy of it). Whether it was done. */
  async function sortInto(sort) {
    const was = rec.id, games = rec.state.assets, kept = !games && (rec.state.draft || rec.state.live), to = THROWN[sort].name.toLowerCase();
    if (kept && rec.state.live && !confirm(`It is published. As ${/^[aeiou]/.test(to) ? 'an' : 'a'} ${to} it gets a new number, and those that players have already keep the old one, so they lose them.\n\nTurn it into ${/^[aeiou]/.test(to) ? 'an' : 'a'} ${to}?`)) return false;
    if (!(await flush())) return false;
    try {
      const { id } = await api(`/free/${sort}`);
      // (one of the game's stays as it is: this is a copy of it, of your own)
      if (!kept) { show({ id, kind: 'item', tree: asSort(rec.tree, was, id), words: { ...rec.words }, layout: structuredClone(rec.layout || {}), folder: rec.folder, state: { assets: false, draft: false, live: false } }); changed = true; draw(); toast(games ? `This is a copy of your own now, ${to} ${id}. Save it to keep it. The game’s own stays as it is.` : `It is ${to} ${id} now. Save it to keep it.`); return true; }
      const done = await api(`/c/item/${was}/number`, { method: 'POST', body: { to: id, ...(changed ? body() : {}) } });
      await numbered2('item', to, done);
      lookup(find.value);
      if (done.live) restartNotice(`It is published as ${to} ${id} now.`);
      return true;
    } catch (e) { toast(e.message, true); return false; }
  }
  /** Shows it by its new number, and says what of yours names that now. */
  async function numbered2(k, what, done) {
    if (!done) return;
    if (!done.state) { rec.id = done.id; changed = true; board = null; draw(); return; }
    changed = false; await open(k, done.id);
    for (const l of done.links) savedElsewhere(l.kind, l.id);
    toast(`It is ${what} ${done.id} now.${done.links.length ? ` ${done.links.length} other${done.links.length === 1 ? '' : 's'} of yours name${done.links.length === 1 ? 's' : ''} the new number.` : ''}`);
  }
  /** The same for a monster skill, whose number is what it does and its level: only the level can be another. */
  async function changeSkillNumber() {
    const was = rec.id, { type, level } = partsOfSkill(was), to = h('input', { type: 'number', min: 177, max: 255, required: true, value: level }), note = h('p', { class: 'error', role: 'alert' }), go = h('button', { class: 'primary', type: 'submit' }, 'Change it');
    if (!(await flush())) return;
    const done = await dialog(`Another number for monster skill ${was}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = ''; go.disabled = true;
      try { close(await moved(skillId(type, Number(to.value)))); } catch (err) { note.textContent = err.message; } finally { go.disabled = false; }
    } }, h('label', null, `Its last three digits, after ${type}`, to), h('p', { class: 'muted' }, '177 to 255. The first three say what it does. Your monsters that use it name the new one.'), note, h('div', { class: 'dialog-foot' }, go)));
    await numbered2('mobskill', 'monster skill', done);
  }
  /** The monster skill open, with everything in it as it is now, under the number `n`. */
  async function moved(n) {
    const there = await api(`/c/mobskill/${n}/state`);
    if (n === rec.id || there.assets || there.draft || there.live) throw new Error(`Monster skill ${n} is there already. Pick a free number.`);
    return rec.state.draft || rec.state.live ? api(`/c/mobskill/${rec.id}/number`, { method: 'POST', body: { to: n, ...(changed ? body() : {}) } }) : { id: n };
  }
  /** Has the monster skill open do something else: that is another number too. */
  async function retype(type) {
    if (rec.state.live) { toast('It is published, so what it is stays. Unpublish it first, or make a new one.', true); side(); return; }
    if (!(await flush())) return;
    const tree = structuredClone(rec.tree);
    try {
      const { id } = await api(`/free/mobskill?from=${type}`), start = await api(`/mob-skill-looks/${type}`);
      retypeMobSkill(rec.tree, type);
      for (const [k, v] of Object.entries(start)) rec.tree[k] ??= v;
      changed = true;
      const done = await moved(id);
      if (done.state) { changed = false; await open('mobskill', id); for (const l of done.links) savedElsewhere(l.kind, l.id); } else { rec.id = id; board = null; picked = null; draw(); }
      picked = 'what'; board?.select('what', false); side();
      toast(`It is monster skill ${id} now: the first three digits say what it does.`);
    } catch (e) { rec.tree = tree; toast(e.message, true); side(); }
  }
  /** Gives the monster skill open to a monster, saved as a draft of yours. */
  async function giveTo(id) {
    if (!rec.state.draft && !rec.state.live && !rec.state.assets && !(await save())) return;
    try {
      const m = await api(`/c/mob/${id}`), made = giveSkill(m, rec.id, ownFrames);
      await api(`/c/mob/${id}`, { method: 'PUT', body: { tree: m.tree, words: m.words, folder: m.folder, layout: m.layout, drops: m.drops, sounds: m.sounds } });
      savedElsewhere('mob', id); loadSkillUsers();
      toast(`${m.words?.name || `Monster ${id}`} has it now, saved as your draft.${made ? ' It had no pose for using a skill, so it got one, a copy of another.' : ''}`);
    } catch (e) { toast(e.message, true); }
  }
  const copySkill = (like) => newMobSkillRecord(like).then((made) => { if (made) { toKind('mobskill'); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  /** The same for something pets wear: from pictures, a copy of `like`, or empty. */
  const makeWear = (like) => newWear(like).then((made) => { if (made) { show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  const makeChair = (like) => newChair(like).then((made) => { if (made) { toKind('chair'); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  const makeEffect = (like) => newEffect(like).then((made) => { if (made) { toKind('effect'); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  const makeThrowable = (like) => newThrowable(like).then((made) => { if (made) { toKind('throwable'); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  const makeMount = (like) => newMount(like).then((made) => { if (made) { toKind('mount'); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  const copyPet = (like) => newPet(like).then((made) => { if (made) { show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  function newOne() {
    if (!leave()) return;
    if (own) { (tab === 'jobs' ? newClass() : newSkillRecord()).then((made) => { if (made) { toKind(made.kind); show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } }); return; }
    if (kind === 'pet') { copyPet(null); return; }
    if (kind === 'petequip') { makeWear(null); return; }
    if (kind === 'chair') { makeChair(null); return; }
    if (kind === 'effect') { makeEffect(null); return; }
    if (kind === 'throwable') { makeThrowable(null); return; }
    if (kind === 'mount') { makeMount(null); return; }
    if (kind === 'mobskill') { copySkill(null); return; }
    const k = kind, id = h('input', { type: 'number', required: true, min: 1 }), note = h('p', { class: 'error', role: 'alert' });
    let source = null, picture = null, empty = false;
    const from = h('button', { type: 'button', onclick: async () => { const r = await pickFromList(`A copy of which ${NAMES[k].toLowerCase()}?`, async (q) => (await api(listOf2(k, q))).map((x) => ({ id: x.id, label: `${x.name || '(no name)'}${x.sub ? `  (${x.sub})` : ''}`, sub: x.sub })));
      if (r) { source = r; picture = null; empty = false; from.textContent = `${r.id} ${r.label}`; if (pic) pic.textContent = k === 'quest' ? 'Start empty' : 'From a picture...'; } } }, 'A copy of...');
    const pic = k === 'npc' || k === 'mob' || k === 'reactor' ? h('button', { type: 'button', onclick: async () => { const p = await pickPicture(k); if (p) { picture = p; source = null; pic.textContent = `The picture ${p.name}`; from.textContent = 'A copy of...'; } } }, 'From a picture...')
      : k === 'quest' ? h('button', { type: 'button', onclick: () => { empty = true; source = null; pic.textContent = 'Starting empty'; from.textContent = 'A copy of...'; } }, 'Start empty') : null;
    const range = k === 'quest' ? 'A quest’s number goes up to 32767 (the game keeps it in a small number); the game’s own stop at 29933, so 30000 and up are free. You are told if one is taken. A copy of a quest like the one you want is the easiest start: it has everything the game expects of one.'
      : k === 'npc' ? 'An NPC’s number has up to seven digits. Take one the game doesn’t use: you are told if it is taken.'
      : k === 'mob' ? 'A monster’s number has six or seven digits (100000 and up). Take one the game doesn’t use: you are told if it is taken. A copy of a monster like the one you want is the easiest start: it has all its poses. One from a picture stands, moves, is hit and dies in that picture.'
      : k === 'reactor' ? 'A reactor’s number has up to seven digits (the game’s own stop at 9980001, so 9990000 and up are free). You are told if it is taken. One from a picture breaks after three hits; a copy has the states of the one it copies.'
      : k === 'equip' ? 'An equip’s number has seven digits and starts like the one it copies (a sword 130xxxx, a hat 100xxxx): the first three say what kind of equip it is.'
        : 'An item’s number has seven digits and starts with 2 (use), 3 (set-up), 4 (etc) or 5 (cash); its first three say which of the game’s files it joins.';
    dialog(`A new ${NAMES[k].toLowerCase()}`, (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      const n = Number(id.value);
      try {
        if (!source && !picture && !empty) { note.textContent = k === 'npc' || k === 'mob' || k === 'reactor' ? `Say what it starts as: a copy of ${k === 'mob' ? 'a monster' : k === 'reactor' ? 'a reactor' : 'an NPC'}, or a picture.` : k === 'quest' ? 'Say what it starts as: a copy of a quest, or empty.' : 'Say which one it is a copy of.'; return; }
        const there = await api(`/c/${k}/${n}/state`);
        if (there.assets || there.draft || there.live) { note.textContent = `${NAMES[k]} ${n} is there already. Take a free number, or open that one to change it.`; return; }
        const fresh = { assets: false, draft: false, live: false };
        if (k === 'reactor') close(await reactorFrom({ id: n, like: source?.id, picture }));
        else if (source) {
          const src2 = await api(`/c/${k}/${source.id}`);
          if (k === 'equip' && Math.floor(n / 10000) !== Math.floor(source.id / 10000)) { note.textContent = `Its number has to start with ${Math.floor(source.id / 10000)}, as the one it copies does.`; return; }
          close({ id: n, kind: k, tree: src2.tree, words: { ...src2.words }, folder: src2.folder, layout: src2.layout, dialogue: src2.dialogue, drops: src2.drops ?? (k === 'mob' ? [] : undefined), shop: k === 'npc' ? src2.shop ?? null : undefined, sounds: k === 'mob' ? await copiedSounds('mob', src2) : undefined, state: fresh });
        } else if (empty) close({ id: n, kind: k, tree: EMPTY_QUEST(), words: {}, state: fresh });
        else if (k === 'mob') close({ id: n, kind: k, tree: mobFromPicture(picture), words: { name: picture.name }, drops: [], state: fresh });
        else close({ id: n, kind: k, tree: { info: {}, stand: { 0: { ...canvasOf('npc', picture, [Math.round(picture.w / 2), picture.h]), z: 0, delay: 200 } } }, words: { name: picture.name, func: '' }, state: fresh });
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'Number', id), h('p', { class: 'muted' }, range), h('div', { class: 'side-buttons' }, from, pic), note,
    h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Make it')))).then((made) => { if (made) { show(made); changed = true; draw(); toast('A new one. Save it to keep it.'); } });
  }

  // ---------------------------------------------------------------- the head
  const head = h('div', { class: 'thing-head' });
  /** What the one open can be shown as: a tool or a ring of a pet's has nothing but a board. */
  const views = () => (wear() ? isClothes(rec.id) && wearersOf(rec.tree).length ? VIEWS.wear : null : seat() ? VIEWS.chair : glow() ? VIEWS.effect : thrown() ? VIEWS.throwable : ride() ? VIEWS.mount : VIEWS[rec.kind]);
  /** What saves the one open as a GIF, when it moves: the button of the stage it is on, or a window that asks which animation. */
  const gifOf = () => anim?.gif || (thrown() && view === 'studio' ? () => throwGif({ rec, picSrc }) : POSED.has(rec.kind) ? petPoses(rec.tree).some((p) => hasFrames(rec.tree, p)) && (() => petGif({ rec, picSrc }, posePicked() || undefined)) : preview?.gif) || null;
  function drawHead() {
    filesMoved();
    const pictures = kinds[0][0] === 'quest' ? null : () => openPictures(rec ? rec.kind : real(kind)), noPictures = 'Quests have no pictures of their own';
    if (!rec) { topBar(head, { open: false, pictures, why: { pictures: noPictures } }); return; }
    const line = rec.kind === 'quest' && tab === 'jobs' ? rec.line : null;
    topBar(head, {
      back: line ? h('button', { type: 'button', onclick: () => open(line.kind || 'job', line.job), title: line.kind === 'gjob' ? 'Back to its job' : 'Back to its class' }, `← ${line.className}`) : null,
      name: `${called()} ${rec.id}${rec.kind === 'quest' && rec.tree?.QuestInfo?.name ? `: ${rec.tree.QuestInfo.name}` : rec.words?.name ? `: ${rec.words.name}` : ''}`,
      about: [views() ? h('div', { class: 'segmented', role: 'group', 'aria-label': 'What to show' }, views().map(([v, name, title]) => h('button', {
        type: 'button', class: v === view ? 'on' : null, 'aria-pressed': v === view, title, onclick: () => { if (view !== v) { view = v; picked = null; board = null; draw(); } } }, name))) : null,
      h('span', { class: `chip${changed ? ' warn' : ''}`, title: changed ? 'Save keeps them as your draft' : rec.state.draft ? 'Your draft is saved; players don’t have it until you publish' : 'Nothing changed since it was opened' }, changed ? 'Unsaved changes' : rec.state.draft ? 'Draft saved' : 'No changes'),
      h('span', { class: `chip${inGame() && (rec.state.live || rec.state.pack) ? ' on' : ''}`, title: rec.state.live ? 'Players get yours (after a restart)' : rec.state.pack ? (rec.state.off ? `It was imported with ${rec.state.pack}. Players don’t have it until you publish it` : 'Players get it as it was imported (after a restart)') : rec.state.assets ? 'Players get the game’s own until you publish' : 'Players don’t have it until you publish' }, inGame() && (rec.state.live || rec.state.pack) ? 'Published' : rec.state.pack ? 'Imported, not in the game yet' : rec.state.assets ? 'Game’s own in play' : 'Not in the game yet'),
      line ? h('span', { class: 'chip', title: `From level ${line.level}, as a ${line.from}` }, `${line.name}, quest ${line.at} of ${line.of}`) : null],
      pictures: rec.kind === 'quest' ? null : pictures, exportZip, gif: gifOf(), json: openJson, save, publish, why: { pictures: noPictures, gif: 'Nothing of it moves' },
      more: [
        ['Unpublish', unpublish, !inGame(), inGame() ? 'Take it out of the game again' : 'It isn’t published'],
        rec.state.pack ? ['Put it back as imported', asImported, asCame(), 'Without your changes'] : null,
        [rec.state.draft ? 'Throw my draft away' : 'Undo my changes', discard, !rec.state.draft && !changed, 'Back to what is published, or the game’s own'],
      ],
    });
  }

  // ---------------------------------------------------------------- what a node holds (beside the board)
  /** Rows to change a node's own values. */
  function fields(node, more, skip = []) {
    const rows = [];
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('_') || skip.includes(k) || (v !== null && typeof v === 'object')) continue;
      const input = FLAGS.has(k) && (v === 0 || v === 1) ? h('input', { type: 'checkbox', checked: v === 1, onchange: (e) => { node[k] = e.target.checked ? 1 : 0; touch(); } })
        : typeof v === 'number'
          ? h('input', { type: 'number', step: 'any', value: v, onchange: (e) => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) { node[k] = n; touch(); } else e.target.value = node[k]; } })
          : h('input', { type: 'text', value: v, onchange: (e) => { node[k] = e.target.value; touch(); } });
      rows.push(h('label', { class: 'field', title: HINTS[k] || null }, labelOf(k), input,
        h('button', { type: 'button', class: 'quiet', title: `Take ${k} off`, 'aria-label': `Take ${k} off`, onclick: () => { delete node[k]; touch(); side(); } }, '×')));
    }
    const left = more.filter((k) => !(k in node) && !skip.includes(k));
    const adder = left.length ? h('select', { class: 'adder', 'aria-label': 'Add a field', onchange: (e) => { if (!e.target.value) return; node[e.target.value] = 0; touch(); side(); } },
      h('option', { value: '' }, 'Add a value...'), left.map((k) => h('option', { value: k }, LABELS[k] ? `${LABELS[k]}  (${k})` : `${k}${HINTS[k] ? `  (${HINTS[k]})` : ''}`))) : null;
    const custom = h('input', { type: 'text', placeholder: 'or one by the game’s name', class: 'adder' });
    return h('div', { class: 'fields' }, rows, adder,
      h('form', { class: 'adder-row', onsubmit: (e) => { e.preventDefault(); const k = custom.value.trim(); if (/^[A-Za-z][A-Za-z0-9_]*$/.test(k) && !(k in node)) { node[k] = 0; touch(); side(); } } }, custom, h('button', { type: 'submit' }, 'Add')));
  }
  /** One picture: what it shows, where its point is, and a button to put one of yours in its place. */
  function pictureRow(holder, key, label, origin) {
    const node = holder[key], linked = node && typeof node._uol === 'string';
    const show2 = isCanvas(node) ? h('img', { alt: '', src: picSrc(node) }) : h('span', { class: 'muted' }, linked ? 'the same as another' : 'none');
    const point = isCanvas(node) ? ['x', 'y'].map((axis, i) => h('label', { class: 'mini' }, axis, h('input', { type: 'number', value: node.origin?.[i] ?? 0, title: 'Where its point is in the picture (what is put at its place).',
      onchange: (e) => { node.origin = [...(node.origin || [0, 0])]; node.origin[i] = Number(e.target.value) || 0; touch(); } }))) : null;
    return h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, show2), h('div', { class: 'pic-what' }, h('strong', null, label),
      isCanvas(node) ? h('span', { class: 'muted' }, `${node._w} × ${node._h}`) : null, h('div', { class: 'pic-point' }, point)),
    h('div', { class: 'pic-buttons' }, isCanvas(node) ? h('button', { type: 'button', title: 'Draw and paint on it', onclick: () => paintDialog(node) }, 'Draw...') : null,
      h('button', { type: 'button', onclick: async () => {
        const p = await pickPicture(rec.kind);
        if (!p) return;
        const keep = isCanvas(node) ? Object.fromEntries(Object.entries(node).filter(([k]) => !['origin', '_w', '_h', '_canvas', '_at'].includes(k))) : {};
        if (isCanvas(node)) edits.delete(node);
        holder[key] = { ...keep, ...canvasOf(rec.kind, p, origin(p)) };
        touch(); side();
      } }, 'Use a picture...')));
  }
  /** A node of any shape: its values to change, its groups to open, and more to add (`skip`: its keys shown elsewhere). */
  function tree(node, depth = 0, skip = []) {
    const rows = [], keys = Object.keys(node).filter((k) => !k.startsWith('_') && !skip.includes(k));
    const drop = (k) => h('button', { type: 'button', class: 'quiet', title: `Take ${k} off`, 'aria-label': `Take ${k} off`, onclick: (e) => { e.preventDefault(); delete node[k]; if (Array.isArray(node._order)) node._order = node._order.filter((x) => String(x) !== k); touch(); side(); } }, '×');
    for (const k of keys) {
      const v = node[k];
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        const n = Object.keys(v).filter((x) => !x.startsWith('_')).length;
        rows.push(h('details', { class: 'group', open: depth < 1 || n <= 4 }, h('summary', null, h('span', { class: 'group-name' }, k), h('span', { class: 'muted' }, n ? `${n} inside` : 'empty'), drop(k)), tree(v, depth + 1)));
      } else if (typeof v === 'number') rows.push(h('label', { class: 'field', title: HINTS[k] || null }, h('span', null, k),
        h('input', { type: 'number', step: 'any', value: v, onchange: (e) => { const x = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(x)) { node[k] = x; touch(); } else e.target.value = node[k]; } }), drop(k)));
      else if (typeof v === 'string') rows.push(h('label', { class: `field${v.length > 40 || v.includes('\n') ? ' long' : ''}` }, h('span', null, k),
        v.length > 40 || v.includes('\n') ? h('textarea', { rows: Math.min(8, 2 + Math.floor(v.length / 70)), value: v, oninput: (e) => { node[k] = e.target.value; touch(); } }) : h('input', { type: 'text', value: v, oninput: (e) => { node[k] = e.target.value; touch(); } }), drop(k)));
    }
    const listy = keys.length > 0 && keys.every((k) => /^\d+$/.test(k)), next = nextKey(node);
    const name = h('input', { type: 'text', placeholder: listy ? next : 'a name', 'aria-label': 'The name of what to add' });
    const type = h('select', { 'aria-label': 'What kind of value' }, h('option', { value: 'number' }, 'a number'), h('option', { value: 'text' }, 'words'), h('option', { value: 'group' }, 'a group'));
    rows.push(h('form', { class: 'adder-row', onsubmit: (e) => {
      e.preventDefault();
      const k = name.value.trim() || (listy ? next : '');
      if (!k || k.startsWith('_') || k in node || skip.includes(k)) { name.focus(); return; }
      node[k] = type.value === 'number' ? 0 : type.value === 'text' ? '' : {};
      touch(); side();
    } }, name, type, h('button', { type: 'submit' }, 'Add')));
    return h('div', { class: 'tree' }, rows);
  }
  const wordsPanel = () => h('div', { class: 'fields' }, Object.keys(rec.words || {}).map((w) => h('label', { class: 'word' }, WORDS[w] || w,
    w === 'desc' ? h('textarea', { rows: 3, value: rec.words[w], oninput: (e) => { rec.words[w] = e.target.value; touch(); } }) : h('input', { type: 'text', value: rec.words[w], maxLength: 100, oninput: (e) => { rec.words[w] = e.target.value; touch(); drawHead(); } }))),
  rec.kind === 'equip' || rec.kind === 'item' || rec.kind === 'pet' ? h('p', { class: 'muted' }, 'In a description, \\n starts a new line.') : null);
  const names = new Map();   // NPCs', items' and monsters' names by kind and number, as they are asked for
  /** A number of something (an NPC, an item, a monster, a quest, a map) with its name, and a button to pick another. */
  function pickRow(label, holder, key, what) {
    const id = Number(holder[key]) || 0, who = h('span', { class: 'muted' }, id ? names.get(`${what}:${id}`) ?? '' : 'none yet');
    const searches = { npc: (q) => api(`/c/npc?q=${encodeURIComponent(q)}`), quest: (q) => api(`/c/quest?q=${encodeURIComponent(q)}`), mob: (q) => api(`/names/mob?q=${encodeURIComponent(q)}`),
      item: async (q) => (await Promise.all(['item', 'equip'].map((k) => api(`/c/${k}?q=${encodeURIComponent(q)}`)))).flat(), map: (q) => api(`/c/map?q=${encodeURIComponent(q)}`) };
    if (id && !names.has(`${what}:${id}`) && searches[what]) searches[what](String(id)).then((rows) => { const r = rows.find((x) => x.id === id); names.set(`${what}:${id}`, r?.name || (what === 'map' ? r?.sub : '') || '(none of that number)'); who.textContent = names.get(`${what}:${id}`); }, () => {});
    return h('div', { class: 'npc-row' }, h('strong', null, label), h('input', { type: 'number', value: id || '', class: 'pick-id', 'aria-label': `${label}: its number`, onchange: (e) => { holder[key] = Number(e.target.value) || 0; touch(); side(); } }), who,
      searches[what] ? h('button', { type: 'button', onclick: async () => { const r = await pickFromList(`Which ${what === 'mob' ? 'monster' : what === 'npc' ? 'NPC' : what}?`, async (q) => (await searches[what](q)).map((x) => ({ id: x.id, label: x.name || x.sub || '(no name)' }))); if (r) { holder[key] = r.id; names.set(`${what}:${r.id}`, r.label); touch(); side(); } } }, 'Pick...') : null);
  }

  /** Labelled number boxes for a few of a node's values (an empty box: it hasn't that value). */
  function numRows(node, rows) {
    return h('div', { class: 'fields' }, rows.map(([k, label, hint]) => h('label', { class: 'field', title: hint || null }, h('span', null, label, h('small', { class: 'key' }, ` ${k}`)),
      h('input', { type: 'number', step: 'any', value: node[k] ?? '', placeholder: 'none', onchange: (e) => { if (e.target.value === '') delete node[k]; else { const n = Number(e.target.value); if (Number.isFinite(n)) node[k] = n; else e.target.value = node[k] ?? ''; } touch(); } }))));
  }
  /** A button that opens the Animate view (on pose `pose`, or the first one). */
  const animateButton = (pose, label = 'Animate this pose') => h('button', { type: 'button', class: 'primary animate-btn', title: 'Large and live: move, turn and paint its parts', onclick: () => { animPose = pose; view = 'studio'; picked = null; board = null; draw(); } }, label);

  // ---------------------------------------------------------------- pictures changed here (picedit.js), kept until Save
  const picName = (c) => /^_custom\/[a-z]+\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/.exec(c || '')?.[1] || null;
  const starting = new Map();
  /** A picture's edit, started (its pixels read) the first time it is changed. */
  function editFor(node) {
    if (edits.has(node)) return Promise.resolve(edits.get(node));
    if (!starting.has(node)) {
      const r = rec, saved = isObj(rec.layout.pics) ? rec.layout.pics[picName(node._canvas)] : null;
      starting.set(node, startEdit(node, src(rec.kind, node), saved ? { ...saved, url: `/assets/${FAMILY[rec.kind]}/${saved.from}` } : null).then((ed) => {
        starting.delete(node);
        if (wear()) ed.base.mid = true;   // (its point is the pet's feet: it is sized and turned about its own middle)
        remake(ed);
        if (rec === r) edits.set(node, ed);
        return ed;
      }, (e) => { starting.delete(node); toast(`That picture can’t be changed here: ${e.message}`, true); throw e; }));
    }
    return starting.get(node);
  }
  const shots = new WeakMap();
  /** A picture's address for an <img>: as it is now, edits and all. */
  function picSrc(node) {
    const ed = edits.get(node);
    if (!ed?.live) return src(rec.kind, node);
    let s = shots.get(ed);
    if (!s || s.v !== ed.v) { s = { v: ed.v, url: ed.live.canvas.toDataURL() }; shots.set(ed, s); }
    return s.url;
  }
  let made = 0;
  const freshName = () => `${rec.id}-${Date.now().toString(36)}${(made++).toString(36)}`;
  /**
   * Every picture changed here made a picture of yours (sent to the editor's server) and put in its place: one turned
   * or flipped keeps, with the draft, the picture it was made from, so turning it again starts from that.
   */
  async function flushOne(node) {
    const ed = edits.get(node);
    if (!ed) return;
    const live = ed.live || remake(ed), dir = DIRS[rec.kind], turned = turns(ed.e);
    let at = ed.base.canvas;
    if (ed.painted || turned) {
      const name = freshName();
      await sendPicture(`/pictures/${picsOf(rec.kind)}/${name}`, await pngOf(live.canvas));
      at = `_custom/${dir}/${name}.png`;
      if (turned) {
        let from = ed.base.canvas;
        if (ed.painted) { const b = freshName(); await sendPicture(`/pictures/${picsOf(rec.kind)}/${b}`, await pngOf(ed.pixels)); from = `_custom/${dir}/${b}.png`; }
        rec.layout.pics = isObj(rec.layout.pics) ? rec.layout.pics : {};
        rec.layout.pics[name] = { from, origin: ed.base.origin, map: ed.base.map, box: ed.base.box, head: ed.base.head, e: { ...ed.e } };
      }
    }
    if (node._canvas !== at) delete node._at;
    node._canvas = at; node._w = live.w; node._h = live.h; node.origin = [...live.origin];
    if (live.map) node.map = structuredClone(live.map);
    if (live.box) { node.lt = [...live.box.lt]; node.rb = [...live.box.rb]; }   // (a monster's body, sized and moved with it)
    if (live.head) node.head = [...live.head];
    edits.delete(node);
  }
  /** Makes every changed picture one of yours before saving; false (and says why) when one couldn't be. */
  async function flush() {
    try { for (const node of [...edits.keys()]) await flushOne(node); } catch (e) { toast(`The pictures you changed couldn’t be kept: ${e.message}`, true); return false; }
    // (what is kept of a picture no longer used, one turned back or replaced, goes)
    if (isObj(rec.layout.pics)) {
      const used = new Set(), walk = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') { if (isCanvas(v)) used.add(picName(v._canvas)); else walk(v); } };
      walk(rec.tree);
      for (const k of Object.keys(rec.layout.pics)) if (!used.has(k)) delete rec.layout.pics[k];
    }
    return true;
  }
  /** Painting on a picture, in a window of its own (an icon, a frame on the board). */
  async function paintDialog(node) {
    let ed;
    try { ed = await editFor(node); } catch { return; }
    const shot = h('img', { alt: 'As it is now', class: 'paint-shot', src: picSrc(node) });
    const pe = pixelEditor(ed.pixels, {
      onChange: () => { ed.painted = true; remake(ed); touch(); shot.src = picSrc(node); },
      onRoom: (n) => { ed.base.origin = [ed.base.origin[0] + n, ed.base.origin[1] + n]; },
      big: true,
    });
    await dialog('Draw on it', (close) => [boardWith(pe, h('div', { class: 'paint-now' }, h('span', { class: 'muted' }, 'As it is now:'), shot)),
      h('p', { class: 'muted' }, 'Save keeps it, as a picture of yours; the game’s own picture is left as it is.'),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', class: 'primary', onclick: () => close(true) }, 'Done'))], { wide: true, look: 'draw' });
    pe.finish();
    side();
    if (board) showBoard();
  }

  // ---------------------------------------------------------------- the Animate view (studio.js)
  /** An equip's frame's parts as they are drawn, each the picture itself (a look's layer, another pose's frame...). */
  function equipParts(pose, f) {
    const t = rec.tree;
    if (!isObj(t[pose]) || isLook(t, pose)) return null;
    const to = linkOf(t, pose), { fr, chain } = frameAt(t, pose, f);
    if (!fr) return [];
    const same = to ? { note: `${pose} is the same as ${to}: this is ${to}’s frame, so changing it changes ${to} too.`, separate: { label: `Give ${pose} frames of its own`, run: () => { t[pose] = ownFrames(t, pose); } } } : {};
    const out = [];
    for (const [name, v] of Object.entries(fr)) {
      if (!isObj(v)) continue;
      if (isCanvas(v)) { out.push({ node: v, name, note: same.note || null, separate: same.separate || null }); continue; }
      const { c, from } = partAt(chain, v);
      if (c) out.push({ node: c, name, note: `This is ${fromWords(from)}: changing it changes every pose that wears it.`, separate: { label: 'Give this frame a copy of its own', run: () => { fr[name] = structuredClone(c); } } });
    }
    return out;
  }
  /** An NPC's frame's picture (a frame the same as another pose's is put through). */
  function npcParts(pose, f) {
    const t = flat(), frames = t[pose];
    if (!isObj(frames)) return [];
    const to = linkOf(t, pose);
    let v = frames[f];
    for (let i = 0; i < 4 && typeof v?._uol === 'string'; i++) v = follow([t, frames], v._uol);
    if (!isCanvas(v)) return [];
    return [{ node: v, name: `Frame ${f}`, note: to ? `${pose} is the same as ${to}: this is ${to}’s frame, so changing it changes ${to} too.` : null, separate: to ? { label: `Give ${pose} frames of its own`, run: () => { t[pose] = ownFrames(t, pose); } } : null }];
  }
  /** Makes an equip worn in a pose it hasn't: wearing its look (the back look on a ladder or rope), else copies of its standing frame. */
  function wearIn(pose, n) {
    const t = rec.tree, ls = looksOf(t), climb = pose === 'ladder' || pose === 'rope';
    const l = climb && ls.includes('backDefault') ? 'backDefault' : ls.includes('default') ? 'default' : ls[0];
    if (l) { useLook(t, pose, l, n || 1); return; }
    const first = t.stand1 && numKeys(t.stand1).length ? ownFramesDeep(t, 'stand1')[numKeys(t.stand1)[0]] : null;
    t[pose] = Object.fromEntries(Array.from({ length: Math.max(1, n || 1) }, (_, i) => [String(i), first ? structuredClone(first) : {}]));
  }
  /** A record's poses by name: a game skill's are deeper in it ("hit/0"). */
  const flat = () => (rec.kind === 'gskill' ? Object.fromEntries(gameLooks(rec.tree).map((l) => [l.path, atPath(rec.tree, l.path)])) : rec.kind === 'mobskill' ? Object.fromEntries(mobSkillLooks(rec.tree).map((l) => [l.path, atPath(rec.tree, l.path)])) : rec.kind === 'reactor' ? flatReactor(rec.tree) : rec.tree);
  // ---------------------------------------------------------------- on a pet
  /** The pet it is shown on: the one picked last, or the first that wears it. */
  const petNow = () => { const l = wearersOf(rec.tree); return l.includes(onPet?.id) ? onPet.id : l.find((p) => isForPet(rec.tree, p)) || l[0]; };
  /** Shows it on a pet, once that is read: `how` is 'studio' or 'try'. */
  async function showOn(pet, how) {
    const r = rec;
    try { const p = await petToDress(pet, true); if (rec !== r) return; onPet = p; view = how; picked = null; board = null; draw(); } catch (e) { toast(`Pet ${pet} can’t be read: ${e.message}`, true); }
  }
  /** Which pet it is shown on, to pick another. */
  function petPicker() {
    const sel = h('select', { onchange: (e) => showOn(Number(e.target.value), view) }, wearersOf(rec.tree).map((p) => h('option', { value: p, selected: p === onPet.id }, String(p))));
    api('/c/pet?q=').then((l) => { const n = new Map(l.map((p) => [p.id, p.name])); for (const o of sel.options) o.textContent = `${n.get(Number(o.value)) || 'Pet'}  ${o.value}${isForPet(rec.tree, o.value) ? '' : '  (can’t use it)'}`; }, () => {});
    return h('label', { class: 'field' }, h('span', null, 'Worn by'), sel);
  }
  const petImages = new Map();
  function wearAnim() {
    const t = rec.tree, pet = onPet, at = (pose, f) => numbered(pet.tree[pose])[f], stand = petFrameAt(pet.tree, 'stand0', numbered(pet.tree.stand0)[0]), node = (pose, f) => wornAt(t, pet.id, pose, at(pose, f)), o = stand?.origin || [30, 60];
    const pic = (n) => { const url = pet.src(n); let img = petImages.get(url); if (!img) { if (petImages.size > 500) petImages.clear(); img = new Image(); img.src = url; petImages.set(url, img); } return img.complete && img.naturalWidth ? img : null; };
    const names = petPoses(pet.tree).filter((p) => numbered(pet.tree[p]).length);
    /** The nearest frame that has it, to begin from. */
    const near = (pose, f) => { const n = numbered(pet.tree[pose]).length; for (let i = 1; i < n; i++) for (const k of [f - i, f + i]) if (k >= 0 && k < n && node(pose, k)) return node(pose, k); return names.flatMap((p) => numbered(pet.tree[p]).map((_, k) => node(p, k))).find(Boolean) || null; };
    /** Changes what is in an animation, after pictures changed here are kept (a copy starts from how they look now). */
    const change = async (fn, again) => { if (!(await flush())) return; fn(); touch(); again(); };
    return studioView({
      kind: 'npc', rec: { ...rec, tree: pet.tree }, pose: animPose, edits, editFor, touch, picSrc, nameOf: poseLabel, whole: 'what this pet wears', about: 'its own middle', room: [2 * Math.max(o[0], (stand?._w || 60) - o[0]), Math.max(o[1], 40) + 20],
      behind: (ctx, alpha, pose, f) => { const n = petFrameAt(pet.tree, pose, at(pose, f)), img = n && pic(n); if (img) ctx.drawImage(img, -(n.origin?.[0] ?? 0), -(n.origin?.[1] ?? 0)); },
      delayOf: (pose, f) => petFrameAt(pet.tree, pose, at(pose, f))?.delay || 120,
      allPictures: () => { const out = new Set(); for (const p of names) numbered(pet.tree[p]).forEach((_, f) => { const n = node(p, f); if (n) out.add(n); }); return [...out]; },
      dropEdit: (n) => edits.delete(n), zLayers, borrowed: () => null, ownPoses: () => names,
      partsOf: (pose, f) => { const n = node(pose, f); return n ? [{ node: n, name: 'What it wears' }] : []; },
      replacePicture: async (n) => {
        const p = await picturesWindow('equip', { pick: true });
        if (!p) return false;
        const mid = [(n._w || 0) / 2 - (n.origin?.[0] ?? 0), (n._h || 0) / 2 - (n.origin?.[1] ?? 0)];   // (it stays where it is)
        delete n._at;
        Object.assign(n, canvasOf('equip', p, [Math.round(p.w / 2 - mid[0]), Math.round(p.h / 2 - mid[1])]));
        touch();
        return true;
      },
      frameExtra: (pose, f, again) => {
        const n = node(pose, f), several = numbered(pet.tree[pose]).length > 1, put = (k, x) => { ownPose(t, pet.id, pose)[at(pose, k)] = structuredClone(x); };
        return [petPicker(), h('h4', null, 'This frame'), h('div', { class: 'side-buttons' },
          n ? h('button', { type: 'button', class: 'quiet danger', onclick: () => change(() => { delete ownPose(t, pet.id, pose)[at(pose, f)]; }, again) }, 'Show nothing in this frame') : h('button', { type: 'button', class: 'primary', disabled: !near(pose, f), onclick: () => change(() => put(f, near(pose, f)), again) }, 'Put it in this frame'),
          n && several ? h('button', { type: 'button', title: 'The same picture in the same place', onclick: () => change(() => { const x = node(pose, f); numbered(pet.tree[pose]).forEach((_, k) => { if (k !== f) put(k, x); }); }, again) }, 'The same in all of this animation') : null)];
      },
    });
  }
  /** Who stands behind a monster skill's pictures: a player, for what plays on one. */
  const castBehind = () => { const who = standing(); return (ctx, alpha, pose, frame) => { if (pose === 'affected') { if (Number(rec.tree.affected?.pos) === 1) ctx.translate(0, 65); who(ctx, alpha, pose, frame); } }; };
  function makeAnim() {
    const t = flat(), equip = rec.kind === 'equip', ofMob = rec.kind === 'mobskill', game = rec.kind === 'gskill' || ofMob, skill = rec.kind === 'skill' || game, named = game ? new Map((ofMob ? mobSkillLooks : gameLooks)(rec.tree).map((l) => [l.path, l.name])) : null, slots = game ? [...named.keys()] : skill ? TYPES[t.own?.type]?.looks || [] : [];
    return studioView({
      behind: ofMob ? castBehind() : skill ? standing() : null, nameOf: rec.kind === 'pet' ? poseLabel : skill ? (p) => named?.get(p) || LOOKS[p]?.[0] || p : null, whole: skill ? 'this animation' : null,
      kind: equip ? 'equip' : 'npc', rec: game || rec.kind === 'reactor' ? { ...rec, tree: t } : rec, pose: animPose, edits, editFor, touch, picSrc,
      /** Every picture of it but its icon: what "all of it" sizes. */
      allPictures: (pose) => {
        if (skill) return framesOf(t[pose]);
        const out = [], seen = new Set();
        const walk = (o, top) => { for (const [k, v] of Object.entries(o)) { if (!v || typeof v !== 'object' || (top && k === 'info')) continue; if (isCanvas(v)) { if (!seen.has(v)) { seen.add(v); out.push(v); } } else walk(v, false); } };
        walk(t, true);
        return out;
      },
      dropEdit: (node) => edits.delete(node),
      partsOf: (pose, f) => (equip ? equipParts(pose, f) : npcParts(pose, f)),
      ownPoses: () => (skill ? slots.filter((p) => framesOf(t[p]).length) : equip ? framePosesOf(t) : (rec.kind === 'pet' ? petPoses(t) : posesOf(t)).filter((p) => numKeys(t[p]).length)),
      addPose: async (pose, n) => { wearIn(pose, n); touch(); return true; },
      replacePicture: async (node) => {
        const p = await pickPicture(rec.kind);
        if (!p) return false;
        delete node._at;
        Object.assign(node, canvasOf(rec.kind, p, skill ? pointFor(ofMob ? slots.find((x) => framesOf(t[x]).includes(node))?.split('/')[0] : game ? (/^(ball|hit)/.exec(slots.find((x) => framesOf(t[x]).includes(node)) || '')?.[1] || 'effect') : Object.keys(LOOKS).find((x) => framesOf(t[x]).includes(node)), p.w, p.h) : equip || thrown() ? [Math.round(p.w / 2), Math.round(p.h / 2)] : rec.kind === 'pet' ? petPoint(petPoses(t).find((x) => Object.values(t[x]).includes(node)), p.w, p.h) : [Math.round(p.w / 2), p.h]));
        touch();
        return true;
      },
      zLayers,
      borrowed: () => (!equip && t.info?.link !== undefined && t.info.link !== '' && !posesOf(t).some((p) => numKeys(t[p]).length) ? `It takes its looks from ${rec.kind === 'mob' ? 'monster' : 'NPC'} ${t.info.link} (info/link), so it has none of its own to change.` : null),
      ownLooks: async () => {
        try {
          const other = await api(`/c/${rec.kind}/${Number(t.info.link)}`);
          for (const p of posesOf(other.tree)) t[p] = structuredClone(other.tree[p]);
          delete t.info.link;
          touch();
          return true;
        } catch (e) { toast(e.message, true); return false; }
      },
      addFrame: (pose, f) => {
        if (linkOf(t, pose)) t[pose] = ownFrames(t, pose);
        const fr = t[pose], ks = numKeys(fr), list2 = ks.map((k) => fr[k]), v = npcParts(pose, f)[0]?.node;
        list2.splice(f + 1, 0, structuredClone(v || list2[f] || {}));
        for (const k of ks) delete fr[k];
        list2.forEach((x, i) => { fr[i] = x; });
      },
      swapFrames: (pose, a, b) => {
        if (linkOf(t, pose)) t[pose] = ownFrames(t, pose);
        const fr = t[pose], ks = numKeys(fr);
        if (fr[ks[a]] && fr[ks[b]]) [fr[ks[a]], fr[ks[b]]] = [fr[ks[b]], fr[ks[a]]];
      },
      removeFrame: (pose, f) => {
        if (numKeys(t[pose]).length < 2) { toast(thrown() ? 'It keeps one frame at least: Take it off, on its Throwable page, takes all of it.' : 'A pose keeps one frame at least: take the pose off on the Looks board instead.', true); return false; }
        if (linkOf(t, pose)) t[pose] = ownFrames(t, pose);
        const v = npcParts(pose, f)[0]?.node;
        if (v) edits.delete(v);
        delete t[pose][numKeys(t[pose])[f]];
        renumber(t[pose]);
        return true;
      },
      ...(rec.kind === 'reactor' ? reactorAnim(forMade()) : thrown() ? throwAnim(forMade()) : {}),
    });
  }

  // ---------------------------------------------------------------- the boards
  /** A pose's first frames, small (following links: a frame the same as another's, a part from a look). */
  const thumbs = (t, pose, kind2, max = 6) => {
    const pics = [];
    for (const f of numKeys(t[pose]).slice(0, max)) {
      const { fr, chain } = frameAt(t, pose, f);
      const c = isCanvas(fr) ? fr : fr ? Object.values(fr).map((v) => partAt(chain, v).c).find(Boolean) : null;
      if (c) pics.push(h('img', { alt: '', loading: 'lazy', src: picSrc(c) }));
    }
    return h('div', { class: 'nb-thumbs' }, pics.length ? pics : h('span', { class: 'muted' }, 'no pictures'));
  };
  /** A look's layers, small, each with its depth. */
  const layerThumbs = (t, look) => {
    const ls = layersOf(t, look);
    return h('div', { class: 'nb-thumbs' }, ls.length ? ls.map(([name, c]) => h('img', { alt: '', loading: 'lazy', title: `${name} (${c.z ?? 'no layer'})`, src: picSrc(c) })) : h('span', { class: 'muted' }, 'no pictures'));
  };
  /** Equips and items: the thing, its stats, its icon, and an equip's worn look and poses; an item's effect. */
  function thingSpec() {
    const t = rec.tree, equip = rec.kind === 'equip';
    t.info ??= {};
    const types = {
      thing: { label: NAMES[rec.kind], color: '#2a78d6', outs: () => [{ name: 'stats', label: 'stats', kind: 'stats' }, { name: 'icon', label: 'icon', kind: 'icon' }, ...(equip ? [{ name: 'look', label: 'worn look', kind: 'look' }] : [{ name: 'spec', label: 'when used', kind: 'spec' }])],
        body: () => h('span', null, rec.words?.name || '(no name)') },
      stats: { label: 'Stats', color: '#7a5af5', ins: [{ name: 'in', accepts: ['stats'] }], body: () => { const s = Object.entries(t.info).filter(([, v]) => typeof v === 'number' && v).slice(0, 5); return s.length ? h('div', { class: 'nb-facts' }, s.map(([k, v]) => h('span', null, `${k} ${v}`))) : h('span', { class: 'muted' }, 'none'); } },
      icon: { label: 'Icon', color: '#d97706', ins: [{ name: 'in', accepts: ['icon'] }], body: () => (isCanvas(t.info.icon) ? h('img', { alt: '', class: 'nb-icon', src: picSrc(t.info.icon) }) : h('span', { class: 'muted' }, 'none')) },
      spec: { label: 'When used', color: '#16a34a', ins: [{ name: 'in', accepts: ['spec'] }], deletable: true, body: () => { const s = Object.entries(t.spec || {}).filter(([, v]) => typeof v !== 'object').slice(0, 5); return s.length ? h('div', { class: 'nb-facts' }, s.map(([k, v]) => h('span', null, `${k} ${v}`))) : h('span', { class: 'muted' }, 'does nothing yet'); } },
      look: { label: 'Worn look', color: '#0891b2', ins: [{ name: 'in', accepts: ['look'] }],
        outs: () => [...(looksOf(t).length ? [{ name: 'looks', label: 'looks', kind: 'shared' }] : []), { name: 'poses', label: 'poses', kind: 'pose' }],
        body: () => { const ls = looksOf(t), ps = framePosesOf(t), using = ps.filter((p) => lookUse(t, p)).length; return h('span', { class: 'muted' }, `${ps.length} poses${ls.length ? `, ${using} of them wearing ${ls.length === 1 ? 'its look' : 'one of its looks'}` : ''}`); } },
      shared: { label: 'Look', color: '#0891b2', ins: [{ name: 'in', accepts: ['shared'] }],
        body: (n) => { const users = framePosesOf(t).filter((p) => lookUse(t, p) === n.data.look); return [layerThumbs(t, n.data.look), h('span', { class: 'muted' }, `${layersOf(t, n.data.look).length} layer${layersOf(t, n.data.look).length === 1 ? '' : 's'}; worn in ${users.length} pose${users.length === 1 ? '' : 's'}`), users.length ? h('div', { class: 'nb-chips' }, users.slice(0, 12).map((p) => h('span', { class: 'nb-chip' }, p)), users.length > 12 ? h('span', { class: 'muted' }, `+${users.length - 12}`) : null) : null]; } },
      pose: { label: 'Pose', color: '#0e7490', deletable: true, ins: [{ name: 'in', accepts: ['pose'] }, { name: 'same', label: 'same as', accepts: ['frames'] }], outs: () => [{ name: 'frames', label: 'its frames', kind: 'frames' }],
        body: (n) => { const to = linkOf(t, n.data.pose); return to ? h('span', { class: 'muted' }, `the same as ${to}`) : thumbs(t, n.data.pose, rec.kind, 5); } },
    };
    function build() {
      const nodes = [{ id: 'thing', type: 'thing', title: String(rec.id) }, { id: 'stats', type: 'stats' }, { id: 'icon', type: 'icon' }];
      const wires = [{ from: ['thing', 'stats'], to: ['stats', 'in'], fixed: true }, { from: ['thing', 'icon'], to: ['icon', 'in'], fixed: true }];
      if (equip) {
        nodes.push({ id: 'look', type: 'look' });
        wires.push({ from: ['thing', 'look'], to: ['look', 'in'], fixed: true });
        // its looks (a cap's front and back), each with the poses that wear it shown in it; a pose of its own frames
        // (or the same as another's) is a node of its own
        for (const l of looksOf(t)) {
          nodes.push({ id: `shared:${l}`, type: 'shared', title: `${lookName(l)}  (${l})`, data: { look: l } });
          wires.push({ from: ['look', 'looks'], to: [`shared:${l}`, 'in'], fixed: true });
        }
        const own = framePosesOf(t).filter((p) => !lookUse(t, p));
        for (const p of own) {
          nodes.push({ id: `pose:${p}`, type: 'pose', title: `${p}${POSES[p] ? `  ${POSES[p]}` : ''}`, data: { pose: p } });
          wires.push({ from: ['look', 'poses'], to: [`pose:${p}`, 'in'], fixed: true });
        }
        for (const p of own) { const to = linkOf(t, p); if (to && t[to] && own.includes(to)) wires.push({ from: [`pose:${to}`, 'frames'], to: [`pose:${p}`, 'same'] }); }
      } else if (isObj(t.spec)) { nodes.push({ id: 'spec', type: 'spec' }); wires.push({ from: ['thing', 'spec'], to: ['spec', 'in'], fixed: true }); }
      return { nodes, wires };
    }
    const sameAs = (to, from) => { t[to] = Object.fromEntries(numKeys(t[from]).map((f) => [f, { _uol: `../${from}/${f}` }])); };
    return {
      types, build,
      addable: equip ? [{ type: 'pose', label: 'A pose...' }] : isObj(t.spec) ? [] : [{ type: 'spec', label: 'What using it does' }],
      connect(from, to) {
        const a = from[0].slice(5), b = to[0].slice(5);
        if (!t[a] || !t[b] || a === b) return false;
        if (linkOf(t, a) === b) { toast(`${a} is the same as ${b} already: that would go round in a circle.`, true); return false; }
        if (!numKeys(t[a]).length) { toast(`${a} has no frames to share.`, true); return false; }
        if (!linkOf(t, b) && numKeys(t[b]).length && !confirm(`${b} has frames of its own. Make it the same as ${a} instead (its own frames are dropped)?`)) return false;
        sameAs(b, a);
        return true;
      },
      disconnect(w) { const b = w.to[0].slice(5); t[b] = ownFrames(t, b); return true; },
      remove(id) {
        if (id === 'spec') { if (!confirm('Take off what using it does?')) return false; delete t.spec; return true; }
        const p = id.slice(5);
        if (!confirm(`Take the pose ${p} off? It won’t show in that pose any more.`)) return false;
        for (const q of posesOf(t)) if (linkOf(t, q) === p) t[q] = ownFrames(t, q);   // (those the same as it keep its frames)
        delete t[p];
        return true;
      },
      async add(type) {
        if (type === 'spec') { t.spec = {}; return 'spec'; }
        const choose = h('select', null, Object.keys(POSES).filter((p) => !t[p]).map((p) => h('option', { value: p }, `${p}  ${POSES[p]}`)));
        const front = looksOf(t).includes('default') ? 'default' : looksOf(t)[0];
        const p = await dialog('Which pose?', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(choose.value); } },
          h('label', null, 'Pose', choose), h('p', { class: 'muted' }, front ? `It starts wearing the ${lookName(front)}, as the rest do.` : t.stand1 ? 'It starts as the same as stand1: cut that wire to give it frames of its own.' : 'It starts with one empty frame.'),
          h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Add it'))));
        if (!p) return null;
        if (front) { useLook(t, p, front, numKeys(t.stand1).length || 1); return `shared:${front}`; }
        if (t.stand1 && numKeys(t.stand1).length) sameAs(p, 'stand1'); else t[p] = { 0: {} };
        return `pose:${p}`;
      },
      inspect(id) {
        if (!id || id === 'thing') return [h('h3', null, NAMES[rec.kind]), wordsPanel(), preview ? h('h3', null, 'Worn') : null, preview?.el, equip ? animateButton(null, 'Animate it') : null, equip ? wearersSide(t.info, touch) : null,
          h('p', { class: 'muted' }, equip ? 'Animate shows it worn, large: click a part to move it, turn it or paint it, live. The board shows how it is made: pick a box to change it.' : 'Pick a box to change it: its stats, its icon, what using it does.')];
        if (id === 'stats') return [h('h3', null, `Stats${rec.folder ? ` (${rec.folder.toLowerCase()})` : ''}`), fields(t.info, MORE[rec.kind] || [], equip ? ['reqJob'] : []), equip ? wearersSide(t.info, touch) : null];
        if (id === 'icon') return [h('h3', null, 'Icon'), pictureRow(t.info, 'icon', 'icon', (p) => [0, p.h]), pictureRow(t.info, 'iconRaw', 'iconRaw', (p) => [0, p.h]),
          isCanvas(t.info.icon) ? h('button', { type: 'button', title: 'iconRaw becomes the same picture as icon (as it is now)', onclick: async () => { await flushOne(t.info.icon); t.info.iconRaw = structuredClone(t.info.icon); touch(); side(); showBoard(); } }, 'Make iconRaw the same as icon') : null,
          h('p', { class: 'muted' }, 'The game keeps two of every icon, icon and iconRaw: give both the same picture unless you have two. An icon is 32 by 32 or a little less. Paint... changes its pixels.')];
        if (id === 'spec') return [h('h3', null, 'What using it does'), fields(t.spec, MORE.spec)];
        if (id === 'look') return [h('h3', null, 'Worn look'), preview?.el, animateButton(null, 'Animate it'), looksOf(t).length
          ? h('p', { class: 'muted' }, 'Its pictures are kept in its looks (a cap’s front look and back look), each a picture or a few in layers; its poses wear them. Pick a look to change its layers and which poses wear it. A pose given frames of its own is a node of its own.')
          : h('p', { class: 'muted' }, 'Each pose is a node: add one from Add, wire a pose’s frames into another’s “same as” to share them, and pick one to change its frames.')];
        if (id.startsWith('shared:')) return lookInspector(id.slice(7));
        return poseInspector(id.slice(5));
      },
      selectedPose: () => (picked?.startsWith('pose:') ? picked.slice(5) : picked?.startsWith('state:') ? picked.slice(6) : null),
    };
  }
  /** The layer names the character has (Base/zmap.img), for a part's layer box to offer. */
  const zList = () => { const zs = h('datalist', { id: `z-${rec.id}-${Math.random().toString(36).slice(2, 8)}` }); zLayers().then((list2) => fill(zs, list2.map((z) => h('option', { value: z })))); return zs; };
  /** One part (a picture in a frame, or a layer of a look): its picture and point, its layer, the points it is joined by. */
  function partEditor(holder, name, c, zs, remove = null) {
    return h('div', { class: 'part' }, pictureRow(holder, name, name, (pic) => [Math.round(pic.w / 2), Math.round(pic.h / 2)]),
      h('label', { class: 'field' }, h('span', null, 'layer'), h('input', { type: 'text', list: zs.id, value: c.z ?? '', title: 'Which layer of the character it is drawn in (Base/zmap.img): what it is drawn over and under.', onchange: (e) => { c.z = e.target.value; touch(); } })),
      Object.entries(c.map || {}).map(([pt, xy]) => h('div', { class: 'pic-point' }, h('span', { class: 'mini' }, pt), ['x', 'y'].map((axis, i) => h('label', { class: 'mini' }, axis, h('input', { type: 'number', value: xy?.[i] ?? 0, onchange: (e) => { c.map[pt] = [...(c.map[pt] || [0, 0])]; c.map[pt][i] = Number(e.target.value) || 0; touch(); } }))),
        h('button', { type: 'button', class: 'quiet', 'aria-label': `Take ${pt} off`, onclick: () => { delete c.map[pt]; touch(); side(); } }, '×'))),
      h('select', { class: 'adder', 'aria-label': 'Join it by another point', onchange: (e) => { if (!e.target.value) return; c.map ??= {}; c.map[e.target.value] = [0, 0]; touch(); side(); } },
        h('option', { value: '' }, 'Join it by a point...'), POINTS.filter((pt) => !c.map?.[pt]).map((pt) => h('option', { value: pt }, pt))),
      remove ? h('button', { type: 'button', class: 'quiet danger', onclick: remove }, `Take ${name} off`) : null);
  }
  /** Where a link of a part leads, in words: "the front look's default". */
  const fromWords = (from) => { const [k, part] = String(from).split('/'); return part !== undefined ? `the ${lookName(k)}’s ${part}` : from; };

  /** An equip's look (a cap's front or back look): its layers, and the poses that wear it. */
  function lookInspector(l) {
    const t = rec.tree;
    if (!t[l]) return [];
    const zs = zList(), wearers = framePosesOf(t).filter((p) => lookUse(t, p) === l), others = looksOf(t).filter((x) => x !== l), own = framePosesOf(t).filter((p) => !lookUse(t, p));
    const out = [h('h3', null, `${lookName(l)} (${l})`), preview?.el, animateButton(framePosesOf(t).find((p) => lookUse(t, p) === l) || null, 'Animate it'),
      h('p', { class: 'muted' }, l === 'backDefault' ? 'How it looks from behind, worn on a ladder or a rope.' : 'How it looks, in every pose that wears it.'),
      h('h4', null, `Its layers (${layersOf(t, l).length})`)];
    for (const [name, c] of layersOf(t, l)) out.push(h('div', { class: 'frame-card' }, partEditor(t[l], name, c, zs, layersOf(t, l).length > 1 ? () => removeLayer(l, name) : null)));
    out.push(h('form', { class: 'adder-row', onsubmit: async (e) => {
      e.preventDefault();
      const name = e.target.elements.layer.value.trim();
      if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name) || t[l][name]) { e.target.elements.layer.focus(); return; }
      const pic = await pickPicture(rec.kind);
      if (!pic) return;
      const first = layersOf(t, l)[0]?.[1];
      t[l][name] = { ...canvasOf(rec.kind, pic, [Math.round(pic.w / 2), Math.round(pic.h / 2)]), map: structuredClone(first?.map || { brow: [0, 0] }), z: first?.z ?? 'capOverHair' };
      for (const p of wearers) for (const f of numKeys(t[p])) t[p][f][name] = partLink(l, name);   // (every pose that wears the look wears it too)
      touch(); showBoard(); side();
    } }, h('input', { type: 'text', name: 'layer', placeholder: 'a new layer’s name (defaultAc...)' }), h('button', { type: 'submit' }, 'Add a layer')), zs);
    out.push(h('h4', null, `Worn in ${wearers.length} pose${wearers.length === 1 ? '' : 's'}`),
      wearers.length ? h('div', { class: 'wearers' }, wearers.map((p) => h('div', { class: 'wearer' }, h('span', null, p, POSES[p] ? h('span', { class: 'muted' }, `  ${POSES[p]}`) : null),
        others.map((o) => h('button', { type: 'button', class: 'quiet', title: `It wears the ${lookName(o)} instead`, onclick: () => { useLook(t, p, o); touch(); showBoard(); side(); } }, `Wear the ${lookName(o)}`)),
        h('button', { type: 'button', class: 'quiet', title: 'Its frames become copies of their own, to change for this pose', onclick: () => { t[p] = ownFramesDeep(t, p); picked = `pose:${p}`; touch(); showBoard(); side(); } }, 'Own frames')))) : h('p', { class: 'muted' }, 'No pose wears it.'),
      own.length ? h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, `Poses with frames of their own (${own.length})`)),
        own.map((p) => h('div', { class: 'wearer' }, h('span', null, p), h('button', { type: 'button', class: 'quiet', onclick: () => { if (!confirm(`${p} drops its own frames and wears the ${lookName(l)}. Go on?`)) return; useLook(t, p, l); touch(); showBoard(); side(); } }, `Wear the ${lookName(l)}`)))) : null,
      h('p', { class: 'muted' }, 'A layer is drawn at its depth: capOverHair over the hair, cap under it, capBelowAccessory under face and eye accessories, backCap from behind... A cap is joined to the head by its brow point.'));
    return out;
  }
  function removeLayer(l, name) {
    const t = rec.tree;
    if (!confirm(`Take the layer ${name} off the ${lookName(l)}? The poses that wear it lose it too.`)) return;
    delete t[l][name];
    for (const p of framePosesOf(t)) for (const f of numKeys(t[p])) { const fr = t[p][f]; if (fr?.[name]?._uol === `../../${l}/${name}`) delete fr[name]; }
    touch(); showBoard(); side();
  }

  /** An equip's pose: its frames, each with its parts (a part may be a link to one of its looks' layers). */
  function poseInspector(p) {
    const t = rec.tree, frames = t[p];
    if (!frames) return [];
    const to = linkOf(t, p), looks = looksOf(t);
    const out = [h('h3', null, `${p}${POSES[p] ? `  (${POSES[p]})` : ''}`), preview?.el, animateButton(p)];
    if (to) return [...out, h('p', null, `It is the same as ${to}: it has ${to}’s frames.`), h('button', { type: 'button', onclick: () => { t[p] = ownFrames(t, p); touch(); showBoard(); side(); } }, 'Give it frames of its own')];
    const cards = [];
    if (looks.length) out.push(h('div', { class: 'side-buttons' }, looks.map((l) => h('button', { type: 'button', title: 'Its own frames are dropped', onclick: () => { if (!confirm(`${p} drops its own frames and wears the ${lookName(l)}. Go on?`)) return; useLook(t, p, l); picked = `shared:${l}`; touch(); showBoard(); side(); } }, `Wear the ${lookName(l)} instead`))));
    const zs = zList();
    numKeys(frames).forEach((f) => {
      const fr = frames[f];
      if (!isObj(fr)) return;
      if (typeof fr._uol === 'string') { cards.push(h('div', { class: 'frame-card' }, h('strong', null, `Frame ${f}`), h('span', { class: 'muted' }, ` the same as ${fr._uol.replace(/^\.\.\//, '')}`))); return; }
      const parts = Object.entries(fr).filter(([, v]) => isObj(v));
      cards.push(h('div', { class: 'frame-card' }, h('div', { class: 'frame-head' }, h('strong', null, `Frame ${f}`),
        h('button', { type: 'button', class: 'quiet', onclick: () => { frames[nextKey(frames)] = structuredClone(fr); touch(); side(); } }, 'Copy it'),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (numKeys(frames).length < 2) { toast('A pose keeps one frame at least: take the pose off instead.', true); return; } delete frames[f]; renumber(frames); touch(); side(); } }, 'Take it off')),
      parts.map(([name, v]) => {
        if (isCanvas(v)) return partEditor(fr, name, v, zs, () => { edits.delete(v); delete fr[name]; touch(); side(); });
        const { c, from } = partAt([t, frames, fr], v);
        return h('div', { class: 'part' }, h('div', { class: 'pic-row' }, h('div', { class: 'pic-frame small' }, c ? h('img', { alt: '', src: picSrc(c) }) : h('span', { class: 'muted' }, 'none')),
          h('div', { class: 'pic-what' }, h('strong', null, name), h('span', { class: 'muted' }, `from ${fromWords(from)}`), c ? h('span', { class: 'muted' }, `${c._w} × ${c._h}, layer ${c.z ?? '-'}`) : null)),
        h('div', { class: 'side-buttons' }, h('button', { type: 'button', disabled: !c, title: 'A copy of it, for this frame alone, to change', onclick: () => { fr[name] = structuredClone(c); touch(); side(); } }, 'Give it its own picture'),
          h('button', { type: 'button', class: 'quiet danger', onclick: () => { delete fr[name]; touch(); side(); } }, `Take ${name} off`)));
      }),
      h('form', { class: 'adder-row', onsubmit: async (e) => {
        e.preventDefault();
        const name = e.target.elements.part.value.trim();
        if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name) || fr[name]) { e.target.elements.part.focus(); return; }
        const pic = await pickPicture(rec.kind);
        if (!pic) return;
        fr[name] = { ...canvasOf(rec.kind, pic, [Math.round(pic.w / 2), Math.round(pic.h / 2)]), map: { navel: [0, 0] }, z: name };
        touch(); side();
      } }, h('input', { type: 'text', name: 'part', placeholder: 'a part’s name (mail, weapon...)' }), h('button', { type: 'submit' }, 'Add a part'))));
    });
    out.push(h('p', { class: 'muted' }, `${numKeys(frames).length} frame${numKeys(frames).length === 1 ? '' : 's'}. Animate is the easy way to change them; the numbers are here too.`),
      h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Each frame’s parts, in numbers')), cards, zs,
        h('button', { type: 'button', onclick: () => { const last = numKeys(frames).pop(); frames[nextKey(frames)] = last ? structuredClone(frames[last]) : {}; touch(); side(); } }, 'Add a frame'),
        h('p', { class: 'muted' }, 'A part’s point (x, y) is where it is held in its picture; each “join” point is put on the same point of the character (the body’s navel, the hand, the brow...). The layer says what it is drawn over and under.')));
    return out;
  }
  /** Numbers a pose's frames 0, 1, 2... again after one is taken out. */
  function renumber(frames) {
    const list2 = numKeys(frames).map((k) => frames[k]);
    for (const k of numKeys(frames)) delete frames[k];
    list2.forEach((v, i) => { frames[i] = v; });
  }

  /** An NPC's looks: it, its settings, its poses and their frames. */
  function npcLookSpec() {
    const t = rec.tree;
    t.info ??= {};
    const types = {
      npc: { label: 'NPC', color: '#2a78d6', outs: () => [{ name: 'info', label: 'settings', kind: 'info' }, { name: 'quests', label: 'quests', kind: 'quests' }, { name: 'shop', label: 'shop', kind: 'shop' }, { name: 'salon', label: 'beauty parlour', kind: 'salon' }, { name: 'poses', label: 'poses', kind: 'pose' }], body: () => h('span', null, rec.words?.name || '(no name)') },
      salon: { label: 'Beauty parlour', color: '#db2777', ins: [{ name: 'in', accepts: ['salon'] }], body: () => h('span', { class: 'muted' }, npcSalon ? `${npcSalon.closed ? 'closed for now; ' : ''}offers ${npcSalon.styles} of your looks${npcSalon.live ? '' : ' (not published yet)'}` : 'offers none of your looks') },
      shop: { label: 'Shop', color: '#16a34a', ins: [{ name: 'in', accepts: ['shop'] }], body: () => {
        const s = rec.shop;
        if (!s) return h('span', { class: 'muted' }, 'has no shop');
        const all = [...s.sells, ...s.buys];
        return [h('span', { class: 'muted' }, `${s.closed ? 'closed for now; ' : ''}sells ${s.sells.length}, buys ${s.buys.length}`),
          h('div', { class: 'nb-chips' }, all.slice(0, 6).map((e) => h('span', { class: 'nb-chip' }, `${e.item} ${names.get(`item:${e.item}`) || ''}`.trim().slice(0, 28))), all.length > 6 ? h('span', { class: 'muted' }, `+${all.length - 6}`) : null)];
      } },
      quests: { label: 'Quests', color: '#d97706', ins: [{ name: 'in', accepts: ['quests'] }], body: () => {
        if (!npcQuests) return h('span', { class: 'muted' }, 'reading...');
        if (!npcQuests.length) return h('span', { class: 'muted' }, 'gives none, takes none back');
        const gives = npcQuests.filter((q) => q.gives).length, takes = npcQuests.filter((q) => q.takes).length;
        return [h('span', { class: 'muted' }, `gives ${gives}, takes back ${takes}`), h('div', { class: 'nb-chips' }, npcQuests.slice(0, 6).map((q) => h('span', { class: 'nb-chip', title: q.name }, `${q.id} ${q.name}`.slice(0, 28))), npcQuests.length > 6 ? h('span', { class: 'muted' }, `+${npcQuests.length - 6}`) : null)];
      } },
      info: { label: 'Settings', color: '#7a5af5', ins: [{ name: 'in', accepts: ['info'] }], body: () => h('span', { class: 'muted' }, `${Object.keys(t.info).filter((k) => !k.startsWith('_')).length} settings`) },
      pose: { label: 'Pose', color: '#0e7490', deletable: true, ins: [{ name: 'in', accepts: ['pose'] }, { name: 'same', label: 'same as', accepts: ['frames'] }], outs: () => [{ name: 'frames', label: 'its frames', kind: 'frames' }],
        body: (n) => { const to = linkOf(t, n.data.pose); return to ? h('span', { class: 'muted' }, `the same as ${to}`) : thumbs(t, n.data.pose, 'npc', 5); } },
    };
    const build = () => {
      const nodes = [{ id: 'npc', type: 'npc', title: String(rec.id) }, { id: 'info', type: 'info' }, { id: 'quests', type: 'quests' }, { id: 'shop', type: 'shop' }, { id: 'salon', type: 'salon' }],
        wires = [{ from: ['npc', 'info'], to: ['info', 'in'], fixed: true }, { from: ['npc', 'quests'], to: ['quests', 'in'], fixed: true }, { from: ['npc', 'shop'], to: ['shop', 'in'], fixed: true }, { from: ['npc', 'salon'], to: ['salon', 'in'], fixed: true }];
      for (const p of posesOf(t)) { nodes.push({ id: `pose:${p}`, type: 'pose', title: p, data: { pose: p } }); wires.push({ from: ['npc', 'poses'], to: [`pose:${p}`, 'in'], fixed: true }); }
      for (const p of posesOf(t)) { const to = linkOf(t, p); if (to && t[to]) wires.push({ from: [`pose:${to}`, 'frames'], to: [`pose:${p}`, 'same'] }); }
      return { nodes, wires };
    };
    return {
      types, build, addable: [{ type: 'pose', label: 'A pose...' }],
      connect(from, to) {
        const a = from[0].slice(5), b = to[0].slice(5);
        if (!t[a] || !t[b] || a === b || linkOf(t, a) === b) return false;
        if (!linkOf(t, b) && numKeys(t[b]).length && !confirm(`${b} has frames of its own. Make it the same as ${a} instead?`)) return false;
        t[b] = Object.fromEntries(numKeys(t[a]).map((f) => [f, { _uol: `../${a}/${f}` }]));
        return true;
      },
      disconnect(w) { const b = w.to[0].slice(5); t[b] = ownFrames(t, b); return true; },
      remove(id) { const p = id.slice(5); if (!confirm(`Take the pose ${p} off?`)) return false; for (const q of posesOf(t)) if (linkOf(t, q) === p) t[q] = ownFrames(t, q); delete t[p]; return true; },
      async add() {
        const name = h('input', { type: 'text', required: true, placeholder: 'stand, move, say0...' });
        const p = await dialog('A new pose', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); const v = name.value.trim(); if (/^[A-Za-z][A-Za-z0-9_]*$/.test(v) && !t[v] && v !== 'info') close(v); else name.focus(); } },
          h('label', null, 'Its name', name), h('p', { class: 'muted' }, 'An NPC stands in stand; others (move, say0...) are played now and then, as their names say.'), h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Add it'))));
        if (!p) return null;
        const pic = await pickPicture('npc');
        t[p] = pic ? { 0: { ...canvasOf('npc', pic, [Math.round(pic.w / 2), pic.h]), delay: 200 } } : t.stand ? structuredClone(ownFrames(t, 'stand')) : { 0: {} };
        return `pose:${p}`;
      },
      inspect(id) {
        if (!id || id === 'npc') return [h('h3', null, 'NPC'), preview?.el, animateButton(null, 'Animate it'), wordsPanel(), h('p', { class: 'muted' }, 'What it says when talked to is on its Dialogue board; the quests it gives are on its Quests node, and what it sells and buys on its Shop node. Put it on a map in the map editor.')];
        if (id === 'info') return [h('h3', null, 'Settings'), fields(t.info, MORE.npc)];
        if (id === 'quests') return questsInspector();
        if (id === 'shop') return shopInspector();
        if (id === 'salon') return salonInspector();
        return poseFrames(t, id.slice(5), 'npc', 'An NPC stands on its point: the middle of the picture’s bottom edge for one you bring in.');
      },
    };
  }

  /** A monster: it, its stats, its drops, its poses and their frames (one picture each, as an NPC's). */
  function mobSpec() {
    const t = rec.tree;
    t.info ??= {};
    const drops = () => rec.drops;
    const types = {
      mob: { label: 'Monster', color: '#c2410c', outs: () => [{ name: 'info', label: 'stats', kind: 'info' }, { name: 'drops', label: 'drops', kind: 'drops' }, { name: 'skills', label: 'skills', kind: 'skills' }, { name: 'sounds', label: 'sounds', kind: 'sounds' }, { name: 'poses', label: 'poses', kind: 'pose' }], body: () => h('span', null, rec.words?.name || '(no name)') },
      sounds: { label: 'Sounds', color: '#db2777', ins: [{ name: 'in', accepts: ['sounds'] }], body: () => soundsBody(rec, gameSounds) },
      info: { label: 'Stats', color: '#7a5af5', ins: [{ name: 'in', accepts: ['info'] }], body: () => {
        const show2 = ['level', 'maxHP', 'exp', 'PADamage'].filter((k) => t.info[k] !== undefined);
        return show2.length ? h('div', { class: 'nb-facts' }, show2.map((k) => h('span', null, `${LABELS[k] || k} ${t.info[k]}`))) : h('span', { class: 'muted' }, 'none');
      } },
      drops: { label: 'Drops', color: '#16a34a', ins: [{ name: 'in', accepts: ['drops'] }], body: () => {
        const d = drops();
        if (!d) return h('span', { class: 'muted' }, 'the game server’s own');
        if (!d.length) return h('span', { class: 'muted' }, 'nothing');
        return h('div', { class: 'nb-chips' }, d.slice(0, 6).map((x) => h('span', { class: 'nb-chip' }, `${x.item === 0 ? 'mesos' : (names.get(`item:${x.item}`) || x.item)} ${pct(x.chance)}`)), d.length > 6 ? h('span', { class: 'muted' }, `+${d.length - 6}`) : null);
      } },
      skills: { label: 'Skills', color: '#2a78d6', ins: [{ name: 'in', accepts: ['skills'] }], body: () => mobSkillsBody(t) },
      pose: { label: 'Pose', color: '#0e7490', deletable: true, ins: [{ name: 'in', accepts: ['pose'] }, { name: 'same', label: 'same as', accepts: ['frames'] }], outs: () => [{ name: 'frames', label: 'its frames', kind: 'frames' }],
        body: (n) => { const to = linkOf(t, n.data.pose); return to ? h('span', { class: 'muted' }, `the same as ${to}`) : thumbs(t, n.data.pose, 'mob', 5); } },
    };
    const build = () => {
      const nodes = [{ id: 'mob', type: 'mob', title: String(rec.id) }, { id: 'info', type: 'info' }, { id: 'drops', type: 'drops' }, { id: 'skills', type: 'skills' }, { id: 'sounds', type: 'sounds' }],
        wires = [{ from: ['mob', 'sounds'], to: ['sounds', 'in'], fixed: true }, { from: ['mob', 'info'], to: ['info', 'in'], fixed: true }, { from: ['mob', 'drops'], to: ['drops', 'in'], fixed: true }, { from: ['mob', 'skills'], to: ['skills', 'in'], fixed: true }];
      for (const p of posesOf(t)) { nodes.push({ id: `pose:${p}`, type: 'pose', title: `${p}${MOB_POSES[p] ? `  ${MOB_POSES[p]}` : ''}`, data: { pose: p } }); wires.push({ from: ['mob', 'poses'], to: [`pose:${p}`, 'in'], fixed: true }); }
      for (const p of posesOf(t)) { const to = linkOf(t, p); if (to && t[to]) wires.push({ from: [`pose:${to}`, 'frames'], to: [`pose:${p}`, 'same'] }); }
      return { nodes, wires };
    };
    return {
      types, build, addable: [{ type: 'pose', label: 'A pose...' }],
      connect(from, to) {
        const a = from[0].slice(5), b = to[0].slice(5);
        if (!t[a] || !t[b] || a === b || linkOf(t, a) === b) return false;
        if (!linkOf(t, b) && numKeys(t[b]).length && !confirm(`${b} has frames of its own. Make it the same as ${a} instead?`)) return false;
        t[b] = Object.fromEntries(numKeys(t[a]).map((f) => [f, { _uol: `../${a}/${f}` }]));
        return true;
      },
      disconnect(w) { const b = w.to[0].slice(5); t[b] = ownFrames(t, b); return true; },
      remove(id) { const p = id.slice(5); if (!confirm(`Take the pose ${p} off?`)) return false; for (const q of posesOf(t)) if (linkOf(t, q) === p) t[q] = ownFrames(t, q); delete t[p]; return true; },
      async add() {
        const choose = h('select', null, Object.entries(MOB_POSES).filter(([k]) => !t[k]).map(([k, words]) => h('option', { value: k }, `${k}  ${words}`)));
        const p = await dialog('A new pose', (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(choose.value); } },
          h('label', null, 'Pose', choose), h('p', { class: 'muted' }, 'A monster stands in stand and walks in move; hit1 and die1 play when it is hit and when it dies. It starts as a copy of stand.'),
          h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Add it'))));
        if (!p) return null;
        t[p] = t.stand ? structuredClone(ownFrames(t, 'stand')) : { 0: {} };
        return `pose:${p}`;
      },
      inspect(id) {
        if (!id || id === 'mob') return [h('h3', null, 'Monster'), preview?.el, animateButton(null, 'Animate it'), wordsPanel(),
          h('p', { class: 'muted' }, 'Its stats, its drops, its skills and its sounds are boxes on the board. Put it on a map in the map editor (Add, then Monster...). Published, it is written into the customs folder, which the game server and the client read when they start.')];
        if (id === 'info') return [h('h3', null, 'Stats'), fields(t.info, MORE.mob), h('p', { class: 'muted' }, 'Speed is how much slower (below 0) or faster than usual it walks. Knockback: the damage a hit needs to push it back.')];
        if (id === 'drops') return dropsInspector();
        if (id === 'skills') return mobSkillsPanel(forMade());
        if (id === 'sounds') return soundsPanel(forMade());
        return [cursePanel(forMade(), id.slice(5)), poseFrames(t, id.slice(5), 'mob', 'A monster stands on its point: the middle of the picture’s bottom edge for one you bring in. Its body, what is hit (lt to rb), is kept from the frame it replaces.')].flat();
      },
    };
  }
  // what the game server has of its own (gamedata.mjs), looked up as a panel opens
  const fromServer = (what) => api(`/gamedata/${what}`).catch((e) => { toast(e.message, true); return null; });
  const itemNames = new Map();
  const itemWords = (id) => itemNames.get(id) || `Item ${id}`;
  async function serverList(at, what, rowsOf, words, none) {
    at.textContent = 'Asking the game server...';
    let rows;
    try { rows = rowsOf(await api(`/gamedata/${what}`)); } catch (e) { at.replaceChildren(h('p', { class: 'muted' }, e.message)); return; }
    await Promise.all([...new Set(rows.map((d) => d.item))].filter((i) => i && !itemNames.has(i)).map(async (i) => { const l = await api(`/c/${i < 2000000 ? 'equip' : 'item'}?q=${i}`).catch(() => []), n = l.find((x) => x.id === i)?.name; if (n) itemNames.set(i, n); }));
    at.replaceChildren(rows.length ? h('ul', { class: 'plain-list' }, rows.map((d) => h('li', null, words(d)))) : h('p', { class: 'muted' }, none));
  }
  const pct = (chance) => `${Math.round((chance / 10000) * 100) / 100}%`;
  /** A monster's drops: the game server's own, or a list of its own (published into the customs folder, which the server reads in place of its own). */
  function dropsInspector() {
    const out = [h('h3', null, 'Drops')];
    if (!Array.isArray(rec.drops)) {
      const now = h('div', { class: 'server-list' }), game = rec.state?.assets;
      if (game) serverList(now, `mob-drops/${rec.id}`, (d) => d.drops, (d) => `${d.item ? itemWords(d.item) : 'Mesos'}${d.max > 1 ? ` ${d.min}-${d.max}` : ''}: ${pct(d.chance)}${d.quest ? ' (quest)' : ''}`, 'It drops nothing.');
      return [...out, h('p', null, 'It drops what the game server has for it.'),
        game ? h('button', { type: 'button', class: 'primary', onclick: async () => { const d = await fromServer(`mob-drops/${rec.id}`); if (!d) return; rec.drops = d.drops.map((x) => ({ item: x.item, chance: Math.max(1, Math.min(1000000, x.chance)), min: Math.max(1, x.min), max: Math.max(1, x.min, x.max), quest: Math.max(0, x.quest) })); touch(); showBoard(); side(); } }, 'Change what it drops now') : null,
        h('button', { type: 'button', class: game ? null : 'primary', onclick: () => { rec.drops = []; touch(); showBoard(); side(); } }, game ? 'Start with nothing' : 'Give it drops of its own'),
        h('p', { class: 'muted' }, 'Drops of its own replace the server’s for this monster once it is published: they are written into the customs folder, and the game server reads them there.'), game ? h('h4', null, 'What it drops now') : null, game ? now : null];
    }
    out.push(h('p', { class: 'muted' }, 'What it can drop, each by its chance. Published, these are all it drops (the server reads them from the customs folder).'));
    rec.drops.forEach((d, i) => {
      const meso = d.item === 0;
      const num = (label, key, title, lo = 0) => h('label', { class: 'field', title }, h('span', null, label), h('input', { type: 'number', min: lo, value: d[key] ?? '', onchange: (e) => { d[key] = Math.max(lo, Math.round(Number(e.target.value) || lo)); if (key === 'min' && d.max < d.min) d.max = d.min; touch(); showBoard(); } }));
      out.push(h('div', { class: 'frame-card drop-card' },
        meso ? h('div', { class: 'npc-row' }, h('strong', null, 'Mesos')) : pickRow('Item', d, 'item', 'item'),
        h('label', { class: 'field', title: 'How often it drops: 100 always, 0.5 one time in two hundred.' }, h('span', null, 'Chance (%)'),
          h('input', { type: 'number', min: 0.0001, max: 100, step: 'any', value: d.chance / 10000, onchange: (e) => { const v = Number(e.target.value); d.chance = Math.max(1, Math.min(1000000, Math.round((Number.isFinite(v) ? v : 0) * 10000))); touch(); showBoard(); } })),
        num(meso ? 'Mesos, at least' : 'How many, at least', 'min', null, 1), num(meso ? 'Mesos, at most' : 'How many, at most', 'max', null, 1),
        h('label', { class: 'field', title: 'Only dropped while this quest is under way (a quest item); 0 for any time.' }, h('span', null, 'Only for quest'), h('input', { type: 'number', min: 0, max: 32767, value: d.quest || 0, onchange: (e) => { d.quest = Math.max(0, Math.min(32767, Math.round(Number(e.target.value) || 0))); touch(); } })),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { rec.drops.splice(i, 1); touch(); showBoard(); side(); } }, 'Take it off')));
    });
    out.push(h('div', { class: 'side-buttons' },
      h('button', { type: 'button', onclick: async () => {
        const r = await pickFromList('Which item?', async (q) => (await Promise.all(['item', 'equip'].map((k) => api(`/c/${k}?q=${encodeURIComponent(q)}`)))).flat().map((x) => ({ id: x.id, label: x.name || '(no name)' })));
        if (!r) return;
        names.set(`item:${r.id}`, r.label);
        rec.drops.push({ item: r.id, chance: 100000, min: 1, max: 1, quest: 0 });
        touch(); showBoard(); side();
      } }, 'Add an item...'),
      rec.drops.some((d) => d.item === 0) ? null : h('button', { type: 'button', onclick: () => { rec.drops.push({ item: 0, chance: 600000, min: 1, max: Math.max(1, Number(rec.tree.info?.level) * 3 || 10), quest: 0 }); touch(); showBoard(); side(); } }, 'Add mesos'),
      h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (!rec.drops.length || confirm('Its drops of its own go: it drops what the game server has for it again. Go on?')) { rec.drops = null; touch(); showBoard(); side(); } } }, 'Back to the server’s own')));
    return out;
  }
  /**
   * An NPC's shop: what players buy from it and what it takes from them, each for mesos (published into the customs
   * folder; talked to, the NPC opens it, unless it has a dialogue of its own, which opens it with an Open its shop step).
   */
  function shopInspector() {
    const out = [h('h3', null, 'Shop')], redo = () => { touch(); showBoard(); side(); };
    if (!rec.shop) {
      const now = h('div', { class: 'server-list' }), game = rec.state?.assets;
      if (game) serverList(now, `shop/${rec.id}`, (d) => d.items, (d) => `${itemWords(d.item)}: ${d.price.toLocaleString('en')} mesos`, 'The game server has no shop for it either.');
      return [...out, h('p', null, game ? 'It has no shop of yours. What the game server has for it:' : 'It has no shop.'), game ? now : null,
        game ? h('button', { type: 'button', onclick: async () => { const d = await fromServer(`shop/${rec.id}`); if (!d) return; if (!d.items.length) { toast('It has no shop on the game server.', true); return; } rec.shop = { sells: d.items.filter((x) => x.price > 0).map((x) => ({ item: x.item, price: x.price, max: 100, off: false })), buys: [], wish: false, closed: false }; redo(); } }, 'Change what it sells now') : null,
        h('button', { type: 'button', class: 'primary', onclick: () => { rec.shop = { sells: [], buys: [], wish: false, closed: false }; redo(); } }, 'Give it a shop'),
        h('p', { class: 'muted' }, 'A shop lists items players buy from it and items it buys from them, each for mesos. Published, talking to it opens the shop; if it has a dialogue of its own, the dialogue runs instead and an Open its shop step opens it.')];
    }
    const s = rec.shop;
    const mesos = (v, lo) => Math.max(lo, Math.min(2147483647, Math.round(Number(v) || 0)));
    const card = (list, e, i, sells) => h('div', { class: 'frame-card drop-card' },
      pickRow('Item', e, 'item', 'item'),
      h('label', { class: 'field', title: sells ? 'What a player pays for one.' : 'What it pays a player for one.' }, h('span', null, sells ? 'Price (mesos)' : 'It pays (mesos)'),
        h('input', { type: 'number', min: sells ? 1 : 0, value: e.price, onchange: (ev) => { e.price = mesos(ev.target.value, sells ? 1 : 0); ev.target.value = e.price; touch(); } })),
      sells ? h('label', { class: 'field', title: 'The most a player buys at once, for items that stack (others are one at a time).' }, h('span', null, 'At most at once'),
        h('input', { type: 'number', min: 1, max: 32767, value: e.max, onchange: (ev) => { e.max = Math.max(1, Math.min(32767, Math.round(Number(ev.target.value) || 1))); ev.target.value = e.max; touch(); } })) : null,
      h('label', { class: 'check', title: 'Players see it greyed and can’t trade it.' }, h('input', { type: 'checkbox', checked: !!e.off, onchange: (ev) => { e.off = ev.target.checked; touch(); } }), 'Not for now'),
      h('div', { class: 'side-buttons' },
        i > 0 ? h('button', { type: 'button', class: 'quiet', title: 'Show it a row higher', onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; redo(); } }, 'Up') : null,
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { list.splice(i, 1); redo(); } }, 'Take it off')));
    const add = (list, sells) => async () => {
      const r = await pickFromList('Which item?', async (q) => (await Promise.all(['item', 'equip'].map((k) => api(`/c/${k}?q=${encodeURIComponent(q)}`)))).flat().map((x) => ({ id: x.id, label: x.name || '(no name)' })));
      if (!r) return;
      names.set(`item:${r.id}`, r.label);
      list.push(sells ? { item: r.id, price: 1, max: 100, off: false } : { item: r.id, price: 1, off: false });
      redo();
    };
    out.push(h('p', { class: 'muted' }, 'Players buy what it sells on the shop’s Sell tab, and sell it what it buys on the Buy tab, from their own items. Published, the game server reads it at once.'),
      h('h4', null, 'It sells'), ...s.sells.map((e, i) => card(s.sells, e, i, true)),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: add(s.sells, true) }, 'Add an item it sells...')),
      h('h4', null, 'It buys'), ...s.buys.map((e, i) => card(s.buys, e, i, false)),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: add(s.buys, false) }, 'Add an item it buys...')),
      h('h4', null, 'The shop'),
      h('label', { class: 'check', title: 'Leaving, a player is asked what else they want and can pick an item; it is noted in the game server’s log.' }, h('input', { type: 'checkbox', checked: s.wish, onchange: (ev) => { s.wish = ev.target.checked; touch(); } }), 'Asks what else they want when they leave'),
      h('label', { class: 'check', title: 'Talked to, it says it isn’t doing business at this time.' }, h('input', { type: 'checkbox', checked: s.closed, onchange: (ev) => { s.closed = ev.target.checked; touch(); showBoard(); } }), 'Closed for now'),
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (!s.sells.length && !s.buys.length || confirm('Its shop goes, with everything in it. Go on?')) { rec.shop = null; redo(); } } }, 'Take its shop away')));
    return out;
  }
  /** A pose's frames (NPCs and monsters: one picture each), each with its delay. */
  function poseFrames(t, p, k, note) {
    const frames = t[p], to = linkOf(t, p);
    if (!frames) return [];
    if (to) return [h('h3', null, k === 'pet' ? poseLabel(p) : p), preview?.el, h('p', null, `It is the same as ${to}.`), h('button', { type: 'button', onclick: () => { t[p] = ownFrames(t, p); touch(); showBoard(); side(); } }, 'Give it frames of its own')];
    const fresh = (pic) => (k === 'pet' ? petFrame(p, pic) : k === 'mob' ? mobFrame(pic, 200) : { ...canvasOf(k, pic, [Math.round(pic.w / 2), pic.h]), delay: 200 });
    return [h('h3', null, k === 'pet' ? poseLabel(p) : `${p}${k === 'mob' && MOB_POSES[p] ? `  (${MOB_POSES[p]})` : ''}`), preview?.el, animateButton(p), numKeys(frames).map((f) => h('div', { class: 'frame-card' }, pictureRow(frames, f, `Frame ${f}`, (pic) => (k === 'pet' ? petPoint(p, pic.w, pic.h) : [Math.round(pic.w / 2), pic.h])),
      isCanvas(frames[f]) ? h('label', { class: 'field' }, h('span', null, 'Shows for (ms)'), h('input', { type: 'number', value: frames[f].delay ?? 100, title: 'How long it shows, in milliseconds.', onchange: (e) => { frames[f].delay = Number(e.target.value) || 0; touch(); } })) : null,
      h('div', { class: 'side-buttons' }, h('button', { type: 'button', class: 'quiet', onclick: () => { frames[nextKey(frames)] = structuredClone(frames[f]); touch(); side(); } }, 'Copy it'),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (numKeys(frames).length < 2) { toast('A pose keeps one frame at least.', true); return; } delete frames[f]; renumber(frames); touch(); side(); } }, 'Take it off')))),
    h('button', { type: 'button', onclick: async () => { const pic = await pickPicture(k); if (!pic) return; frames[nextKey(frames)] = fresh(pic); touch(); side(); } }, 'Add a frame from a picture...'),
    h('p', { class: 'muted' }, note)];
  }

  /** The quests an NPC gives and takes back: each to open, or to let go of; one to attach, or a new one made for it. */
  function questsInspector() {
    const npc = rec.id, out = [h('h3', null, 'Quests')];
    if (!npcQuests) return [...out, h('p', { class: 'muted' }, 'Reading which quests it has...')];
    out.push(h('p', { class: 'muted' }, 'A quest names the NPC that gives it (its start) and the one it is handed in to (its end). Attaching one here changes the quest: it is saved as your draft of it, to publish on the Quests tab.'));
    out.push(npcQuests.length ? h('div', { class: 'wearers quest-rows' }, npcQuests.map((q) => h('div', { class: 'wearer' },
      h('span', null, h('strong', null, String(q.id)), ` ${q.name || '(no name)'} `, q.gives ? h('span', { class: 'chip on' }, 'gives') : null, ' ', q.takes ? h('span', { class: 'chip on' }, 'takes back') : null, ' ',
        q.draft ? h('span', { class: 'chip' }, 'draft') : q.live ? h('span', { class: 'chip' }, 'published') : null),
      h('button', { type: 'button', class: 'quiet', onclick: () => openOnTab('quest', q.id) }, 'Open'),
      q.gives ? h('button', { type: 'button', class: 'quiet danger', onclick: () => setQuestNpc(q.id, { gives: false }) }, 'Stop giving') : null,
      q.takes ? h('button', { type: 'button', class: 'quiet danger', onclick: () => setQuestNpc(q.id, { takes: false }) }, 'Stop taking') : null)))
      : h('p', { class: 'empty' }, 'It gives no quest and takes none back.'));
    out.push(h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: attachQuest }, 'Attach a quest...'), h('button', { type: 'button', onclick: newQuestFor }, 'A new quest for it...')));
    return out;
  }
  /** Makes NPC rec.id give (start) and/or take back (end) quest `qid`, or lets go of it (false): saved as a draft of the quest. */
  async function setQuestNpc(qid, { gives, takes }) {
    const npc = rec.id;
    if ((gives === false || takes === false) && !confirm(`Quest ${qid} will have no NPC ${gives === false ? 'giving it' : 'to hand it in to'}. Go on?`)) return;
    try {
      const q = await api(`/c/quest/${qid}`), tree = q.tree;
      tree.Check = isObj(tree.Check) ? tree.Check : {};
      for (const end of ['0', '1']) if (!isObj(tree.Check[end])) tree.Check[end] = {};
      if (gives !== undefined) tree.Check[0].npc = gives ? npc : 0;
      if (takes !== undefined) tree.Check[1].npc = takes ? npc : 0;
      await api(`/c/quest/${qid}`, { method: 'PUT', body: { tree, words: q.words, layout: q.layout } });
      savedElsewhere('quest', qid);
      toast(`Quest ${qid} is saved as your draft with that change: publish it on the Quests tab for players to get it.`);
      loadNpcQuests();
    } catch (e) { toast(e.message, true); }
  }
  async function attachQuest() {
    const r = await pickFromList('Which quest?', async (q) => (await api(`/c/quest?q=${encodeURIComponent(q)}`)).map((x) => ({ id: x.id, label: x.name || '(no name)' })), 'number or name');
    if (!r) return;
    const gives = h('input', { type: 'checkbox', checked: true }), takes = h('input', { type: 'checkbox', checked: true });
    const ok = await dialog(`Quest ${r.id}: ${r.label}`, (close) => h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); close(gives.checked || takes.checked ? { gives: gives.checked || undefined, takes: takes.checked || undefined } : null); } },
      h('label', { class: 'check' }, gives, `${rec.words?.name || `NPC ${rec.id}`} gives it (players start it here)`),
      h('label', { class: 'check' }, takes, 'It is handed in to them (players finish it here)'),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'primary', type: 'submit' }, 'Attach it'))));
    if (ok) setQuestNpc(r.id, ok);
  }
  async function newQuestFor() {
    const npc = rec.id, id = h('input', { type: 'number', min: 1, max: 32767, required: true }), name = h('input', { type: 'text', value: 'A new quest', maxLength: 100 }), note = h('p', { class: 'error', role: 'alert' });
    const made = await dialog('A new quest for it', (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault();
      const n = Number(id.value);
      try {
        const s2 = await api(`/c/quest/${n}/state`);
        if (s2.assets || s2.draft || s2.live) { note.textContent = `Quest ${n} is there already. Take a free number, or attach that one.`; return; }
        close(n);
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'Its number', id), h('label', null, 'Its name', name), h('p', { class: 'muted' }, 'Up to 32767, one the game doesn’t use (30000 and up are free). It starts and ends with this NPC; the rest of it is made on the Quests tab.'), note,
    h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'primary', type: 'submit' }, 'Make it'))));
    if (!made) return;
    const tree = EMPTY_QUEST();
    tree.QuestInfo.name = name.value.trim() || 'A new quest';
    tree.Check[0].npc = npc; tree.Check[1].npc = npc;
    try {
      await api(`/c/quest/${made}`, { method: 'PUT', body: { tree, words: {} } });
      loadNpcQuests();
      openOnTab('quest', made);
    } catch (e) { toast(e.message, true); }
  }

  /** An NPC's dialogue: a graph that is its own (rec.dialogue), made into its script when published. */
  function dialogueSpec() {
    const g = rec.dialogue;
    const flowIn = [{ name: 'in', accepts: ['flow'] }];
    const text = (n) => h('span', { class: 'nb-text' }, String(n.data?.text || '').slice(0, 90) || '(nothing yet)');
    const types = {
      start: { label: 'Start', color: '#16a34a', outs: () => [{ name: 'next', label: 'talked to', kind: 'flow' }], body: () => h('span', { class: 'muted' }, 'a player talks to it') },
      say: { label: 'Say', color: '#2a78d6', deletable: true, ins: flowIn, outs: () => [{ name: 'next', label: 'Next', kind: 'flow' }], body: text },
      ask: { label: 'Yes or no', color: '#0891b2', deletable: true, ins: flowIn, outs: () => [{ name: 'yes', label: 'Yes', kind: 'flow' }, { name: 'no', label: 'No', kind: 'flow' }], body: text },
      choice: { label: 'Choice', color: '#7a5af5', deletable: true, ins: flowIn, outs: (n) => (n.data?.options || []).map((o, i) => ({ name: `o${i}`, label: o || `option ${i + 1}`, kind: 'flow' })), body: text },
      check: { label: 'Check', color: '#d97706', deletable: true, ins: flowIn, outs: () => [{ name: 'yes', label: 'yes', kind: 'flow' }, { name: 'no', label: 'no', kind: 'flow' }],
        body: (n) => h('span', null, CHECKS[n.data?.what] ? `${CHECKS[n.data.what].label} ${[n.data.id, n.data.n].filter((x) => x !== undefined && x !== '').join(' × ')}` : 'tests nothing yet') },
      act: { label: 'Action', color: '#db2777', deletable: true, ins: flowIn, outs: () => [{ name: 'next', label: 'then', kind: 'flow' }],
        body: (n) => { const a = ACTS[n.data?.what]; if (!a) return h('span', null, 'does nothing yet'); const v = [a.id && n.data.id, a.n && n.data.n, a.portal && n.data.portal].filter((x) => x !== undefined && x !== '' && x !== null && x !== false).join(' '); return h('span', null, v ? `${a.label}: ${v}` : a.label); } },
      end: { label: 'End', color: '#6b7280', deletable: true, ins: flowIn, body: () => h('span', { class: 'muted' }, 'the talk ends') },
    };
    const fresh = { say: { text: '' }, ask: { text: '' }, choice: { text: '', options: ['', ''] }, check: { what: 'level', n: 10 }, act: { what: 'item', id: 0, n: 1 }, end: {} };
    const node = (id) => g.nodes.find((n) => n.id === id);
    const nid = () => { let i = g.nodes.length + 1; while (node(`n${i}`)) i++; return `n${i}`; };
    return {
      types, kept: true,
      build: () => ({ nodes: g.nodes.map((n) => ({ ...n, title: '' })), wires: g.wires }),
      addable: [['say', 'Say a line'], ['ask', 'Ask yes or no'], ['choice', 'Give a choice'], ['check', 'Check something'], ['act', 'Do something'], ['end', 'End the talk']].map(([type, label]) => ({ type, label })),
      move(id, x, y) { const n = node(id); if (n) { n.x = x; n.y = y; } },
      connect(from, to) { g.wires = g.wires.filter((w) => !(w.from[0] === from[0] && w.from[1] === from[1])); g.wires.push({ from, to }); return true; },
      disconnect(w) { g.wires = g.wires.filter((x) => x !== w && !(x.from[0] === w.from[0] && x.from[1] === w.from[1] && x.to[0] === w.to[0])); return true; },
      remove(id) { g.nodes = g.nodes.filter((n) => n.id !== id); g.wires = g.wires.filter((w) => w.from[0] !== id && w.to[0] !== id); return true; },
      add(type, x, y) { const id = nid(); g.nodes.push({ id, type, x, y, data: structuredClone(fresh[type] || {}) }); return id; },
      inspect(id) {
        const n = id && node(id);
        if (!n || n.type === 'start') {
          const made = compileDialogue(g, rec.id);
          const start = g.nodes.find((x) => x.type === 'start'), begun = start && g.wires.some((w) => w.from[0] === start.id);
          const firstLine = start && !begun ? h('button', { type: 'button', class: 'primary', onclick: () => {
            const id2 = nid();
            g.nodes.push({ id: id2, type: 'say', x: (start.x ?? 0) + 300, y: start.y ?? 0, data: { text: 'Hello! What can I do for you?' } });
            g.wires.push({ from: [start.id, 'next'], to: [id2, 'in'] });
            picked = id2; touch(); showBoard(); board?.select(id2, false); side();
          } }, 'Start it with a line') : null;
          return [h('h3', null, 'Dialogue'), h('p', { class: 'muted' }, 'What happens when a player talks to it: add boxes from Add (or a right click on the board) and wire each way out to what comes next. A line with nothing after it ends the talk with OK.'), firstLine,
            made.problems.length ? h('ul', { class: 'problems' }, made.problems.map((p) => h('li', { class: 'bad' }, p))) : h('p', null, 'Nothing wrong found.'),
            h('button', { type: 'button', onclick: () => dialog('Its script', () => h('pre', { class: 'script' }, made.script || 'Nothing yet: wire something to the start.'), { wide: true }) }, 'Show the script'),
            h('p', { class: 'muted' }, 'Publishing writes it into the customs folder as the NPC’s script (customs/scripts/npc), which Voyage-Server runs in place of a script of its own for it.')];
        }
        const d = n.data ??= {};
        const say = (label) => h('label', { class: 'word' }, label, h('textarea', { rows: 4, value: d.text || '', oninput: (e) => { d.text = e.target.value; touch(); } }),
          h('span', { class: 'muted' }, '#b blue #k black, #r red, #e bold, #n plain; #t2000000# an item’s name, #i2000000# its picture.'));
        if (n.type === 'say') return [h('h3', null, 'Say a line'), say('What it says')];
        if (n.type === 'ask') return [h('h3', null, 'Ask yes or no'), say('What it asks')];
        if (n.type === 'end') return [h('h3', null, 'End the talk'), h('p', { class: 'muted' }, 'The window closes.')];
        if (n.type === 'choice') {
          d.options ??= [];
          return [h('h3', null, 'Give a choice'), say('What it says above the choices'), h('div', { class: 'fields' }, d.options.map((o, i) => h('label', { class: 'field' }, h('span', null, `option ${i + 1}`),
            h('input', { type: 'text', value: o, oninput: (e) => { d.options[i] = e.target.value; touch(); } }),
            h('button', { type: 'button', class: 'quiet', 'aria-label': `Take option ${i + 1} off`, onclick: () => {
              d.options.splice(i, 1);
              g.wires = g.wires.filter((w) => !(w.from[0] === n.id && w.from[1] === `o${i}`)).map((w) => { const m = w.from[0] === n.id && /^o(\d+)$/.exec(w.from[1]); return m && Number(m[1]) > i ? { ...w, from: [n.id, `o${Number(m[1]) - 1}`] } : w; });
              touch(); showBoard(); side();
            } }, '×'))),
          h('button', { type: 'button', onclick: () => { d.options.push(''); touch(); showBoard(); side(); } }, 'Add an option'))];
        }
        const KIND = n.type === 'check' ? CHECKS : ACTS, k = KIND[d.what] || {};
        const pickWhat = { item: 'item', canHold: 'item', questStarted: 'quest', questDone: 'quest', startQuest: 'quest', completeQuest: 'quest', warp: 'map' }[d.what];
        return [h('h3', null, n.type === 'check' ? 'Check something' : 'Do something'),
          h('label', { class: 'field' }, h('span', null, n.type === 'check' ? 'tests' : 'does'), h('select', { onchange: (e) => { d.what = e.target.value; touch(); side(); } },
            Object.entries(KIND).map(([key, v]) => h('option', { value: key, selected: key === d.what }, v.label)))),
          k.id ? pickRow(k.id, d, 'id', pickWhat || 'item') : null,
          k.n ? h('label', { class: 'field' }, h('span', null, k.n), h('input', { type: 'number', value: d.n ?? 0, onchange: (e) => { d.n = Number(e.target.value) || 0; touch(); } })) : null,
          k.portal ? h('label', { class: 'field' }, h('span', null, 'portal'), h('input', { type: 'text', value: d.portal || '', placeholder: 'sp (optional)', onchange: (e) => { d.portal = e.target.value.trim(); touch(); } })) : null,
          n.type === 'check' ? h('p', { class: 'muted' }, 'Wire its yes and its no to what comes next in each case.') : null];
      },
    };
  }

  /** A quest as a flow: from the NPC that gives it to what finishing it gives, with what it needs and gives wired in. */
  function questSpec() {
    const q = rec.tree;
    for (const part of ['QuestInfo', 'Check', 'Act', 'Say']) if (!isObj(q[part])) q[part] = {};
    for (const part of ['Check', 'Act', 'Say']) for (const end of ['0', '1']) if (!isObj(q[part][end])) q[part][end] = {};
    rec.layout.loose = Array.isArray(rec.layout.loose) ? rec.layout.loose : [];
    const loose = rec.layout.loose;
    const FLOW = [['quest', 'Quest'], ['startNpc', 'Given by'], ['startNeeds', 'To start'], ['startSay', 'Start lines'], ['startGives', 'Starting gives'], ['endNpc', 'Handed in to'], ['endNeeds', 'To finish'], ['endSay', 'End lines'], ['endGives', 'Finishing gives']];
    /** Where each kind of piece is kept, in which part and end. */
    const LISTS = { needItem: [['Check', '0', 'item', 'startNeeds'], ['Check', '1', 'item', 'endNeeds']], needMob: [['Check', '1', 'mob', 'endNeeds']], needQuest: [['Check', '0', 'quest', 'startNeeds']], giveItem: [['Act', '0', 'item', 'startGives'], ['Act', '1', 'item', 'endGives']] };
    const PIECE = { needItem: ['Item to bring', 'item', '#d97706'], needMob: ['Monster to hunt', 'mob', '#dc2626'], needQuest: ['Quest needed', 'quest', '#7a5af5'], giveItem: ['Item given', 'item', '#16a34a'] };
    const PORT = { needItem: 'items', needMob: 'mobs', needQuest: 'quests', giveItem: 'items' };
    const pieceName = (type, d) => { const what = PIECE[type][1], name = names.get(`${what}:${d.id}`); if (d.id && !names.has(`${what}:${d.id}`)) lookupName(what, d.id); return `${d.id || '?'}${name ? ` ${name}` : ''}${d.count !== undefined ? ` × ${d.count}` : ''}${type === 'needQuest' ? ` (${['not started', 'under way', 'done'][d.state] ?? 'done'})` : ''}`; };
    const asked = new Set();
    function lookupName(what, id) {
      const key = `${what}:${id}`;
      if (asked.has(key)) return;
      asked.add(key);
      const search = what === 'mob' ? api(`/names/mob?q=${id}`) : what === 'quest' ? api(`/c/quest?q=${id}`) : Promise.all(['item', 'equip'].map((k) => api(`/c/${k}?q=${id}`))).then((r) => r.flat());
      search.then((rows) => { names.set(key, rows.find((r) => r.id === Number(id))?.name || ''); soon(); }, () => {});
    }
    const summary = (o, skip) => { const s = Object.entries(o).filter(([k, v]) => !skip.includes(k) && typeof v !== 'object' && !k.startsWith('_')).slice(0, 4); return s.length ? h('div', { class: 'nb-facts' }, s.map(([k, v]) => h('span', null, `${k} ${v}`))) : null; };
    const types = {
      quest: { label: 'Quest', color: '#2a78d6', outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => h('span', null, q.QuestInfo.name || '(no name)') },
      startNpc: { label: 'Given by', color: '#0891b2', ins: [{ name: 'in', accepts: ['flowQ'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => h('span', null, `NPC ${q.Check[0].npc || '?'}`) },
      startNeeds: { label: 'To start', color: '#d97706', ins: [{ name: 'in', accepts: ['flowQ'] }, { name: 'items', label: 'items', accepts: ['needItem'] }, { name: 'quests', label: 'quests', accepts: ['needQuest'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => summary(q.Check[0], ['npc']) || h('span', { class: 'muted' }, 'anyone') },
      startSay: { label: 'Start lines', color: '#2563eb', ins: [{ name: 'in', accepts: ['flowQ'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => h('span', { class: 'nb-text' }, String(q.Say[0][numKeys(q.Say[0])[0]] || '').slice(0, 90) || '(nothing)') },
      startGives: { label: 'Starting gives', color: '#16a34a', ins: [{ name: 'in', accepts: ['flowQ'] }, { name: 'items', label: 'items', accepts: ['giveItem'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => summary(q.Act[0], ['item']) || h('span', { class: 'muted' }, 'nothing') },
      endNpc: { label: 'Handed in to', color: '#0891b2', ins: [{ name: 'in', accepts: ['flowQ'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => h('span', null, `NPC ${q.Check[1].npc || '?'}`) },
      endNeeds: { label: 'To finish', color: '#d97706', ins: [{ name: 'in', accepts: ['flowQ'] }, { name: 'items', label: 'items', accepts: ['needItem'] }, { name: 'mobs', label: 'monsters', accepts: ['needMob'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => summary(q.Check[1], ['npc']) || h('span', { class: 'muted' }, 'nothing') },
      endSay: { label: 'End lines', color: '#2563eb', ins: [{ name: 'in', accepts: ['flowQ'] }], outs: () => [{ name: 'next', label: '', kind: 'flowQ' }], body: () => h('span', { class: 'nb-text' }, String(q.Say[1][numKeys(q.Say[1])[0]] || '').slice(0, 90) || '(nothing)') },
      endGives: { label: 'Finishing gives', color: '#16a34a', ins: [{ name: 'in', accepts: ['flowQ'] }, { name: 'items', label: 'items', accepts: ['giveItem'] }], body: () => summary(q.Act[1], ['item']) || h('span', { class: 'muted' }, 'nothing') },
    };
    for (const [type, [label, , color]] of Object.entries(PIECE)) types[type] = { label, color, deletable: true, outs: () => [{ name: 'to', label: 'wire in', kind: type }], body: (n) => h('span', null, pieceName(type, n.data)) };
    const attached = () => {
      const out = [];
      for (const [type, places] of Object.entries(LISTS)) for (const [part, end, key, parent] of places) {
        const listNode = q[part][end][key];
        if (!isObj(listNode)) continue;
        for (const k of numKeys(listNode)) if (isObj(listNode[k])) out.push({ id: `${type}:${part}:${end}:${key}:${k}`, type, data: listNode[k], parent, place: [part, end, key, k] });
      }
      return out;
    };
    const build = () => {
      const nodes = FLOW.map(([id]) => ({ id, type: id })), wires = [];
      for (let i = 0; i < FLOW.length - 1; i++) wires.push({ from: [FLOW[i][0], 'next'], to: [FLOW[i + 1][0], 'in'], fixed: true });
      for (const a of attached()) { nodes.push({ id: a.id, type: a.type, data: a.data }); wires.push({ from: [a.id, 'to'], to: [a.parent, PORT[a.type]] }); }
      for (const l of loose) nodes.push({ id: l.id, type: l.type, data: l.data });
      return { nodes, wires };
    };
    const find2 = (id) => attached().find((a) => a.id === id) || null;
    const detach = (a) => { delete q[a.place[0]][a.place[1]][a.place[2]][a.place[3]]; };
    const attach = (type, data, parent) => {
      const place = LISTS[type].find((p) => p[3] === parent);
      if (!place) return false;
      const holder = q[place[0]][place[1]], listNode = isObj(holder[place[2]]) ? holder[place[2]] : (holder[place[2]] = {});
      listNode[nextKey(listNode)] = data;
      return true;
    };
    const freshPiece = { needItem: { id: 0, count: 1 }, needMob: { id: 0, count: 1 }, needQuest: { id: 0, state: 2 }, giveItem: { id: 0, count: 1 } };
    /** Where a quest's nodes go before they are moved: its start on one row, its end on the next, each step's pieces by it. */
    const ROW = { quest: [0, 0], startNpc: [280, 0], startNeeds: [560, 0], startSay: [840, 0], startGives: [1120, 0], endNpc: [280, 330], endNeeds: [560, 330], endSay: [840, 330], endGives: [1120, 330] };
    function defaults(g) {
      const out = { ...ROW }, per = new Map();
      for (const n of g.nodes) {
        if (ROW[n.id]) continue;
        const a = find2(n.id), parent = a?.parent, i = per.get(parent) || 0;
        per.set(parent, i + 1);
        if (!parent) { out[n.id] = [0, 170 + i * 120]; continue; }
        const [px, py] = ROW[parent];
        out[n.id] = py === 0 ? [px, -150 - i * 120] : [px, py + 190 + i * 120];
      }
      return out;
    }
    return {
      types, build, defaults,
      addable: Object.entries(PIECE).map(([type, [label]]) => ({ type, label })),
      connect(from, to) {
        const a = find2(from[0]), l = loose.find((x) => x.id === from[0]), type = a ? a.type : l?.type, data = a ? a.data : l?.data;
        if (!data || !LISTS[type]) return false;
        if (a) detach(a); else loose.splice(loose.indexOf(l), 1);
        return attach(type, data, to[0]);
      },
      disconnect(w) { const a = find2(w.from[0]); if (!a) return false; detach(a); loose.push({ id: `loose:${Date.now().toString(36)}`, type: a.type, data: a.data }); return true; },
      remove(id) { const a = find2(id); if (a) detach(a); else { const i = loose.findIndex((x) => x.id === id); if (i >= 0) loose.splice(i, 1); } return true; },
      add(type) { const id = `loose:${Date.now().toString(36)}`; loose.push({ id, type, data: structuredClone(freshPiece[type]) }); return id; },
      inspect(id) {
        const lines = (say) => [numKeys(say).map((k) => h('label', { class: 'word' }, `Line ${Number(k) + 1}`, h('textarea', { rows: 3, value: typeof say[k] === 'string' ? say[k] : '', oninput: (e) => { say[k] = e.target.value; touch(); } }),
          h('button', { type: 'button', class: 'quiet danger', onclick: () => { delete say[k]; touch(); side(); } }, 'Take this line off'))),
        h('button', { type: 'button', onclick: () => { say[nextKey(say)] = ''; touch(); side(); } }, 'Add a line'),
        h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'The rest of it (yes, no, stop...)')), tree(say, 1, numKeys(say)))];
        const info = q.QuestInfo, text = (key, label) => h('label', { class: 'word' }, label, h('textarea', { rows: 3, value: typeof info[key] === 'string' ? info[key] : '', oninput: (e) => { info[key] = e.target.value; touch(); } }));
        switch (id) {
          case null: case undefined: case 'quest': return [h('h3', null, 'The quest'), h('label', { class: 'word' }, 'Name', h('input', { type: 'text', value: typeof info.name === 'string' ? info.name : '', oninput: (e) => { info.name = e.target.value; touch(); drawHead(); } })),
            text('0', 'In the quest window before it is started'), text('1', 'While it is under way'), text('2', 'Once it is done'),
            h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Everything the game keeps about it (QuestInfo)')), tree(info, 1)),
            h('p', { class: 'muted' }, 'Add items to bring, monsters to hunt, quests needed and items given from Add, and wire each into the step it belongs to.')];
          case 'startNpc': return [h('h3', null, 'Given by'), pickRow('NPC', q.Check[0], 'npc', 'npc'), h('p', { class: 'muted' }, 'An NPC of your own works too. Anything more than its lines is a script on the game server (scripts/quest/<its number>.js).')];
          case 'endNpc': return [h('h3', null, 'Handed in to'), pickRow('NPC', q.Check[1], 'npc', 'npc')];
          case 'startNeeds': return [h('h3', null, 'Who can start it'), numRows(q.Check[0], [['lvmin', 'Lowest level'], ['lvmax', 'Highest level']]), h('p', { class: 'muted' }, 'Leave a box empty for no limit. Items and quests needed are wired in from Add.'),
            h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Everything else the game keeps (Check 0): jobs, dates...')), tree(q.Check[0], 0, ['npc', 'item', 'quest', 'lvmin', 'lvmax']))];
          case 'endNeeds': return [h('h3', null, 'To finish it'), h('p', { class: 'muted' }, 'Items to bring and monsters to hunt are wired in from Add.'), numRows(q.Check[1], [['endmeso', 'Mesos to hand over']]),
            h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Everything else the game keeps (Check 1)')), tree(q.Check[1], 0, ['npc', 'item', 'mob', 'endmeso']))];
          case 'startSay': return [h('h3', null, 'What is said at the start (Say 0)'), ...lines(q.Say[0])];
          case 'endSay': return [h('h3', null, 'What is said at the end (Say 1)'), ...lines(q.Say[1])];
          case 'startGives': return [h('h3', null, 'What starting it gives'), numRows(q.Act[0], GIVES), h('p', { class: 'muted' }, 'Items are wired in from Add (a count below zero takes the item away).'),
            h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Everything else the game keeps (Act 0)')), tree(q.Act[0], 0, ['item', ...GIVES.map((g) => g[0])]))];
          case 'endGives': return [h('h3', null, 'What finishing it gives'), numRows(q.Act[1], [...GIVES, ['nextQuest', 'The quest that follows (its number)']]), h('p', { class: 'muted' }, 'Items are wired in from Add (a count below zero takes the item away).'),
            h('details', { class: 'group' }, h('summary', null, h('span', { class: 'group-name' }, 'Everything else the game keeps (Act 1)')), tree(q.Act[1], 0, ['item', 'nextQuest', ...GIVES.map((g) => g[0])]))];
          default: {
            const a = find2(id), l = loose.find((x) => x.id === id), d = a?.data || l?.data, type = a ? a.type : l?.type;
            if (!d || !PIECE[type]) return [];
            const [label, what] = PIECE[type];
            return [h('h3', null, label), pickRow(what === 'mob' ? 'Monster' : what === 'quest' ? 'Quest' : 'Item', d, 'id', what),
              type !== 'needQuest' ? h('label', { class: 'field' }, h('span', null, 'count'), h('input', { type: 'number', value: d.count ?? 1, onchange: (e) => { d.count = Number(e.target.value) || 0; touch(); } })) : null,
              type === 'needQuest' ? h('label', { class: 'field' }, h('span', null, 'it is'), h('select', { onchange: (e) => { d.state = Number(e.target.value); touch(); } }, [[0, 'not started'], [1, 'under way'], [2, 'done']].map(([v, t2]) => h('option', { value: v, selected: Number(d.state ?? 2) === v }, t2)))) : null,
              l ? h('p', { class: 'muted' }, 'Not wired in: it counts for nothing until it is wired into a step.') : h('p', { class: 'muted' }, 'Cut its wire to set it aside, or wire it into another step.')];
          }
        }
      },
    };
  }

  // ---------------------------------------------------------------- the board and the side, shown
  /** Where the current board's nodes sit, kept with the draft. */
  const kept = () => { const key = rec.kind === 'npc' ? view : 'nodes'; return (rec.layout[key] = isObj(rec.layout[key]) ? rec.layout[key] : {}); };
  /** What the boards of a class and of a skill (classes.js) need of this tab. */
  const forMade = () => ({ names, pickRow, gameSounds: () => gameSounds, redraw: () => { picked = null; board = null; draw(); }, rec, edits, touch, side, showBoard, save, flush, reloadMade, thumbs, picSrc, paintDialog, wordsPanel, animateButton, preview, made: () => mine, flat, gameTop: () => gameTop, jobSkills: () => jobSkills, skillName: (id) => jobSkills?.find((x) => x.id === id)?.name || `Skill ${id}`, dropEdit: (n) => { if (n) edits.delete(n); },
    pickPicture: () => picturesWindow(picsOf(rec.kind), { pick: true }),   // (where one was last picked: the folder of its own holds what was made for it)
    things: () => petThings, statFields: () => fields(rec.tree.info, MORE.equip), animateOn: (p) => showOn(p, 'studio'), tryOn: (p) => showOn(p, 'try'), petNow, copyWear: () => { if (leave()) makeWear({ id: rec.id, name: rec.words?.name || '' }); }, showing: (r) => rec === r && !!board, changed: () => changed, tryIt: () => { view = 'try'; picked = null; board = null; draw(); }, changeNumber, sortInto, copyIt: () => { if (leave()) copyPet({ id: rec.id, name: rec.words?.name || '' }); }, poseFrames, pictureRow, ownFrames,
    mobSkillUsers: () => skillUsers, retype, giveTo, copySkill: () => { if (leave()) copySkill({ id: rec.id, name: isOwnSkill(rec.id) ? rec.words?.name || '' : '' }); },
    openHere: async (k, id) => { await open(k, id); if (rec?.kind === k && rec.id === id) { toKind(k, id); lookup(find.value); } }, select: (id) => { picked = id; board?.select(id, false); side(); } });
  function makeSpec() {
    if (rec.kind === 'quest') return questSpec();
    if (rec.kind === 'npc') return view === 'dialogue' ? dialogueSpec() : npcLookSpec();
    if (rec.kind === 'mob') return mobSpec();
    if (rec.kind === 'reactor') return reactorSpec(forMade());
    if (rec.kind === 'pet') return petSpec(forMade());
    if (wear()) return wearSpec(forMade());
    if (rec.kind === 'job') return jobSpec(forMade());
    if (rec.kind === 'skill') return skillSpec(forMade());
    if (rec.kind === 'gjob') return gameJobSpec(forMade());
    if (rec.kind === 'gskill') return gameSkillSpec(forMade());
    if (rec.kind === 'mobskill') return mobSkillSpec(forMade());
    return thingSpec();
  }
  /** What the board shows now, laid out (from where nodes were put, or in columns). */
  function showBoard() {
    if (!board) return;
    spec = makeSpec();
    const g = spec.build();
    if (spec.kept) for (const n of g.nodes) { n.x = n.x ?? 0; n.y = n.y ?? 0; }
    else arrange(g, { ...(spec.defaults ? spec.defaults(g) : {}), ...kept() });
    board.show(g);
  }
  let sideOf = null;
  function side() {
    const out = [].concat(spec ? spec.inspect(picked) ?? [] : []), type = picked && board?.typeOf(picked);
    if (type && spec.types[type]?.deletable) out.push(h('button', { type: 'button', class: 'quiet danger remove-node', title: 'Or press Delete', onclick: () => { if (spec.remove(picked)) { picked = null; touch(); showBoard(); side(); } } }, 'Remove it'));
    const top = inspect.scrollTop;
    fill(inspect, out);
    if (sideOf === picked) inspect.scrollTop = top;
    sideOf = picked;
  }
  /** A wire picked on the board: what it joins, and a button to cut it. */
  function wirePanel(w) {
    const name = (id) => String(id).replace(/^[a-z]+:/, '');
    fill(inspect, h('h3', null, 'A wire'), h('p', null, `From ${name(w.from[0])} (${w.from[1]}) into ${name(w.to[0])}.`),
      w.fixed ? h('p', { class: 'muted' }, 'This one is part of how it is made, so it stays.')
        : [h('button', { type: 'button', class: 'danger', onclick: () => { if (spec.disconnect(w)) { board.unpickWire(); touch(); showBoard(); side(); } } }, 'Cut it'), h('p', { class: 'muted' }, 'Or press Delete. Wire it again by dragging from a dot on the right of a box to one on the left of another.')]);
  }
  const posePicked = () => (picked?.startsWith('pose:') ? picked.slice(5) : null);
  function newBoard() {
    spec = makeSpec();
    board = nodeBoard({
      types: spec.types, addable: spec.addable || [],
      onSelect: (id) => { picked = id; side(); if (preview && rec) preview.show(shownRec(), posePicked()); },
      onWire: (w) => { picked = null; wirePanel(w); },
      onMove: (id, x, y) => { if (spec.move) spec.move(id, x, y); else kept()[id] = [x, y]; touch(); },
      onConnect: (w) => { if (spec.connect(w.from, w.to)) { touch(); showBoard(); side(); } },
      onDisconnect: (w) => { if (spec.disconnect(w)) { touch(); showBoard(); side(); } },
      onDelete: (id) => { if (spec.remove(id)) { if (picked === id) picked = null; touch(); showBoard(); side(); } },
      onAdd: async (type, x, y) => {
        const id = await spec.add(type, x, y);
        if (!id) return;
        if (!spec.kept) kept()[id] = [x, y];
        picked = id; touch(); showBoard(); board.select(id, false); side();
      },
    });
  }

  function draw() { drawIt(); drawHead(); }
  function drawIt() {
    anim?.stop(); anim = null;
    const about = kinds.find((k) => k[0] === kind && k[2]);
    if (!rec) { board = null; fill(editor, h('div', { class: 'thing-empty' }, h('div', { class: 'welcome' }, h('h2', null, about ? about[1] : kinds.filter((k) => !k[2] && k[1]).map((k) => k[1]).join(' and ')), h('p', null, about ? about[2] : blurb), HOW(own)))); return; }
    if (wear() && view !== 'look') {
      if (!wearersOf(rec.tree).length) view = 'look';
      else if (!onPet || onPet.id !== petNow()) { fill(editor, h('p', { class: 'empty' }, 'Reading the pet...')); showOn(petNow(), view); return; }
      else {
        const p = onPet, acts = Object.fromEntries(petPoses(p.tree).map((x) => [x, Object.fromEntries(numbered(p.tree[x]).map((f) => [f, wornAt(rec.tree, p.id, x, f)]).filter(([, n]) => n))]));
        const pr = { ...p.rec, pet: { lines: {}, like: 0, ...p.rec.pet, clothes: { ...p.rec.pet?.clothes, [rec.id]: acts } } };
        board = null; anim = view === 'studio' ? wearAnim() : tryPet({ rec: pr, picSrc: p.src, wears: rec.id, wearSrc: picSrc, around: petPicker(), things: { equips: [{ id: rec.id, name: rec.words?.name, pets: [], own: true }, ...petThings.equips.filter((e) => e.id !== rec.id)] } });
        fill(editor, anim.el); return;
      }
    }
    if (view === 'mount') { board = null; anim = mountEditor(forMade()); fill(editor, anim.el); return; }
    if (view === 'effect') { board = null; anim = effectEditor(forMade()); fill(editor, anim.el); return; }
    if (view === 'throwable') { board = null; anim = throwableEditor(forMade()); fill(editor, anim.el); return; }
    if (view === 'chair') { board = null; anim = chairEditor(forMade()); fill(editor, anim.el); return; }
    if (view === 'studio') { board = null; anim = makeAnim(); fill(editor, anim.el); return; }
    if (view === 'try' && rec.kind === 'reactor') { board = null; anim = tryReactor(forMade()); fill(editor, anim.el); return; }
    if (view === 'try') { board = null; anim = tryPet({ rec, picSrc, things: petThings }); fill(editor, anim.el); return; }
    if (!board) newBoard();
    fill(editor, h('div', { class: 'thing-board' }, board.el), inspect);
    showBoard();
    side();
    if (preview) preview.show(shownRec(), posePicked());
  }

  fill(host, h('div', { class: 'things' },
    h('aside', { class: 'thing-side' }, h('div', { class: 'side-buttons' }, h('button', { type: 'button', onclick: newOne }, 'New...')), pickKind || h('span', { hidden: true }), h('div', { class: 'thing-find' }, whose.el, find, typePick), list),
    h('div', { class: 'thing-main' }, head, editor)));
  draw();
  /** A record another tab asked to open (see openOnTab), when it is of a kind this tab works on. */
  const take = () => {
    const asked = askedToOpen(tab === 'jobs' ? ['job', 'gjob', 'quest'] : kinds.map((k) => k[0]), tab);
    if (!asked) return;
    const { kind: k, id } = asked;
    toKind(k, id);
    open(k, id);
  };
  window.addEventListener('voyage-open', take);
  window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && rec && host.isConnected && !host.closest('[hidden]')) { e.preventDefault(); save(); } });
  window.addEventListener('voyage-saved', async (e) => {
    const { kind: k, id } = e.detail;
    if (rec?.kind !== k || rec.id !== id) { if (host.isConnected && !host.closest('[hidden]')) lookup(find.value); return; }
    if (changed) { toast(`${NAMES[k]} ${id} was changed and saved elsewhere. Save yours and that change is lost; throw yours away to get it.`, true); return; }
    try { show(await api(`/c/${k}/${id}`)); draw(); lookup(find.value); } catch (err) { toast(err.message, true); }
  });
  take();
  return { unsaved: () => changed, files: () => rec && { name: `${called()} ${rec.id}`, files: rec.state?.pack ? filesOfRecord(rec).map((f) => (f.what === 'Pictures' ? { ...f, game: f.game?.replace(/^voyage-assets\/(?:customs\/)?/, 'Voyage-Editor/data/packs/files/') } : f.game?.startsWith('voyage-assets/') ? { ...f, from: 'Imported', game: f.game.replace(/^voyage-assets\/(?:customs\/)?/, 'Voyage-Editor/data/packs/files/') } : f)) : filesOfRecord(rec) }, show() { lookup(find.value); take(); if (rec?.kind === 'npc' && board) { loadNpcQuests(); loadNpcSalon(); } if (own && rec && board) reloadMade().then(() => { if (rec && board) { showBoard(); side(); } }); } };
}
