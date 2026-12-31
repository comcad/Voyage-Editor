/**
 * What a record names besides itself: the NPCs on a map, the items a monster drops, the quest before a quest, the
 * pictures of yours anything is drawn with... Exporting follows these to take everything along (pack.js); importing
 * uses them to say what is missing, to take that out, and to point at a thing where it is here.
 *
 * refs(kind, rec) lists them: { key ("npc:9999100"), kind, id, set(id) (names another one in its place), and either
 * fix (what taking it out would be, in words) with remove() (does it), or soft (it is only spoken of: never missing) }.
 * Beside the editor's kinds there are: picture ("maps/Palm"), bgm ("BgmCustom/Theme"; the sounds you brought in too), and the art sets obj,
 * tile and back. After remove(), list them again before set(): a numbered list closes up (tidy()).
 */
import { PET_OWN } from './pets.js';
import { MOUNT_OWN, drawnOn, isSaddle, putOnMount, riddenWith, takeOffMount } from './mounts.js';
import { isPetEquip, petsFor, sameAsPet, takeOff, wearersOf } from './petwear.js';
import { classOf, isMadeJob, madeSkillOf } from './made.js';
import { isMakeable, itemKind } from './shop.js';
export { itemKind };
import { LOGIN } from './uilook.js';
import { kindOfStyle, styleOf } from './player.js';
import { isOwnPage, pageId, pageName, rowsOf } from './worldmaps.js';
import { OWN_LEVELS, alsoOf, calledBy, isSkillId, setAlso, setCalled, skillId } from './mobskills.js';
export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const DIR_OF = { map: 'maps', worldmap: 'maps', npc: 'npcs', equip: 'equips', item: 'items', pet: 'pets', mob: 'mobs', reactor: 'reactors', mobskill: 'mobskills', job: 'jobs', skill: 'skills', ui: 'ui', login: 'ui', hair: 'hairs', face: 'faces', skin: 'skins' };
const LAYERS = ['0', '1', '2', '3', '4', '5', '6', '7'], NOWHERE = 999999999;
const PIC = /^_custom\/(maps|npcs|equips|items|pets|mobs|mobskills|reactors|jobs|skills|ui|hairs|faces|skins)\/([A-Za-z0-9][A-Za-z0-9_-]{0,39})\.png$/;
/** An id written the way it was: a string padded as it was, or a number. */
const sameForm = (was, id) => (typeof was === 'string' ? String(id).padStart(was.length, '0') : id);
const numOf = (v) => ((typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^\d{1,10}$/.test(v)) ? Number(v) : null);
const entries = (o) => (isObj(o) ? Object.entries(o).filter(([k]) => !k.startsWith('_')) : []);

/** Every picture in a tree: [{ node, parent, key }]. */
export function canvases(tree) {
  const out = [];
  const walk = (o) => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') { if (typeof v._canvas === 'string') out.push({ node: v, parent: o, key: k }); walk(v); } };
  if (isObj(tree)) walk(tree);
  return out;
}

/** The codes in what is said that name something: #t2000000#, #p1012100#... and #a301501# (a quest and one of its monsters), #q41008001# (a skill). */
const CODES = /#([tzivcopmyuRaqs])( *)(\d{1,10})(:?)#/g;
const CODE_KIND = { o: 'mob', p: 'npc', m: 'map', y: 'quest', u: 'quest', R: 'quest', a: 'quest' };
const codeOf = (c, digits) => { const id = Number(c === 'a' ? digits.slice(0, -1) : digits); return { kind: CODE_KIND[c] || itemKind(id), id }; };
/** Every text of a record, each put through fn (which gives it back, changed or not). */
function texts(kind, rec, fn) {
  const walk = (o) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') { if (v.includes('#')) o[k] = fn(v); } else if (v && typeof v === 'object') walk(v); } };
  if (kind === 'quest' && isObj(rec.tree)) walk(rec.tree);
  if (kind === 'npc' && isObj(rec.dialogue)) for (const n of rec.dialogue.nodes || []) if (isObj(n?.data)) walk(n.data);
}

