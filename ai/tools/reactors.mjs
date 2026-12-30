/** Reactors (what is hit, stepped into, or has a skill used or an item dropped on it), and the sounds of them and of monsters. */
import { sendFile } from '../../src/editor/api.js';
import { NOTHING, WAYS, actWords, areaOf, movesOf, openLinks, reactorLooks, setMoves, setTouch, statesOf } from '../../src/editor/reactordata.js';
import { isSound, isSoundName, soundsFor, soundsOfCopy } from '../../src/editor/sounddata.js';
import { str, int, num, bool, one, arr, obj, ref, api, wrong, idOf, itemOf, open, save, called, nameOf, numberFor, slug, RESTART } from '../kit.mjs';
import { SOURCE, bytesOf, make, sizeTo } from '../pics.mjs';
import { ANIMATION, animation, kept, mp3Length } from './art.mjs';
import { poseFrames, sheet } from '../draw.mjs';
import { publish, problemsOf } from './general.mjs';
import { placeReactor } from './maps.mjs';

const WAY_NAMES = { hit: 'hit', hit_from_left: 'right', hit_from_right: 'left', air_hit_from_left: 'airRight', air_hit_from_right: 'airLeft', skill: 'skill', step_in: 'enter', step_out: 'leave', item: 'item', time: 'time' };
const SOUND = { type: 'string', description: 'A sound: "Mob/100100/Die", "Reactor/2000/0/Hit" or "Skill/1001004/Use" (the game’s), "BgmCustom/<name>" (brought in before), "https://..." (an MP3 to bring in), or "" for silence' };
export const SOUNDS = (what) => ({ type: 'object', additionalProperties: SOUND, description: what });
const MOVE = obj({
  by: one(Object.keys(WAY_NAMES), 'What does it'), to: int('The state it goes to', { minimum: 0 }), item: ref('by item: which'), count: int('by item: exactly how many are dropped together (1)', { minimum: 1 }), skills: arr(int(), 'by skill: any of these, by number'),
  after_ms: int('by time: after how long', { minimum: 1 }), area: arr(num(), 'by item or skill: where, from its point: [left, top, right, bottom], as [-60, -80, 60, 20]. About its picture when left out', { minItems: 4, maxItems: 4 }),
}, ['by', 'to']);
const STATE = obj({ look: ANIMATION, repeat: bool('Its animation goes over and over'), hit: ANIMATION, moves_on: arr(MOVE, 'What moves it on; an empty list: nothing does, so it is an end') }, [], 'A state: look (what is seen in it; { picture } for a still one), hit (played once as it is left)');
const DROP = obj({ item: ref('Which item'), mesos: arr(int(), 'Or mesos, [least, most]', { minItems: 2, maxItems: 2 }), chance: num('How often, in percent (100)', { minimum: 0.0001, maximum: 100 }), min: int(undefined, { minimum: 1 }), max: int(undefined, { minimum: 1 }), quest: int('Only for those on this quest') });
const TO = one(['player', 'map'], 'Who: whoever set it off (when left out), or everybody on the map');
const ACT = obj({ monster: ref('Monsters come out'), count: int('How many of them (1)', { minimum: 1, maximum: 50 }), npc: ref('Or: this NPC appears'), message: str('Or: this is said'), music: str('Or: the map’s music changes to this ("Bgm00/GoPicnic", "BgmCustom/mine")'), sound: { ...SOUND, description: `Or: a sound everybody on the map hears. ${SOUND.description}` }, warp: ref('Or: players are sent to this map'), portal: str('warp: arriving at this portal'), to: TO }, [], 'One thing it does: one of monster, npc, message, music, sound, warp');

