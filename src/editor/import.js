/**
 * The Import/Export tab: makes packs (packmaker.js), and opens a zip someone exported and brings in what it has, as your drafts. It shows everything in the
 * zip and which number each thing gets here, and asks about anything the zip's things need that neither the zip nor
 * this editor has. Also the window Export zip opens on the other tabs. The work is done in pack.js.
 */
import { isMakeable, itemKind } from './shop.js';
import { h, fill, toast, dialog, settled, restartNotice, openOnTab, savedElsewhere } from './ui.js';
import { api } from './api.js';
import { gatherer, savePack, readPack, plan, missing, bringIn, nameOf, isThing, stays, canBe, freeNumber, KIND_NAMES } from './pack.js';
import { MapDoc } from './mapdoc.js';
import { packMaker } from './packmaker.js';
import { bringPacks, importedPacks, isImportedPack } from './packlists.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const label = (t) => `${KIND_NAMES[t.kind]} ${t.id}`;
const missingName = (m) => (isThing(m.kind) || m.kind === 'reactor' ? `${KIND_NAMES[m.kind]} ${m.id}` : `${KIND_NAMES[m.kind]} ${String(m.id).replace(/^(maps|npcs|mobs|reactors|equips|items|pets|jobs|skills|ui|hairs|faces|skins)\//, '').replace(/^BgmCustom\//, '')}`);
const say = (e) => toast(e.message, true);

// ---------------------------------------------------------------- exporting
/** Exports a record as it is open here: at once when it needs nothing else, else after showing what goes with it. */
export async function exportRecord(rec, { more = [], title = `Export ${label(rec)}`, file = null, trees = null, pack = null } = {}) {
  const gather = gatherer(rec, more, trees), skip = new Set(), want = new Set();
  let g = { ...await gather(skip, want), file, pack };
  let spare = true;
  const save = async () => {
    const lost = await savePack(spare ? g : { ...g, extras: new Map() }), n = g.things.size - 1;
    toast(lost.length ? `Exported, but without ${lost.join(', ')}: that couldn’t be read.` : `Exported${n ? `, with ${plural(n, 'other thing')} it needs` : ''}${g.pictures.size ? `${n ? ' and' : ', with'} ${plural(g.pictures.size + (spare ? g.extras.size : 0), 'picture')}` : ''}.`, lost.length > 0);
  };
  if (g.things.size === 1 + more.length && !g.missing.length && !g.scripts.size && !g.extras.size && !g.offers.size) { await save(); return; }
  const rows = new Map([...g.things, ...g.offers]), offered = new Set(g.offers.keys()), scripts = new Set(g.scripts.keys()), main = `${rec.kind}:${rec.id}`;
  await dialog(title, (close) => {
    const list = h('ul', { class: 'pack-list' }), more = h('div', { class: 'pack-more' }), go = h('button', { type: 'button', class: 'primary', onclick: async () => { go.disabled = true; go.textContent = 'Making the zip...'; try { await save(); close(true); } catch (e) { say(e); go.disabled = false; go.textContent = 'Export'; } } }, 'Export');
    const tick = (k, on, fixed) => h('input', { type: 'checkbox', checked: on, disabled: fixed || (!on && !skip.has(k) && !g.offers.has(k)), onchange: async (e) => {
      if (e.target.checked) { skip.delete(k); if (offered.has(k)) want.add(k); } else if (offered.has(k)) want.delete(k); else skip.add(k);
      go.disabled = true;
      try { g = { ...await gather(skip, want), file, pack }; for (const [k2, t2] of g.offers) { offered.add(k2); rows.set(k2, t2); } for (const [k2, t2] of g.things) rows.set(k2, t2); for (const s of g.scripts.keys()) scripts.add(s); } catch (err) { say(err); }
      go.disabled = false; draw();
    } });
    const draw = () => {
      const row = ([k, t]) => h('li', null, h('label', { class: 'check' }, tick(k, g.things.has(k), k === main), h('strong', null, label(t)), ` ${nameOf(t)}`), t.game ? h('span', { class: 'chip', title: 'Whoever imports it gets your change to it as a draft' }, 'the game’s own, changed') : null);
      const those = [...rows].filter(([k]) => offered.has(k));
      fill(list, [...rows].filter(([k]) => !offered.has(k)).map(row),
        [...scripts].sort().map((s) => h('li', null, h('label', { class: 'check' }, tick(`script:${s}`, g.scripts.has(s)), h('strong', null, 'Script'), ` ${s}.js`))),
        those.length ? [h('li', { class: 'muted' }, 'It has to do with these too. They stay out unless you tick them; whoever imports it without them is asked what to do about it.'), ...those.map(row)] : null);
      const extra = [g.pictures.size ? plural(g.pictures.size, 'picture') : '', g.music.size ? plural(g.music.size, 'music track') : '', g.files.size ? plural(g.files.size, 'reactor or art set', 'reactors and art sets') : ''].filter(Boolean);
      fill(more, extra.length ? h('p', null, `With ${extra.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`) : null,
        g.extras.size ? h('label', { class: 'check', title: [...g.extras.values()].map((x) => x.label || x.name).join(', ').slice(0, 600) }, h('input', { type: 'checkbox', checked: spare, onchange: (e) => { spare = e.target.checked; } }), `Also ${plural(g.extras.size, 'picture')} kept with ${g.things.size > 1 ? 'them' : 'it'} but not in use now`) : null,
        g.things.size && rec.kind === 'npc' ? h('p', { class: 'muted' }, 'Where an NPC stands is part of the map: export the map to pass that on too.') : null,
        g.missing.length ? [h('p', null, h('strong', null, 'Not here, so they can’t go in:')), h('ul', { class: 'problems' }, g.missing.map((m) => h('li', { class: 'bad' }, h('strong', null, missingName(m)), `, needed by ${[...m.by].map((k) => label(rows.get(k))).join(', ')}`))), h('p', { class: 'muted' }, 'Whoever imports it is asked whether to take them out.')] : null,
        g.scripts.size ? h('p', { class: 'muted' }, 'The scripts are yours from customs/scripts, as they are now. They can be read by whoever gets the zip.') : null);
    };
    draw();
    return [h('p', null, g.things.size > 1 ? more.length ? 'These go in the zip, with the things of yours they need. Untick what to leave out.' : 'It needs these things of yours, so they go in the zip with it. Untick what to leave out.' : 'This goes in the zip.'), list, more, h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(false) }, 'Cancel'), go)];
  });
}

