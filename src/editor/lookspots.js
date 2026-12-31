/**
 * Where each window has its slots, the rows of its lists and its tabs, for the UI tab to show and move them: a rule of
 * kind 'spot' (lookrules.js) for each that isn't where the game has it. The numbers are the client's (src/ui/player/
 * inventory.js, equip.js, skill.js, npc/dialogs.js, trade/, cash/cashtrade.js, social/wedding.js). Tabs are found from
 * what the window draws, so every window with a strip of them has them.
 */
const grid = (name, x, y, dx, dy, cols, rows, w = 32, h = 32, from = 1) => Array.from({ length: cols * rows }, (_, i) => ({ kind: 'slot', name: `${name} ${from + i}`, at: [x + dx * (i % cols), y + dy * Math.floor(i / cols), w, h] }));
const rows = (name, x, y, w, h, n, dy = 40) => grid(name, x, y, 0, dy, 1, n, w, h).map((s) => ({ ...s, kind: 'row' }));
const EQUIP = { Cap: [1, 0], Medal: [0, 1], Forehead: [1, 1], 'Ring 1': [3, 1], 'Ring 2': [4, 1], 'Eye accessory': [2, 2], 'Ear accessory': [3, 2], Mantle: [0, 3], Clothes: [1, 3], Pendant: [2, 3], Weapon: [3, 3], Shield: [4, 3],
  Gloves: [0, 4], Pants: [1, 4], Belt: [2, 4], 'Ring 3': [3, 4], 'Ring 4': [4, 4], Shoes: [2, 5], 'Taming mob': [0, 6], Saddle: [1, 6], 'Mob equip': [2, 6], 'Pet equip': [3, 6], 'Hit numbers': [4, 0] };
const SLOTS = {
  inventory: () => grid('Slot', 8, 50, 36, 34, 4, 6),
  'inventory.full': () => [0, 1, 2, 3].flatMap((b) => grid('Slot', 8 + 149 * b, 50, 36, 34, 4, 6, 32, 32, 1 + 24 * b)),
  equip: () => Object.entries(EQUIP).map(([name, [c, r]]) => ({ kind: 'slot', name, at: [5 + c * 33, 35 + r * 33, 32, 32] })),
  skill: () => rows('Skill', 7, 99, 146, 38, 4), 'skill.macro': () => rows('Skill', 7, 99, 146, 38, 4),
  shop: () => [...rows('For sale', 6, 126, 200, 39, 9), ...rows('Yours', 236, 126, 200, 39, 9)],
  storage: () => [...rows('Stored', 6, 87, 200, 39, 5), ...rows('Yours', 236, 127, 200, 39, 4)],
  fredrick: () => rows('Kept', 7, 88, 200, 39, 5),
  trade: () => [6, 170].flatMap((x, i) => grid(i ? 'Yours' : 'Theirs', x + 1, 128, 39, 38, 3, 3, 36, 36)),
  cashtrade: () => [6, 207].flatMap((x, i) => rows(i ? 'Yours' : 'Theirs', x, 131, 190, 39, 5)),
  playershop: () => rows('For sale', 6, 157, 200, 39, 5), merchant: () => rows('For sale', 6, 157, 200, 39, 5),
  wedgift: () => [...rows('Received', 7, 198, 190, 39, 2), ...rows('Yours', 236, 100, 200, 39, 4)],
};
/** Which way a window is, for the two that share their rules but not their slots. */
const PART = { inventory: 'small', 'inventory.full': 'full' };

/** The tabs a window draws: a strip of Basic.img's pieces (a cap, then a fill and an edge for each), or a picture for each. */
function tabsOf(screen) {
  const strips = new Map(), own = [];
  for (const o of screen.ops) {
    if (o.k !== 'i') continue;
    if (/^UI\/Basic\.img\/Tab\d*\/(left|fill|middle|right)\d$/.test(o.p)) { const k = o.p.split('/')[2] + ':' + o.y; if (!strips.has(k)) strips.set(k, []); strips.get(k).push(o); }
    else if (/\/Tab\w*\/(enabled|disabled|selected|normal|Enable|Disable)\/\d$/.test(o.p)) own.push(o);
  }
  const all = [];
  for (const list of strips.values()) {
    list.sort((a, b) => a.x - b.x);
    let tab = null;
    for (const o of list) {
      const part = o.p.split('/')[3];
      if (part.startsWith('left')) tab = { x: o.x, y: o.y, h: o.h, r: o.x + o.w, cap: o.w, open: true };
      else if (part.startsWith('fill')) { if (!tab?.open) tab = { x: o.x, y: o.y, h: o.h }; tab.open = false; tab.r = o.x + o.w; tab.done = false; }
      else if (tab) { tab.r = o.x + o.w; tab.open = false; if (!all.includes(tab)) all.push(tab); }
    }
  }
  if (!all.length) for (const o of own.sort((a, b) => a.x - b.x)) all.push({ x: o.x, y: o.y, h: o.h, r: o.x + o.w });
  return all.map((t, i) => ({ kind: 'tab', name: `Tab ${i + 1}`, at: [t.x, t.y, t.r - t.x, t.h], ...(t.cap ? { cap: t.cap } : null) }));
}
const made = new Map();
/** All that has a place of its own on a window: [{ kind: 'slot' | 'row' | 'tab', name, at: [x, y, w, h], part, cap (how far in a strip's first tab begins) }]. */
export function spotsOf(screen) {
  if (!screen?.ops) return [];
  if (!made.has(screen.id)) made.set(screen.id, /^(bar|login|cashshop|mts|tip)(\.|$)/.test(screen.id) ? [] : [...(SLOTS[screen.id]?.() || []), ...tabsOf(screen)].map((s) => (PART[screen.id] ? { ...s, part: PART[screen.id] } : s)));
  return made.get(screen.id);
}
export const KINDS = { slot: ['Slot', 'slots'], row: ['Row', 'rows'], tab: ['Tab', 'tabs'] };
