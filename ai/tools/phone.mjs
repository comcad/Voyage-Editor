/**
 * The phone's UI (MOBILE UI) for the AI tools: what its screens are made of, and changing it. It is HTML, which only a browser
 * draws: a page of the editor that is open takes the picture (src/editor/phoneshot.js), and with none open what a piece
 * looks like is told as its style sheet has it (public/ui-mobile.json, as looksphone.js shows).
 */
import { COLOURS } from '../../src/editor/uilook.js';
import { IN_CSS, SELECTOR, cssColour, ruleCss } from '../../src/editor/mobilecss.js';
import { recolourText } from '../../src/editor/uiart.js';
import { NAMES, phoneName } from '../../src/editor/looksphone.js';
import { loadImage } from '@napi-rs/canvas';
import { api, isObj, knownWords, nameOf, read, slug, wrong } from '../kit.mjs';
import { SOURCE, RECOLOUR, make, keep } from '../pics.mjs';
import { canvasOf } from '../draw.mjs';

let data = null, sheet = null;
const load = async () => (data ??= await fetch('/ui-mobile.json').then((r) => (r.ok ? r.json() : wrong('The phone’s screens could not be read.'))));
export const isPhone = (screen) => /^phone(?:\.|$)/i.test(String(screen || ''));
export const phoneScreens = async () => (await load()).screens.map((s) => ({ id: `phone.${s.id}`, name: s.name }));
/** Every piece its style sheets have a name for: { sel, css }, one for each selector. */
async function pieces() {
  if (sheet) return sheet;
  const all = new Map();
  for (const m of (await load()).css.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const one of m[1].split(/,\s*(?![^(]*\))/)) {
    const s = /^\.(?:mhud|touch-controls) (.+)$/.exec(one.trim());
    if (s && SELECTOR.test(s[1])) all.set(s[1], `${all.has(s[1]) ? `${all.get(s[1])}; ` : ''}${m[2].trim().replace(/\s+/g, ' ').replace(/;$/, '')}`);
  }
  return (sheet = all);
}
const LOOKS = /(?:^|; ?)(?:background|color|border|box-shadow|opacity|font)[\w-]*:/, classes = (s) => (s.match(/\.[\w-]+/g) || []).map((c) => c.slice(1));
async function screenOf(id) {
  const { screens, touch } = await load(), want = String(id).replace(/^phone\.?/i, '').toLowerCase(), s = screens.find((x) => x.id.toLowerCase() === want || x.name.toLowerCase() === want);
  return s ? { ...s, html: s.id === 'main' ? s.html + touch : s.html } : wrong(`There is no phone screen “${id}”. There is: ${screens.map((x) => `phone.${x.id} (${x.name})`).join(', ')}.`);
}
/** What is on a screen: [{ sel, name, css }]. A state (picked, held down) is there when what it is a state of is. */
async function onScreen(s) {
  const have = new Set([...s.html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))), STATES = /^(?:mh-(?:on|sel|cur|main|warn|off|dim|low|from|locked|open|unread|here|blocked|q1|q2|ok|me|auto)|tc-down)$/;
  // (some have a name and no line of their own in the sheets: the buttons over the game are told apart by that alone)
  const all = new Map(await pieces());
  for (const c of have) if (NAMES[c] && !all.has(`.${c}`)) all.set(`.${c}`, '');
  return [...all].filter(([sel, css]) => (LOOKS.test(css) || !css || /emo-btn/.test(sel)) && classes(sel).every((c) => have.has(c) || STATES.test(c))).map(([sel, css]) => ({ sel, name: phoneName(sel), css }));
}
const mobileOf = (rec) => rec?.tree[COLOURS]?.mobile || {};
const told = (r) => Object.entries(r).map(([k, v]) => `${k} ${isObj(v) && v._canvas ? v._canvas.split('/').pop() : JSON.stringify(v)}`).join(', ');

export async function readPhone(x, rec, a) {
  if (/^phone\.?$/i.test(x.screen)) { a.line(`The phone’s screens: ${(await phoneScreens()).map((s) => `${s.id} (${s.name})`).join(', ')}.`); return; }
  const s = await screenOf(x.screen), list = await onScreen(s), { rules = {}, colours = {} } = mobileOf(rec);
  a.line(`${s.name} (phone.${s.id}), ${list.length} pieces. Each line: what edit_look’s phone takes as piece, what it is, how the game has it${Object.keys(rules).length ? ', and what this look changes' : ''}.`,
    ...list.map((p) => `${p.sel}  ${p.name}: ${!p.css ? 'as the others of its kind' : p.css.length > 170 ? `${p.css.slice(0, 170)}...` : p.css}${rules[p.sel] ? `  [here: ${told(rules[p.sel])}]` : ''}`), Object.keys(colours).length ? `Colours swapped everywhere: ${Object.entries(colours).map(([k, v]) => `${k} to ${v}`).join(', ')}.` : null);
  await showPhone(s, rec, a);
}
/** A screen's picture, taken by a page of the editor that is open; else a note that says how to get one. */
async function showPhone(s, rec, a) {
  const r = await api('/phone-picture', { method: 'POST', body: { screen: s.id, look: mobileOf(rec) } }).catch((e) => ({ error: e.message }));
  if (!r.png) { a.note(`No picture of it: ${r.error === 'no page' ? 'the phone’s UI is drawn by a browser, and the editor isn’t open in one. Ask the person to open the editor, and look again' : `the editor’s page gave none (${r.error})`}.`); return; }
  const img = await loadImage(Buffer.from(r.png.split(',')[1], 'base64')), c = canvasOf(img.width, img.height);
  c.getContext('2d').drawImage(img, 0, 0); a.show(c, `${s.name}, as a phone shows it:`);
}
export const phonePictureOf = async (screen, rec, a) => { if (!/^phone\.?$/i.test(screen)) await showPhone(await screenOf(screen), rec, a); };