/** Exports entries of the Cash Shop, by SN, with the items of yours they sell; `trees`: as the draft `name` of the shop has them. */
export async function exportShop(sns, { trees = null, name = '' } = {}) {
  if (!sns.length) { toast('There is nothing to export.', true); return; }
  if (sns.length > 2000) { toast('That is more than 2,000 entries. Export what you changed (More), or select fewer: everyone has the game’s own shop.', true); return; }
  const [first, ...rest] = sns, rec = { ...await api(`/c/cash/${first}`), kind: 'cash' };
  if (trees) {
    const file = `cash-shop-${name.normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '') || 'draft'}.zip`;
    await exportRecord({ ...rec, tree: trees.get(first), called: trees.called(first) }, { more: rest.map((sn) => ['cash', sn]), title: `Export ${name}`, file, trees });
    return;
  }
  await exportRecord(rec, rest.length ? { more: rest.map((sn) => ['cash', sn]), title: `Export ${sns.length} entries of the Cash Shop`, file: `cash-shop-${sns.length}-entries.zip` } : {});
}

// ---------------------------------------------------------------- importing
/** Asks about what is missing: resolves the ones to take out, or nothing when it was called off. */
function askMissing(list) {
  const cut = new Set(list.filter((m) => m.fix));
  return dialog('Some things are missing', (close) => {
    const go = h('button', { type: 'button', class: 'primary', onclick: () => close([...cut]) }), name = () => { go.textContent = cut.size ? 'Delete the ticked ones and import' : 'Import as it is'; };
    name();
    return [
      h('p', null, 'What you are importing uses these, but they aren’t in the zip and you don’t have them. Do you want to delete them from it?'),
      h('ul', { class: 'pack-list' }, list.map((m) => h('li', null,
        h('div', null, h('strong', null, missingName(m)), ` in ${label(m.by)}${nameOf(m.by) ? ` ${nameOf(m.by)}` : ''}${m.count > 1 ? ` (${m.count} times)` : ''}`),
        m.fix ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { if (e.target.checked) cut.add(m); else cut.delete(m); name(); } }), m.fix)
          : h('p', { class: 'muted' }, m.by.kind === 'cash' ? 'This is what the entry sells. It comes in, and players see it once the item is here.' : m.by.kind === 'map' ? 'The map is made from this one, so it can’t be taken out: it won’t work without it.' : 'It takes its looks from this one, so it can’t be taken out: it won’t show without it.')))),
      h('p', { class: 'muted' }, 'What you leave in stays broken until you import or make what is missing.'),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(undefined) }, 'Cancel'), go),
    ];
  });
}

