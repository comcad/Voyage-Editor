/**
 * Copy and paste on a window's canvas: what is selected, in the game's look or in yours, becomes things of your own on whatever
 * window it is pasted on. A button comes with its pictures under the mouse and pressed and does what it did, a text that tells
 * something of the character goes on telling it. Copying writes nothing: the pictures are kept when they are pasted.
 */
import { canvasOf } from './uiart.js';

/** What the game's buttons open, by where their pictures are. */
const OPENS = {
  'StatusBar.img/BtShop': 'cashshop', 'StatusBar.img/BtNPT': 'mts', 'StatusBar.img/BtClaim': 'report', 'StatusBar.img/BtMenu': 'menu', 'StatusBar.img/BtShort': 'shortcut', 'StatusBar.img/EquipKey': 'equip', 'StatusBar.img/InvenKey': 'inventory',
  'StatusBar.img/StatKey': 'stat', 'StatusBar.img/SkillKey': 'skill', 'StatusBar.img/KeySet': 'keyconfig', 'StatusBar.img/QuickSlot': 'slots', 'UIWindow.img/GameMenu/BtChannel': 'channel', 'UIWindow.img/GameMenu/BtGameOpt': 'gameopt',
  'UIWindow.img/GameMenu/BtSysOpt': 'sysopt', 'UIWindow.img/GameMenu/BtQuit': 'quit', 'UIWindow.img/ShortCut/BtItem': 'inventory', 'UIWindow.img/ShortCut/BtEquip': 'equip', 'UIWindow.img/ShortCut/BtStat': 'stat', 'UIWindow.img/ShortCut/BtSkill': 'skill',
  'UIWindow.img/ShortCut/BtComm': 'userlist', 'UIWindow.img/ShortCut/BtQuest': 'quest', 'UIWindow.img/ShortCut/BtMobbook': 'monsterbook', 'UIWindow.img/ShortCut/BtMessenger': 'messenger', 'UIWindow.img/MiniMap/BtMap': 'worldmap', 'UIWindow.img/Item/BtCashshop': 'cashshop',
};
/** What a button of the game's does as one of yours, or null: `base` is where it is (UI/StatusBar.img/BtMenu). */
export const opens = (base) => OPENS[base.replace(/^UI\//, '')] || (/\/(BtClose|BtExit|BtCancel2?|btCancel)$/.test(base) ? 'close' : null);
/** The game's texts that tell something of the character: by window and where they are. */
const TELLS = {
  StatusBar: { '87,568': '{job}', '87,582': '{name}' }, InventoryWin: { '135,268': '{mesos}' },
  StatWin: { '61,44': '{name}', '61,90': '{level}', '61,107': '{guild}', '61,126': '{hp} / {maxhp}', '61,144': '{mp} / {maxmp}', '61,162': '{exp} ({exp%}%)', '61,180': '{fame}', '85,226': '{ap}', '61,255': '{total.str}', '61,273': '{total.dex}', '61,291': '{total.int}', '61,309': '{total.luk}', '253,163': '{attack.range}', '253,181': '{combat.wdef}', '253,199': '{combat.matk}', '253,217': '{combat.mdef}', '253,235': '{combat.acc}', '253,253': '{combat.avoid}', '253,271': '{combat.hands}', '253,289': '{combat.speed}%', '253,307': '{combat.jump}%' },
};
const FACES = ['Arial', 'Tahoma', 'Georgia', 'Verdana', 'Courier New', 'Impact', 'Comic Sans MS'];
const hex = (c) => { const g = canvasOf(1, 1).getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1, 1); const [r, b, l, a] = g.getImageData(0, 0, 1, 1).data; return a ? `#${[r, b, l].map((v) => v.toString(16).padStart(2, '0')).join('')}` : '#000000'; };
/** A text of the game's as one of yours. `at`: where it is put ([x, y] of its point), `r`: what the look says of it, `font`: as it is drawn. */
export function textItem(cls, o, [x, y], r, font, says) {
  const size = Math.round(Number(/([\d.]+)px/.exec(font)?.[1]) || 12), face = FACES.find((f) => font.replace(/^.*px\s*/, '').startsWith(f) || font.includes(`"${f}"`)), al = r?.align || o.al, tells = says === o.t ? TELLS[cls]?.[`${o.x},${o.y}`] : null;
  const i = { text: tells || says, x: Math.round(x), y: Math.round(y - (o.b === 'top' ? 0 : o.b === 'middle' ? size / 2 : size * 0.9)), font: Math.max(6, size), ink: hex(r?.ink || o.c), at: 'front' };
  if (/\bbold\b/.test(font)) i.bold = true;
  if (face && face !== 'Arial') i.face = face;
  if (al === 'center') i.align = 'center'; else if (al === 'right' || al === 'end') i.align = 'right';
  if (r?.edge) i.edge = r.edge;
  return i;
}
/**
 * The pictures of a piece on one canvas each, all of the same size, so that they lie on each other as they do in the game.
 * `states`: { frames: { px, origin }, over, down }, `to`: { x, y, w, h, flip, crop } where the first is drawn. Gives { x, y, frames, over, down }.
 */
export function picturesOf(states, to) {
  const first = states.frames, crop = to.crop, kx = to.w / (crop ? crop[2] : first.px.width), ky = to.h / (crop ? crop[3] : first.px.height), all = Object.entries(states).filter(([, s]) => s?.px);
  const at = ({ px, origin = [0, 0] }) => (crop ? [0, 0, to.w, to.h] : [(first.origin[0] - origin[0]) * kx, (first.origin[1] - origin[1]) * ky, px.width * kx, px.height * ky]);
  const boxes = all.map(([, s]) => at(s)), x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), w = Math.max(1, Math.round(Math.max(...boxes.map((b) => b[0] + b[2])) - x0)), h = Math.max(1, Math.round(Math.max(...boxes.map((b) => b[1] + b[3])) - y0)), out = {};
  all.forEach(([k, s], n) => {
    const c = canvasOf(w, h), g = c.getContext('2d'), [bx, by, bw, bh] = boxes[n];
    g.imageSmoothingEnabled = false;
    if (to.flip) { g.translate(w, 0); g.scale(-1, 1); }
    if (crop) g.drawImage(s.px, ...crop, 0, 0, to.w, to.h); else g.drawImage(s.px, Math.round(bx - x0), Math.round(by - y0), Math.round(bw), Math.round(bh));
    out[k] = c;
  });
  return { x: Math.round(to.x + (to.flip ? 0 : x0)), y: Math.round(to.y + y0), ...out };
}
/** A plain box of a window as a picture. */
export function boxPicture(o, b, colour) {
  const w = Math.max(1, Math.round(b.w)), h = Math.max(1, Math.round(b.h)), c = canvasOf(w, h), g = c.getContext('2d');
  if (o.k === 'r') { g.fillStyle = colour; g.fillRect(0, 0, w, h); } else { g.strokeStyle = colour; g.strokeRect(0.5, 0.5, w - 1, h - 1); }
  return c;
}
/**
 * The copied things as they go on a window: `clip` is { cls, theirs, things: [{ item, x, y, w, h, mine }] }, `to` the window's { cls, w, h, bar },
 * `n` how often it was pasted there before. On the window they are from they stay where they were (one more, a little beside it, when it is
 * yours already); on another one too, if they are within it, or else in its middle.
 */
