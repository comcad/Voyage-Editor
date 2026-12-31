/**
 * How pictures are looked at, on every tab and in every window of the editor: what is behind them (so that white shows
 * on dark and dark on light), whether what is only faintly there is shown strong, and whether their outline is drawn,
 * also around one with nothing on it at all. It is only how they look here: no picture is changed by it. Kept in this browser.
 */
import { h } from './ui.js';

const KEY = 'voyageEditor:see', checks = (a, b, n = 16) => `repeating-conic-gradient(${a} 0% 25%, ${b} 0% 50%) 50% / ${n}px ${n}px`;
const BEHIND = [['', 'As usual', null], ['light', 'Light checks', checks('#fff', '#d4d7dc')], ['dark', 'Dark checks', checks('#24272d', '#3a3e46')], ['white', 'White', '#fff'], ['black', 'Black', '#000'], ['green', 'Green', '#1fbf4a'], ['pink', 'Pink', '#ff3fd0']];
const heard = new Set();
let now = { behind: '', faint: false, edges: false };
try { now = { ...now, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* storage blocked */ }

/** What is behind them, as CSS (null: as usual); whether faint is shown strong; whether outlines are drawn. */
export const seeNow = () => ({ ...now, css: BEHIND.find(([k]) => k === now.behind)?.[2] || (/^#[0-9a-f]{6}$/i.test(now.behind) ? now.behind : null) });
/** Calls fn whenever it changes, for what paints itself. */
export const whenSeen = (fn) => heard.add(fn);

function wear() {
  const { css, faint, edges } = seeNow(), to = document.documentElement;
  if (css) to.style.setProperty('--behind', css); else to.style.removeProperty('--behind');
  to.classList.toggle('see-behind', !!css); to.classList.toggle('see-faint', faint); to.classList.toggle('see-edges', edges);
}
function set(what) { now = { ...now, ...what }; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* storage blocked */ } wear(); for (const fn of heard) fn(); }

/** The filters: a faint pixel (nearly) solid, and a line around all that is there at all. */
export function seeStart() {
  const box = h('div', { hidden: false, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' });
  const strong = '<feComponentTransfer><feFuncA type="gamma" amplitude="1" exponent="0.3"/></feComponentTransfer>';
  const line = (from) => `<feComponentTransfer in="${from}" result="on"><feFuncA type="linear" slope="255"/></feComponentTransfer><feMorphology in="on" operator="dilate" radius="1" result="fat"/><feComposite in="fat" in2="on" operator="out" result="rim"/><feFlood flood-color="#ff2fa0"/><feComposite in2="rim" operator="in" result="line"/><feMerge><feMergeNode in="${from}"/><feMergeNode in="line"/></feMerge>`;
  const open = (id) => `<filter id="${id}" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">`;
  box.innerHTML = `<svg width="0" height="0">${open('see-faint')}${strong}</filter>${open('see-edges')}${line('SourceGraphic')}</filter>${open('see-both')}${strong.replace('<feComponentTransfer>', '<feComponentTransfer result="strong">')}${line('strong')}</filter></svg>`;
  document.body.append(box);
  wear();
}

/** The rows of its menu. */
const tick = (on, name) => `${on ? '✓' : ' '} ${name}`;
export function seeRows() {
  const own = !BEHIND.some(([k]) => k === now.behind);
  return [
    [tick(now.faint, 'Show faint parts strong'), () => set({ faint: !now.faint }), false, 'What is nearly see-through is drawn nearly solid, so that you can see it. Only here: the picture stays as it is'],
    [tick(now.edges, 'Outline what is there'), () => set({ edges: !now.edges }), false, 'A pink line around every picture’s pixels, and a dashed one around a picture that is see-through all over'],
    ...BEHIND.map(([k, name]) => [tick(now.behind === k, `Behind them: ${name.toLowerCase()}`), () => set({ behind: k }), false, null, k === '' ? 'menu-split' : null]),
    [tick(own, 'Behind them: a colour...'), () => { const i = h('input', { type: 'color', value: own ? now.behind : '#4060a0', style: 'position:fixed;left:50%;top:40%;opacity:0', oninput: () => set({ behind: i.value }), onchange: () => i.remove() }); document.body.append(i); i.click(); }],
  ];
}
