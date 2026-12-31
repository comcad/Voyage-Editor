/**
 * Everything of the game a look can show, by group, with what each is called and what it could be (the client's src/ui/kit/lookvalues.js
 * tells what it is at the moment), and the window to choose one in. A value goes into a text as {its.name}, a bar fills with
 * one (`shows`), and the picture of a thing is shows: 'icon:' and its name.
 */
import { h, dialog, fill, pickFromList } from './ui.js';
import { api } from './api.js';

const WORN = [['hat', 'Hat'], ['face', 'Face accessory'], ['eye', 'Eye accessory'], ['earrings', 'Earrings'], ['top', 'Top or overall'], ['bottom', 'Bottom'], ['shoes', 'Shoes'], ['gloves', 'Gloves'], ['cape', 'Cape'], ['shield', 'Shield'], ['weapon', 'Weapon'], ['ring1', 'Ring 1'], ['ring2', 'Ring 2'], ['ring3', 'Ring 3'], ['ring4', 'Ring 4'], ['pendant', 'Pendant'], ['belt', 'Belt'], ['medal', 'Medal'], ['mount', 'Mount'], ['saddle', 'Saddle'],
  ...['hat', 'face', 'eye', 'earrings', 'top', 'bottom', 'shoes', 'gloves', 'cape', 'shield', 'weapon', 'ring1', 'ring2', 'ring3', 'ring4'].map((k) => [`cash${k}`, `Cash ${k.replace(/(\d)/, ' $1')}`])];
const upTo = (n, name) => Array.from({ length: n }, (_, i) => [String(i + 1), `${name} ${i + 1}`]), TABS = [['equip', 'Equip'], ['use', 'Use'], ['setup', 'Set-up'], ['etc', 'Etc'], ['cash', 'Cash']];
const PERSON = [['name', 'Name', 'Friend'], ['level', 'Level', 98], ['job', 'Job', 'Hero'], ['channel', 'Channel', 1], ['where', 'Map they are on', 'Henesys'], ['online', 'Online or offline', 'Online']];
const EQUIP = [['name', 'Name', 'Maple Sword'], ['upgrades', 'Upgrades that worked', 7], ['slots', 'Upgrades left', 0], ...[['watk', 'Weapon attack', 95], ['matk', 'Magic attack', 0], ['wdef', 'Weapon defense', 30], ['mdef', 'Magic defense', 20], ['str', 'STR', 12], ['dex', 'DEX', 5], ['int', 'INT', 0], ['luk', 'LUK', 0], ['hp', 'HP', 100], ['mp', 'MP', 0], ['acc', 'Accuracy', 10], ['avoid', 'Avoidability', 5], ['speed', 'Speed', 5], ['jump', 'Jump', 2]].map(([k, n, s]) => [k, `${n} on it`, s]), ['need', 'Level it needs', 64], ['level', 'Item level', 1], ['owner', 'Who signed it', ''], ['about', 'What is said of it', 'A sword.']];
const QUEST = [['name', 'Name', 'Roger’s Apple'], ['state', 'How it stands', 'In progress'], ['needs', 'All that is left to do, a line for each', 'Green Mushroom 12 / 50\nMushroom Cap 8 / 30'], ['need1', 'First thing to do', 'Green Mushroom 12 / 50'], ['need2', 'Second thing to do', 'Mushroom Cap 8 / 30'], ['need3', 'Third thing to do', ''], ['done%', 'How far it is, in percent', 25]];