export function placedOn(clip, to, n) {
  const all = clip.things, x0 = Math.min(...all.map((t) => t.x)), y0 = Math.min(...all.map((t) => t.y)), x1 = Math.max(...all.map((t) => t.x + t.w)), y1 = Math.max(...all.map((t) => t.y + t.h)), here = clip.cls === to.cls;
  let dx = (n + (here && !clip.theirs ? 1 : 0)) * 12, dy = dx;
  if (!here && (x0 < 0 || y0 < 0 || x1 > to.w || y1 > to.h)) { dx += Math.round((to.w - x1 - x0) / 2); dy += Math.round((to.h - y1 - y0) / 2); }
  return all.map((t) => {
    const i = { ...t.item };
    for (const k of ['jobs', 'glyphs', 'drift', 'bob']) if (i[k]) i[k] = structuredClone(i[k]);
    if (t.mine && !here) {
      // (what only means something where it was: at an edge of the screen, in a menu, on a tab)
      for (const k of ['hold', 'when', 'part', 'jobs']) delete i[k];
      if (!['back', 'front', undefined].includes(i.at)) i.at = 'front';
      if (/^(tab|page)-/.test(i.does || '')) delete i.does;
      i.x = Math.round(t.x + (i.shows === 'me' || i.align === 'center' ? t.w / 2 : i.align === 'right' ? t.w : 0)); i.y = Math.round(t.y + (i.shows === 'me' ? t.h : 0));
    }
    if (to.bar && i.does === 'close') delete i.does;
    i.x = Math.round((i.x || 0) + dx); i.y = Math.round((i.y || 0) + dy);
    return i;
  });
}
