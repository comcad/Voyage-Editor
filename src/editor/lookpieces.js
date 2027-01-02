/**
 * What the UI and Login Screens tabs can do to one window, or one step of the login, beside changing its pictures: move, hide, resize, fade, recolour and reword any
 * single thing it draws, or all that is in an area of it; give all of it another size or font; and put pictures and
 * texts of yours on it (loginscreens.js, whose tools these go on from). Kept in COLOURS / places / <window>, or
 * LOGIN / screens / <step>, and worked out by the client's own code for it (lookrules.js).
 */
import { h, toast } from './ui.js';
import { loginUi } from './loginscreens.js';
import { LOGIN_STEPS } from './uilook.js';
import { FACES, readPlaces, ruleFor, fontFor, wordsFor, isGround, versionFor, inArea, inSpot, inLayers, GROUPS, jobLine, menuOver } from './lookrules.js';
import { spotsOf as spotsIn, KINDS, petPage, petScreen } from './lookspots.js';
import { layBar, barParts, barSide, buttonSide, HOLD_NAMES } from './lookbar.js';
import { askTab, pageBoard, pagesOf, plainTab, tabOfItem, tabPicture, tabsOf, widthFor } from './looktabs.js';
import { classRows, classesNow, drawnFor, jobNameOf, nextSays, putTabs, tabsOfClass } from './lookjobs.js';
import { boxOf, isShown, tabStep, menuMore, menuGone, menuRows } from './loginart.js';

const near = (a, b, d) => Math.abs(a - b) <= d, NAMES = { text: 'Text', box: 'Box', area: 'Area', spot: 'Slot or tab' };
const GROUP_NAMES = { player1: 'First character', player2: 'Second character', player3: 'Third character', info: 'Character info, all of it',
  'trade.them': 'The other player', 'trade.me': 'You', 'cashtrade.them': 'The other player', 'cashtrade.me': 'You', 'shop.npc': 'The shopkeeper', 'shop.me': 'You', 'storage.npc': 'The storage keeper', 'storage.me': 'You', 'fredrick.npc': 'Fredrick',
  'playershop.0': 'The owner', 'playershop.1': 'First visitor', 'playershop.2': 'Second visitor', 'playershop.3': 'Third visitor', 'game.0': 'The host', 'game.1': 'The challenger', 'rps.me': 'You', 'rps.npc': 'The NPC',
  'messenger.0': 'First person', 'messenger.1': 'Second person', 'messenger.2': 'Third person', 'npc.face': 'The NPC, with their name', 'style.npc': 'The NPC', 'style.me': 'You, trying it on', 'charinfo.me': 'The character', 'charinfo.pet': 'The pet', 'charinfo.mount': 'The mount', 'maplelife.me': 'The new character', 'minimap.map': 'The map', 'worldmap.map': 'The map, with its spots', 'skill.book': 'The job’s book', 'game.cards': 'The cards', 'cashshop.me': 'You, trying things on', 'mts.me': 'You' };
const bodyOf = (o) => /^Character\//.test(o.p || '') || (o.group || '').includes('.');