/** Brings an MP3 in when a sound is an address; else checks it is there. */
async function soundOf(v, name) {
  if (v === '') return '';
  if (/^https?:|^up_/.test(v)) {
    const b = await bytesOf(/^up_/.test(v) ? { upload: v } : { url: v }, 40 * 1024 * 1024), ms = mp3Length(b), n = slug(name, 40);
    if (!ms) wrong(`${v} is not an MP3.`);
    await sendFile(`/music/${n}?ms=${ms}`, new Blob([b]), 'audio/mpeg');
    return `BgmCustom/${n}`;
  }
  const s = v.replace(/^(Mob)\/(\d{1,7})\//, (all, k, id) => `${k}/${id.padStart(7, '0')}/`).replace(/^(Skill)\/(\d{1,6})\//, (all, k, id) => `${k}/${id.padStart(7, '0')}/`);
  if (!isSound(s)) wrong(`“${v}” is not a sound. ${SOUND.description}.`);
  await api(`/sound?of=${encodeURIComponent(s)}`).catch((e) => wrong(e.message));
  return s;
}
const MOB_WORDS = { hit: 'Damage', dying: 'Die', appearing: 'Regen' };
/** The game's name of a sound, from it or from words: hit, dying, appearing, attack1, skill1, attack1_on_player; for a reactor a state. */
function soundName(kind, s) {
  if (kind === 'reactor') { const n = String(s).replace(/^state[ _]?/i, ''); return isSoundName(kind, n) ? n : wrong(`A reactor’s sounds are by the state a hit moves on: "0", "1"...; not ${s}.`); }
  const w = String(s).toLowerCase(), m = /^(attack|skill)(\d+)(_on_player)?$/.exec(w), last = m?.[1] === 'skill' ? 17 : 9;
  const n = MOB_WORDS[w] || (m ? `${m[3] ? 'CharDam' : m[1] === 'skill' ? 'Skill' : 'Attack'}${Number(m[2]) >= last ? 'F' : m[2]}` : s);
  return isSoundName(kind, n) ? n : wrong(`A monster’s sounds are hit, dying, appearing, attack1 to attack9, skill1 to skill17, and attack1_on_player, attack2_on_player and attack9_on_player; not ${s}.`);
}
/** Puts sounds on a record (null takes one of yours away: the game's again). */
export async function putSounds(rec, sounds, like = null, some = true) {
  const out = { ...rec.sounds };
  if (like !== null) { const o = await open(rec.kind, like); Object.assign(out, soundsOfCopy(rec.kind, o, await api(`/sounds/${rec.kind}/${like}`)) || (some ? wrong(`${like} has no sounds.`) : {})); }
  for (const [k, v] of Object.entries(sounds || {})) { const n = soundName(rec.kind, k); if (v === 'game') delete out[n]; else out[n] = await soundOf(v, `${rec.kind}_${rec.id}_${n}`); }
  rec.sounds = Object.keys(out).length ? out : null;
}
/** What it sounds like, in lines. */
export async function soundLines(rec) {
  const game = await api(`/sounds/${rec.kind}/${rec.id}`), own = rec.sounds || {}, link = rec.kind === 'reactor' && rec.tree.info?.link ? (await open('reactor', Number(rec.tree.info.link)).catch(() => null))?.tree : null;
  return soundsFor(rec.kind, link || rec.tree, [...Object.keys(game), ...Object.keys(own)]).map(({ name, label }) => `${label} (${name}): ${name in own ? own[name] || 'silent' : game[name] ? `${game[name]}, the game’s own` : 'none'}`);
}
/** A reactor in words: its states, what moves each on, what it does. */
export async function reactorLines(rec) {
  const link = Number(rec.tree.info?.link) || 0, t = link ? (await open('reactor', link)).tree : rec.tree, d = rec.does, out = [link ? `Its states are those of reactor ${link}:` : null];
  for (const s of statesOf(t)) {
    const m = movesOf(t[s]).map(({ way, node: n }) => `${way ? WAYS[way].does : `type ${n.type}`}${way === 'item' ? ` (item ${n[0]}, exactly ${n[1] ?? 1})` : way === 'skill' ? ` (${Object.entries(n.activeSkillID || {}).filter(([k]) => /^\d+$/.test(k)).map(([, v]) => v).join(', ')})` : way === 'time' ? ` (${t[s].event.timeOut} ms)` : ''} -> state ${n.state}`);
    out.push(`State ${s}: ${m.length ? m.join('; ') : 'nothing moves it on (an end)'}.`);
  }
  if (Number(rec.tree.quest)) out.push(`Only those on quest ${rec.tree.quest} can hit it.`);
  out.push(!d ? (rec.state?.assets ? 'What it does is the game server’s own.' : 'It does nothing.') : `When it breaks: ${[...d.drops.map((x) => `drops ${x.item ? `item ${x.item}` : 'mesos'} ${x.min}-${x.max} at ${x.chance / 10000}%${x.quest ? ` (quest ${x.quest})` : ''}`), ...d.acts.map((x) => actWords(x))].join('; ') || 'nothing yet'}. It comes back ${d.back ? `${d.back} s later` : 'at once'} where a map doesn’t say.`);
  return out.filter(Boolean);
}

export default [
  {
    name: 'make_reactor', title: 'Make a reactor', idempotent: false,
    description: 'Makes a reactor, or changes one (give its id): a box, plant, rock, lever or altar on a map that is hit, stepped into, or has a skill used or an item dropped on it, and then does something. One picture is enough: it breaks after some hits. Or start from one of the game’s (like), or say each state. When a player brings it to its end it gives drops and does the rest. Changing one of the game’s replaces it everywhere it stands: make a copy with like instead, unless the person wants that.',
    input: obj({
      id: int('The reactor to change. Left out: a new one', { minimum: 1, maximum: 9999999 }), name: str('What it is called (only the person sees it)'), like: ref('A reactor it starts as a copy of: 2000 is a wooden box'), picture: SOURCE, height: int('How tall picture is made, in pixels: a box is about 50', { minimum: 4, maximum: 1000 }), hits: int('With picture: how many hits break it (3)', { minimum: 1, maximum: 50 }),
      states: { type: 'object', additionalProperties: STATE, description: 'Its states by number, from 0 without a gap: { "0": { "look": { "picture": {...} }, "hit": {...}, "moves_on": [{ "by": "item", "item": "Red Potion", "to": 1 }] }, "1": { "moves_on": [] } }. What isn’t given of a state stays' },
      quest_only: int('Only those on this quest can hit it (0: everybody)', { minimum: 0, maximum: 32767 }), drops: arr(DROP, 'All it drops when it breaks'), does: arr(ACT, 'All else it does when it breaks', { maxItems: 30 }), comes_back: int('After how many seconds one put on a map from now on comes back (30)', { minimum: 0, maximum: 86400 }),
      sounds: SOUNDS('What a hit sounds like, by the state it is in: { "0": "Reactor/2000/0/Hit" }'), place: obj({ map: ref('Which map'), x: num(), y: num('On the ground when left out'), respawn: int('Seconds before this one comes back', { minimum: 0 }) }, ['map', 'x'], 'Put one on a map too'), publish: bool('Put it in the game too'),
    }),
    async run(x, a) {
      let rec = x.id === undefined ? null : await open('reactor', x.id).catch(() => null);
      const fresh = !rec;
      if (fresh && !x.name) wrong('Give it a name.');
      if (fresh && !x.like && !x.picture && !x.states) wrong('Give it a look: like, picture or states.');
      const name = x.name || nameOf('reactor', rec) || `Reactor ${x.id}`, folder = slug(name, 30).replace(/_/g, ' '), pre = slug(name, 22);
      if (fresh) rec = { id: x.id ?? await numberFor('reactor'), kind: 'reactor', tree: { info: {} }, words: { name }, does: NOTHING(), sounds: null };
      const t = () => rec.tree;
      if (x.like) {
        const n = await idOf('reactor', x.like, a), from = await open('reactor', n), src = from.tree.info?.link ? (await open('reactor', Number(from.tree.info.link))).tree : from.tree;
        rec.tree = structuredClone(openLinks(src)); rec.tree.info = { ...from.tree.info }; delete rec.tree.info.link; delete rec.tree.action; if (from.tree.quest) rec.tree.quest = from.tree.quest;
        if (from.does) rec.does = structuredClone(from.does); else if (from.state?.assets) a.note(`What reactor ${n} does in the game is the game server’s own, and doesn’t come along: read_game_server shows it (its script and drops), and drops and does say it here.`);
        await putSounds(rec, null, Object.keys(await api(`/sounds/reactor/${n}`)).length || from.sounds ? n : null);
      } else if (x.picture) {
        let c = await make(x.picture, { kind: 'reactor', answer: a });
        if (x.height) c = sizeTo(c, (c.width * x.height) / c.height, x.height);
        const at = [Math.round(c.width / 2), c.height], still = await kept([{ canvas: c, origin: at, delay: 120 }], 'reactor', pre, folder), n = x.hits || 3, side = (d) => ({ ...still[0], origin: [at[0] + d, at[1]], delay: 80 });
        const { info, quest } = rec.tree; rec.tree = { info: { ...info }, ...(quest ? { quest } : {}) }; delete rec.tree.info.link;
        for (let i = 0; i < n; i++) t()[i] = { 0: { ...still[0] }, hit: { 0: side(-3), 1: side(3), 2: side(0) }, event: { 0: { type: 0, state: i + 1 } } };
        t()[n] = {};
        rec.sounds = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, `Reactor/2000/${i === n - 1 ? 3 : 0}/Hit`]));
      }
      if (x.states) {
        if (t().info?.link) wrong(`It uses the states of reactor ${t().info.link}. Give it like: ${t().info.link} for its own first.`);
        for (const k of Object.keys(x.states)) if (!/^\d{1,2}$/.test(k)) wrong(`States are numbers from 0; not ${k}.`); else t()[k] ??= {};
        for (const [k, s] of Object.entries(x.states)) {
          const n = t()[k], put = async (to, an, what) => { for (const q of Object.keys(to)) if (/^\d+$/.test(q)) delete to[q]; Object.assign(to, await kept(await animation(an, 'feet', 'reactor', a), 'reactor', `${pre}_${k}${what}`, folder)); };
          if (s.look) await put(n, s.look, ''); if (s.hit) await put((n.hit ??= {}), s.hit, '_hit');
          if (s.repeat !== undefined) { if (s.repeat) n.repeat = 1; else delete n.repeat; }
        }
        // (once every state has its picture: how near an item has to be follows from it)
        for (const [k, s] of Object.entries(x.states)) if (s.moves_on) {
          const list = [];
          for (const m of s.moves_on) {
            const way = WAY_NAMES[m.by], n = { type: WAYS[way].type, state: m.to };
            if (!t()[m.to]) wrong(`State ${k} goes to state ${m.to}, which it hasn’t: give it in states too.`);
            if (WAYS[way].area) Object.assign(n, m.area ? { lt: m.area.slice(0, 2).map(Math.round), rb: m.area.slice(2).map(Math.round) } : areaOf(t(), k));
            if (way === 'item') { n[0] = (await itemOf(m.item ?? wrong(`State ${k}: by item needs item.`), a)).id; n[1] = m.count || 1; }
            if (way === 'skill') n.activeSkillID = Object.fromEntries((m.skills?.length ? m.skills : wrong(`State ${k}: by skill needs skills.`)).map((v, i) => [i, v]));
            list.push(n);
          }
          const time = s.moves_on.find((m) => m.by === 'time');
          setMoves(t()[k], list);
          if (time) t()[k].event.timeOut = time.after_ms || wrong(`State ${k}: by time needs after_ms.`);
        }
      }
      setTouch(t());
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.quest_only !== undefined) { if (x.quest_only) t().quest = x.quest_only; else delete t().quest; }
      if (x.drops || x.does || x.comes_back !== undefined) {
        const game = !rec.does && rec.state?.assets;
        if (game && !x.drops && !x.does) wrong('It is one of the game’s, and does what the game server has for it: comes_back goes with drops or does, which take the place of that. On a map, respawn says when one comes back.');
        if (game) a.note('It is one of the game’s: this takes the place of everything the game server does for it. If a quest or a party quest needs it, that may stop working.');
        rec.does = rec.does ? structuredClone(rec.does) : NOTHING();
        if (x.comes_back !== undefined) rec.does.back = x.comes_back;
        if (x.drops) {
          rec.does.drops = [];
          for (const d of x.drops) {
            const chance = Math.round((d.chance ?? 100) * 10000), quest = d.quest || 0;
            if (d.mesos) rec.does.drops.push({ item: 0, chance, min: Math.max(1, Math.min(...d.mesos)), max: Math.max(1, ...d.mesos), quest });
            else rec.does.drops.push({ item: (await itemOf(d.item ?? wrong('A drop is an item, or mesos.'), a)).id, chance, min: d.min || 1, max: Math.max(d.min || 1, d.max || 1), quest });
          }
        }
        if (x.does) {
          rec.does.acts = [];
          for (const [i, d] of x.does.entries()) {
            const has = ['monster', 'npc', 'message', 'music', 'sound', 'warp'].filter((k) => d[k] !== undefined);
            if (has.length !== 1) wrong(`does[${i}] is one of monster, npc, message, music, sound and warp${has.length ? `; this has ${has.join(' and ')}: make them two` : ''}.`);
            const to = d.to || 'player';
            rec.does.acts.push(d.monster !== undefined ? { what: 'monsters', id: await idOf('mob', d.monster, a), count: d.count || 1 } : d.npc !== undefined ? { what: 'npc', id: await idOf('npc', d.npc, a) } : d.message !== undefined ? { what: 'message', text: d.message, to }
              : d.music !== undefined ? { what: 'music', bgm: d.music } : d.sound !== undefined ? { what: 'sound', sound: await soundOf(d.sound, `reactor_${rec.id}_${i}`) } : { what: 'warp', map: await idOf('map', d.warp, a), portal: d.portal || '', to });
          }
        }
      }
      if (x.sounds) await putSounds(rec, x.sounds);
      await save(rec);
      const say = called('reactor', rec.id, nameOf('reactor', rec));
      a.did(`${fresh ? 'made' : 'changed'} ${say}`).line(`${fresh ? 'Made' : 'Changed'} ${say}, a draft.`, ...await reactorLines(rec));
      if (x.place) a.line(await placeReactor(rec.id, x.place, a, rec.does?.back ?? 0));
      const list = [];
      for (const l of reactorLooks(rec.tree).slice(0, 12)) { const f = await poseFrames('reactor', rec.tree, l.path).catch(() => null); if (f?.list[0]) list.push({ canvas: f.list[Math.min(1, f.list.length - 1)].canvas, label: `${l.path} (${f.list.length})` }); }
      if (list.length) a.show(sheet(list, { cell: 120 }), 'How it looks, a frame of each state:');
      for (const b of await problemsOf('reactor', rec)) a.note(b);
      if (x.publish) { const p = await publish('reactor', rec.id, a); if (x.place && a.may.publish) p.push(...await publish('map', await idOf('map', x.place.map), a)); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
  {
    name: 'set_sounds', title: 'Set the sounds of a monster or a reactor', idempotent: true,
    description: 'What a monster sounds like (hit, dying, appearing, attack1..., skill1..., attack1_on_player: an attack landing on a player), or what hitting a reactor does in each state. Each can be one of the game’s, an MP3 brought in, or silence. Without sounds and like, it tells what there is now.',
    input: obj({ kind: one(['mob', 'reactor']), id: str('Its number, or its name'), like: ref('All the sounds of this other one'), sounds: SOUNDS('{ "dying": "Mob/100100/Die", "hit": "https://.../ouch.mp3", "attack1": "" }; for a reactor by state { "0": ... }. "game" gives the game’s own back'), publish: bool('Put it in the game too') }, ['kind', 'id']),
    async run(x, a) {
      const n = await idOf(x.kind, x.id, a), rec = await open(x.kind, n), say = called(x.kind, n, nameOf(x.kind, rec));
      if (!x.sounds && x.like === undefined) { a.line(`What ${say} sounds like:`, ...await soundLines(rec)); return; }
      await putSounds(rec, x.sounds, x.like === undefined ? null : await idOf(x.kind, x.like, a));
      await save(rec);
      a.did(`changed what ${say} sounds like`).line(`Changed what ${say} sounds like, a draft:`, ...await soundLines(rec), 'You can’t hear them: the person can, on its board (Sounds).');
      if (x.publish) { const p = await publish(x.kind, n, a); if (p.length) a.line(`Published: ${p.join(', ')}. ${RESTART}`); }
    },
  },
];