/**
 * Asks what to do with things of a zip whose number something different has here: another number, in place of what is
 * here, or left out. `rows`: plan()'s with a clash. Resolves key -> { how: 'number' | 'replace' | 'out', n }, or nothing
 * when it was closed.
 */
async function askNumbers(rows, p) {
  const used = new Map();   // (kind -> the numbers the other things of the zip get)
  for (const r of p.rows) if (r.on && !rows.includes(r)) (used.get(r.t.kind) || used.set(r.t.kind, new Set()).get(r.t.kind)).add(r.id);
  const list = [];
  for (const r of rows) {
    const all = used.get(r.t.kind) || used.set(r.t.kind, new Set()).get(r.t.kind), n = r.was === 'new' && !all.has(r.id) ? r.id : await freeNumber(r.t, all, p.here);
    if (n !== null) all.add(n);
    list.push({ r, n, free: n !== null, how: n !== null ? 'number' : 'out', bad: '' });
  }
  const many = list.length > 1;
  return dialog(many ? `${list.length} numbers are taken` : `Number ${rows[0].clash.id} is taken`, (close) => {
    const body = h('ul', { class: 'pack-list pack-taken' }), go = h('button', { type: 'button', class: 'primary', onclick: async () => { await Promise.all(list.map(check)); if (!list.some((x) => x.bad)) close(new Map(list.map((x) => [x.r.t.key, { how: x.how, n: x.n }]))); } }, 'Continue');
    const show = (x) => { x.note.textContent = x.bad; x.box.setAttribute('aria-invalid', x.bad ? 'true' : 'false'); go.disabled = list.some((o) => o.bad); };
    const check = async (x) => {
      const { t } = x.r, n = x.n;
      let bad = '';
      if (x.how === 'number') {
        if (!canBe(t, n)) bad = `${KIND_NAMES[t.kind]} can’t have that number.`;
        else if (list.some((o) => o !== x && o.how === 'number' && o.r.t.kind === t.kind && o.n === n) || p.rows.some((r) => r.on && !rows.includes(r) && r.t.kind === t.kind && r.id === n)) bad = 'Something else in the zip gets that number.';
        else { const it = (await p.here([`${t.kind}:${n}`])).get(`${t.kind}:${n}`); if (it.here) bad = `${it.here === 'game' ? 'The game has' : 'You have'} ${it.name || 'something'} there already.`; }
      }
      if (x.n === n) { x.bad = bad; show(x); }
    };
    const soon = settled(() => { for (const x of list) check(x); }, 250);
    const draw = () => {
      fill(body, list.map((x) => {
        const { t, clash } = x.r, name = `how-${t.key}`, pick = (how, ...text) => h('label', { class: 'check' }, h('input', { type: 'radio', name, checked: x.how === how, disabled: how === 'number' && !x.free, onchange: () => { x.how = how; x.bad = ''; draw(); soon(); } }), ...text);
        x.box = h('input', { type: 'number', min: 0, value: x.n ?? '', disabled: x.how !== 'number', 'aria-label': `The new number of ${label(t)}`, oninput: (e) => { x.n = e.target.value === '' ? NaN : Number(e.target.value); soon(); } }); x.note = h('span', { class: 'bad', role: 'status' });
        return h('li', null, h('div', null, h('strong', null, `${label(t)} ${nameOf(t) || ''}`), h('span', { class: 'muted' }, ` ${clash.game ? 'The game has' : 'You have'} ${clash.name ? `“${clash.name}”` : 'a different one'} under ${clash.id}.`)),
          h('div', { class: 'pack-how' }, pick('number', x.free ? 'Change its number to ' : 'No number is free for it', x.free ? x.box : null), clash.game ? null : pick('replace', 'Replace mine'), pick('out', clash.game ? 'Leave it out' : 'Keep mine, leave it out')), x.note);
      }));
      for (const x of list) show(x);
    };
    const all = (how) => { for (const x of list) if (how !== 'number' ? !x.r.clash.game : x.free) { x.how = how; x.bad = ''; } draw(); soon(); };
    draw();
    return [
      h('p', null, many ? 'These things in the zip have numbers that something different has here. What do you want to do with each?' : 'The one in the zip and what is here are different things with the same number. What do you want to do?'),
      many ? h('div', { class: 'tool-row' }, h('button', { type: 'button', onclick: () => all('number') }, 'New numbers for all'), list.some((x) => !x.r.clash.game) ? h('button', { type: 'button', onclick: () => all('replace') }, 'Replace all of mine') : null) : null,
      body, h('p', { class: 'muted' }, 'With a new number, everything in the zip that uses it uses the new one. If you leave one out, what uses it gets the one here instead. Replacing takes the place of your draft; players keep what is published until you publish the new one.'),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: () => close(undefined) }, 'Cancel'), go),
    ];
  }, { wide: true });
}