/** Takes a box out of a dialogue: what led to it leads to what came after it (after a check: its "no"). */
function cutNode(dialogue, node) {
  const id = String(node.id), out = node.type === 'check' ? 'no' : 'next';
  const after = dialogue.wires.find((w) => String(w.from?.[0]) === id && w.from?.[1] === out)?.to;
  dialogue.nodes = dialogue.nodes.filter((n) => n !== node);
  dialogue.wires = dialogue.wires.filter((w) => String(w.from?.[0]) !== id)
    .flatMap((w) => (String(w.to?.[0]) !== id ? [w] : after && String(after[0]) !== id ? [{ ...w, to: after }] : []));
}

export function refs(kind, rec) {
  if (kind === 'locale') return [];   // (words: what its codes name is what the original names)
  const out = [], tree = isObj(rec.tree) ? rec.tree : {}, holes = new Set();
  const add = (k, id, set, fix, remove) => { if (id !== null && id !== undefined && id !== '') out.push({ key: `${k}:${id}`, kind: k, id, set, fix, remove }); };
  /** A value `key` of `o` that is a number of kind `k` (or of whichever of items and equips it is). */
  const val = (o, key, k, fix, remove = () => { delete o[key]; }) => {
    const id = isObj(o) ? numOf(o[key]) : null;
    if (id === null || id === 0) return;
    add(k === 'item' ? itemKind(id) : k, id, (n) => { o[key] = sameForm(o[key], n); }, fix, remove);
  };
  /** A numbered list: of numbers, or of things with one at `at`. Taking one out closes the list up. */
  const listOf = (list, at, k, fix) => {
    for (const [key, v] of entries(list)) {
      const gone = () => { delete list[key]; holes.add(list); };
      if (at === null) val(list, key, k, fix, gone); else if (isObj(v)) val(v, at, k, fix, gone);
    }
  };
  const info = isObj(tree.info) ? tree.info : {};
  /** A job's number that is one of a class of yours: it names the class. */
  const madeJob = (list, key, fix, remove = () => { delete list[key]; holes.add(list); }) => {
    const v = isObj(list) ? numOf(list[key]) : null;
    if (v !== null && isMadeJob(v)) add('job', classOf(v), (n) => { list[key] = sameForm(list[key], n + (v - classOf(v))); }, fix, remove);
  };
  /** A skill's number in a job's book, when it is one of yours: it names the skill, and the class whose book it is. */
  const madeSkill = (o, key, fix, remove = () => { delete o[key]; }) => {
    const v = isObj(o) ? numOf(o[key]) : null, s = v === null ? null : madeSkillOf(v);
    if (!s) return;
    if (isMadeJob(s.job)) add('job', classOf(s.job), (n) => { o[key] = sameForm(o[key], Number(o[key]) + (n - classOf(s.job)) * 10000); }, fix, remove);
    add('skill', s.skill, (n) => { o[key] = sameForm(o[key], Number(o[key]) + n - s.skill); }, fix, remove);
  };
  const skillsIn = (list, at, fix) => { for (const [key, v] of entries(list)) { const gone = () => { delete list[key]; holes.add(list); }; if (at === null) madeSkill(list, key, fix, gone); else if (isObj(v)) madeSkill(v, at, fix, gone); } };

  /** A monster's skill, by what it does (`type`) and its level: only one of yours can be missing. */
  const mobSkill = (o, type, fix, remove) => {
    const id = isObj(o) ? skillId(numOf(o[type]) || 0, numOf(o.level) || 0) : 0;
    if (!isSkillId(id)) return;
    const set = (n) => { o[type] = sameForm(o[type], Math.floor(n / 1000)); o.level = sameForm(o.level, n % 1000); };
    if (id % 1000 >= OWN_LEVELS[0]) add('mobskill', id, set, fix, remove); else out.push({ key: `mobskill:${id}`, kind: 'mobskill', id, soft: true, set });
  };

  if (kind === 'map') {
    for (const [key, l] of entries(tree.life)) if (isObj(l) && (l.type === 'n' || l.type === 'm')) val(l, 'id', l.type === 'n' ? 'npc' : 'mob', 'Delete it from the map', () => { delete tree.life[key]; });
    for (const [key, r] of entries(tree.reactor)) if (isObj(r)) val(r, 'id', 'reactor', 'Delete it from the map', () => { delete tree.reactor[key]; });
    for (const [key, p] of entries(tree.portal)) if (isObj(p) && numOf(p.tm) !== NOWHERE) val(p, 'tm', 'map', 'Delete the portals that lead to it', () => { delete tree.portal[key]; });
    if (numOf(info.returnMap) !== NOWHERE) val(info, 'returnMap', 'map', 'Return to this map itself instead', () => { info.returnMap = rec.id; });
    if (numOf(info.forcedReturn) !== NOWHERE) val(info, 'forcedReturn', 'map', 'Send nobody there', () => { info.forcedReturn = NOWHERE; });
    val(info, 'link', 'map', null, null);
    val(info, 'protectItem', 'item', 'Take it off the map’s settings');
    if (isObj(info.timeMob)) val(info.timeMob, 'id', 'mob', 'Take it off the map’s settings', () => { delete info.timeMob; });
    listOf(info.allowedItem, null, 'item', 'Take it off the map’s settings');
    const event = 'Take it off the map’s settings';
    for (const [, u] of entries(tree.user)) if (isObj(u)) {
      for (const [k] of entries(u.look)) val(u.look, k, 'item', event);
      listOf(u.noitem, null, 'item', event); val(u.cond, 'itemId', 'item', event); madeJob(u.cond, 'job', event, () => { delete u.cond.job; });
    }
    for (const [, side] of entries(tree.coconut?.avatar)) for (const [, a] of entries(side)) if (isObj(a)) for (const [k] of entries(a)) val(a, k, 'item', event);
    for (const [, z] of entries(tree.BuffZone)) val(z, 'ItemID', 'item', event);
    for (const [, w] of entries(tree.weather)) val(w, 'item', 'item', event);
    listOf(tree.monsterCarnival?.mob, 'id', 'mob', event);
    for (const k of ['rewardMapWin', 'rewardMapLose']) val(tree.monsterCarnival, k, 'map', event);
    for (const k of ['rewardMapWinWolf', 'rewardMapWinSheep', 'rewardMapLoseWolf', 'rewardMapLoseSheep']) val(tree.battleField, k, 'map', event);
    skillsIn(tree.noSkill?.skill, null, event);
    for (const e of entries(tree.mobMassacre?.countEffect)) val(e[1], 'buff', 'item', 'Take it off the map’s settings');
    if (typeof info.bgm === 'string' && info.bgm.includes('/')) add('bgm', info.bgm, (v) => { info.bgm = v; }, 'Leave the map without music', () => { info.bgm = ''; });
    for (const l of LAYERS) {
      const layer = tree[l];
      if (!isObj(layer)) continue;
      for (const [key, o] of entries(layer.obj)) {
        if (!isObj(o) || typeof o.oS !== 'string') continue;
        const gone = () => { delete layer.obj[key]; };
        if (o.oS === 'custom' && o.l0 === 'pictures') add('picture', `maps/${o.l1}`, (v) => { o.l1 = v.slice(5); }, 'Delete it from the map', gone);
        else add('obj', o.oS, (v) => { o.oS = v; }, 'Delete its objects from the map', gone);
        for (const q of entries(o.quest)) { const id = numOf(q[0]); if (id) add('quest', id, (n) => { const v = o.quest[q[0]]; delete o.quest[q[0]]; o.quest[n] = v; }, 'Take it off the map’s objects', () => { delete o.quest[q[0]]; }); }
      }
      if (layer.info?.tS === 'custom') {
        for (const [key, t] of entries(layer.tile)) if (isObj(t)) add('picture', `maps/${t.u}`, (v) => { t.u = v.slice(5); }, 'Delete it from the map', () => { delete layer.tile[key]; });
      } else if (typeof layer.info?.tS === 'string' && entries(layer.tile).length) add('tile', layer.info.tS, (v) => { layer.info.tS = v; }, 'Delete its tiles from the map', () => { layer.tile = {}; delete layer.info.tS; });
    }
    for (const [key, b] of entries(tree.back)) {
      if (!isObj(b) || typeof b.bS !== 'string' || !b.bS) continue;
      const gone = () => { delete tree.back[key]; };
      if (b.bS === 'custom') add('picture', `maps/${b._pic ?? `background ${b.no}`}`, (v) => { b._pic = v.slice(5); }, 'Delete it from the map', gone);
      else add('back', b.bS, (v) => { b.bS = v; }, 'Delete its backgrounds from the map', gone);
    }
  }
  if (kind === 'mob') {
    val(info, 'link', 'mob', null, null);
    listOf(info.revive, null, 'mob', 'Don’t turn into it');
    for (const [key, s] of entries(info.skill)) mobSkill(s, 'skill', 'Take it off the monster', () => { delete info.skill[key]; holes.add(info.skill); });
    for (const [pose, p] of Object.entries(tree)) if (/^attack/.test(pose) && isObj(p?.info)) mobSkill(p.info, 'disease', 'Have its attack do nothing more', () => { delete p.info.disease; delete p.info.level; });
    val(info, 'buff', 'item', 'Give no effect when it dies');
    listOf(info.loseItem, 'id', 'item', 'Take it off the monster');
    listOf(info.damagedBySelectedMob, null, 'mob', 'Take it off the monster'); skillsIn(info.damagedBySelectedSkill, null, 'Take it off the monster');
    val(info, 'mbookID', 'mob', 'Take it off the monster'); val(info, 'weapon', 'item', 'Take it off the monster');
    for (const [, s] of entries(info.speak)) for (const [, c] of entries(s?.con)) for (const [k, q] of entries(c?.quest)) val(q, 'questID', 'quest', 'Say it whatever the quest', () => { delete c.quest[k]; holes.add(c.quest); });
    for (const [, b] of entries(info.ban?.banMap)) val(b, 'field', 'map', 'Send nobody there', () => { delete info.ban; });
    for (const d of rec.drops || []) {
      val(d, 'item', 'item', 'Take it out of its drops', () => { rec.drops = rec.drops.filter((x) => x !== d); });
      val(d, 'quest', 'quest', 'Take what drops for it out of its drops', () => { rec.drops = rec.drops.filter((x) => x !== d); });
    }
  }
  if (kind === 'mobskill') {
    // (the monsters it calls are numbered among its other settings)
    for (const n of new Set(calledBy(tree))) add('mob', n, (to) => setCalled(tree, calledBy(tree).map((x) => (x === n ? to : x))), 'Don’t call it', () => setCalled(tree, calledBy(tree).filter((x) => x !== n)));
    for (const [, a] of entries(tree.also)) mobSkill(a, 'skill', 'Don’t do it as well', () => setAlso(tree, alsoOf(tree).filter((x) => x !== a)));
  }
  if (kind === 'worldmap') {
    for (const [key, s] of rowsOf(tree.MapList)) for (const [i] of entries(s.mapNo)) val(s.mapNo, i, 'map', 'Take it off the dot', () => { delete s.mapNo[i]; s.mapNo = Object.fromEntries(Object.values(s.mapNo).map((v, n) => [n, v])); });
    const page = (o, key, fix, remove) => { const id = pageId(o?.[key]); if (id !== null && isOwnPage(id)) add('worldmap', id, (n) => { o[key] = pageName(n); }, fix, remove); };
    page(info, 'parentMap', 'Go back to the world', () => { info.parentMap = pageName(1); });
    for (const [key, l] of rowsOf(tree.MapLink)) page(l.link, 'linkMap', 'Take the area away', () => { delete tree.MapLink[key]; });
  }
  if (kind === 'reactor') {
    val(info, 'link', 'reactor', null, null); val(tree, 'quest', 'quest', 'Let everybody hit it');
    for (const [s, state] of entries(tree)) if (/^\d+$/.test(s)) for (const [e, n] of entries(state?.event)) if (/^\d+$/.test(e) && isObj(n)) {
      if (Number(n.type) === 100) val(n, '0', 'item', 'Don’t have it wait for that', () => { delete state.event[e]; const l = entries(state.event).filter(([k]) => /^\d+$/.test(k)); for (const [k] of l) delete state.event[k]; l.forEach(([, v], i) => { state.event[i] = v; }); });
      skillsIn(n.activeSkillID, null, 'Don’t have it wait for that skill');
    }
    const does = isObj(rec.does) ? rec.does : {}, out2 = 'Take it out of what it does', cut = (key, x) => () => { does[key] = does[key].filter((y) => y !== x); };
    for (const d of Array.isArray(does.drops) ? does.drops : []) { val(d, 'item', 'item', 'Take it out of its drops', cut('drops', d)); val(d, 'quest', 'quest', 'Take what drops for it out of its drops', cut('drops', d)); }
    for (const a of Array.isArray(does.acts) ? does.acts : []) {
      if (a.what === 'monsters') val(a, 'id', 'mob', out2, cut('acts', a)); if (a.what === 'npc') val(a, 'id', 'npc', out2, cut('acts', a)); if (a.what === 'warp') val(a, 'map', 'map', out2, cut('acts', a));
      for (const at of ['bgm', 'sound']) if (String(a[at] || '').startsWith('BgmCustom/')) add('bgm', a[at], (v) => { a[at] = v; }, out2, cut('acts', a));
    }
  }
  if (isObj(rec.sounds)) for (const [name, s] of Object.entries(rec.sounds)) if (String(s).startsWith('BgmCustom/')) add('bgm', s, (v) => { rec.sounds[name] = v; }, 'Leave it with the game’s sound', () => { delete rec.sounds[name]; });
  if (kind === 'npc') {
    val(info, 'link', 'npc', null, null);
    for (const side of ['sells', 'buys']) for (const e of rec.shop?.[side] || []) val(e, 'item', 'item', 'Take it out of its shop', () => { rec.shop[side] = rec.shop[side].filter((x) => x !== e); });
    const of = { item: 'item', canHold: 'item', warp: 'map', questStarted: 'quest', questDone: 'quest', startQuest: 'quest', completeQuest: 'quest' };
    for (const n of rec.dialogue?.nodes || []) if (of[n?.data?.what] && (n.type === 'check' || n.type === 'act')) val(n.data, 'id', of[n.data.what], 'Take the box that uses it out of its dialogue', () => cutNode(rec.dialogue, n));
    for (const n of rec.dialogue?.nodes || []) if (n?.type === 'check' && n.data?.what === 'job') madeJob(n.data, 'n', 'Take the box that uses it out of its dialogue', () => cutNode(rec.dialogue, n));
  }
  if (kind === 'item') {
    const spec = isObj(tree.spec) ? tree.spec : {}, off = 'Take it off the item';
    listOf(tree.mob, 'id', 'mob', 'Don’t summon it');
    listOf(tree.reward, 'item', 'item', 'Take it out of what is in it');
    listOf(tree.req, null, 'item', off);
    for (const [key, c] of entries(info.consumeItem)) if (isObj(c)) val(c, '0', 'item', off, () => { delete info.consumeItem; }); else val(info.consumeItem, key, 'item', off, () => { delete info.consumeItem[key]; holes.add(info.consumeItem); });
    skillsIn(info.skill, null, 'Don’t teach it');
    listOf(spec.mob, null, 'mob', off);
    // (where it works, from one map's number to another's: neither has to be there)
    for (const [, c] of entries(spec.con)) if (isObj(c)) for (const k of ['sMap', 'eMap']) { const id = numOf(c[k]); if (id) out.push({ key: `map:${id}`, kind: 'map', id, soft: true, set: (v) => { c[k] = sameForm(c[k], v); } }); }
    val(info, 'mob', 'mob', off); val(info, 'npc', 'npc', off); val(info, 'create', 'item', off); val(info, 'stateChangeItem', 'item', off); val(info, 'questId', 'quest', off);
    if (isObj(info.replace)) val(info.replace, 'itemid', 'item', off, () => { delete info.replace; });
    if (numOf(spec.moveTo) !== NOWHERE) val(spec, 'moveTo', 'map', off);
    val(spec, 'npc', 'npc', off); val(spec, 'itemCode', 'item', off);
  }
  if (kind === 'pet') {
    const p = isObj(rec.pet) ? rec.pet : {};
    for (const equip of Object.keys(isObj(p.clothes) ? p.clothes : {})) add('equip', Number(equip), (n) => { p.clothes[n] = p.clothes[equip]; delete p.clothes[equip]; }, 'Take what it looks like in it off', () => { delete p.clothes[equip]; });
    if (Array.isArray(p.food)) for (const f of p.food) add('item', f, (n) => { p.food = p.food.map((x) => (x === f ? n : x)); }, 'Don’t have it eat that', () => { p.food = p.food.filter((x) => x !== f); });
    if (p.like) add('pet', p.like, (n) => { p.like = n; }, 'Don’t have it wear that pet’s clothes', () => { p.like = 0; });
    for (let i = 1; i < 10; i++) { const at = `evol${i}`; if (info[at] !== undefined) val(info, at, 'pet', 'Don’t have it turn into that', () => { delete info[at]; delete info[`evolProb${i}`]; }); }
  }
  // (a look: the classes whose Skills window has tabs of its own, and the jobs those are for)
  const skills = kind === 'ui' ? tree['UI/CustomUI.img']?.places?.SkillWin : null;
  if (isObj(skills?.jobs)) {
    const off = 'Take its tab out of the Skills window', to = (v, n) => n + (v - classOf(v));
    for (const last of Object.keys(skills.jobs)) {
      const rows = skills.jobs[last];
      for (const [k, r] of entries(rows)) madeJob(r, 'job', off, () => { delete rows[k]; holes.add(rows); });
      if (isMadeJob(Number(last))) add('job', classOf(Number(last)), (n) => { if (skills.jobs[last] === rows) delete skills.jobs[last]; skills.jobs[to(Number(last), n)] = rows; }, off, () => { delete skills.jobs[last]; });
    }
    for (const [k, i] of entries(skills.pictures)) if (Array.isArray(i?.jobs) && isMadeJob(i.jobs[0])) { const v = i.jobs[0]; add('job', classOf(v), (n) => { i.jobs = [to(v, n)]; }, off, () => { delete skills.pictures[k]; }); }
  }
  // (what its texts, bars and pictures show of the game: {item.4000000.count}, icon:skill.41008001; the look works without, showing nothing there)
  if (kind === 'ui') for (const [, place] of entries(tree['UI/CustomUI.img']?.places)) for (const [, i] of entries(place?.pictures)) for (const key of ['text', 'shows']) {
    if (typeof i?.[key] !== 'string') continue;
    const parts = i[key].split(key === 'text' ? /(?<=\{(?:item|skill|quest)\.)(\d+)/ : /(?<=^(?:icon:)?(?:item|skill|quest)\.)(\d+)/), first = out.length;
    for (let n = 1; n < parts.length; n += 2) {
      const what = /(\w+)\.$/.exec(parts[n - 1])[1], o = { get id() { return parts[n]; }, set id(v) { parts[n] = String(v); i[key] = parts.join(''); } };
      if (what === 'skill') madeSkill(o, 'id', null, null); else val(o, 'id', what, null, null);
    }
    for (const r of out.slice(first)) r.soft = true;
  }
  if (kind === 'equip') {
    const off = 'Take it off the equip';
    // (the classes of yours that can wear it: wearrule.js)
    for (const [i, c] of Object.entries(isObj(info.reqMade) ? info.reqMade : {})) add('job', Number(c), (n) => { info.reqMade[i] = n; }, 'Don’t have it name that class', () => { delete info.reqMade[i]; });
    if (isObj(info.replace)) val(info.replace, 'itemid', 'item', off, () => { delete info.replace; });
    for (const [, c] of entries(info.level?.case)) for (const [, l] of entries(c)) if (isObj(l)) skillsIn(l.Skill, 'id', off);
    skillsIn(info.epic?.Skill, 'id', off); skillsIn(info.epic?.ItemSkill, 'id', off);
    // what pets wear: the pets of yours it is drawn for (those that wear it as another does get that one's number too)
    if (isPetEquip(rec.id)) for (const pet of wearersOf(tree)) if (pet >= PET_OWN) add('pet', pet, (n) => {
      tree[n] = tree[pet]; delete tree[pet];
      if (Array.isArray(tree._order)) tree._order = tree._order.map((k) => (String(k) === String(pet) ? String(n) : k));
      for (const p of wearersOf(tree)) if (sameAsPet(tree, p) === pet) tree[p]._uol = String(n);
    }, 'Take it off that pet', () => takeOff(tree, pet));
    if (isPetEquip(rec.id)) for (const pet of petsFor(tree) || []) if (pet >= PET_OWN) add('pet', pet, (n) => { info.forPets[n] = 1; delete info.forPets[pet]; }, 'Leave that pet out of those that can use it', () => { delete info.forPets[pet]; });
  }
  // a saddle: the mounts of yours it is drawn on
  if (kind === 'equip' && isSaddle(rec.id)) for (const m of riddenWith(tree)) if (m >= MOUNT_OWN[0] && m <= MOUNT_OWN[1]) add('equip', m, (n) => { const acts = drawnOn(tree, m); takeOffMount(tree, m); putOnMount(tree, n, acts); }, 'Take it off that mount', () => takeOffMount(tree, m));
  if (kind === 'quest') {
    const off = 'Take it out of the quest';
    for (const step of ['0', '1']) {
      const c = tree.Check?.[step], a = tree.Act?.[step];
      for (const o of [c, a]) {
        if (!isObj(o)) continue;
        val(o, 'npc', 'npc', off);
        skillsIn(o.skill, 'id', off);
        for (const [, s] of entries(o.skill)) if (isObj(s?.job)) for (const [key] of entries(s.job)) madeJob(s.job, key, 'Don’t ask for that job');
        listOf(o.item, 'id', 'item', off); listOf(o.quest, 'id', 'quest', off); listOf(o.fieldEnter, null, 'map', off); listOf(o.pet, 'id', 'item', off);
      }
      if (isObj(c)) {
        listOf(c.mob, 'id', 'mob', off); listOf(c.mbcard, 'id', 'item', off);
        listOf(c.equipAllNeed, null, 'item', off); listOf(c.equipSelectNeed, null, 'item', off);
        val(c, 'buff', 'item', off); val(c, 'exceptbuff', 'item', off);
        const kept = numOf(c.infoNumber);   // (whose record it looks at: a number of its own, or a quest's)
        if (kept) out.push({ key: `quest:${kept}`, kind: 'quest', id: kept, soft: true, set: (v) => { c.infoNumber = sameForm(c.infoNumber, v); } });
      }
      if (isObj(a)) { for (const [key] of entries(a.job)) madeJob(a.job, key, 'Don’t ask for that job'); val(a, 'nextQuest', 'quest', off); val(a, 'buffItemID', 'item', off); listOf(a.map, null, 'map', off); }
    }
    val(tree.QuestInfo, 'viewMedalItem', 'item', off); madeSkill(tree.QuestInfo, 'selectedSkillID', off);
    for (const [, s] of entries(tree.Say)) val(s, 'npc', 'npc', off);
  }
  if (kind === 'quest') for (const step of ['0', '1']) for (const [key] of entries(tree.Check?.[step]?.job)) madeJob(tree.Check[step].job, key, 'Don’t ask for that job');
  if (kind === 'job') for (const [, j] of entries(tree.jobs)) if (isObj(j)) listOf(j.quests, null, 'quest', 'Take it out of the questline');
  if (kind === 'login' && String(tree[LOGIN]?.music || '').includes('/')) add('bgm', tree[LOGIN].music, (v) => { tree[LOGIN].music = v; }, 'Leave it with the game’s music', () => { delete tree[LOGIN].music; });
  // (a Cash Shop entry is nothing without its item; the game's packages are no items of the editor's)
  if (kind === 'cash') { if (isMakeable(numOf(tree.ItemId) || 0)) val(tree, 'ItemId', 'item', null); listOf(tree.Package, null, 'cash', 'Take it out of the package'); }
  // what a salon offers and a coupon gives: a style by its own number (its colours go with it), and what it is paid with
  const offered = (list) => { for (const [key, o] of entries(list)) if (isObj(o)) { const n = numOf(o.style), k = n === null ? null : kindOfStyle(n); if (k) add(k, styleOf(k, n).id, (to) => { o.style = to; }, 'Don’t offer it', () => { delete list[key]; holes.add(list); }); val(o, 'coupon', 'item', 'Ask for no coupon', () => { o.coupon = 0; }); } };
  // (a face can have pictures of its own for an expression of yours, by its item)
  if (kind === 'face') for (const [key] of entries(tree)) { const m = /^own(\d{7})$/.exec(key); if (m) out.push({ key: `item:${m[1]}`, kind: 'item', id: Number(m[1]), soft: true, set: (to) => { tree[`own${to}`] = tree[key]; delete tree[key]; for (const [, c] of entries(tree.own?.colours)) for (const [at] of entries(c?.pics)) if (at.startsWith(`${key}/`)) { c.pics[`own${to}${at.slice(key.length)}`] = c.pics[at]; delete c.pics[at]; } } }); }
  if (kind === 'salon') { add('npc', rec.id, () => {}, null); offered(tree.styles); }
  if (kind === 'item' && isObj(tree.own?.style)) { offered(tree.own.style.styles); listOf(tree.own.style.at, null, 'npc', 'Don’t let it be used there'); }
  if (kind === 'gjob') listOf(tree.quests, null, 'quest', 'Take it out of the questline');
  if (kind === 'skill' || kind === 'gskill') {
    for (const [key] of entries(info.jobs)) madeJob(info.jobs, key, 'Don’t give it to that class');
    for (const [key, n] of entries(info.needs)) if (isObj(n)) val(n, 'skill', 'skill', 'Don’t need it first', () => { delete info.needs[key]; holes.add(info.needs); });
    listOf(tree.own?.ammo, null, 'item', 'Don’t let the skill use it');
    for (const which of ['use', 'hit']) { const s = tree.own?.sound?.[which]; if (typeof s === 'string' && s.startsWith('BgmCustom/')) add('bgm', s, (v) => { tree.own.sound[which] = v; }, 'Leave it without that sound', () => { delete tree.own.sound[which]; }); }
  }
  // what it is drawn with that is yours, and (with a draft) the pictures turned ones were made from
  for (const { node, parent, key } of [...canvases(tree), ...(kind === 'pet' ? ['clothes', 'tag', 'balloon'].flatMap((k) => canvases(rec.pet?.[k])) : [])]) {
    const m = PIC.exec(node._canvas);
    if (m) add('picture', `${m[1]}/${m[2]}`, (v) => { node._canvas = `_custom/${v}.png`; }, 'Take it out of its looks', () => { delete parent[key]; holes.add(parent); });
  }
  if (isObj(rec.layout?.pics)) for (const p of Object.values(rec.layout.pics)) {
    const m = PIC.exec(isObj(p) ? p.from : '');
    if (m) out.push({ key: `picture:${m[1]}/${m[2]}`, kind: 'picture', id: `${m[1]}/${m[2]}`, soft: true, set: (v) => { p.from = `_custom/${v}.png`; } });
  }
  // what is only spoken of
  const spoken = (n) => { const s = madeSkillOf(n), soft = (k, id) => out.push({ key: `${k}:${id}`, kind: k, id, soft: true, set() {} }); if (s) { soft('skill', s.skill); if (isMadeJob(s.job)) soft('job', classOf(s.job)); } };
  texts(kind, rec, (s) => { for (const m of s.matchAll(CODES)) { if (m[1] === 'q' || m[1] === 's') { spoken(Number(m[3])); continue; } const { kind: k, id } = codeOf(m[1], m[3]); if (id) out.push({ key: `${k}:${id}`, kind: k, id, soft: true, set() {} }); } return s; });
  out.tidy = () => { for (const l of holes) closeUp(l); holes.clear(); };
  return out;
}
/** A numbered list with gaps, numbered again without (one that isn't all numbers is left as it is). */
function closeUp(list) {
  const keys = Object.keys(list).filter((k) => !k.startsWith('_'));
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) {
    const vals = keys.map(Number).sort((a, b) => a - b).map((k) => list[k]);
    for (const k of keys) delete list[k];
    vals.forEach((v, i) => { list[i] = v; });
  }
  if (Array.isArray(list._order)) list._order = list._order.filter((k) => k in list);
}