/** { name, head, which: [label, [[key, name]...]] or ask: 'item'..., all: [[key, name, what it could be]], bars: [[key, name]], pic: what its picture is of } */
export const VALUES = [
  { name: 'Character', head: '', all: [['name', 'Name', 'Player'], ['level', 'Level', 180], ['job', 'Job', 'Hero'], ['fame', 'Fame', 25], ['mesos', 'Mesos', '12,772,997'], ['hp', 'HP', 24310], ['maxhp', 'Most HP', 30000], ['me.hp%', 'HP in percent', 81], ['mp', 'MP', 29631], ['maxmp', 'Most MP', 30000], ['me.mp%', 'MP in percent', 99], ['exp', 'EXP', '390,027,863'], ['maxexp', 'EXP for this level', '994,417,104'], ['exp%', 'EXP in percent', '39.221'], ['exp.left', 'EXP still to go', '604,389,241'], ['me.gender', 'Gender', 'Male'], ['me.x', 'Where it stands, across', 120], ['me.y', 'Where it stands, down', 95], ['me.chair', 'Chair it sits on', 'The Relaxer'], ['me.id', 'Character number', 1]], bars: [['hp', 'HP'], ['mp', 'MP'], ['exp', 'EXP']] },
  { name: 'Stats', head: '', all: [...[['str', 'STR', 2066, 500], ['dex', 'DEX', 400, 80], ['int', 'INT', 4, 10], ['luk', 'LUK', 4, 10]].flatMap(([k, n, v, add]) => [[`total.${k}`, `${n} with everything`, v + add], [k, `${n} of the character’s own`, v], [`added.${k}`, `${n} that is added`, add]]), ['ap', 'AP to give', 5], ['me.sp', 'SP to give', 3]] },
  { name: 'Combat', head: '', all: [['attack.range', 'Damage, from and to', '2314 ~ 3120'], ['attack.min', 'Least damage', 2314], ['attack.max', 'Most damage', 3120], ['attack.power', 'Weapon attack', 138], ['combat.matk', 'Magic attack', 90], ['combat.wdef', 'Weapon defense', 560], ['combat.mdef', 'Magic defense', 310], ['combat.acc', 'Accuracy', 190], ['combat.avoid', 'Avoidability', 88], ['combat.hands', 'Hands', 420], ['combat.speed', 'Speed', 140], ['combat.jump', 'Jump', 123], ['combat.crit', 'Critical chance', 50], ['combat.critdamage', 'Critical damage that is added', 100], ['combat.combo', 'Combo orbs', 5], ['combat.arancombo', 'Aran’s combo', 30], ['combat.energy', 'Energy, in percent', 80]], bars: [['combat.energy', 'Energy']] },
  { name: 'What is worn', head: 'worn', which: ['Which place', WORN], all: EQUIP, pic: 'What is worn there' },
  { name: 'Any item', head: 'item', ask: 'item', all: [['count', 'How many the player has', 120], ['name', 'Name', 'Red Potion'], ['about', 'What is said of it', 'A potion made of red herbs.']], pic: 'The item' },
  { name: 'Bags', head: 'bag', which: ['Which tab', TABS], all: [['used', 'Slots in use', 24], ['max', 'Slots there are', 48], ['free', 'Slots free', 24]], bars: [['', 'How full it is']] },
  { name: 'A place in a bag', head: 'bag', which: ['Which tab', TABS], place: ['Which slot', 96], all: [['name', 'Name', 'Red Potion'], ['count', 'How many', 120], ['about', 'What is said of it', 'A potion made of red herbs.'], ...EQUIP.slice(1, 5)], pic: 'What is in it' },
  { name: 'Any skill', head: 'skill', ask: 'skill', all: [['name', 'Name', 'Power Strike'], ['level', 'Level', 20], ['max', 'Most levels', 20], ['cooldown', 'Seconds until it is ready', 12]], bars: [['', 'Time until it is ready']], pic: 'The skill' },
  { name: 'Quick slots', head: 'quick', which: ['Which one', upTo(32, 'Slot')], all: [['name', 'What is on it', 'Power Strike'], ['count', 'How many are left', 120]], pic: 'What is on it' },
  { name: 'Buffs', head: 'buff', which: ['Which one', upTo(20, 'Buff')], all: [['name', 'Name', 'Rage'], ['left', 'Time left', '2:35']], bars: [['', 'Time left']], pic: 'The buff', more: [['buffs.count', 'How many there are', 4]] },
  { name: 'Pets', head: 'pet', which: ['Which one', upTo(3, 'Pet')], all: [['name', 'Name', 'Brown Kitty'], ['kind', 'What it is', 'Brown Kitty'], ['level', 'Level', 15], ['closeness', 'Closeness', '2,400'], ['fullness', 'Fullness', 80]], bars: [['', 'Fullness']], pic: 'The pet', more: [['pets.count', 'How many are out', 1]] },
  { name: 'Mount', head: '', all: [['mount.name', 'Name', 'Hog'], ['mount.level', 'Level', 8], ['mount.exp', 'EXP', 120], ['mount.tired', 'Tiredness', 15]], bars: [['mount.tired', 'Tiredness']], pics: [['mount', 'The mount']] },
  { name: 'Quests in progress', head: 'doing', which: ['Which one', upTo(20, 'Quest')], all: QUEST, bars: [['', 'How far it is']], more: [['quests.doing', 'How many are in progress', 3], ['quests.done', 'How many are done', 112]] },
  { name: 'Any quest', head: 'quest', ask: 'quest', all: QUEST, bars: [['', 'How far it is']] },
  { name: 'Party', head: 'party', which: ['Which member', upTo(6, 'Member')], all: [...PERSON, ['hp', 'HP', 3200], ['maxhp', 'Most HP', 4800], ['hp%', 'HP in percent', 66]], bars: [['', 'HP']], more: [['party.count', 'How many are in it', 3], ['party.leader', 'Who leads it', 'Friend']] },
  { name: 'Buddies', head: 'buddy', which: ['Which one', upTo(50, 'Buddy')], all: PERSON.filter(([k]) => !/level|job|where/.test(k)), more: [['buddies.online', 'How many are online', 8], ['buddies.count', 'How many there are', 25], ['buddies.max', 'How many there can be', 50]], bars: [['buddies', 'How full the list is', true]] },
  { name: 'Guild', head: '', all: [['guild.name', 'Name', 'Voyage'], ['guild.rank', 'Your title in it', 'Member'], ['guild.master', 'Master', 'Friend'], ['guild.members', 'Members', 32], ['guild.online', 'Members online', 9], ['guild.max', 'Members there can be', 50], ['guild.points', 'Guild points', '14,200'], ['guild.notice', 'Notice', 'Welcome!'], ['alliance.name', 'Alliance', 'Seven Seas'], ['alliance.notice', 'Alliance notice', ''], ['alliance.guilds', 'Guilds in the alliance', 3]], bars: [['guild', 'How full it is']] },
  { name: 'Guild members', head: 'mate', which: ['Which one', upTo(100, 'Member')], all: [...PERSON.filter(([k]) => !/channel|where/.test(k)), ['rank', 'Title', 'Member']] },
  { name: 'Family', head: '', all: [['family.name', 'Name', 'Sailors'], ['family.rep', 'Reputation', '1,250'], ['family.total', 'Reputation in all', '8,400'], ['family.today', 'Reputation today', '120'], ['family.juniors', 'Juniors', 2], ['family.precepts', 'Precepts', '']] },
  { name: 'Map', head: '', all: [['map.name', 'Name', 'Henesys'], ['map.street', 'Street', 'Victoria Road'], ['map.id', 'Map number', 100000000], ['map.players', 'Players on it', 6], ['map.monsters', 'Monsters on it', 14], ['map.npcs', 'NPCs on it', 9], ['map.drops', 'Drops on the ground', 3], ['map.left', 'Time left (when it has a timer)', '9:41'], ['channel', 'Channel', 1], ['game.channels', 'Channels there are', 3]], bars: [['map', 'Time left']] },
  { name: 'Boss', head: '', all: [['boss.name', 'Name', 'Zakum'], ['boss.hp', 'HP', '41,200,000'], ['boss.maxhp', 'Most HP', '66,000,000'], ['boss.hp%', 'HP in percent', 62]], bars: [['boss', 'HP']] },
  { name: 'Monster Book', head: '', all: [['book.level', 'Level', 3], ['book.kinds', 'Kinds of card', 64], ['book.cards', 'Cards in all', 181], ['book.special', 'Special cards', 4], ['book.full', 'Full sets of five', 12]] },
  { name: 'Clock', head: '', all: [['now.time', 'Time', '14:32'], ['now.ampm', 'Time with AM or PM', '2:32 PM'], ['now.seconds', 'Time with seconds', '14:32:07'], ['now.date', 'Date', '12/31/2026'], ['now.day', 'Day', 'Thursday'], ['now.played', 'Time since the game was opened', '1:12:40'], ['game.fps', 'Frames a second', 60]] },
];
const ALIAS = new Map([['guild', 'Voyage'], ['alliance', '-'], ['slots', 24], ['maxslots', 48]]), ALIAS_NAMES = { guild: 'Guild', alliance: 'Alliance', slots: 'Slots in use', maxslots: 'Slots there are' }, keyOf = (g, w, k) => [g.head, w, k].filter(Boolean).join('.');
/** The group a name belongs to, and what of it: { group, which, field: [key, name, could be] }, or null. */
export function findValue(key) {
  for (const group of VALUES) {
    const plain = [...(group.head ? [] : group.all), ...(group.more || [])].find(([k]) => k === key);
    if (plain) return { group, which: '', field: plain };
    if (!group.head || !key.startsWith(`${group.head}.`)) continue;
    const parts = key.split('.').slice(1), n = group.place ? 2 : 1;
    if (parts.length !== n + 1 || (group.which && !group.which[1].some(([v]) => v === parts[0])) || ((group.ask || group.place) && !/^\d{1,9}$/.test(parts[n - 1]))) continue;
    const field = group.all.find(([k]) => k === parts[n]);
    if (field) return { group, which: parts.slice(0, n).join('.'), field };
  }
  return null;
}
/** What a value could be, for the pictures here. */
export const sampleOf = (key) => { const f = findValue(key); return f ? f.field[2] : ALIAS.get(key); };
const bare = (key, list) => VALUES.find((g) => (g[list] || []).some(([k, , whole]) => (g.head && !whole ? new RegExp(`^${g.head}\\.${g.which ? `(${g.which[1].map(([v]) => v).join('|')})` : '\\d{1,9}'}$`).test(key) : k === key)));
/** Whether a bar can fill with it, or it has a picture. */
export const isBar = (key) => ['hp', 'mp', 'exp'].includes(key) || !!bare(key, 'bars');
export const isPicture = (key) => VALUES.some((g) => (g.pics || []).some(([k]) => k === key) || (g.pic && new RegExp(`^${g.head}\\.${g.which ? `(${g.which[1].map(([v]) => v).join('|')})` : '\\d{1,9}'}${g.place ? '\\.\\d{1,3}' : ''}$`).test(key)));
const whichName = (g, w) => { const [a, b] = String(w).split('.'); return [g.which?.[1].find(([v]) => v === a)?.[1] || (g.ask ? names.get(`${g.ask}${a}`) || a : ''), b ? `slot ${b}` : ''].filter(Boolean).join(', '); }, names = new Map();
/** What a value, a bar's or a picture's name is called here. */
export function nameOfValue(key) {
  if (key.startsWith('icon:')) { const k = key.slice(5), g = VALUES.find((v) => (v.pics || []).some(([x]) => x === k) || (v.pic && k.startsWith(`${v.head}.`) && isPicture(k) && (k.split('.').length === (v.place ? 3 : 2)))); return g ? (g.pics ? g.pics[0][1] : `${g.name}: ${whichName(g, k.split('.').slice(1).join('.'))}`) : k; }
  if (ALIAS_NAMES[key]) return ALIAS_NAMES[key];
  const f = findValue(key);
  if (f) return `${f.which ? `${whichName(f.group, f.which)}: ` : ''}${f.field[1]}`;
  const g = bare(key, 'bars'), b = g?.bars.find(([k, , whole]) => (g.head && !whole ? k === '' : k === key));
  return b ? `${g.head && !b[2] ? `${whichName(g, key.split('.')[1])}: ` : ''}${b[1]}` : key;
}