const STATUS = {
  new: ['New', 'ok', 'Nothing here has this number'], same: ['You have it already', '', 'Yours is the same, so it is left as it is'],
  game: ['Changes the game’s own', 'warn', 'It becomes your draft of the game’s own; players keep theirs until you publish'],
  update: ['Updates yours', 'warn', 'You have this one from before: what is in the zip takes its place, with any changes you made to it since'],
  yours: ['Replaces yours', 'warn', 'It takes the place of what you have under this number'],
  join: ['Joins yours', 'ok', 'What it offers goes beside what this NPC offers here already'],
  mine: ['You changed it too', 'warn', 'Yours stays as it is. Choose Use this one here to have the one in the zip'],
  kept: ['In the draft', 'ok', 'It goes in a draft of the shop, apart from what you have'],
  bad: ['Not a number it can have', 'warn', ''], full: ['No number left for it', 'warn', 'You have as many of these as there is room for: leave it out, or delete one of yours first'], twice: ['Taken by another one of these', 'warn', ''],
};

const SCRIPT_STATUS = {
  new: ['New', 'ok', ''], same: ['You have it already', '', 'Yours is the same'], other: ['Replaces yours', 'warn', 'You have a different script here. Yours is kept beside it, with .bak after its name'],
  made: ['Yours is a dialogue', 'warn', 'You published an NPC with this number whose dialogue was made in the editor, which is what runs'],
};
export function importTab(host) {
  const body = h('div', { class: 'pack' });
  let pack = null, p = null, asking = 0, asked = new Map(), said = new Map(), off = new Set(), replace = false, name = '', scripts = new Map(), apart = true, shopName = '';
  /** Entries of the Cash Shop that go in a draft of their own: they are no part of the plan, and keep their SNs. */
  const kept = () => (apart && pack ? pack.things.filter((t) => t.kind === 'cash') : []), out2 = () => new Set([...off, ...kept().map((t) => t.key)]);
  const start = () => {
    pack = null;
    const input = h('input', { type: 'file', accept: '.zip,application/zip', multiple: true, hidden: true, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) take(l); } });
    const drop = h('div', { class: 'drop', tabindex: 0, role: 'button', 'aria-label': 'Choose a zip to import', onclick: () => input.click(),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
      ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); const l = [...e.dataTransfer.files]; if (l.length) take(l); } },
    h('strong', null, 'Drop a pack or an exported zip here, or click to choose it'), h('span', { class: 'muted' }, 'You see what is in it before anything is brought in.'));
    fill(body, h('p', { class: 'muted' }, 'Open a pack, or a zip made with Export zip on any tab: a map, an item, an equip, a pet, an NPC, a monster, a quest, a class, a skill, hair, a face, a skin colour, a coupon, a beauty parlour or entries of the Cash Shop, with everything it needs.'), drop, input,
      h('p', { class: 'muted' }, 'To bring in pictures, use Pictures... on the tab they are for. For music, use Music... on the Maps tab.'));
  };
  /** Opens what was chosen: packs of imported things together, or one zip of any other kind. */
  async function take(list) {
    try {
      const packs = [];
      for (const f of list) if (await isImportedPack(f)) packs.push(f);
      if (packs.length) { pack = null; if (packs.length < list.length) toast('The packs of imported things are opened. Open the others by themselves.', true); await bringPacks(body, packs, start); return; }
      if (list.length > 1) toast('Only packs of imported things can be opened together: this is the first.', true);
      await read(list[0]);
    } catch (e) { say(e); }
  }
  async function read(file) {
    fill(body, h('p', { class: 'empty' }, `Reading ${file.name}...`));
    try { pack = await readPack(file); asked = new Map(); said = new Map(); off = new Set(); scripts = new Map(); replace = false; name = file.name; apart = true; shopName = file.name.replace(/\.zip$/i, '').replace(/^cash-shop-/i, '').replace(/[-_]+/g, ' ').trim(); p = null; await again(); } catch (e) { toast(`${file.name} can’t be imported: ${e.message}.`, true); start(); return; }
    await settle().catch(say);   // (a number that is taken is asked about at once, and again at Import when that was closed)
  }
  /** The rows whose number is taken and about which nothing was said yet. */
  const open = () => (p ? p.rows.filter((r) => r.on && r.clash && !(apart && r.t.kind === 'cash') && said.get(r.t.key) !== `${r.was}:${r.id}`) : []);
  /** Asks about those; false when it was closed. */
  async function settle() {
    for (let list = open(); list.length; list = open()) {
      const mine = pack, answers = await askNumbers(list, p);
      if (!answers || pack !== mine) return false;
      for (const [k, { how, n }] of answers) {
        if (how === 'out') { off.add(k); asked.delete(k); continue; }
        const r = list.find((x) => x.t.key === k), id = how === 'number' ? n : r.clash.id;
        asked.set(k, id); said.set(k, `${how === 'number' ? 'new' : 'yours'}:${id}`);
      }
      await again();
    }
    return true;
  }
  /** The plan again, after something was changed. */
  async function again() {
    const mine = ++asking, next = await plan(pack, { asked, off: out2(), replace, files: p?.files, origins: p?.origins });
    if (mine !== asking || !pack) return;
    p = next;
    draw();
  }
  const soon = settled(() => again().catch(say), 350);
  /** Whether a script is to be brought in: as ticked, or a new one; one that would replace yours only when you say so. */
  const wanted = (s) => s.js !== null && (s.was === 'new' || s.was === 'other') && (scripts.get(s.path) ?? s.was === 'new');
  /** The scripts the zip has, each to be read and ticked. */
  function scriptList() {
    const list = p.scripts.filter((s) => s.js !== null), gone = p.scripts.filter((s) => s.js === null), unsure = list.filter((s) => wanted(s) && s.unsure.length);
    return [
      list.length ? h('fieldset', { class: 'pack-clash' }, h('legend', null, 'Scripts'),
        h('p', null, h('strong', null, 'These run on your game server and can do anything it can. '), 'Only bring in scripts from someone you trust. View shows what is in one.'),
        h('ul', { class: 'pack-list' }, list.map((s) => { const st = SCRIPT_STATUS[s.was]; return h('li', { class: 'row' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: wanted(s), disabled: s.was === 'same' || s.was === 'made', onchange: (e) => { scripts.set(s.path, e.target.checked); draw(); } }), h('strong', null, `${s.to}.js`)),
          s.to !== s.path ? h('span', { class: 'muted' }, `was ${s.path}.js`) : null, h('span', { class: 'spacer' }), h('span', { class: `chip ${st[1]}`, title: st[2] }, st[0]),
          h('button', { type: 'button', onclick: () => dialog(`${s.to}.js`, () => h('pre', { class: 'script' }, s.js), { wide: true }) }, 'View')); })),
        list.some((s) => s.path.startsWith('event/')) ? h('p', { class: 'muted' }, 'An event script only runs when Voyage-Server’s own scripts/event folder has one of the same name.') : null,
        unsure.length ? h('p', { class: 'muted' }, `Check the numbers in ${unsure.map((s) => `${s.to}.js (${s.unsure.join(', ')})`).join(', ')}: two things in the zip have that number, so it was left as it was.`) : null) : null,
      gone.length ? h('div', null, h('p', null, 'It also uses these scripts, which aren’t in the zip and you don’t have. Ask whoever made it for them:'), h('ul', { class: 'problems' }, gone.map((s) => h('li', null, `customs/scripts/${s.to}.js`)))) : null,
    ];
  }
  function draw() {
    const coming = p.rows.filter((r) => r.on && !stays(r.was)), wrong = p.rows.some((r) => r.on && ['bad', 'twice', 'full'].includes(r.was));
    const focus = document.activeElement?.dataset?.key;
    const extra = [pack.pictures.size ? plural(pack.pictures.size, 'picture') : '', pack.music.size ? plural(pack.music.size, 'music track') : '', pack.files.length ? plural(pack.files.length, 'reactor or art set', 'reactors and art sets') : ''].filter(Boolean);
    const main = pack.things.find((t) => t.key === pack.main), shop = pack.things.filter((t) => t.kind === 'cash'), keeps = kept().filter((t) => !off.has(t.key)).length;
    const go = h('button', { type: 'button', class: 'primary', disabled: (!coming.length && !keeps && !p.scripts.some(wanted)) || wrong, onclick: () => bring(go) }, 'Import');
    fill(body, h('h3', null, pack.called ? pack.called.name : `${label(main)} ${nameOf(main)}`), pack.called?.about ? h('p', { class: 'pack-about' }, pack.called.about) : null, h('p', { class: 'muted' }, `${name}: ${plural(pack.things.length, 'thing')}${extra.length ? `, ${extra.join(', ')}` : ''}. Untick what you don’t want.`),
      open().length ? h('div', { class: 'pack-clash', role: 'status' }, h('p', null, h('strong', null, `${plural(open().length, 'number is', 'numbers are')} taken here. `), 'You are asked what to do with them before anything is brought in. ', h('button', { type: 'button', onclick: () => settle().catch(say) }, 'Choose now...'))) : null,
      shop.length ? h('fieldset', { class: 'pack-clash' }, h('legend', null, 'The Cash Shop'),
        h('label', { class: 'check' }, h('input', { type: 'radio', name: 'apart', checked: apart, onchange: () => { apart = true; again().catch(say); } }), 'Keep its entries as a draft of their own. You can import several, and publish the one you want'),
        apart ? h('label', { class: 'cs-field pack-name' }, h('span', null, 'Its name'), h('input', { type: 'text', maxLength: 80, value: shopName, 'data-key': 'shop-name', oninput: (e) => { shopName = e.target.value; } })) : null,
        h('label', { class: 'check' }, h('input', { type: 'radio', name: 'apart', checked: !apart, onchange: () => { apart = false; again().catch(say); } }), 'Put them among the changes I have in the shop now')) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'pack-table' }, h('thead', null, h('tr', null, ['Import', 'What', 'Name', 'Number here', ''].map((c) => h('th', null, c)))),
        h('tbody', null, p.rows.map((x) => { const inDraft = apart && x.t.kind === 'cash', r = inDraft ? { ...x, on: !off.has(x.t.key), was: 'kept' } : x, s = !r.on ? ['Left out', '', ''] : open().includes(x) ? ['Number taken', 'warn', `${r.clash.game ? 'The game has' : 'You have'} ${r.clash.name || 'a different one'} under ${r.clash.id}`] : STATUS[r.was]; return h('tr', { class: r.on ? null : 'off' },
          h('td', null, h('input', { type: 'checkbox', checked: r.on, 'aria-label': `Import ${label(r.t)}`, onchange: (e) => { if (e.target.checked) off.delete(r.t.key); else off.add(r.t.key); again().catch(say); } })),
          h('td', null, KIND_NAMES[r.t.kind]), h('td', null, nameOf(r.t) || h('span', { class: 'muted' }, '(no name)')),
          h('td', null, h('input', { type: 'number', min: 0, value: r.id, disabled: !r.on || inDraft, 'data-key': r.t.key, 'aria-label': `The number of ${label(r.t)} here`, oninput: (e) => { if (e.target.value === '') return; asked.set(r.t.key, Number(e.target.value)); soon(); } }), r.on && r.id !== r.t.id ? h('span', { class: 'muted' }, ` was ${r.t.id}`) : null),
          h('td', null, h('span', { class: `chip ${s[1]}`, title: s[2] }, s[0]), r.on && r.was === 'mine' ? h('button', { type: 'button', class: 'link pack-use', onclick: () => { asked.set(r.t.key, r.t.id); again().catch(say); } }, 'Use this one') : null,
            r.on && r.t.kind === 'salon' && ['join', 'yours'].includes(r.was) ? h('button', { type: 'button', class: 'link pack-use', onclick: () => { replace = !replace; again().catch(say); } }, r.was === 'join' ? 'Replace mine instead' : 'Put it beside mine') : null)); })))),
      scriptList(),
      !coming.length && !keeps && !p.scripts.some(wanted) ? h('p', null, p.rows.some((r) => r.on && r.was === 'mine') ? 'What is left are entries you changed yourself, and yours stay.' : p.rows.some((r) => r.on) ? 'You have all of it already, just as it is in the zip.' : 'Nothing is ticked.') : null,
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: start }, 'Cancel'), go));
    if (focus) { const box = body.querySelector(`[data-key="${CSS.escape(focus)}"]`); box?.focus(); }
  }
  async function bring(go) {
    try {
      go.disabled = true;
      if (!await settle()) { draw(); return; }
      const lacks = await missing(pack, p), out = lacks.length ? await askMissing(lacks) : [];
      if (!out) { go.disabled = false; return; }
      for (const el of body.querySelectorAll('input, button')) el.disabled = true;
      const js = p.scripts.filter(wanted), rows = await bringIn(pack, p, out, (t) => { go.textContent = `${t}...`; }, js);
      for (const r of rows) savedElsewhere(r.t.kind, r.id);
      const shop = kept().filter((t) => !off.has(t.key));
      // (an item that got another number here is sold by that one)
      const draft = shop.length ? await api('/shop/kept', { method: 'POST', body: { name: shopName, entries: Object.fromEntries(shop.map((t) => [t.id, isMakeable(t.tree.ItemId) ? { ...t.tree, ItemId: p.to(itemKind(t.tree.ItemId), t.tree.ItemId) } : t.tree])) } }) : null;
      done(rows, out.length, js, draft && { ...draft, count: shop.length });
    } catch (e) { toast(`It was not all imported: ${e.message}`, true); await again().catch(() => start()); }
  }
  function done(rows, cut, js, draft = null) {
    const states = rows.map(() => h('span', { class: 'chip' }, 'draft')), pub = h('button', { type: 'button', class: 'primary', onclick: () => publish() }, rows.length === 1 ? 'Publish it' : 'Publish them all');
    const publish = async () => {
      pub.disabled = true;
      let ok = 0;
      const shop = rows.map((r, i) => [r, i]).filter(([r]) => r.t.kind === 'cash');   // (the shop's entries go all at once, after what they sell)
      for (const [i, r] of rows.entries()) {
        if (r.t.kind === 'cash') continue;
        pub.textContent = `Publishing ${i + 1} of ${rows.length}...`;
        try {
          if (r.t.kind === 'map') { const m = await api(`/c/map/${r.id}`), bad = new MapDoc({ id: r.id, tree: m.tree, name: m.words }).problems().filter((x) => x.bad); if (bad.length) throw new Error(`it has something to fix first (${bad[0].text})`); }
          await api(`/c/${r.t.kind}/${r.id}/publish`, { method: 'POST', body: {} });
          states[i].textContent = 'published'; states[i].classList.add('on'); savedElsewhere(r.t.kind, r.id); ok++;
        } catch (e) { toast(`${KIND_NAMES[r.t.kind]} ${r.id} was not published: ${e.message}`, true); }
      }
      const others = ok;
      if (shop.length) {
        try { await api('/shop/publish', { method: 'POST', body: { sns: shop.map(([r]) => r.id) } }); for (const [, i] of shop) { states[i].textContent = 'published'; states[i].classList.add('on'); } savedElsewhere('cash', shop[0][0].id); ok += shop.length; } catch (e) { toast(`The shop was not published: ${e.message}`, true); }
      }
      pub.textContent = ok === rows.length ? 'Published' : 'Publish the rest'; pub.disabled = ok === rows.length;
      if (others) restartNotice(`${plural(ok, 'thing')} published to the customs folder.`); else if (ok) toast('Published. Players have it the next time they open the Cash Shop.');
    };
    fill(body, h('h3', null, `Imported ${[draft ? 'a draft of the Cash Shop' : '', rows.length || (!js.length && !draft) ? plural(rows.length, 'thing') : '', js.length ? plural(js.length, 'script') : ''].filter(Boolean).join(' and ')}`),
      draft ? h('p', null, draft.had ? 'You had this shop already, as the draft ' : 'It is kept as the draft ', h('strong', null, draft.name), ` (${plural(draft.count, 'entry', 'entries')}). Nothing in the shop has changed yet. Import another to choose from, or open the Cash Shop tab, where Drafts of the shop has them all and publishes the one you want.`) : null, !rows.length ? null : h('p', null, `${rows.length === 1 ? 'It is your draft' : 'They are your drafts'} now${cut ? ', without what was missing' : ''}. Have a look, then publish ${rows.length === 1 ? 'it' : 'them'} for players to get ${rows.length === 1 ? 'it' : 'them'}.`),
      js.length ? h('p', null, `${js.length === 1 ? 'The script is' : 'The scripts are'} in customs/scripts already (${js.map((s) => `${s.to}.js`).join(', ')}). Restart Voyage-Server for ${js.length === 1 ? 'it' : 'them'} to be read.`) : null,
      h('ul', { class: 'pack-list' }, rows.map((r, i) => h('li', { class: 'row' }, h('strong', null, `${KIND_NAMES[r.t.kind]} ${r.id}`), ` ${nameOf(r.t)}`, r.id !== r.t.id ? h('span', { class: 'muted' }, ` was ${r.t.id}`) : null, h('span', { class: 'spacer' }), states[i], h('button', { type: 'button', onclick: () => openOnTab(r.t.kind, r.id) }, 'Open')))),
      h('div', { class: 'dialog-foot' }, h('button', { type: 'button', onclick: start }, 'Import another'), draft ? h('button', { type: 'button', class: rows.length ? null : 'primary', onclick: () => { location.hash = '#shop'; } }, 'Open the Cash Shop') : null, rows.length ? pub : null));
  }
  const maker = packMaker(), imported = importedPacks(), making = h('div', null, imported.el, maker.el), parts = { import: body, make: making };
  const tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': 'What to do' }, [['import', 'Import'], ['make', 'Make a pack']].map(([k, text]) => h('button', { type: 'button', 'data-part': k, onclick: () => turn(k) }, text)));
  /** Shows one part of the tab. */
  function turn(k) {
    for (const [p2, el] of Object.entries(parts)) el.hidden = p2 !== k;
    for (const b of tabs.children) { const on = b.dataset.part === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    if (k === 'make') { maker.show(); imported.show(); }
  }
  fill(host, h('section', { class: 'panel' }, h('header', { class: 'panel-head' }, h('h2', null, 'Import/Export'), tabs), body, making));
  start(); turn('import');
  return { show() { if (!making.hidden) { maker.show(); imported.show(); } if (pack && p && body.querySelector('.pack-table')) { p = { ...p }; again().catch(say); } } };
}