/** `host` as loginUi's, with keysOf(pic): the pictures of a piece, and nameOf(pic). */
export function windowUi(host) {
  const UI = !host.login, base = loginUi({ ...host, ui: UI, shifted, sizesOf: (key) => (/^StatusBar(@|$)/.test(key) ? ['StatusBar', ...versions()] : []), versionOf: (s) => keyOf(s), zoomOf: () => (isBar() ? barAt().k : 1), edgeOf: () => (isBar() ? edgeAt() : undefined), isSo: (k) => barIs(k), menuOn, menuRow, menuGap, openPage: () => pageNow(), canTab: () => can() && !menuKey(screen), classView: () => classView(), dropTab: (job) => dropTab(job), addTab, openTab: () => (screen?.cls === 'SkillWin' ? classView().books.length : 0) || ({ 'quest.1': 2, 'userlist.party': 2, 'userlist.guild': 3, 'userlist.alliance': 4, 'userlist.blacklist': 5, inventory: 2, 'inventory.full': 2, 'equip.pets': 2 })[screen?.id] || 1, partOf: () => (isBar() || !screen ? undefined : spotsOf(screen)[0]?.part), partNames: () => (screen?.cls === 'EquipWin' ? [['', 'both pages'], ['worn', 'page of what is worn'], ['pet', 'page of the pets']] : null) }), pen = document.createElement('canvas').getContext('2d'), keys = new Map();
  let sel = null, screen = null, drag = null, ready = null, made = '', page = null, everyScreen = [];
  // ---------------------------------------------------------------- tabs of the look's own (looktabs.js)
  const pages = () => (UI && screen && !isBar() && !host.theirs() ? pagesOf(partOf(screen)?.pictures) : []);
  /** The page of yours that is open here, 0: the window as it is. */
  const pageNow = () => (page && screen && page.cls === screen.cls && !host.theirs() && pages().some((p) => p.n === page.n) ? page.n : 0);
  const loaded = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('a picture of it didn’t load')); i.src = src; });
  const tabArt = (kept = new Map()) => {
    const frame = async (px, w, words, of) => { const k = `${of}:${w}:${words}`; if (!kept.has(k)) kept.set(k, host.keepCanvas(tabPicture(px, w, words))); return structuredClone(await kept.get(k)); };
    const redrawn = async (frames, w, words) => { const all = {}; for (const [k, f] of Object.entries(frames)) all[k] = { ...(await frame(await loaded(host.urlOf(f)), w, words, f._canvas)), ...(f.delay ? { delay: f.delay } : null) }; return all; };
    return { frame, redrawn };
  };
  // ---------------------------------------------------------------- the Skills window class by class (lookjobs.js)
  let forClass = null;   // { name, keys }: the class whose window is shown, null: what all of them have
  const jobsIn = () => base.data()?.places?.SkillWin?.jobs, classRowsNow = () => (forClass ? tabsOfClass(host.theirs() ? null : jobsIn(), forClass.keys[0]) : []);
  /** What the tabs of the Skills window go by here (loginart.js, placeOfTab): the class's jobs, or the five there are for everyone. */
  function classView() {
    if (screen?.cls !== 'SkillWin') return {};
    const line = forClass ? jobLine(forClass.keys[0]) : [-1, -2, -3, -4, -5], books = forClass ? classRowsNow().map((r) => r.job) : line;
    return { books, line, tabs: books.length, step: tabStep(Object.values(base.has('SkillWin')?.pictures || {})) };
  }
  /** Changes the class's tabs (each class's, for a whole family): fn(rows) gives the new ones. A job no class has a tab for any more has no pictures either. */
  function setRows(fn) {
    const p = base.part('SkillWin'), was = Object.values(p.jobs || {}).flatMap((r) => Object.values(r)).map((r) => r.job);
    let jobs = p.jobs;
    for (const last of forClass.keys) jobs = putTabs(jobs, last, fn(tabsOfClass(jobs, last), last));
    if (jobs) p.jobs = jobs; else delete p.jobs;
    const left = new Set(Object.values(jobs || {}).flatMap((r) => Object.values(r)).map((r) => r.job));
    for (const [id, i] of Object.entries(p.pictures || {})) if (i.jobs && was.includes(i.jobs[0]) && !left.has(i.jobs[0])) delete p.pictures[id];
  }
  const dropTab = (job) => { if (forClass) setRows((rows) => rows.filter((r) => r.job !== job)); }, changeRows = (fn) => { base.change(() => setRows(fn)); host.resized(true); };
  /** A tab with a job's skills for the class: with tabs of the look's own two more pictures, made like those (the game's own are drawn by the game). */
  async function addJobTab(job, says) {
    const pics = base.has('SkillWin').pictures || {}, all = Object.entries(pics).filter(([, i]) => /^tab-/.test(tabOfItem(i) || '')), number = (i) => Number(tabOfItem(i).slice(4)), own = all.filter(([, i]) => !i.jobs), first = own.find(([, i]) => number(i) === 1)?.[1], out = [], n = classRowsNow().length + 1;
    if (first) {
      const { redrawn } = tabArt(), w = Object.values(first.frames)[0]._w, gap = Math.max(0, tabStep(Object.values(pics)) - w), end = sizeFor('')[0] - Math.max(4, first.x), fits = Math.floor((end - first.x + gap) / n - gap), wide = Math.max(12, Math.min(w, fits));
      if (wide < w) for (const [id, was] of all) { const i = structuredClone(was); i.x = first.x + (number(i) - 1) * (wide + gap); for (const s of ['frames', 'over', 'down']) if (i[s]) i[s] = await redrawn(i[s], wide, null); out.push([id, i]); }
      if (!all.some(([, i]) => i.jobs?.[0] === job)) {
        const most = Math.max(...own.map(([, i]) => number(i)));
        for (const [, was] of own.filter(([, i]) => number(i) === most)) {
          const i = structuredClone(was), open = i.when === `tab-${most}`;
          for (const s of ['frames', 'over', 'down']) if (i[s]) i[s] = await redrawn(i[s], wide, says);
          Object.assign(i, { x: first.x + (n - 1) * (wide + gap), name: `${says} tab${open ? ', open' : ''}`, when: open ? `tab-${n}` : `not-tab-${n}`, jobs: [job] });
          if (open) delete i.does; else i.does = `tab-${n}`;
          out.push([null, i]);
        }
      }
    }
    base.change(() => {
      setRows((rows) => (rows.some((r) => r.job === job) ? rows : [...rows, { job, says }]));
      if (out.length) { const to = (base.part('SkillWin').pictures ??= {}); for (const [id, i] of out) to[id ?? Math.max(-1, ...Object.keys(to).map(Number)) + 1] = i; }
    });
    host.resized(true);
    toast(`${forClass.name} has a tab with the skills of ${jobNameOf(job)} now.`);
  }
  /** The class to see the Skills window of, or the one with the character's stats, to choose above the window. */
  function classBar(s) {
    const stat = s?.cls === 'StatWin';
    if (!UI || (s?.id !== 'skill' && !stat)) return null;
    const el = h('select', { class: 'look-class', 'aria-label': 'Which class’s window', title: stat ? 'The classes the game has pictures for are told by those here, any other one by its name' : 'Every class has a set of jobs of its own on this window' });
    const draw = () => {
      const groups = classRows(), key = String(forClass?.keys || '');
      el.replaceChildren(h('option', { value: '' }, stat ? 'As a Hero' : 'Every class'), ...groups.map(([label, rows]) => h('optgroup', { label }, rows.map((r) => h('option', { value: String(r.keys), selected: String(r.keys) === key }, r.name)))));
      el.onchange = () => { forClass = groups.flatMap(([, r]) => r).find((r) => String(r.keys) === el.value) || null; base.pick(null); sel = null; many = []; tellClass(); host.resized(); };
    };
    draw(); classesNow().then(draw, () => {});
    return el;
  }
  const tellClass = () => host.asClass?.(forClass ? forClass.keys[0] : 112);
  /** The class's tabs, in the panel of the window. */
  function classSide() {
    if (!forClass) return h('div', { class: 'look-jobs' }, h('h4', null, 'Tabs by class'), h('p', { class: 'muted' }, 'Choose a class above the window to see its tabs, and to add one with the skills of another job.'));
    const rows = classRowsNow(), line = jobLine(forClass.keys[0]), move = (i, by) => changeRows((r) => { const [x] = r.splice(i, 1); r.splice(i + by, 0, x); return r; });
    return h('div', { class: 'look-jobs' }, h('h4', null, `Tabs for ${forClass.name}`), rows.map((r, i) => h('div', { class: 'look-job' }, h('span', null, forClass.keys.length > 1 && line.includes(r.job) ? ['Beginner', '1st job', '2nd job', '3rd job', '4th job'][line.indexOf(r.job)] || jobNameOf(r.job) : jobNameOf(r.job), r.says ? h('small', null, ` “${r.says}”`) : null),
      base.btn('↑', () => move(i, -1), { class: 'quiet', disabled: i === 0, title: 'Further to the front' }), base.btn('↓', () => move(i, 1), { class: 'quiet', disabled: i === rows.length - 1, title: 'Further to the back' }), base.btn('×', () => changeRows((all) => all.filter((x, k) => (line.includes(r.job) ? k !== i : x.job !== r.job))), { class: 'quiet', disabled: rows.length === 1, title: 'Without this tab', 'aria-label': `Without ${jobNameOf(r.job)}` }))),
      h('div', { class: 'side-buttons' }, base.btn('Add a tab...', () => addTab(), { class: 'primary' }), jobsIn() && forClass.keys.some((k) => jobsIn()[k]) ? base.btn('Back to the game’s', () => changeRows((_, last) => jobLine(last).map((job) => ({ job })))) : null),
      h('p', { class: 'muted' }, 'A job shows once the player has it. One you added shows once they have the job before it.'));
  }
  async function addTab() {
    const keys = isBar() ? ['StatusBar', ...versions()] : [keyOf()], first = keyOf(), have = tabsOf(base.has(first).pictures), used = [...have.values()].flat().map((t) => t.of), n = [1, 2, 3, 4].find((v) => !pages().some((p) => p.n === v));
    const count = { InventoryWin: 5, QuestWin: 3, UserListWin: 5, SkillWin: 5, EquipWin: 2 }[screen.cls] || 0, turns = isBar() ? [['chat-whisper', 'Only whispers'], ['chat-alliance', 'Only alliance'], ['chat-talk', 'Only what is said on the map'], ['chat-notice', 'Only notices'], ['chat-all', 'Everything'], ['chat-party', 'Only party'], ['chat-buddy', 'Only buddies'], ['chat-guild', 'Only guild']]
      : [...(n ? [[`page-${n}`, 'A new page of your own: you put on it what you like']] : []), ...pages().map((p) => [`page-${p.n}`, `Your page “${p.name}”`]), ...Array.from({ length: count }, (_, i) => [`tab-${i + 1}`, `This window’s tab ${i + 1}`])];
    turns.sort((a, b) => used.includes(a[0]) - used.includes(b[0]));
    const cls = screen.cls !== 'SkillWin' ? undefined : forClass ? { name: forClass.name, have: classRowsNow().map((r) => r.job), says: nextSays(classRowsNow()) } : null, t = await askTab(turns, cls);
    if (!t) return;
    if (t.job !== null) { try { await addJobTab(t.job, t.says || cls.says); } catch (e) { toast(`The tab could not be made: ${e.message}`, true); } return; }
    const says = t.says || { chat: turns.find(([v]) => v === t.to)[1].replace(/^Only /, ''), tab: `Tab ${t.to.slice(4)}`, page: `Page ${t.to.slice(5)}` }[t.to.split('-')[0]], fresh = !isBar() && t.to === `page-${n}`, kept = new Map(), out = [];
    const { frame, redrawn } = tabArt(kept);
    try {
      for (const key of keys) {
        const pics = base.has(key).pictures || {}, rows = tabsOf(pics);
        if (!rows.size) {
          // (the first there is: with it one that turns back)
          const at = isBar() ? { x: 8, y: -19, hold: 'log' } : { x: 8, y: -19 }, back = isBar() ? 'chat-all' : 'page-0';
          let x = at.x;
          for (const [of, words] of t.to === back ? [[t.to, says]] : [[back, isBar() ? 'All' : 'Main'], [t.to, says]]) { const w = Math.max(46, widthFor(words)); out.push([key, null, { ...at, x, name: `${words} tab`, does: of, when: `not-${of}`, at: 'front', frames: { 0: await frame(plainTab(false), w, words, 'plain') } }], [key, null, { ...at, x, name: `${words} tab, open`, when: of, at: 'front', frames: { 0: await frame(plainTab(true), w, words, 'plain open') } }]); x += w + 2; }
          if (fresh) out.push([key, null, await boardFor('', n, 22)]);
          continue;
        }
        for (const [part, row] of rows) {
          const last = row[row.length - 1], gap = row[1] ? Math.max(0, Math.min(6, row[1].x - row[0].x - row[0].w)) : 2, [W] = isBar() ? [ready?.bar?.chat?.w || 580] : sizeFor(part), end = W - Math.max(4, row[0].x), need = widthFor(says), from = last.x + last.w + gap;
          let x = from, w = Math.max(need, Math.min(last.w, end - from));
          if (x + w > end) {
            // (no room: all of them narrower, the new one like them)
            w = Math.max(16, Math.floor((end - row[0].x - gap * row.length) / (row.length + 1)));
            for (const [k, tab] of row.entries()) for (const id of tab.ids) { const i = structuredClone(pics[id]); i.x = row[0].x + k * (w + gap); for (const s of ['frames', 'over', 'down']) if (i[s]) i[s] = await redrawn(i[s], w, null); out.push([key, id, i]); }
            x = row[0].x + row.length * (w + gap);
          }
          for (const id of last.ids) {
            const i = structuredClone(pics[id]), open = i.when === last.of;
            for (const s of ['frames', 'over', 'down']) if (i[s]) i[s] = await redrawn(i[s], w, says);
            i.x = x; i.name = `${says} tab${open ? ', open' : ''}`; i.when = open ? t.to : `not-${t.to}`; if (open) delete i.does; else i.does = t.to;
            out.push([key, null, i]);
          }
          if (fresh) out.push([key, null, await boardFor(part, n, last.y >= 0 ? last.y + Object.values(pics[last.ids[0]].frames)[0]._h + 3 : 22)]);
        }
      }
    } catch (e) { toast(`The tab could not be made: ${e.message}`, true); return; }
    base.change(() => { for (const [key, id, i] of out) { const all = (base.part(key).pictures ??= {}); all[id ?? Math.max(-1, ...Object.keys(all).map(Number)) + 1] = i; } });
    turnTo(fresh ? n : pageNow());
    toast(fresh ? `“${says}” is there, with a page of its own. This is that page: + Add puts things on it.` : `“${says}” is there.`);
  }
  /** What the window is on, on one part of it: [w, h, its picture]. */
  function sizeFor(part) { const s = everyScreen.find((v) => v.cls === screen.cls && (spotsOf(v)[0]?.part || '') === part) || screen, g = s.ops.find((o) => o.k === 'i' && isGround(s, o.w, o.h)), z = g && host.sizeOf?.(g.p); return z ? [g.x + z[0], g.y + z[1], g] : [s.w, s.h, null]; }
  async function boardFor(part, n, y) {
    const [W, H, g] = sizeFor(part), px = g ? await host.pixels(g.p).catch(() => null) : null, w = W - 16, hh = Math.max(20, H - y - 10);
    return { name: `Page ${n}`, x: 8, y, when: `page-${n}`, at: 'front', ...(part ? { part } : null), frames: { 0: await host.keepCanvas(pageBoard(px, 8 - (g?.x || 0), y - (g?.y || 0), w, hh)) } };
  }
  function turnTo(n) { page = n ? { cls: screen.cls, n } : null; host.paged(); }
  /** Which page of the window is open here, to choose; null where there are none. */
  function pageBar() {
    const all = pages(), now = pageNow();
    return all.length ? h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which page of the window' }, [{ n: 0, name: 'The window' }, ...all].map((p) => h('button', { type: 'button', class: p.n === now ? 'on' : null, 'aria-pressed': p.n === now, title: p.n ? 'This page of yours, to put things on it' : 'The window as it is', onclick: () => turnTo(p.n) }, p.name))) : null;
  }
  const IN_MENU = /\/(GameMenu|ShortCut)\//, menuKey = (s) => ({ 'bar.menu': 'menu', 'bar.shortcut': 'shortcut' })[UI && s?.id], menuBack = (s) => s?.ops.find((o) => IN_MENU.test(o.p || '') && /backgrnd$/.test(o.p));
  /** The menu that is open on the page of the bar: what is in it is counted from its corner. */
  function menuOn() { const k = menuKey(screen), b = k && menuBack(screen); return b ? { [k]: [b.x, b.y] } : null; }
  /** Where the next button of a menu goes: the first row with nothing in it. */
  function menuRow() {
    const k = menuKey(screen), b = menuBack(screen), taken = [], [bx, by] = get(targetOf(b)).move || [0, 0];
    for (const o of screen.ops) if (o !== b && IN_MENU.test(o.p || '')) { const r = get(targetOf(o)); if (!r.hide) taken.push(o.y - b.y + (r.move?.[1] || 0) - by); }
    for (const i of Object.values(partOf(screen)?.pictures || {})) if (i.at === k && !i.hide) taken.push((i.y || 0) - by);
    let y = 24;
    while (taken.some((v) => Math.abs(v - y) < 20)) y += 26;
    return { x: 6 + bx, y: y + by };
  }
  const keysOf = (pic) => { if (!keys.has(pic)) keys.set(pic, host.keysOf(pic)); return keys.get(pic); };
  const paged = () => UI && !host.theirs() && petPage(base.data()), spotsOf = (s) => spotsIn(s, paged());
  const ownTabs = () => Object.values(partOf(screen)?.pictures || {}).some((i) => /^tab-/.test(i.does || ''));
  const can = (s = screen) => !!s && s.cls !== 'Tip';
  // the bar is laid out on the player's screen: `bar` is the size of one, for which it can have a version of its own
  let bar = [800, 600];
  const isBar = (s = screen) => UI && s?.cls === 'StatusBar', named = ([w, h], by = ' × ') => `${w}${by}${h}`, versions = () => Object.keys(base.data().places || {}).filter((k) => /^StatusBar@/.test(k));
  /** Where the bar begins on that screen, and whether its quick slots are beside it: as the client lays it out (statusbar.js). */
  function barAt() { const k = host.theirs() ? 1 : ready?.k || 1, w = bar[0] / k, side = w >= 955; return { k, side, x: Math.floor(side ? Math.min((w - 800) >> 1, w - 955) : (w - 800) >> 1), y: Math.ceil(bar[1] / k) - 600 }; }
  /** How far the ends of the screen are from the bar's, and where a look's chat is on it. */
  function edgeAt() { const v = barAt(), e = { l: -v.x, r: Math.floor(bar[0] / v.k) - v.x - 800 }, p = barParts(host.theirs() ? null : ready?.bar, e); e.log = p.log.slice(0, 2); e.line = p.line.slice(0, 2); return e; }
  /** Whether what one of yours waits for is so, on the page of the bar that is open. */
  function barIs(k) { if (k.startsWith('not-')) return !barIs(k.slice(4)); if (k.startsWith('chat-')) return k === 'chat-all'; return isBar() && screen.id === 'bar.closed' ? !['typing', 'log', 'noslots'].includes(k) : k !== 'noslots'; }
  /** The one of yours that a click on opens a menu of the bar, of those that can be seen on it (as the client picks it: lookplaces.js, ownDoing). */
  const opens = (all, does, own) => menuOver(does, own).map((k) => all.find((x) => x.does === k && !x.hide && !['menu', 'shortcut'].includes(x.at) && (!x.when || barIs(x.when)))).find(Boolean);
  /** What the menu that is open stands over on this size of the bar: one of yours, or null for where the game has it. */
  const openerNow = () => { const k = menuKey(screen), B = host.theirs() ? null : ready?.bar, mine = Object.values(partOf(screen)?.pictures || {}); return opens(mine, k, B?.own) || null; };
  /** Moves the whole menu: kept as how far it is from its button, in every size of the bar (apart from those without one). */
  function farBy(dx, dy) { const k = menuKey(screen), on = openerNow() ? 'over' : 'free'; for (const key of ['StatusBar', ...versions()]) { const m = (((base.part(key).bar ??= {}).menus ??= {})[k] ??= {}), a = m[on] || [0, 0]; m[on] = [Math.round(a[0] + dx), Math.round(a[1] + dy)]; } }
  /** Puts the menu right over its button, in every size: what it was moved by as a whole is taken off all that is in it. */
  function menuHome() {
    const k = menuKey(screen), frame = targetOf(menuBack(screen)), all = screen.ops.filter((o) => IN_MENU.test(o.p || '')).map(targetOf).filter((t, n, l) => l.findIndex((x) => x.pic === t.pic) === n), was = bar;
    base.change(() => {
      for (const size of SIZES()) {
        bar = size;
        const [x, y] = get(frame).move || [0, 0], p = base.part(keyOf());
        for (const t of all) if (x || y || get(t).hold) write(t, (r) => { by(-x, -y)(r); delete r.hold; });
        for (const i of Object.values(p.pictures || {})) if (i.at === k) { i.x = (i.x || 0) - x; i.y = (i.y || 0) - y; }
        if (p.bar?.menus) { delete p.bar.menus[k]; if (!Object.keys(p.bar.menus).length) delete p.bar.menus; if (!Object.keys(p.bar).length) delete p.bar; }
      }
      bar = was;
    });
  }
  /** Whether what is selected is the whole menu (and more, maybe). */
  const allMenu = () => { const w = menuKey(screen) && menuBack(screen) ? wholeMenu() : []; return w.length > 1 && w.every(inMany) ? w : null; };
  /** Beside the canvas, for a menu of the bar: what it stands over. */
  function menuSide() {
    const k = menuKey(screen);
    if (!k || host.theirs() || !menuBack(screen)) return null;
    const o = openerNow(), what = k === 'menu' ? 'game menu' : 'shortcuts menu';
    return h('section', { class: 'group look-menu' }, h('h3', null, 'Where it opens'), h('p', { class: 'muted' }, o?.does === k ? `Over the button of yours that opens it${o.name ? ` (“${o.name}”)` : ''}, on every size of screen, wherever you put the button. Drag the menu to have it a little further off.`
      : o ? `No button of yours opens the ${what} on this size, so it stands over the nearest thing to it${o.name ? ` (“${o.name}”)` : ''} when a key opens it. Give a button “A click opens: ${k === 'menu' ? 'The menu (channel, options, quit)' : 'The shortcut menu'}” and it stands over that.` : ready?.bar?.own ? `No button of yours opens the ${what} on this size of screen: only its key does, and it stands where the game’s own button was. Give a button “A click opens: ${k === 'menu' ? 'The menu (channel, options, quit)' : 'The shortcut menu'}” and the menu stands over that.` : 'Over the game’s own button.'),
      h('div', { class: 'side-buttons' }, base.btn('Put it over its button', () => { menuHome(); host.picked(); toast('The menu opens right over its button now, on every size of screen.'); }, { title: 'Undoes what the whole menu was moved by. How its buttons are arranged stays' })));
  }
  /** Has the bar be what the look's settings make of it (lookbar.js), from what was recorded of it. */
  function lay(s) {
    s.raw ??= s.ops;
    const B = host.theirs() ? null : ready?.bar, e = edgeAt(), mine = host.theirs() ? [] : Object.values(partOf(s)?.pictures || {}), menu = menuKey(s), more = menu && menuBack(s) ? menuMore(pen, mine, menu, s.raw.find((o) => IN_MENU.test(o.p || '') && /backgrnd$/.test(o.p)).h, menuGone(partOf(s)?.pieces, menu)) : 0, key = B || more ? JSON.stringify([B, e, mine, more]) : '';
    if (s.laid === key) return;
    s.laid = key;
    s.ops = layBar(s.raw, B, e, (p) => host.sizeOf?.(p), (does) => { const i = opens(mine, does, B?.own); return i && boxOf(pen, i, 0, { w: 800, h: 600, edge: e }); });
    if (more) s.ops = s.ops.map((o) => (!IN_MENU.test(o.p || '') ? o : /backgrnd$/.test(o.p) ? { ...o, y: o.y - more, h: o.h + more, more } : { ...o, y: o.y - more }));
    const menus = B?.own ? s.ops.findIndex((o) => o.of === 'menu' || o.of === 'list') : -1;   // (a menu is over all there is on a look's own bar)
    s.front = menus < 0 ? s.ops.length : menus; s.ui = B?.own ? 0 : s.ops.findIndex((o) => !(o.k === 'i' && isGround(s, o.w, o.h))); if (s.ui < 0) s.ui = s.ops.length;
  }
  const isQuick = (o) => !o.of && o.x >= 647 && o.y >= 449 && (o.k === 't' ? o.y : o.y + o.h) <= 529 && isBar();
  /** How far a drawing is from where it was recorded: with the board it is on, or beside the bar on a wide screen. */
  const shift = (o) => (isBar() ? (isQuick(o) && barAt().side ? [155, 71] : [0, 0]) : UI ? grown(o) : base.shift(o));
  /** The buttons that keep to a window's right edge, when a look's background is of another size: as the client places them. */
  function grown(o) {
    if (o.k !== 'i' || host.theirs() || !screen || !(/^UI\/Basic\.img\/BtClose\//.test(o.p) || (screen.cls === 'EquipWin' && /Equip\/(BtPet|pet$)/.test(o.p) && !(paged() && !/BtPetEquip/.test(o.p))) || (screen.cls === 'InventoryWin' && /\/Bt(Full|Small|Gather|Sort)\//.test(o.p)))) return [0, 0];
    const bg = screen.ops.find((v) => v.k === 'i' && isGround(screen, v.w, v.h)), [dw, dh] = (bg && host.grownBy(bg.p)) || [0, 0];
    return [dw, screen.cls === 'EquipWin' && /\/BtPetEquip/.test(o.p) ? dh : 0];
  }
  const putOf = (o) => { if (!isBar()) return base.putOf(o); const { k, x, y } = barAt(); return { x: x * k, y: y * k, kx: k, ky: k }; };
  const keyOf = (s = screen) => (UI ? (isBar(s) ? versionFor(versions(), 'StatusBar', ...bar) : s.cls) : base.stepOf(s)), partOf = (s) => (UI ? base.data().places : base.data().screens)?.[keyOf(s)];
  const pieces = () => (screen && partOf(screen)?.pieces) || {};
  /** Where a drawing is before its rule: what is on a board of the login goes with it. */
  const at = (o) => { const [x, y] = o.boxes || isBar() ? shift(o) : [0, 0]; return x || y ? { ...o, x: o.x + x, y: o.y + y } : o; };
  /** A board was moved: what was said of the words and boxes on it is for where they are now. */
  function shifted(name, dx, dy) {
    before = (o) => { const p = at(o); return o.boxes?.includes(name) ? { ...p, x: p.x - dx, y: p.y - dy } : p; };
    for (const r of Object.values(pieces())) if (r.at && r.kind !== 'area' && screen.ops.some((o) => o.boxes?.includes(name) && o.k !== 'i' && same(r, targetOf(o)))) r.at = [Math.round(r.at[0] + dx), Math.round(r.at[1] + dy), ...r.at.slice(2)];
    before = null;
  }
  /** Which rule is for a thing ({ pic } or { kind, at }), or null. */
  const idOf = (t) => Object.keys(pieces()).find((k) => { const r = pieces()[k]; return t.group || r.group ? t.group === r.group : t.pic ? r.pic === t.pic : r.kind === t.kind && r.part === t.part && near(r.at[0], t.at[0], t.kind === 'text' ? 6 : 1) && near(r.at[1], t.at[1], t.kind === 'text' ? 2 : 1) && (t.kind === 'text' || (near(r.at[2], t.at[2], 1) && near(r.at[3], t.at[3], 1))); }) ?? null;
  const get = (t) => { const id = idOf(t); return id === null ? {} : pieces()[id]; };
  /** Writes to a thing's rule, made when there is none yet and gone when it says nothing. */
  function write(t, fn) {
    if (t.kind === 'bar') { const r = {}, b = base.part(keyOf()).bar?.[t.part]; fn(r); if (r.move && b) { b.at = [Math.round(b.at[0] + r.move[0]), Math.round(b.at[1] + r.move[1])]; t.at = [t.at[0] + r.move[0], t.at[1] + r.move[1], ...t.at.slice(2)]; } return; }
    const all = (base.part(keyOf()).pieces ??= {});
    let id = idOf(t);
    if (id === null) { id = String(Math.max(-1, ...Object.keys(all).map(Number)) + 1); all[id] = t.group ? { group: t.group } : t.pic ? { pic: t.pic } : { kind: t.kind, at: t.at.map(Math.round), ...(t.part ? { part: t.part } : null) }; }
    const r = all[id];
    fn(r);
    if (r.move && !r.move[0] && !r.move[1]) delete r.move;
    if (!Object.keys(r).some((k) => !['pic', 'kind', 'at', 'group', 'part'].includes(k))) delete all[id];
  }
  const SIZES = () => (isBar() ? [[800, 600], ...versions().map((x) => x.split('@')[1].split('x').map(Number))] : [bar]);
  /** Writes to a thing's rule in every size of the bar. */
  function writeAll(t, fn) { const was = bar; for (const size of SIZES()) { bar = size; write(t, fn); } bar = was; }
  /** (what is in a menu of the bar is the same in every size of it) */
  const say = (t, fn) => (IN_MENU.test(t.pic || '') ? writeAll : write)(t, fn);
  const put = (t, k, v) => base.change(() => say(t, (r) => { if (v === undefined) delete r[k]; else r[k] = v; }));
  const by = (dx, dy) => (r) => { r.move = [Math.round((r.move?.[0] || 0) + dx), Math.round((r.move?.[1] || 0) + dy)]; };
  const move = (t, dx, dy) => base.change(() => say(t, by(dx, dy)));
  /** A button of yours went out of the menu: what is under it moves up, unless something else is in its row. */
  function menuGap(i) {
    const k = menuKey(screen), back = k && menuBack(screen), y = i.y || 0;
    if (!back || i.at !== k || !i.does) return;
    const up = menuRows(pen, i) * 26, down = (o) => o.y - back.y + (get(targetOf(o)).move?.[1] || 0), near = (v) => Math.abs(v - y) < 20;
    const theirs = screen.ops.filter((o) => o !== back && IN_MENU.test(o.p || '') && !get(targetOf(o)).hide).map((o) => [targetOf(o), down(o)]), mine = (key) => Object.values(base.data().places?.[key]?.pictures || {}).filter((x) => x.at === k && x !== i);
    if (theirs.some(([, v]) => near(v)) || mine(keyOf()).some((x) => x.does && near(x.y || 0))) return;
    for (const [t, v] of theirs) if (v > y) say(t, by(0, -up));
    for (const key of ['StatusBar', ...versions()]) for (const x of mine(key)) if ((x.y || 0) > y) x.y -= up;
  }
  // ---------------------------------------------------------------- several at once
  let many = [];   // ({ key }: one of yours; { t }: a thing with a rule)
  const nameIn = (m) => m.key || JSON.stringify(m.t), inMany = (m) => many.some((x) => nameIn(x) === nameIn(m));
  const thingOf = (o) => (o.key ? (o.k === 'own' ? { key: o.key } : null) : o.k === 'i' && !host.canPlace(o.p) ? null : { t: targetOf(o) });
  /** Adds them to those that are selected; one alone that was is taken off again. */
  function addMany(list, again) {
    // (the frame of a menu takes all that is in the menu along)
    const back = menuKey(screen) && menuBack(screen), frame = back && { t: targetOf(back) };
    if (frame && !(again && inMany(frame)) && list.some((m) => nameIn(m) === nameIn(frame))) { list = [...list, ...wholeMenu()]; again = false; }
    if (again && list.every(inMany)) many = many.filter((m) => !list.some((x) => nameIn(x) === nameIn(m))); else for (const m of list) if (!inMany(m)) many.push(m); }
  /** All that is within a box of the canvas, half of it or more (a box is seldom drawn right around a thing's edges); `rect(o)`: where a drawing is there, null for nothing to see. */
  function within(b, rect) {
    const over = (at, len, from, size) => Math.min(at + len, from + size) - Math.max(at, from), inside = (r) => { const w = over(r.x, r.w, b.x, b.w), hh = over(r.y, r.h, b.y, b.h); return w > 0 && hh > 0 && w * hh >= r.w * r.h / 2; }, out = [], no = new Set(), whole = spots().filter((s) => inside(seen(spotAt(s), putOf({ on: 'stage' })))).map(spotRule);
    for (const t of whole) out.push({ t });
    for (const o0 of sequence(screen)) {
      const o = o0.group ? groupOp(o0.group) : o0, m = thingOf(o), r = m && rect(o);
      if (!r || (!o0.key && !o0.group && whole.some((t) => goes(t, o0)))) continue;   // (what is in a slot goes along with it)
      if (inside(r)) out.push(m); else no.add(nameIn(m));
    }
    const names = new Set();
    return out.filter((m) => { const n = nameIn(m); if (no.has(n) || names.has(n)) return false; names.add(n); return true; });
  }
  const moveMany = (dx, dy) => { const menu = allMenu(), rest = menu ? many.filter((m) => !menu.some((x) => nameIn(x) === nameIn(m))) : many; base.change(() => { if (menu) farBy(dx, dy); for (const m of rest) if (m.t) say(m.t, by(dx, dy)); base.shiftMany(rest.map((m) => m.key).filter(Boolean), dx, dy); }); };
  function dropMany() { const all = many; many = []; base.change(() => { for (const m of all) if (m.key) base.drop(m.key); else if (m.t.kind !== 'spot' && m.t.kind !== 'bar') writeAll(m.t, (r) => { r.hide = true; }); }); }
  /** The menu that is open with all that is in it. */
  const wholeMenu = () => { const k = menuKey(screen), out = []; if (k) for (const o of sequence(screen)) { const m = (o.k === 'own' ? o.item.at === k : IN_MENU.test(o.p || '')) && thingOf(o); if (m && !out.some((x) => nameIn(x) === nameIn(m))) out.push(m); } return out; };
  const nameMany = (m) => (m.key ? base.nameOf(sequence(screen).find((o) => o.key === m.key) || m) : nameOf(m.t));
  /** Beside the canvas: what is selected, where it is, and what can be done with all of it. `box`: around all of it, from the window's corner. */
  function manySide(box) {
    const again = () => host.picked(), btn = base.btn;
    return h('section', { class: 'group look-piece' }, h('h3', null, many.length ? `${many.length} selected` : 'Select several'),
      h('p', { class: 'muted' }, host.theirs() ? 'This is the game’s look. Copy takes what is selected along: Paste puts it on your own look, on this window or another.' : many.length ? 'Drag them to where they should be, or use the arrow keys (with Shift, 10 at a time): all of them go together. Shift and a click adds one or takes it off. A click beside them lets go.' : 'Drag a box around things to select them. Then drag them: all of them go together.'),
      !many.length ? (menuKey(screen) ? h('div', { class: 'side-buttons' }, btn('Select the whole menu', () => { many = wholeMenu(); host.toMove(); again(); })) : null) : [
        h('div', { class: 'side-buttons' }, btn('Copy', () => host.copy(), { class: host.theirs() ? 'primary' : null, title: 'Ctrl and C does this too' })),
        box && !host.theirs() ? h('div', { class: 'look-move' }, base.number('Right', Math.round(box.x), (v) => { moveMany(v - Math.round(box.x), 0); host.fitted(); }), base.number('down', Math.round(box.y), (v) => { moveMany(0, v - Math.round(box.y)); host.fitted(); }), h('span', { class: 'muted' }, 'pixels')) : null,
        h('div', { class: 'login-items' }, many.map((m) => btn(`${nameMany(m)}  ×`, () => { addMany([m], true); again(); }, { class: 'chip', title: 'Take it off the selection' }))),
        h('div', { class: 'side-buttons' }, btn('Select nothing', () => { many = []; again(); }, { title: 'The Escape key does this too' }), host.theirs() ? null : btn('Delete all of them', () => { dropMany(); again(); }, { class: 'danger', title: 'The Delete key does this too' }))]);
  }
  /** What a drawing is, as a rule has it. */
  let before = null;   // (while a board is being moved: where its things were)
  const targetOf = (o0) => { if (o0.k === 'group') return { group: o0.group }; const o = o0.k === 'i' ? o0 : before ? before(o0) : at(o0); return o.k === 'i' ? { pic: host.pieceOf(o.p) } : o.k === 't' ? { kind: 'text', at: [o.x, o.y] } : { kind: 'box', at: [o.x, o.y, o.w, o.h] }; };
  const same = (a, b) => !!a && !!b && (a.group || b.group ? a.group === b.group : a.pic || b.pic ? a.pic === b.pic : a.kind === b.kind && a.part === b.part && a.at.every((v, i) => near(v, b.at[i], 1)));
  // ---------------------------------------------------------------- slots, rows and tabs (lookspots.js)
  const spots = () => (UI && can() && !pageNow() ? isBar() ? barSpots() : spotsOf(screen).filter((s) => s.kind !== 'tab' || !ownTabs()) : []), spotRule = (s) => ({ kind: s.kind === 'bar' ? 'bar' : 'spot', at: s.at, ...(s.part ? { part: s.part } : null) });
  /** The chat and the quick slots of a look's own bar, to drag. */
  function barSpots() { const B = host.theirs() ? null : ready?.bar, p = B && barParts(B, edgeAt()), out = []; if (B?.chat) out.push({ kind: 'bar', part: 'chat', name: 'Chat', at: [p.log[0], p.log[1], p.log[2], p.line[1] + p.line[3] - p.log[1]].map(Math.round) }); if (B?.slots) out.push({ kind: 'bar', part: 'slots', name: 'Quick slots', at: p.slots.map(Math.round) }); return out; }
  const spotName = (t) => spots().find((s) => same(spotRule(s), t))?.name;
  /** Where a slot or tab is now, from the window's corner. */
  const spotAt = (s) => { const t = spotRule(s), m = (!host.theirs() && get(t).move) || [0, 0], d = drag && (drag.target.many ? inMany({ t }) : same(drag.target, t)) ? drag : { dx: 0, dy: 0 }; return { x: s.at[0] + m[0] + d.dx, y: s.at[1] + m[1] + d.dy, w: s.at[2], h: s.at[3] }; };
  /** The slot or tab at a point of the canvas, the one moved there before the ones that were there. */
  function spotUnder(x, y) { const all = spots().filter((s) => { const b = seen(spotAt(s), putOf({ on: 'stage' })); return x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h; }), s = all.find((v) => idOf(spotRule(v)) !== null) || all[0]; return s ? spotRule(s) : null; }
  /** Puts some of them at places: [[spot, x, y]]. */
  const placeAll = (list) => base.change(() => { for (const [s, x, y] of list) write(spotRule(s), (r) => { r.move = [Math.round(x - s.at[0]), Math.round(y - s.at[1])]; }); });
  const most = (l) => { const n = new Map(); for (const v of l) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; };
  /** The grid most of them are in, whatever single ones were dragged away: { x, y, dx, dy, cols }. */
  function gridOf(now, at = [0, 0, 32, 32]) {
    let best = null;
    for (let cols = now.length; cols >= 1; cols--) {
      const dx = cols > 1 ? most(now.slice(1).map((b, i) => ((i + 1) % cols ? b.x - now[i].x : null)).filter((n) => n !== null)) : 0, dy = cols < now.length ? most(now.slice(cols).map((b, i) => b.y - now[i].y)) : 0;
      const x = most(now.map((b, i) => b.x - (i % cols) * dx)), y = most(now.map((b, i) => b.y - Math.floor(i / cols) * dy)), n = now.filter((b, i) => Math.abs(b.x - x - (i % cols) * dx) < 2 && Math.abs(b.y - y - Math.floor(i / cols) * dy) < 2).length;
      if (!best || n > best.n) best = { n, x, y, dx: cols > 1 ? dx : at[2] + 4, dy: cols < now.length ? dy : at[3] + 2, cols };
    }
    return best;
  }
  /** All the slots, the rows of one list or the tabs of a window laid out at once: where the first is, how far on the next, how many to a line. */
  function spotSide() {
    if (isBar()) return barSide({ data: partOf(screen)?.bar, edge: edgeAt(), set: (fn) => { base.change(() => { const p = base.part(keyOf()); fn(p.bar ??= {}); if (!Object.keys(p.bar).length) delete p.bar; }); host.sized(); }, live: () => (base.part(keyOf()).bar ??= {}), choose: base.choose, number: base.number, tick: base.tick, btn: base.btn, colour: base.colour });
    const all = spots();
    if (!all.length) return null;
    const sets = new Map();
    for (const s of all) { const k = s.kind === 'row' ? s.name.replace(/ \d+$/, '') : s.kind; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(s); }
    return h('section', { class: 'group look-spots' }, h('h3', null, 'Slots and tabs'), h('p', { class: 'muted' }, 'Drag a slot or a tab to where it should be: what is in it goes along, and it is clicked and dropped on there. Shown by dotted frames. The slots painted on the window are part of its background picture.'),
      [...sets].map(([k, list]) => {
        const kind = list[0].kind, now = list.map((s) => { const b = spotAt(s); return s.cap ? { ...b, x: b.x + s.cap } : b; }), free = k === 'slot' && screen.cls === 'EquipWin', full = screen.id === 'inventory.full', v = free ? null : full ? { ...gridOf(now.slice(0, 24)), gap: most(now.slice(24).map((b, i) => b.x - now[i].x)) } : gridOf(now, list[0].at);
        const lay = () => placeAll(list.map((s, i) => { const b = full ? Math.floor(i / 24) : 0, j = full ? i % 24 : i; return [s, v.x - (s.cap || 0) + b * v.gap + (j % v.cols) * v.dx, v.y + Math.floor(j / v.cols) * v.dy]; }));
        const num = (label, key) => base.number(label, v[key], (n) => { v[key] = key === 'cols' ? Math.max(1, Math.round(n)) : n; lay(); }), shiftAll = (dx, dy) => placeAll(list.map((s, i) => [s, now[i].x + dx, now[i].y + dy]));
        const title = { slot: 'All slots', tab: 'All tabs' }[kind] || `${k}: all rows`, moved = list.some((s) => idOf(spotRule(s)) !== null);
        const room = Math.max(...list.map((s) => get(spotRule(s)).room || 0));
        return h('details', { open: kind !== 'row' || sets.size < 3 }, h('summary', null, `${title} (${list.length})`),
          free ? h('div', { class: 'look-move' }, base.number('All of them right', 0, (n) => shiftAll(n, 0)), base.number('down', 0, (n) => shiftAll(0, n)))
            : [h('div', { class: 'look-move' }, num('First one at', 'x'), num('down', 'y')), list.length < 2 ? null : h('div', { class: 'look-move' }, num('Step right', 'dx'), num('down', 'dy'), num('In a line', 'cols')), full ? h('div', { class: 'look-move' }, num('Next block at', 'gap')) : null],
          kind === 'slot' ? h('div', { class: 'look-move' }, base.number('Room around each', room, (n) => base.change(() => { for (const s of list) write(spotRule(s), (r) => { if (n > 0) r.room = Math.round(n); else delete r.room; }); }))) : null,
          h('div', { class: 'side-buttons' }, base.btn('Back as they were', () => base.change(() => { for (const s of list) { const id = idOf(spotRule(s)); if (id !== null) delete base.part(keyOf()).pieces[id]; } }), { disabled: !moved })));
      }));
  }
  const classDrawn = { key: '', ops: null };
  /** The Skills window as the class has it; the same drawings as long as nothing about it changes. */
  function classOps(s) {
    const rows = classRowsNow(), own = !host.theirs() && ownTabs(), key = JSON.stringify([rows, forClass.keys[0], own]);
    if (classDrawn.key !== key) Object.assign(classDrawn, { key, ops: drawnFor(s.whole, rows, jobLine(forClass.keys[0]), (p) => host.sizeOf?.(p), own, () => { classDrawn.key = ''; host.redraw(); }) });
    return classDrawn.ops;
  }
  const statDrawn = new Map(), JOB = 'UI/UIWindow.img/Stat/Job';
  /** The window with the stats as the class has it: its job in the game's pictures, or by its name when it has none (drawJob in the client's ui/player/stat.js). */
  function statOps(s) {
    const job = forClass.keys[0], key = `${s.id} ${job} ${jobNameOf(job)}`, kind = Math.floor(job / 1000), branch = Math.floor((job % 1000) / 100), of = (what) => `${JOB}/${what}/${kind === 1 ? 'premium/' : ''}${branch}`;
    if (statDrawn.has(key)) return statDrawn.get(key);
    const main = kind > 1 ? null : host.sizeOf?.(of('main')), sub = kind > 1 ? null : host.sizeOf?.(`${of('sub')}/${job}`), out = [];
    for (const o of s.whole) {
      const isMain = o.k === 'i' && o.p.startsWith(`${JOB}/main/`), isSub = o.k === 'i' && o.p.startsWith(`${JOB}/sub/`);
      if (main && sub) out.push(isMain ? { ...o, p: of('main'), w: main[0], h: main[1] } : isSub ? { ...o, p: `${of('sub')}/${job}`, w: sub[0], h: sub[1] } : o.k === 't' && o.t === ']' ? { ...o, x: 66 + sub[0] } : o);
      else if (isMain) out.push({ k: 't', t: jobNameOf(job), x: 61, y: 66, c: '#000000', f: '12px Arial, sans-serif', al: 'left', b: 'alphabetic' });
      else if (!isSub && !(o.k === 't' && /^[[\]]$/.test(o.t))) out.push(o);
    }
    statDrawn.set(key, out); return out;
  }
  function sequence(s) {
    screen = s;
    const own = partOf(s), part = UI ? own : own?.pieces || own?.layers ? { pieces: own.pieces, layers: own.layers } : null, now = JSON.stringify([s.id, keyOf(s), part || null]);
    if (now !== made) { made = now; ready = readPlaces(part, keysOf); if (ready) ready.shown = (w) => isShown({ when: w }, base.view()); }
    if (ready) { ready.part = UI ? spotsOf(s)[0]?.part : undefined; ready.edge = isBar(s) ? edgeAt() : undefined; }
    if (isBar(s)) lay(s);
    if (s.pets) { const page = paged(); s.ops = page ? s.pets.page : s.pets.panel; s.w = page ? 175 : 352; }
    // (with tabs of the look's own, the game's button for the pets is gone)
    if (s.cls === 'EquipWin') { s.whole ??= s.ops; const all = s.pets ? s.ops : s.whole; s.ops = paged() && ownTabs() ? (s.bare ??= new Map()).get(all) || s.bare.set(all, all.filter((o) => !/BtPetEquip/.test(o.p || ''))).get(all) : all; }
    if (s.cls === 'SkillWin' && s.id === 'skill') { s.whole ??= s.ops; s.ops = forClass ? classOps(s) : s.whole; }
    if (s.cls === 'StatWin') { s.whole ??= s.ops; s.ops = forClass ? statOps(s) : s.whole; }
    const all = host.theirs() ? base.sequence(s) : sorted(base.sequence(s)), open = UI ? pageNow() : 0;
    // (on a page of yours the window is only what it is on, and what is on another page isn't here)
    return !UI || host.theirs() ? all : all.filter((o) => (o.key ? !/^page-[1-9]$/.test(o.item?.when || '') || o.item.when === `page-${open}` : !open || (o.k === 'i' && (isGround(s, o.w, o.h) || /^UI\/Basic\.img\/BtClose\//.test(o.p)))));
  }
  // ---------------------------------------------------------------- the layers: what is over what
  /** Whether a drawing can be put over or under others: not the sky, what is typed (a text box is over all), nor the black behind it all. */
  const loose = (o) => (o.key ? o.k === 'own' : o.on !== 'sky' && !(o.k === 't' && o.t === 'Typed text') && !(!UI && o.k === 'r' && o.w >= 800) && (o.k !== 'i' || !!o.group || host.isPiece(o.p)));
  const ownRef = (e) => `own:${UI ? '' : `${e.part}:`}${e.id}`;
  /** The name of the layer a drawing is of (lookrules.js). */
  const refOf = (o, inside = false) => { if (o.key) return ownRef(o); if (o.group && !inside) return `group:${o.group}`; const t = targetOf(o); return t.pic || `${t.kind}:${t.at.map(Math.round).join(',')}`; };
  const drawingOf = (o) => { if (o.key) return { o, own: ownRef(o).slice(4) }; const p = at(o); return { o, kind: { i: 'picture', t: 'text' }[o.k] || 'box', key: o.p, x: p.x, y: p.y, w: p.w, h: p.h, group: o.group }; };
  function sorted(all, layers = ready?.layers) {
    if (!layers?.length) return all;
    let first = all.findIndex(loose), win = all.findIndex((o) => o.window);
    if (first < 0) return all;
    if (win < 0) win = all.length;
    const put = (some) => inLayers(layers, some.map(drawingOf), (d) => loose(d.o)).map((d) => d.o);
    return [...all.slice(0, first), ...put(all.slice(first, win)), ...put(all.slice(win))];
  }
  /** The layers of the screen, the one on top first: [{ ref, ops, fixed, window, inside }]. */
  function rows(all = sequence(screen)) {
    const out = [], have = new Map(), sky = [];
    for (let i = all.length - 1; i >= 0; i--) {
      const o = all[i];
      if (o.on === 'sky') { if (host.isPiece(o.p)) sky.push(o); continue; }
      if (o.k === 'box') { out.push({ ref: o.key, ops: [o], fixed: true }); continue; }
      if (!loose(o)) continue;
      const ref = refOf(o);
      let r = have.get(ref);
      if (!r) { have.set(ref, r = { ref, ops: [], window: !!o.window, inside: o.group ? [] : null }); out.push(r); }
      r.ops.push(o);
      if (r.inside && !bodyOf(o)) { const n = refOf(o, true), x = r.inside.find((v) => v.ref === n); if (x) x.ops.push(o); else r.inside.push({ ref: n, ops: [o], fixed: true }); }
    }
    if (sky.length) out.push({ ref: 'sky', ops: sky, fixed: true, sky: true });
    return out;
  }
  /** Puts a layer right over another ('': under all). What was said of it before goes, unless others were put by where it was. */
  function putOver(put, over) {
    if (put === over) return;
    const natural = base.sequence(screen), order = (list) => rows(sorted(natural, readPlaces({ layers: list }, keysOf)?.layers)).map((r) => r.ref).join('\n');
    let list = [...Object.values(partOf(screen)?.layers || {}), { put, over }];
    const wanted = order(list);
    for (let i = list.length - 1; i >= 0; i--) if (list[i].put === put) { const less = list.filter((_, k) => k !== i); if (order(less) === wanted) list = less; }
    base.change(() => { base.part(keyOf()).layers = Object.fromEntries(list.entries()); });
  }
  /** Moves a layer to before the row numbered `to` of the list as it is. */
  function moveRow(ref, to) {
    const all = rows(), me = all.find((r) => r.ref === ref);
    if (!me || me.fixed) return;
    const band = all.filter((r) => !r.fixed && r.window === me.window), rest = band.filter((r) => r !== me), before = band.slice(0, Math.max(0, band.findIndex((r) => r === all[to]))).filter((r) => r !== me).length, at = all[to] && band.includes(all[to]) ? before : to <= all.indexOf(band[0]) ? 0 : rest.length;
    if (at === band.indexOf(me)) return;
    putOver(ref, rest[at]?.ref || '');
  }
  const refPicked = () => { if (sel) return sel.group ? `group:${sel.group}` : sel.pic || `${sel.kind}:${(sel.at || []).map(Math.round).join(',')}`; const b = base.sel; return b ? (b.name ? b.key : ownRef(b)) : host.picPicked() || null; };
  const targetOfRow = (r) => (r.ref.startsWith('group:') ? { group: r.ref.slice(6) } : r.ops[0].key ? null : targetOf(r.ops[0]));
  const isHidden = (r) => (r.sky ? !base.sky.on : r.ops[0].k === 'own' ? !!r.ops[0].item?.hide : !r.ops[0].key && !!get(targetOfRow(r)).hide);   // (a box to type in can't be hidden)
  function hideRow(r, v) {
    if (r.sky) base.sky.set(!v); else if (r.ops[0].k === 'own') base.hideItem(r.ops[0].part, r.ops[0].id, v); else put(targetOfRow(r), 'hide', v || undefined);
  }
  function pickRow(r) { const o = r.ops[0], t = targetOfRow(r); if (r.sky) host.pickPic(host.pieceOf(o.p)); else if (o.key) { host.pickPic(null); base.pick(o); host.picked(); } else if (t.pic) host.pickPic(t.pic); else { pickThing(t); host.picked(); } }
  const nameOfRow = (r) => (r.sky ? 'The game’s sky' : r.ops[0].key ? base.nameOf(r.ops[0]) : nameOf(targetOfRow(r)));
  const ICONS = { eye: 'M1.5 8s2.4-4.3 6.5-4.3S14.5 8 14.5 8s-2.4 4.3-6.5 4.3S1.5 8 1.5 8zM8 6.1a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z', shut: 'M1.5 7s2.4 3.8 6.5 3.8S14.5 7 14.5 7M3.4 9.6 2.2 11.4M8 10.8v2.1M12.6 9.6l1.2 1.8', person: 'M8 2.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM3.6 14c0-3.2 1.7-5 4.4-5s4.4 1.8 4.4 5z', scroll: 'M3.5 2.5h9v11h-9zM5.5 5.5h5M5.5 8h5M5.5 10.5h3' };
  function icon(name) { const el = h('span', { class: 'layer-icon', 'aria-hidden': 'true' }); el.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`; return el; }
  let shut = false, find = '', scrolled = 0, tall = '', shown = null, wide = new Set(), dragged = null;
  /** The Layers panel: everything on the screen, the front first, to pick, hide and put in another order. */
  /** What is picked, as the first of several. */
  const pickedNow = (all, now) => { const r = all.find((x) => x.ref === now), m = r && !r.sky && thingOf(r.inside ? groupOp(r.ref.slice(6)) : r.ops[0]); return m ? [m] : []; };
  /** One of yours that isn't to be seen as the window is now: another tab's picture, the wide window's while it is small. The one that is picked always is. */
  const asleep = (o) => UI && !!o.key && !!o.item && !(base.sel?.key === o.key) && !o.item.hide && !isShown(o.item, { ...base.view(), part: spotsOf(screen)[0]?.part });
  let wakes = false;
  function layersSide() {
    if (!can()) return null;
    const all = rows(), now = refPicked(), list = h('div', { class: 'layer-list', role: 'listbox', 'aria-label': 'Layers, the front first', style: tall ? `height:${tall}` : null, onscroll: () => { scrolled = list.scrollTop; }, onpointerup: () => { tall = list.style.height; } }), clear = () => { for (const x of list.querySelectorAll('.drop-over, .drop-under')) x.classList.remove('drop-over', 'drop-under'); };
    const eye = (r) => { if (r.ops[0].k === 'box' || (r.sky && !base.sky.can)) return h('span'); const off = isHidden(r), n = nameOfRow(r); return h('button', { type: 'button', class: 'layer-eye', 'aria-pressed': !off, 'aria-label': `${off ? 'Show' : 'Hide'} ${n}`, title: off ? 'Hidden: click to show it' : 'Hide it', onclick: (e) => { e.stopPropagation(); hideRow(r, !off); } }, icon(off ? 'shut' : 'eye')); };
    const thumbOf = (r) => { const o = r.ops[0], i = o.item; if (r.inside) return h('span', { class: 'layer-pic' }, icon(r.ref === 'group:info' ? 'scroll' : 'person')); if (o.k === 'own' && i?.frames) return h('span', { class: 'layer-pic' }, h('img', { src: host.urlOf(Object.values(i.frames)[0]), alt: '', loading: 'lazy' })); if (o.k === 'i') return h('span', { class: 'layer-pic' }, host.thumbOf(o.p)); return h('span', { class: 'layer-pic' }, o.k === 'r' || o.k === 's' ? h('i', { style: `background:${o.c}` }) : o.k === 'box' ? '▭' : 'T'); };
    const row = (r, i, inner = false) => {
      const name = nameOfRow(r), el = h('div', { class: `layer${inner ? ' inner' : ''}${r.ref === now || inMany(thingOf(r.inside ? groupOp(r.ref.slice(6)) : r.ops[0]) || { key: '' }) ? ' on' : ''}${isHidden(r) ? ' off' : ''}`, role: 'option', tabindex: 0, 'aria-selected': r.ref === now, draggable: !r.fixed, title: r.fixed && !inner ? `${name}. It stays where it is in the order.` : name, 'data-ref': r.ref,
        onclick: (e) => { shown = r.ref; const m = (e.shiftKey || e.ctrlKey || e.metaKey) && !r.sky && thingOf(r.inside ? groupOp(r.ref.slice(6)) : r.ops[0]); if (m) { const was = many.length ? [] : pickedNow(all, now); host.several([...was, m]); } else pickRow(r); }, onkeydown: (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); shown = r.ref; pickRow(r); } if (e.target === el && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !r.fixed) { e.preventDefault(); step(r.ref, e.key === 'ArrowUp' ? -1 : 1); } },
        onmouseenter: () => host.pointAt(r.inside ? groupOp(r.ref.slice(6)) : r.ops[0]), onmouseleave: () => host.pointAt(null),
        ondragstart: (e) => { dragged = r.ref; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); }, ondragend: () => { dragged = null; clear(); },
        ondragover: (e) => { if (!dragged || inner) return; e.preventDefault(); clear(); const b = el.getBoundingClientRect(); el.classList.add(e.clientY < b.top + b.height / 2 ? 'drop-over' : 'drop-under'); },
        ondrop: (e) => { if (!dragged || inner) return; e.preventDefault(); const b = el.getBoundingClientRect(), d = dragged; dragged = null; clear(); shown = d; moveRow(d, i + (e.clientY < b.top + b.height / 2 ? 0 : 1)); } },
        r.inside?.length ? h('button', { type: 'button', class: 'layer-more', 'aria-expanded': wide.has(r.ref), 'aria-label': `What is in ${name}`, title: 'What is in it', onclick: (e) => { e.stopPropagation(); if (!wide.delete(r.ref)) wide.add(r.ref); host.side(); } }, wide.has(r.ref) ? '▾' : '▸') : h('span'), thumbOf(r), h('span', { class: 'layer-name' }, name), eye(r));
      return el;
    };
    // (what isn't to be seen as the window is now: the other tabs' pictures, the wide window's while it is small)
    const V = UI ? { ...base.view(), part: spotsOf(screen)[0]?.part } : null, sleepers = V ? all.filter((r) => r.ref !== now && r.ops.every((o) => o.key && o.item && !o.item.hide && !isShown(o.item, V))) : [], resting = new Set(sleepers.map((r) => r.ref));
    all.forEach((r, i) => { list.append(row(r, i)); if (r.inside && wide.has(r.ref)) for (const x of r.inside) list.append(row(x, i, true)); });
    const sift = () => { const q = find.trim().toLowerCase(); for (const el of list.children) el.hidden = q ? !el.querySelector('.layer-name').textContent.toLowerCase().includes(q) : !wakes && resting.has(el.dataset.ref); }, me = all.find((r) => r.ref === now), band = me && !me.fixed ? all.filter((r) => !r.fixed && r.window === me.window) : [], n = band.indexOf(me), b = (text, by, off, title) => base.btn(text, () => { shown = now; step(now, by); }, { disabled: !band.length || off, title });
    sift();
    requestAnimationFrame(() => { list.scrollTop = scrolled; if (now !== shown) { shown = now; const el = [...list.children].find((x) => x.dataset.ref === now); if (el && !el.hidden) { const t = el.offsetTop - list.offsetTop; if (t < list.scrollTop || t + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = t - list.clientHeight / 2; } } });
    return h('section', { class: `group look-layers${UI ? ' whole' : ''}` }, h(UI ? 'div' : 'details', UI ? null : { open: !shut, ontoggle: (e) => { shut = !e.target.open; } }, UI ? null : h('summary', null, 'Layers'), all.length > 12 ? h('input', { type: 'search', placeholder: 'Find a layer', 'aria-label': 'Find a layer', value: find, oninput: (e) => { find = e.target.value; sift(); } }) : null, list, sleepers.length ? h('button', { type: 'button', class: 'quiet', onclick: () => { wakes = !wakes; host.side(); } }, wakes ? 'Hide what isn’t showing now' : `Show ${sleepers.length} that aren’t showing now`) : null,
      h('div', { class: 'side-buttons' }, b('Front', -1e6, n === 0, 'Over everything'), b('Up', -1, n === 0, 'One up (Alt and the up arrow)'), b('Down', 1, n === band.length - 1, 'One down (Alt and the down arrow)'), b('Back', 1e6, n === band.length - 1, 'Under everything'),
        partOf(screen)?.layers ? base.btn('The game’s order', () => base.change(() => { delete base.part(keyOf()).layers; })) : null),
      h('p', { class: 'muted' }, 'The front is at the top. Drag one to put it over or under another. Click with Shift held to select several.')));
  }
  /** One up (-1) or down (1) among the layers, or as far as it goes. */
  function step(ref, by) {
    const all = rows(), me = all.find((r) => r.ref === ref), band = all.filter((r) => !r.fixed && r.window === me?.window), rest = band.filter((r) => r !== me), at = Math.max(0, Math.min(rest.length, band.indexOf(me) + by));
    if (me && !me.fixed && at !== band.indexOf(me)) putOver(ref, rest[at]?.ref || '');
  }
  /** A group as one thing on the canvas. */
  const groupOps = new Map(), groupOp = (name) => { const k = `${screen.id}:${name}`; if (!groupOps.has(k)) groupOps.set(k, { k: 'group', group: name, on: 'stage', ops: screen.ops.filter((o) => o.group === name) }); return groupOps.get(k); };
  /** What becomes of a drawing: as ruleFor has it, with a drag that is on. `d`: where it is, when a picture's own place was changed. */
  function ruleOf(o0, d = null) {
    if (o0.k === 'group') return null;
    const o = d ? { ...o0, x: d.x, y: d.y, w: d.w, h: d.h } : at(o0), g = o.group ? { name: o.group, ...GROUPS[o.group], body: bodyOf(o), lamp: !!o.lamp } : null;
    if (host.theirs() || !can()) return null;
    let r = ready ? ruleFor(ready, o.k === 'i' ? 'picture' : o.k === 't' ? 'text' : 'box', o.k === 't' ? o.t : o.p, o.x, o.y, o.k === 't' ? 0 : o.w, o.k === 't' ? 0 : o.h, g) : null;
    if (drag) {
      if (drag.target.many ? many.some((m) => m.t && goes(m.t, o0, d)) : goes(drag.target, o0, d)) r = { size: 1, see: 1, hide: false, ...r, dx: (r?.dx || 0) + drag.dx, dy: (r?.dy || 0) + drag.dy };
    }
    return r;
  }
  /** Whether a drawing goes along when this is dragged. */
  function goes(t, o0, d = null) {
    const o = d ? { ...o0, x: d.x, y: d.y, w: d.w, h: d.h } : at(o0), w = o.k === 't' ? 0 : o.w, hh = o.k === 't' ? 0 : o.h, g = o.group ? { name: o.group, ...GROUPS[o.group], body: bodyOf(o), lamp: !!o.lamp } : null;
    return t.group ? t.group === o.group && !(o.lamp && get(t).apart) : t.kind === 'area' ? inArea(t.at, o.x, o.y, w, hh, g) : t.kind === 'bar' ? o0.of === t.part || (t.part === 'chat' && ['log', 'line', 'list'].includes(o0.of)) : t.kind === 'spot' ? !g && inSpot(t.at, o.x, o.y, w, hh) : same(t, targetOf(o0));
  }
  const seeAll = () => (host.theirs() ? 1 : ready?.see ?? 1), face = () => (host.theirs() ? null : ready?.face);
  const fontOf = (o, r) => (host.theirs() ? o.f : fontFor(o.f, r, face()));
  /** Where a drawing is now. */
  function rectOf(o0) {
    if (o0.k === 'group') {
      // (the light on the one picked is far taller than what it is on)
      const all = o0.ops.filter((o) => !/\/effect\//.test(o.p || '') && !(o.lamp && get({ group: o0.group }).apart)).map(rectOf), x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y));
      return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
    }
    const o = at(o0), r = ruleOf(o0), k = r?.size || 1, dx = r?.dx || 0, dy = r?.dy || 0;
    if (o.k !== 't') return { x: o.x + dx - (o.w * (k - 1)) / 2, y: o.y + dy - (o.h * (k - 1)) / 2, w: o.w * k, h: o.h * k };
    pen.font = fontOf(o, r);
    const w = pen.measureText(wordsFor(o.t, r)).width, size = Number(/([\d.]+)px/.exec(pen.font)?.[1]) || 12;
    const al = r?.align || o.al;
    return { x: o.x + dx - (al === 'center' ? w / 2 : al === 'right' || al === 'end' ? w : 0), y: o.y + dy - (o.b === 'top' ? 0 : o.b === 'middle' ? size / 2 : size), w, h: size + 2 };
  }
  const seen = (d, t) => ({ x: d.x * t.kx + t.x, y: d.y * t.ky + t.y, w: d.w * t.kx, h: d.h * t.ky });
  /** Where what is picked is: its frame on the window (on the login as it is sized). */
  function selRects() {
    if (!sel) return [];
    if (sel.kind === 'area' || sel.kind === 'spot' || sel.kind === 'bar') { const m = get(sel).move || [0, 0]; return [seen({ x: sel.at[0] + m[0] + (drag?.dx || 0), y: sel.at[1] + m[1] + (drag?.dy || 0), w: sel.at[2], h: sel.at[3] }, putOf({ on: 'stage' }))]; }
    if (sel.group) { const o = groupOp(sel.group); return o.ops.length ? [seen(rectOf(o), putOf(o))] : []; }
    return screen.ops.filter((o) => o.k !== 'i' && same(sel, targetOf(o))).map((o) => seen(rectOf(o), putOf(o)));
  }
  const words = (t) => screen.ops.find((o) => o.k === 't' && same(t, targetOf(o)));
  const nameOf = (t) => (t.group ? GROUP_NAMES[t.group] : t.pic ? host.nameOf(t.pic) : t.kind === 'text' ? `“${(get(t).say || words(t)?.t || 'Text').trim().slice(0, 24)}”` : t.kind === 'bar' ? { chat: 'Chat', slots: 'Quick slots' }[t.part] : t.kind === 'spot' ? spotName(t) || NAMES.spot : NAMES[t.kind]);

  /** The colours of the texts and boxes in an area, each with what it is turned into. */
  function tints(t, r) {
    const [ax, ay, aw, ah] = t.at, map = r.tint || {}, dot = document.createElement('canvas').getContext('2d'), plain = (c) => { dot.fillStyle = '#000'; dot.fillStyle = c; return dot.fillStyle; };
    const there = [...new Set([...Object.keys(map), ...screen.ops.filter((o) => (o.k === 't' || o.k === 'r') && o.c && o.x >= ax && o.y >= ay && o.x <= ax + aw && o.y <= ay + ah).map((o) => plain(o.c))])].filter((c) => /^#[0-9a-f]{6}$/.test(c)).slice(0, 12);
    return there.length ? [h('p', { class: 'muted' }, 'The colours of what is written and filled in here:'), there.map((c) => base.colour(c, map[c] || c, (to) => write(t, (x) => { x.tint = { ...x.tint, [c]: to }; }), map[c] ? () => write(t, (x) => { const m = { ...x.tint }; delete m[c]; if (Object.keys(m).length) x.tint = m; else delete x.tint; }) : null))] : null;
  }
  /** The tools for one thing of the window; `more`: those a picture has already (moving it where every window has it). */
  function tools(t, { moves = true } = {}) {
    const r = get(t), o = t.kind === 'text' ? words(t) : t.kind === 'box' ? screen.ops.find((x) => x.k === 'r' && same(t, targetOf(x))) : null, m = r.move || [0, 0], area = t.kind === 'area' || t.kind === 'spot', set = (k, plain) => (v) => write(t, (x) => { if (v === plain) delete x[k]; else x[k] = v; });
    const say = base.live((v) => write(t, (x) => { if (v === o?.t || !v) delete x.say; else x.say = v; }));
    return [
      moves ? h('div', { class: 'look-move' }, base.number('Moved right', m[0], (v) => move(t, v - m[0], 0)), base.number('down', m[1], (v) => move(t, 0, v - m[1])), h('span', { class: 'muted' }, 'pixels, or drag it')) : null,
      t.kind === 'text' ? [h('label', { class: 'look-word' }, 'What it says', h('input', { type: 'text', maxLength: 200, value: r.say ?? o?.t ?? '', oninput: (e) => say.on(e.target.value), onchange: say.done })), h('p', { class: 'muted' }, 'For words that are always the same. For a number or a name, write {} where the game’s goes: “{} mesos”.'),
        base.colour('Colour', r.ink || o?.c, (c) => write(t, (x) => { x.ink = c; }), r.ink ? () => put(t, 'ink') : null), base.colour('Outline', r.edge, (c) => write(t, (x) => { x.edge = c; }), () => put(t, 'edge')),
        base.slide('Letters', Math.round(r.font || Number(/([\d.]+)px/.exec(o?.f || '')?.[1]) || 12), 6, 48, ' px', (v) => write(t, (x) => { x.font = v; })),
        base.choose('Written', r.align || '', [['', 'As it is'], ['left', 'from its place to the right'], ['center', 'with its middle on its place'], ['right', 'up to its place']], (v) => put(t, 'align', v || undefined)),
        base.choose('Font', r.face || '', [['', 'As it is'], ...FACES.map((f) => [f, f])], (v) => put(t, 'face', v || undefined)), base.tick('Bold', r.bold ?? /bold/.test(o?.f || ''), (v) => put(t, 'bold', v === /bold/.test(o?.f || '') ? undefined : v))] : null,
      t.kind === 'box' ? base.colour('Colour', r.ink || o?.c, (c) => write(t, (x) => { x.ink = c; }), r.ink ? () => put(t, 'ink') : null) : null,
      t.kind === 'area' ? tints(t, r) : null,
      isBar() && !(t.pic && host.isButton(t.pic)) ? base.choose('Keep to', r.hold || '', HOLD_NAMES, (v) => put(t, 'hold', v || undefined)) : null,
      t.kind === 'spot' ? h('div', { class: 'look-move' }, base.number('Room around it', r.room || 0, (v) => put(t, 'room', Math.max(0, Math.round(v)) || undefined)), h('span', { class: 'muted' }, 'pixels that take the mouse too')) : null,
      area || (t.pic && host.isSet(t.pic)) ? null : base.slide('Size', Math.round(r.size || 100), 25, 400, '%', set('size', 100)), base.slide('Solid', Math.round((r.see ?? 1) * 100), 0, 100, '%', (v) => set('see', 1)(v / 100)),
      t.pic && !host.isSet(t.pic) ? base.tick('Turned round', !!r.flip, (v) => put(t, 'flip', v || undefined)) : null,
      /^player/.test(t.group || '') ? base.tick('Its lamp stays where it is', !!r.apart, (v) => put(t, 'apart', v || undefined)) : null,
      h('div', { class: 'side-buttons' }, t.pic ? null : deleter(t, area), base.btn('Back as it was', () => { const id = idOf(t); if (id !== null) base.change(() => { delete base.part(keyOf()).pieces[id]; }); }, { disabled: idOf(t) === null }))];
  }
  function pieceSide() {
    if (!sel) return base.pieceSide();
    if (sel.kind === 'bar') return h('section', { class: 'group look-piece' }, h('h3', null, nameOf(sel)), h('p', { class: 'muted' }, 'Drag it, or say where it is under Window, How the bar is made.'));
    return h('section', { class: 'group look-piece' }, h('h3', null, nameOf(sel)), h('p', { class: 'muted' }, sel.group ? sel.group === 'info' ? 'The scroll with all that is told of the character picked. It moves the same whichever is picked.' : sel.group.includes('.') ? /\.(map|book|cards)$/.test(sel.group) ? 'It is drawn by the game as it is now. Drag it, make it larger, or delete it.' : 'Whoever stands here in the game. Drag it, make it larger, or delete it.' : 'Whoever stands in this place, on every page: the character with its name, its lights and its lamp. It is picked where you put it.' : sel.kind === 'spot' ? `${{ slot: 'A slot: the item in it', row: 'A row: its icon and words', tab: 'A tab with its name' }[spots().find((s) => same(spotRule(s), sel))?.kind || 'slot']}, and where it is clicked${/Tab/.test(nameOf(sel)) ? '' : ' and dropped on'}.` : sel.kind === 'area' ? 'Everything wholly inside the frame: pictures, text, icons, and where they are clicked. It goes for every page of it.' : sel.kind === 'text' ? UI ? 'What this window writes here, on every page of it.' : 'What the login writes here.' : UI ? 'A plain box this window fills with a colour.' : 'A plain box the login fills with a colour.'), tools(sel));
  }
  /** The window itself: its size, how solid it is, its font, what is yours on it and what was changed in it. */
  /** The size of the screen the bar is shown on, and whether that size has a bar of its own. */
  function sizeSide() {
    if (!isBar()) return UI ? null : base.sizeSide();
    const key = keyOf(), own = key === `StatusBar@${named(bar, 'x')}`, SIZES = [[800, 600], [1024, 768], [1280, 720], [1280, 960], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440]], all = versions().map((k) => k.split('@')[1].split('x').map(Number)), some = [...SIZES];
    for (const v of [...all, bar]) if (!some.some((x) => named(x) === named(v))) some.push(v);
    some.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const go = (v) => { bar = v; sel = null; base.pick(null); host.sized(); }, put = [...bar], num = (i, label) => h('label', null, label, h('input', { type: 'number', min: [800, 400][i], max: [3840, 2160][i], value: bar[i], onchange: (e) => { put[i] = Math.max([800, 400][i], Math.min([3840, 2160][i], Math.round(Number(e.target.value)) || bar[i])); } }));
    return h('section', { class: 'group look-size' }, h('h3', null, 'Size of the screen'),
      h('select', { 'aria-label': 'Size of the screen', onchange: (e) => go(e.target.value.split('x').map(Number)) }, some.map((v) => h('option', { value: named(v, 'x'), selected: named(v) === named(bar) }, `${named(v, ' by ')}${all.some((x) => named(x) === named(v)) ? ' (has its own bar)' : named(v) === '800 × 600' ? ' (the game’s)' : ''}`))),
      h('div', { class: 'look-move' }, num(0, 'Or'), num(1, 'by'), base.btn('Use it', () => go(put))),
      h('p', { class: 'muted' }, own ? `This is the bar for screens of ${named(bar, ' by ')} and larger${all.length > 1 ? ', up to the next size with one of its own' : ''}. What you move or add here is for those only.`
        : key === 'StatusBar' ? 'This is the bar for every size without one of its own: what you move or add here shows on all of those.' : `This size uses the bar for ${key.split('@')[1].replace('x', ' by ')}: changes here are to that one.`),
      h('div', { class: 'side-buttons' }, own ? base.btn('Remove this version', () => { if (confirm(`Remove the bar for ${named(bar, ' by ')}? That size goes back to the one it had before (you can undo it).`)) { base.change(() => { delete base.data().places[key]; }); host.sized(); } })
        : base.btn(`Make a version for ${named(bar, ' by ')}`, () => { const from = structuredClone(partOf(screen) || {}); base.change(() => { Object.assign(base.part(`StatusBar@${named(bar, 'x')}`), from); }); host.sized(); toast(`The bar has a version for ${named(bar, ' by ')} now, begun from the one it had.`); }, { class: 'primary', disabled: named(bar) === '800 × 600', title: 'It begins as the bar is here, and can then be changed by itself' })),
      h('p', { class: 'muted' }, 'It is the Screen Size option of the game, divided by its UI Size. Pictures given to a button or background are in every version; to have another only here, hide the piece here and add your own.'));
  }
  function windowSide() {
    if (!UI) return h('section', { class: 'group' }, h('h3', null, 'Pieces of this screen'), h('p', { class: 'muted' }, 'With Move, drag any piece. Drag across the background to take in everything there (the whole channel list, say) and move it together.'), changedHere());
    const w = base.has(keyOf()), set = (k, plain) => (v) => { const p = base.part(keyOf()); if (v === plain) delete p[k]; else p[k] = v; }, tip = !can();
    return [menuSide(), h('section', { class: 'group' }, h('h3', null, isBar() ? 'The bar' : 'This window'),
      tip ? null : base.slide('Size', Math.round(w.size || 100), 50, 300, '%', (v) => { set('size', 100)(v); host.resized(true); }), base.slide('Solid', Math.round((w.see ?? 1) * 100), 0, 100, '%', (v) => set('see', 1)(v / 100)),
      screen.cls === 'EquipWin' ? base.tick('The pets on a page of the window, not beside it', petPage(base.data()), petsOn) : null,
      screen.cls === 'SkillWin' ? classSide() : null,
      base.choose('Font', w.face || '', [['', 'The game’s'], ...FACES.map((f) => [f, f])], (v) => base.change(() => set('face', '')(v))),
      tip ? h('p', { class: 'muted' }, 'A tooltip is as large as what is in it, so its pieces can’t be moved one by one.') : [
        changedHere()])];
  }
  /** The pets' things on a page of their own or beside the window: where your equipment's slots are counts for that page then. */
  function petsOn(on) {
    base.change(() => { const p = base.part(keyOf()); if (on) p.pets = 'page'; else delete p.pets; for (const r of Object.values(p.pieces || {})) if (r.kind === 'spot') { if (on && !r.part) r.part = 'worn'; else if (!on && r.part === 'worn') delete r.part; } });
    if (on && !ownTabs()) toast('The game’s button goes from one page to the other. For tabs of your own, add two pictures that open tab 1 and tab 2.');
    host.resized(true);
  }
  /** Deletes a piece of the game's: a look can only leave it out, so it can always be put back. */
  /** Left out (or not) of the window; of the bar in each of its sizes, or it would still be there on another screen. */
  const leaveOut = (t, v) => putAll(t, 'hide', v);
  const putAll = (t, k, v) => base.change(() => writeAll(t, (r) => { if (v === undefined) delete r[k]; else r[k] = v; }));
  /** What a button of the game's does, when it is shown and where it keeps to; `states`: the rows of its other pictures. */
  const doesSide = (t, states) => (UI && can() && t.pic && host.isButton(t.pic) ? buttonSide(get(t), { choose: base.choose, isBar: isBar(), pages: pages(), states }, (k, v) => (k === 'hold' ? put : putAll)(t, k, v)) : null);
  const deleter = (t, area = false) => (get(t).hide ? base.btn('Put it back', () => leaveOut(t, undefined), { class: 'primary' })
    : base.btn(area ? 'Delete all that is in it' : 'Delete', () => gone(t), { class: 'danger', title: 'Players don’t have it any more here, to see or to click (the Delete key does this too)' }));
  function gone(t) {
    if (t.kind === 'bar') return;
    leaveOut(t, true);
    toast(`${nameOf(t)}: deleted.${isBar() && versions().length ? ' It is gone from every size of the bar.' : ''} Undo brings it back, or its eye in Layers.`);
  }
  function changedHere() {
    const rules = Object.values(pieces()).filter((r) => r.kind !== 'spot');
    return rules.length ? h('div', { class: 'login-items' }, h('span', { class: 'muted' }, 'Moved or changed here'), rules.map((r) => base.btn(`${nameOf(r)}${r.hide ? ' (deleted)' : ''}`, () => { if (r.pic) host.pickPic(r.pic); else { pickThing(r.group ? { group: r.group } : { kind: r.kind, at: r.at, ...(r.part ? { part: r.part } : null) }); host.picked(); } }))) : null;
  }
  function pickThing(t) { base.pick(null); sel = t; many = []; }
  /** An area drawn across a box takes in all of it, not the few of its nine small pictures that are inside: those would be torn off. */
  function whole([x, y, w, h]) {
    const boxes = []; let last = null;
    for (const o0 of screen.ops) {
      const set = o0.k === 'i' ? host.pieceOf(o0.p) : null;
      if (!set || !host.isSet(set)) { last = null; continue; }
      const o = at(o0);
      if (last?.set !== set) boxes.push(last = { set, parts: [], x: o.x, y: o.y, r: o.x, b: o.y });
      last.parts.push(o); last.x = Math.min(last.x, o.x); last.y = Math.min(last.y, o.y); last.r = Math.max(last.r, o.x + o.w); last.b = Math.max(last.b, o.y + o.h);
    }
    let r = x + w, b = y + h;
    const inside = (o) => o.x >= x - 1 && o.y >= y - 1 && o.x + o.w <= r + 1 && o.y + o.h <= b + 1;
    for (let i = 0, more = true; more && i < 5; i++) {
      more = false;
      for (const s of boxes) {
        if (isGround(screen, s.r - s.x, s.b - s.y) || !s.parts.some(inside) || s.parts.every(inside)) continue;
        x = Math.min(x, s.x); y = Math.min(y, s.y); r = Math.max(r, s.r); b = Math.max(b, s.b); more = true;
      }
    }
    return [x, y, r - x, b - y].map(Math.round);
  }
  return { ...base, menuSide, barSizes: () => versions().map((k) => k.split('@')[1]), prepare: (all) => { everyScreen = all; base.prepare(all); }, pageBar, classBar, tellClass, asleep, chatLine: () => { const B = host.theirs() ? null : ready?.bar; return B?.chat ? barParts(B, edgeAt()).line : [0, 536, 566, 22]; }, onLine: (key) => partOf(screen)?.pictures?.[key.split(':').pop()]?.hold === 'line', sequence, ruleOf, rectOf, fontOf, wordsFor, seeAll, targetOf, selRects, tools, deleter, gone, doesSide, pieceSide, windowSide, spotSide, spotUnder, nameOf2: nameOf, spotsNow: () => (host.theirs() ? [] : spots().map((s) => ({ target: spotRule(s), name: s.name, kind: s.kind, box: seen(spotAt(s), putOf({ on: 'stage' })) }))), spotBox: (n) => spotAt(spots().find((s) => s.name === n)), spotNamed: (n) => { const s = spots().find((v) => v.name.toLowerCase() === String(n).toLowerCase()); return s ? spotRule(s) : null; }, placeSpot: (t, x, y) => base.change(() => write(t, (r) => { r.move = [Math.round(x - t.at[0]), Math.round(y - t.at[1])]; })), layersSide, groupOp, can, move, whole, pickThing,
    at: (s) => { screen = s; base.at(s); }, pick: (e) => { sel = null; many = []; base.pick(e); }, get many() { return many; }, within, manySide, moveMany, dropMany,
    selectAll: (list, add, again = false) => { base.pick(null); sel = null; if (!add) many = []; addMany(list, again); }, thingOf, isFrame: (o) => !o.key && !!menuKey(screen) && o === menuBack(screen), goesWith: (m, o) => (m.key ? o.key === m.key : !o.key && goes(m.t, o)), groupOp, spotRect: (t) => { const s = spots().find((x) => same(spotRule(x), t)); return s ? seen(spotAt(s), putOf({ on: 'stage' })) : null; }, isPicked: (o) => same(sel, targetOf(o)),
    shift, putOf, sizeSide, keyOf, isBar, versionsOf: (cls) => Object.keys(base.data().places || {}).filter((k) => k === cls || k.startsWith(`${cls}@`)),
    canvas: () => (isBar() ? { w: bar[0], h: bar[1] } : null),
    // for whoever changes it without the page (ai/tools/ui.mjs)
    rowsOf: rows, nameOfRow, isHidden, targetOfRow, hideRow, put, putOver, sizeBar: (size) => { bar = size; }, partNow: () => base.part(keyOf()),
    ...(UI ? { boardOf: () => null, screenSide: () => null, wholeSide: () => null } : null),
    nameOf: (e) => (e.key ? base.nameOf(e) : nameOf(targetOf(e))),
    moveBy: (dx, dy) => { if (many.length) moveMany(dx, dy); else if (sel) { if (dx || dy) move(sel, dx, dy); } else base.moveBy(dx, dy); },
    remove: () => { if (sel) gone(sel); else base.remove(); },
    scale: () => (host.theirs() || isBar() ? 1 : ready?.k || 1),
    get sel() { return sel ? { ...sel, thing: true, key: 'thing' } : base.sel; },
    set drag(v) { if (v?.target) { drag = v; base.drag = v.target.many ? { keys: new Set(many.map((m) => m.key).filter(Boolean)), dx: v.dx, dy: v.dy } : null; } else { drag = null; base.drag = v; } }, get drag() { return drag || base.drag; },
    changedIn: (s) => (UI ? Object.keys(base.data().places || {}).some((k) => k === s.cls || k.startsWith(`${s.cls}@`)) : base.changedIn(s)),
    changes() {
      const out = UI ? [] : base.changes(), all = (UI ? base.data().places : base.data().screens) || {};
      for (const [cls, p] of Object.entries(all)) {
        const [name, size] = cls.split('@'), win = UI ? `${host.windowName(name)}${size ? `, ${size.replace('x', ' by ')}` : ''}` : LOGIN_STEPS[cls], take = (fn) => () => base.change(() => { fn(base.part(cls)); });
        if (UI) for (const [k, name] of [['size', 'its size'], ['see', 'how solid it is'], ['face', 'its font']]) if (p[k] !== undefined) out.push({ name: `${win}: ${name}`, take: take((x) => { delete x[k]; }) });
        if (Object.values(p.pieces || {}).some((r) => r.kind === 'spot')) out.push({ name: `${win}: where its slots and tabs are`, take: take((x) => { for (const [id, r] of Object.entries(x.pieces)) if (r.kind === 'spot') delete x.pieces[id]; }) });
        for (const [id, r] of Object.entries(p.pieces || {})) if (r.kind !== 'spot') out.push({ name: `${win}: ${r.group ? GROUP_NAMES[r.group] : r.pic ? host.nameOf(r.pic) : r.say ? `“${r.say.slice(0, 24)}”` : NAMES[r.kind]}${r.hide ? ' (hidden)' : r.move ? ' (moved)' : ''}`, take: take((x) => { delete x.pieces[id]; }) });
        if (p.layers) out.push({ name: `${win}: the order of its layers`, take: take((x) => { delete x.layers; }) });
        if (UI) for (const [id, i] of Object.entries(p.pictures || {})) out.push({ name: `${win}: ${i.name || (i.text ? `“${i.text.slice(0, 24)}”` : 'Picture')}`, take: take((x) => { delete x.pictures[id]; }) });
      }
      return out;
    } };
}