// ---------------------------------------------------------------- its picture here
const EXAMPLE = { worn: ['equip', 1302020], bag: ['item', 2000000], skill: ['gskill', 1001004], pet: ['pet', 5000000], mount: ['equip', 1902000], buff: ['gskill', 1101006], quick: ['gskill', 1001004] }, pics = new Map();
/** The picture there could be for `key`: an <img>, or null while it comes in (`again` is called then). */
export function iconFor(key, again) {
  const [head, id] = key.split('.'), num = Number(id), [kind, n] = head === 'item' ? [num >= 5000000 && num < 5010000 ? 'pet' : num < 2000000 ? 'equip' : 'item', num] : head === 'skill' && num ? ['gskill', num] : EXAMPLE[head] || EXAMPLE.bag, at = `${kind}${n}`;
  if (pics.has(at)) { const p = pics.get(at); if (p?.wait) p.wait.add(again); return p?.wait ? null : p; }
  const wait = new Set([again]);
  pics.set(at, { wait });
  api(`/thumbs/${kind}`, { method: 'POST', body: { ids: [n] } }).then((got) => new Promise((ok) => { const src = got[n]; if (!src) { ok(null); return; } const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `/assets/${src}`; }), () => null).then((img) => { pics.set(at, img); for (const f of wait) f?.(); });
  return null;
}
/** Draws that in its box of 32 by 32. */
export function drawIconFor(ctx, key, again) {
  const img = iconFor(key, again);
  if (img) { const k = Math.min(1, 32 / img.width, 32 / img.height); ctx.drawImage(img, Math.round((32 - img.width * k) / 2), Math.round((32 - img.height * k) / 2), img.width * k, img.height * k); return; }
  ctx.save(); ctx.globalAlpha *= 0.5; ctx.fillStyle = '#8fa3b8'; ctx.beginPath(); ctx.roundRect(3, 3, 26, 26, 4); ctx.fill(); ctx.restore();
}