export const PHONE_DOES = {
  phone: 'on a screen "phone.<...>": piece (as read_look lists it), with any of fill (a colour, or [top, bottom]), ink (text and icons), edge (its outline) and line (how thick), round (its corners, px), see 0-1, size percent 25-400, move [right, down] px, picture (behind it) with fit (stretch, cover, whole, tile, frame) and corner (px of a frame’s corners), icon (a picture in place of the drawn one), shadow false, hide; null takes one back, and reset: true all of the piece’s',
  phone_colours: 'on a screen "phone": recolour { hue | tint | preset ... } for all of the phone’s UI, or colours { "#f0b22e": "#ff7bac" }, each everywhere in it',
};
/** Does the actions on a look's phone UI; what was done, in words. */
export async function changePhone(rec, screen, actions, a) {
  const said = [], known = await pieces(), here = /^phone\.?$/i.test(screen) ? null : await onScreen(await screenOf(screen)), there = new Set([...(await load()).screens.map((s) => s.html), (await load()).touch, ...known.keys()].flatMap((t) => t.match(/\b(?:mh|tc|emo)-[\w-]+/g) || [])), m = ((rec.tree[COLOURS] ??= {}).mobile ??= {}), name = nameOf('ui', rec) || 'look', folder = slug(name, 30).replace(/_/g, ' ');
  for (const [i, x] of actions.entries()) {
    try {
      if (!(x.do in PHONE_DOES)) wrong(`On the phone’s screens there is: ${Object.keys(PHONE_DOES).join(', ')}.`);
      if (x.do === 'phone_colours') {
        knownWords(x, 'recolour, colours');
        if (!x.recolour === !x.colours) wrong('Give recolour or colours.');
        const all = new Set((await load()).css.flatMap((c) => c.match(IN_CSS) || []).map(cssColour)), to = (m.colours ??= {});
        if (x.recolour) { const { filterOf } = await import('./ui.mjs'), f = filterOf(read(RECOLOUR, x.recolour, 'recolour')); for (const c of all) to[c] = recolourText(to[c] || c, f); }
        else for (const [k, v] of Object.entries(x.colours)) { const c = cssColour(k); if (!all.has(c)) wrong(`Nothing of the phone’s UI is ${k}. Its colours: ${[...all].slice(0, 60).join(', ')}.`); if (v === null || cssColour(v) === c) delete to[c]; else to[c] = cssColour(v); }
        said.push(`${Object.keys(to).length} colours of the phone’s UI are others`); continue;
      }
      knownWords(x, 'piece, fill, ink, edge, line, round, see, size, move, picture, fit, corner, icon, shadow, hide, reset');
      const want = String(x.piece ?? wrong('piece is needed.')).trim(), sel = known.has(want) || (SELECTOR.test(want) && classes(want).every((c) => there.has(c))) ? want : (here || []).find((p) => p.name.toLowerCase() === want.toLowerCase())?.sel;
      if (!sel) wrong(`There is no piece “${want}”${here ? ' on that screen' : ''}. read_look with that screen lists them.`);
      const rules = (m.rules ??= {}), r = x.reset ? {} : { ...rules[sel] };
      for (const k of ['fill', 'ink', 'edge', 'line', 'round', 'see', 'size', 'move', 'fit', 'corner', 'shadow', 'hide']) if (x[k] !== undefined) {
        if (x[k] === null) { delete r[k]; continue; }
        // (a value the game would pass over is said, not kept)
        if (k !== 'fit' && k !== 'corner' && !(k === 'shadow' && x[k] === true) && !(k === 'hide' && x[k] === false) && !ruleCss(sel, { [k]: x[k], ...(k === 'line' && x[k] ? { edge: '#000000' } : {}) }, (u) => u)) wrong(`${k} can’t be ${JSON.stringify(x[k])}. It takes: ${PHONE_DOES.phone.split('with any of ')[1]}.`);
        if (k === 'fit' && !['stretch', 'cover', 'whole', 'tile', 'frame'].includes(x.fit)) wrong('fit is stretch, cover, whole, tile or frame.');
        if ((k === 'shadow' && x[k] === true) || (k === 'hide' && x[k] === false)) delete r[k]; else r[k] = x[k];
      }
      for (const k of ['picture', 'icon']) if (x[k] !== undefined) { if (x[k] === null) delete r[k]; else { const n = (await keep(await make(read(SOURCE, x[k], k), { kind: 'ui', answer: a }), 'ui', slug(`${name}_phone_${sel.replace(/[^a-z0-9]+/gi, '_')}_${k}`, 44), { folder })).node; r[k] = { _canvas: n._canvas, _w: n._w, _h: n._h }; } }
      if (Object.keys(r).length) rules[sel] = r; else delete rules[sel];
      said.push(`${phoneName(sel)} (${sel}): ${Object.keys(r).length ? told(r) : 'as the game has it'}`);
    } catch (e) { e.message = `actions[${i}] (${x.do}): ${e.message} Nothing was saved.`; throw e; }
  }
  for (const k of ['rules', 'colours']) if (m[k] && !Object.keys(m[k]).length) delete m[k];
  if (!Object.keys(m).length) delete rec.tree[COLOURS].mobile;
  if (!Object.keys(rec.tree[COLOURS]).length) delete rec.tree[COLOURS];
  return said;
}