/** The number a skill of yours has in its job's book here, from the one it had (one of the game's keeps its own). */
export function skillNow(n, to) {
  const s = madeSkillOf(n);
  return s ? (isMadeJob(s.job) ? to('job', classOf(s.job)) + s.job - classOf(s.job) : s.job) * 10000 + s.at + to('skill', s.skill) : n;
}
/** Everything a record names put through to(kind, id), which gives what it is called now (or the same). */
export function renumber(kind, rec, to) {
  for (const r of refs(kind, rec)) { const n = to(r.kind, r.id); if (n !== r.id) r.set(n); }
  texts(kind, rec, (s) => s.replace(CODES, (all, c, gap, digits, colon) => {
    if (c === 'q' || c === 's') { const n = skillNow(Number(digits), to); return n === Number(digits) ? all : `#${c}${gap}${n}${colon}#`; }
    const { kind: k, id } = codeOf(c, digits), n = to(k, id);
    return n === id ? all : `#${c}${gap}${String(n).padStart(c === 'a' ? 0 : digits.length, '0')}${c === 'a' ? digits.slice(-1) : ''}${colon}#`;
  }));
  const pics = rec.layout?.pics;
  if (isObj(pics)) for (const name of Object.keys(pics)) { const was = `${DIR_OF[kind]}/${name}`, n = to('picture', was); if (n !== was) { pics[n.slice(n.indexOf('/') + 1)] = pics[name]; delete pics[name]; } }
}