// ---------------------------------------------------------------- choosing one
const FIND = { item: ['Which item?', async (q) => (await Promise.all(['item', 'equip', 'pet'].map((k) => api(`/c/${k}?all=1&q=${encodeURIComponent(q)}`).catch(() => [])))).flat()], skill: ['Which skill?', async (q) => (await api(`/game-skills?q=${encodeURIComponent(q)}`))], quest: ['Which quest?', async (q) => (await api(`/c/quest?q=${encodeURIComponent(q)}`)).filter((x) => !x.line)] };
let last = { group: 0, which: new Map() };
/**
 * Asks which. `kinds`: what is wanted, of 'text', 'bar' and 'icon'. Gives { kind, key, name } or null; `key` as a text, a bar or
 * a picture has it.
 */
export function askValue(title = 'Something from the game', kinds = ['text', 'bar', 'icon']) {
  return dialog(title, (close) => {
    const side = h('div', { class: 'value-groups', role: 'tablist', 'aria-label': 'What it is about' }), rows = h('div', { class: 'value-list' }), head = h('div', { class: 'value-which' }), groups = VALUES.filter((g) => kinds.includes('text') || (kinds.includes('bar') && g.bars) || (kinds.includes('icon') && (g.pic || g.pics)));
    let now = groups.includes(VALUES[last.group]) ? VALUES[last.group] : groups[0];
    const find = h('input', { type: 'search', placeholder: 'Find anything: HP, weapon, guild...', 'aria-label': 'Find a value', oninput: () => draw() });
    const chosen = (g) => last.which.get(g.name) || { a: g.which?.[1][0][0] || '', b: '1' };
    const which = (g) => { const c = chosen(g); return g.place ? `${c.a}.${c.b}` : c.a; };
    const give = (kind, key) => close({ kind, key, name: nameOfValue(kind === 'icon' ? `icon:${key}` : key) });
    const row = (g, kind, key, name, sample) => h('button', { type: 'button', class: 'value-row', disabled: g.ask && !which(g), onclick: () => give(kind, key) }, h('span', { class: `value-kind ${kind}`, 'aria-hidden': 'true' }), h('span', { class: 'value-name' }, name), h('span', { class: 'value-now' }, kind === 'text' ? String(sample ?? '').split('\n')[0] : kind === 'bar' ? 'a bar that fills' : 'its picture'));
    const of = (g) => {
      const w = which(g), on = (k) => (g.head ? keyOf(g, w, k) : k);
      return [...(kinds.includes('icon') ? [...(g.pic ? [['icon', keyOf(g, w), g.pic]] : []), ...(g.pics || []).map(([k, n]) => ['icon', k, n])] : []), ...(kinds.includes('bar') ? (g.bars || []).map(([k, n, whole]) => ['bar', whole ? k : on(k), n]) : []), ...(kinds.includes('text') ? [...g.all.map(([k, n, s]) => ['text', on(k), n, s]), ...(g.more || []).map(([k, n, s]) => ['text', k, n, s])] : [])];
    };
    function draw() {
      const q = find.value.trim().toLowerCase();
      fill(side, ...groups.map((g) => h('button', { type: 'button', role: 'tab', 'aria-selected': !q && g === now, class: !q && g === now ? 'on' : null, onclick: () => { now = g; last.group = VALUES.indexOf(g); find.value = ''; draw(); } }, g.name)));
      if (q) {
        const words = q.split(/\s+/), hits = groups.flatMap((g) => of(g).filter(([, , n]) => words.every((w) => `${g.name} ${n}`.toLowerCase().includes(w))).map((r) => [g, r])).slice(0, 60);
        fill(head, h('p', { class: 'muted' }, hits.length ? 'Where there are several (members, slots, items), open its group to say which.' : 'Nothing by that name.'));
        fill(rows, ...hits.map(([g, [kind, key, n, s]]) => { const r = row(g, kind, key, `${g.name}: ${n}`, s); if (g.ask) { r.disabled = false; r.onclick = () => { now = g; find.value = ''; draw(); }; } return r; }));
        return;
      }
      const c = chosen(now), set = (v) => { last.which.set(now.name, { ...c, ...v }); draw(); };
      fill(head, now.which ? h('label', null, now.which[0], h('select', { onchange: (e) => set({ a: e.target.value }) }, now.which[1].map(([v, n]) => h('option', { value: v, selected: v === c.a }, n)))) : null,
        now.place ? h('label', null, now.place[0], h('input', { type: 'number', min: 1, max: now.place[1], value: c.b, onchange: (e) => set({ b: String(Math.max(1, Math.min(now.place[1], Math.round(Number(e.target.value)) || 1))) }) })) : null,
        now.ask ? h('button', { type: 'button', class: c.a ? null : 'primary', onclick: async () => { const r = await pickFromList(FIND[now.ask][0], async (q2) => (await FIND[now.ask][1](q2)).map((x) => ({ id: x.id, label: x.name || '(no name)' }))); if (r) { names.set(`${now.ask}${r.id}`, r.label); set({ a: String(r.id) }); } } }, c.a ? `${names.get(`${now.ask}${c.a}`) || c.a}: another...` : `Choose the ${now.ask}...`) : null);
      head.hidden = !head.childNodes.length;
      fill(rows, ...of(now).map(([kind, key, n, s]) => row(now, kind, key, n, s)));
    }
    draw(); setTimeout(() => find.focus(), 0);
    return h('div', { class: 'value-pick' }, find, h('div', { class: 'value-cols' }, side, h('div', { class: 'value-main' }, head, rows)));
  }, { wide: true });
}
