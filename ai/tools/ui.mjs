/** The game's own look: its bar, windows and buttons (UI looks), and its login (login screens). */
import { COLOURS, LOGIN, MADE_PIC, UI_FILES, LOGIN_FILES, LOGIN_STEPS, filesOfLook } from '../../src/editor/uilook.js';
import { putAt, takeAt, stateFrom, recolourText, placeOf } from '../../src/editor/uiart.js';
import { DOES as CLICKS } from '../../src/editor/loginart.js';
import { FACES, versionFor } from '../../src/editor/lookrules.js';
import { PHONE_DOES, changePhone, isPhone, phonePictureOf, phoneScreens, readPhone } from './phone.mjs';
import { recolourPixels, printOf, PLAIN, PRESETS } from '../../src/editor/recolour.js';
import { sendLookPictures } from '../../src/editor/api.js';
import { loadImage } from '@napi-rs/canvas';
import { api, str, int, num, bool, one, arr, obj, wrong, isObj, idOf, open, save, called, nameOf, numberFor, slug, knownWords, RESTART } from '../kit.mjs';
import { SOURCE, RECOLOUR, make, keep, sizeTo } from '../pics.mjs';
import { ANIMATION, animation } from './art.mjs';
import { spotsOf } from '../../src/editor/lookspots.js';
import { canvasOf, dressing, drawScreen, screenList } from '../draw.mjs';
import { publish, problemsOf } from './general.mjs';

const isPic = (v) => typeof v?._canvas === 'string';
const WHAT = 'what (its number in read_look’s list, or the name there)';
const DOES = {
  replace_picture: `${WHAT}, picture; may have fit: "same" (made the size of the old one, the default), "keep" (as large as it is). A button’s other states are made from it, or give states { mouseOver, pressed, disabled }; for one of a set, all_of_set: true does all of them`,
  recolour: `recolour { hue | tint | preset ... }, with ${WHAT}, or all: "window" (everything in this window, its text and boxes too), "everything" (every window there is), or files ["UI/Basic.img"]`,
  move: `${WHAT}, dx, dy`, hide: WHAT, show: WHAT, resize: `${WHAT}, percent 25-400`, fade: `${WHAT}, see 0-1`, flip: WHAT, text: `${WHAT} (a text); may have say ({} is where the game’s words go), ink "#rrggbb", edge (an outline), font (pixels), bold, face`,
  slot: 'slot (a slot, row or tab by its name in read_look: "Slot 1", "Tab 2"), x, y (where its corner goes in the window); it is clicked and dropped on there too',
  does: `${WHAT} (a button of the game’s, or a picture or text that was added), does: what a click on it does, one of ${CLICKS.join(', ')}; null: what it did by itself. nothing makes it do nothing`,
  area: 'at [x, y, w, h] in the window, with dx, dy, percent, see or hide: everything inside it', layer: `${WHAT}, over (another of the list, or "bottom")`, reset: `${WHAT}, or all: true (this window as the game has it)`,
  add_picture: 'picture (or animation), x, y; may have percent, see, at (front, back, sky), name, link (login), bob [pixels, seconds], drift [right, down]', add_text: 'text, x, y; may have font, ink, edge, bold, face, at, name, link (login)', change_own: `${WHAT} (one that was added), values { x, y, size, text... }`, remove: `${WHAT} (one that was added)`,
  window: 'percent (all of the window), see, face (its font)', take_from: 'look (another of the person’s looks, or login screens: number or name): this window as that one has it', text_colours: 'colours { "#000000": "#ffffff" } in this window; every: true for all of them',
  background: 'login: picture or colour; may have fit (cover, stretch, whole, tile), on (a step, or all)', canvas: 'login: size [across, down], zoom percent', music: 'login: track ("BgmUI/Title", "BgmCustom/name", "" for none)', scenery: 'login: sky (false takes the game’s sky away), signs (false takes its signs), version (false), on (a step, or all)', box: 'login: box (sign, id, pw, check, board, looks, name, who), dx, dy',
  ...PHONE_DOES,
};
const DO = { type: 'object', properties: { do: one(Object.keys(DOES)) }, required: ['do'], additionalProperties: true };
const N = (v, what, d) => { if (v === undefined || v === null) { if (d !== undefined) return d; wrong(`${what} is needed.`); } const n = Number(v); if (!Number.isFinite(n)) wrong(`${what} has to be a number.`); return n; };

/** Many pictures of the game's UI in other colours, each kept once by what is in it. */
async function recolourMany(d, paths, f) {
  const { art, rec } = d, list = [], sent = new Map(), rows = [];
  await art.stock(paths);
  for (const p of paths) {
    const n = art.node(p); if (!n) continue;
    const key = art.urlOf(p, n);
    if (!sent.has(key)) {
      const blob = await art.blobOf(p); if (!blob) { sent.set(key, null); continue; }
      const img = await loadImage(Buffer.from(await blob.arrayBuffer())), c = canvasOf(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height); recolourPixels(px.data, f); g.putImageData(px, 0, 0);
      const name = MADE_PIC + printOf(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!list.some((x) => x.name === name)) list.push({ name, label: name, folder: '', blob: new Blob([c.toBuffer('image/png')], { type: 'image/png' }) });
      sent.set(key, { _canvas: `_custom/ui/${name}.png`, _w: c.width, _h: c.height });
    }
    if (sent.get(key)) rows.push([p, sent.get(key)]);
  }
  await sendLookPictures(list);
  for (const [p, v] of rows) putAt(rec.tree, p, v);
  return rows.length;
}
export const filterOf = (r) => ({ ...PLAIN, ...(r.preset ? PRESETS.find(([n]) => n === r.preset)[1] : {}), ...(r.tint && r.amount === undefined ? { amount: 70 } : {}), ...Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'preset')) });

/** The changes, done one after another to the look that is open. */
async function change(d, screen, actions, a) {
  const { own, art, rec, LOG } = d, said = [], { read } = await import('../kit.mjs'), at = () => { own.at(screen); art.wear(rec.tree); };
  // (numbers stay those of the list as it was read)
  at();
  const listed = own.rowsOf(own.sequence(screen)).map((r) => ({ ref: r.ref, name: own.nameOfRow(r) }));
  const find = (what) => {
    if (what === undefined) wrong('what is needed: a number or a name of read_look’s list.');
    const want = String(what).trim(), ref = /^\d+$/.test(want) ? listed[Number(want) - 1]?.ref : (listed.find((l) => l.ref === want) || listed.find((l) => l.name.toLowerCase() === want.toLowerCase()))?.ref, all = own.rowsOf(own.sequence(screen)), r = all.find((x) => x.ref === (ref ?? want)) || all.find((x) => own.nameOfRow(x).toLowerCase() === want.toLowerCase());
    if (!r && (ref || listed.some((l) => l.name.toLowerCase() === want.toLowerCase()))) wrong(`${what} isn’t shown in ${screen.name} any more: an action before this one took it away. Change it first, or leave that action out.`);
    return r || wrong(`There is no ${what} in ${screen.name}. It has: ${listed.map((l, i) => `${i + 1} ${l.name}`).join('; ')}.`);
  };
  const file = (rec.tree[LOG ? LOGIN : COLOURS] ??= {}), step = (on) => { const s = on || (screen.step === 'create' ? { normal: 'explorer', knight: 'knight', aran: 'aran' }[screen.id.split('.')[2]] : screen.step); if (!(s in LOGIN_STEPS)) wrong(`on is one of ${Object.keys(LOGIN_STEPS).join(', ')}.`); return ((file.screens ??= {})[s] ??= {}); }, login = (what) => { if (!LOG) wrong(`${what} is for a login screen.`); };
  const mineOf = (r) => { const o = r.ops[0]; if (o.k !== 'own') wrong(`${own.nameOfRow(r)} is the game’s, not one that was added: use hide.`); const p = LOG ? (file.screens ??= {})[o.part] : own.partNow(); return [p.pictures, o.id]; };
  const rule = (r, k, v) => { const t = own.targetOfRow(r); if (r.ops[0].k === 'own') { const [l, id] = mineOf(r); if (v === undefined) delete l[id][k]; else if (k === 'move') { l[id].x = Math.round((l[id].x || 0) + v[0]); l[id].y = Math.round((l[id].y || 0) + v[1]); } else l[id][k] = v; return; } if (!t || r.sky) wrong(`${own.nameOfRow(r)} can’t be changed so.`); own.put(t, k, v); };
  for (const [i, x] of actions.entries()) {
    at();
    try {
      if (DOES[x.do]) knownWords(x, DOES[x.do], ['all_of_set', 'on']);
      if (x.do === 'replace_picture') {
        const r = find(x.what), pic = r.ops.find((o) => o.k === 'i' && placeOf(o.p)), piece = pic && art.piece(pic.p);
        if (!piece) wrong(`${own.nameOfRow(r)} is not a picture.`);
        const c = await make(read(SOURCE, x.picture ?? wrong('picture is needed.'), 'picture'), { kind: 'ui', answer: a }), name = slug(`${nameOf('ui', rec) || 'look'}_${piece.name}`, 28), folder = slug(nameOf('ui', rec) || 'look', 30).replace(/_/g, ' '), fit = (canvas, p) => { const n = art.node(p, true) || art.node(p); return (x.fit || 'same') === 'same' && n ? sizeTo(canvas, n._w, n._h) : canvas; };
        const states = piece.kind === 'button' ? piece.parts : piece.kind === 'one' ? piece.parts : piece.parts.filter((q) => q.path === pic.p || x.all_of_set);
        for (const q of states) { const given = x.states?.[q.state], canvas = given ? await make(read(SOURCE, given, `states.${q.state}`), { kind: 'ui', answer: a }) : q.state && q.state !== 'normal' ? stateFrom(c, q.state) : c; putAt(rec.tree, q.path, (await keep(fit(canvas, q.path), 'ui', `${name}${q.state ? `_${q.state}` : ''}`, { folder })).node); }
        said.push(`${piece.name} has a new picture${states.length > 1 ? `, in all its ${states.length} states` : ''}`);
      } else if (x.do === 'recolour') {
        const f = filterOf(read(RECOLOUR, x.recolour ?? wrong('recolour is needed.'), 'recolour'));
        let paths = [], text = false;
        if (x.files) paths = [].concat(x.files).flatMap((rel) => (filesOfLook(LOG ? 'login' : 'ui')[rel] ? art.paths(rel) : wrong(`files are of ${Object.keys(filesOfLook(LOG ? 'login' : 'ui')).join(', ')}.`)));
        else if (x.all === 'everything') { paths = [...new Set(LOG ? Object.keys(LOGIN_FILES).flatMap((rel) => art.paths(rel)) : ['UI/StatusBar.img', 'UI/Voyage.img', 'UI/UIWindow.img', 'UI/Basic.img', 'UI/ChatBalloon.img', 'UI/NameTag.img'].flatMap((rel) => art.paths(rel)))]; text = 'every'; }
        else if (x.all) { const seen = new Map(); for (const o of screen.ops) if (o.k === 'i' && placeOf(o.p)) { const e = art.piece(o.p); if (e) seen.set(e.base, e); } paths = [...seen.values()].flatMap((e) => e.parts.map((q) => q.path)); text = 'window'; }
        else { const r = find(x.what), seen = new Map(); for (const o of r.ops) if (o.k === 'i' && placeOf(o.p)) { const e = art.piece(o.p); seen.set(e.base, e); } if (!seen.size) { const t = r.ops[0]; rule(r, 'ink', recolourText(own.ruleOf(t)?.ink || t.c, f)); said.push(`${own.nameOfRow(r)} in another colour`); continue; } paths = [...seen.values()].flatMap((e) => e.parts.map((q) => q.path)); }
        const n = await recolourMany(d, [...new Set(paths)], f);
        if (text) {
          // (what is written and filled goes along, by where it is used)
          for (const s of text === 'every' ? d.screens : [screen]) { const m = LOG ? (file.colours ??= {}) : ((file.windows ??= {})[s.cls] ??= {}); for (const o of s.ops) if (o.k !== 'i' && /^(#[0-9a-f]{6}|rgba?\()/i.test(o.c)) { const from = o.c; if (!(from in m)) m[from] = recolourText(from, f); } }
        }
        said.push(`${n} pictures in other colours${text ? ', and the text and boxes with them' : ''}`);
      } else if (x.do === 'move') { const r = find(x.what), was = r.ops[0].k === 'own' ? [0, 0] : own.partNow() && Object.values(own.partNow().pieces || {}).find((p) => { const t = own.targetOfRow(r); return t && (t.group ? p.group === t.group : t.pic ? p.pic === t.pic : p.kind === t.kind && JSON.stringify(p.at) === JSON.stringify(t.at)); })?.move || [0, 0], to = [was[0] + N(x.dx, 'dx', 0), was[1] + N(x.dy, 'dy', 0)].map(Math.round); rule(r, 'move', to[0] || to[1] ? to : undefined); said.push(`moved ${own.nameOfRow(r)}`); }
      else if (x.do === 'hide' || x.do === 'show') { const r = find(x.what), n = own.nameOfRow(r); if (r.ops[0].k === 'box') wrong(`${n} can’t be hidden.`); own.hideRow(r, x.do === 'hide'); said.push(`${x.do === 'hide' ? 'hid' : 'showed'} ${n}`); }
      else if (x.do === 'resize') { const r = find(x.what); rule(r, 'size', N(x.percent, 'percent')); said.push(`${own.nameOfRow(r)} at ${x.percent}%`); }
      else if (x.do === 'fade') { const r = find(x.what); rule(r, 'see', N(x.see, 'see')); said.push(`${own.nameOfRow(r)} faded to ${x.see}`); }
      else if (x.do === 'does') {
        const r = find(x.what), p = r.ops[0]; if (LOG) wrong('On a login screen, give a picture a link instead.');
        if (x.does !== null && !CLICKS.includes(x.does)) wrong(`does is one of ${CLICKS.join(', ')}.`);
        if (p.k !== 'own' && !/\/(normal|mouseOver|pressed|disabled)\/\d+$/.test(p.p || '')) wrong(`${own.nameOfRow(r)} isn’t a button. Put a picture of your own over it (add_picture) and give that does.`);
        rule(r, 'does', x.does ?? undefined); said.push(x.does ? `a click on ${own.nameOfRow(r)} does ${x.does}` : `${own.nameOfRow(r)} does what it did`);
      }
      else if (x.do === 'flip') { const r = find(x.what); rule(r, 'flip', true); said.push(`turned ${own.nameOfRow(r)} round`); }
      else if (x.do === 'text') { const r = find(x.what), mine = r.ops[0].k === 'own'; if (!mine && r.ops[0].k !== 't') wrong(`${own.nameOfRow(r)} is not a text.`); for (const k of ['ink', 'edge', 'font', 'bold', 'face', 'align', 'say']) if (x[k] !== undefined) { if (k === 'face' && !FACES.includes(x[k])) wrong(`face is one of ${FACES.join(', ')}.`); rule(r, mine && k === 'say' ? 'text' : k, x[k]); } said.push(`changed the text ${own.nameOfRow(r)}`); }
      else if (x.do === 'slot') { const all = own.spotsNow(), t = own.spotNamed(x.slot ?? wrong('slot is needed.')); if (!t) wrong(all.length ? `There is no ${x.slot} in ${screen.name}. It has: ${all.map((s) => s.name).join(', ')}.` : `${screen.name} has no slots, rows or tabs to move.`); own.placeSpot(t, N(x.x, 'x'), N(x.y, 'y')); said.push(`${x.slot} at ${Math.round(x.x)}, ${Math.round(x.y)}`); }
      else if (x.do === 'area') { const at4 = (x.at || []).map(Number); if (at4.length !== 4 || !at4.every(Number.isFinite)) wrong('at is [x, y, w, h].'); const t = { kind: 'area', at: at4 }; if (x.dx || x.dy) own.put(t, 'move', [N(x.dx, 'dx', 0), N(x.dy, 'dy', 0)]); for (const [k, v] of [['size', x.percent], ['see', x.see], ['hide', x.hide || undefined]]) if (v !== undefined) own.put(t, k, v); said.push(`changed what is in [${at4.join(', ')}]`); }
      else if (x.do === 'layer') { const r = find(x.what), o = x.over === 'bottom' || x.over === '' ? '' : find(x.over ?? wrong('over is needed.')).ref; own.putOver(r.ref, o); said.push(`put ${own.nameOfRow(r)} ${o ? 'over' : 'under'} ${o ? own.nameOfRow(find(o)) : 'everything'}`); }
      else if (x.do === 'reset') {
        if (x.all) { const seen = new Set(screen.ops.filter((o) => o.k === 'i' && placeOf(o.p)).map((o) => art.piece(o.p)).filter(Boolean)); for (const e of seen) for (const q of e.parts) takeAt(rec.tree, q.path); const p = own.partNow(); for (const k of Object.keys(p)) delete p[k]; if (!LOG && file.windows) delete file.windows[screen.cls]; said.push(`${screen.name} is as the game has it`); }
        else { const r = find(x.what), t = own.targetOfRow(r); for (const o of r.ops) if (o.k === 'i' && placeOf(o.p)) for (const q of art.piece(o.p).parts) takeAt(rec.tree, q.path); if (t) for (const k of ['move', 'hide', 'size', 'see', 'flip', 'does', 'ink', 'edge', 'font', 'bold', 'face', 'align', 'say']) own.put(t, k, undefined); said.push(`${own.nameOfRow(r)} is as the game has it`); }
      } else if (x.do === 'add_picture' || x.do === 'add_text') {
        const p = LOG ? step(x.on) : own.partNow(), l = (p.pictures ??= {}), id = String(Object.keys(l).reduce((m, k) => Math.max(m, Number(k) + 1), 0)), item = { x: Math.round(N(x.x, 'x')), y: Math.round(N(x.y, 'y')), at: x.at || 'front' };
        if (x.name) item.name = String(x.name).slice(0, 60);
        if (x.do === 'add_text') { item.text = String(x.text ?? wrong('text is needed.')); item.font = N(x.font, 'font', 14); for (const k of ['ink', 'edge', 'face']) if (x[k] !== undefined) item[k] = x[k]; if (x.bold) item.bold = true; }
        else { const frames = x.animation ? await animation(read(ANIMATION, x.animation, 'animation'), 'feet', 'ui', a) : [{ canvas: await make(read(SOURCE, x.picture ?? wrong('picture is needed.'), 'picture'), { kind: 'ui', answer: a }) }], folder = slug(nameOf('ui', rec) || 'look', 30).replace(/_/g, ' '); item.frames = {}; for (const [n, f] of frames.entries()) item.frames[n] = { ...(await keep(f.canvas, 'ui', slug(`${x.name || 'picture'}_${n}`, 30), { folder })).node, ...(frames.length > 1 ? { delay: f.delay } : {}) }; }
        for (const [k, v] of [['size', x.percent], ['see', x.see], ['bob', x.bob], ['drift', x.drift], ['link', LOG ? x.link : undefined]]) if (v !== undefined) item[k] = v;
        l[id] = item; said.push(`added ${item.text ? `“${item.text.slice(0, 30)}”` : 'a picture'} at (${item.x}, ${item.y})`);
      } else if (x.do === 'change_own') { const r = find(x.what), [l, id] = mineOf(r); if (!isObj(x.values)) wrong('values is { ... }.'); Object.assign(l[id], x.values); said.push(`changed ${own.nameOfRow(r)}`); }
      else if (x.do === 'remove') { const r = find(x.what), n = own.nameOfRow(r), [l, id] = mineOf(r); delete l[id]; const p = LOG ? file.screens[r.ops[0].part] : own.partNow(); for (const [k, v] of Object.entries(p.layers || {})) if (v.put === r.ref || v.over === r.ref) delete p.layers[k]; said.push(`removed ${n}`); }
      else if (x.do === 'window') { if (LOG) wrong('A login screen is sized with canvas.'); const p = own.partNow(); for (const [k, v] of [['size', x.percent], ['see', x.see], ['face', x.face]]) if (v !== undefined) p[k] = v; said.push(`changed all of ${screen.name}`); }
      else if (x.do === 'text_colours') { if (!isObj(x.colours)) wrong('colours is { "#000000": "#ffffff" }.'); const m = LOG ? (file.colours ??= {}) : x.every ? (file.every ??= {}) : ((file.windows ??= {})[screen.cls] ??= {}); Object.assign(m, x.colours); said.push('changed text colours'); }
      else if (x.do === 'background') { login('background'); const p = step(x.on); for (const k of ['back', 'colour', 'fit']) delete p[k]; if (x.picture) { p.back = (await keep(await make(read(SOURCE, x.picture, 'picture'), { kind: 'ui', answer: a }), 'ui', slug(`${nameOf('login', rec) || 'login'}_background`, 36), { folder: slug(nameOf('login', rec) || 'login', 30).replace(/_/g, ' ') })).node; p.fit = x.fit || 'cover'; } else if (x.colour) p.colour = x.colour; else wrong('Give picture or colour.'); said.push('a new background'); }
      else if (x.do === 'canvas') { login('canvas'); if (x.size) file.size = x.size.map((v) => Math.round(Number(v))); if (x.zoom) file.zoom = N(x.zoom, 'zoom'); said.push('sized the login'); }
      else if (x.do === 'take_from') {
        const from = await open(LOG ? 'login' : 'ui', await idOf(LOG ? 'login' : 'ui', x.look ?? wrong('look is needed.'), a)), valueAt = (p) => { const [rel, segs] = placeOf(p); return [rel, ...segs].reduce((o, k) => (isObj(o) ? o[k] : undefined), from.tree); }, seen = new Map();
        for (const o of screen.ops) if (o.k === 'i' && placeOf(o.p)) { const e = art.piece(o.p); if (e) seen.set(e.base, e); }
        let n = 0;
        for (const e of seen.values()) for (const q of e.parts) { const v = valueAt(q.path); takeAt(rec.tree, q.path); if (isPic(v)) { putAt(rec.tree, q.path, structuredClone(v)); n++; } }
        const theirs = from.tree[LOG ? LOGIN : COLOURS] || {}, copy = (group, k) => { if (theirs[group]?.[k] !== undefined) (file[group] ??= {})[k] = structuredClone(theirs[group][k]); else if (file[group]) delete file[group][k]; };
        if (LOG) copy('screens', own.keyOf()); else { copy('windows', screen.cls); for (const k of new Set([...Object.keys(theirs.places || {}), ...Object.keys(file.places || {})])) if (k === screen.cls || k.startsWith(`${screen.cls}@`)) copy('places', k); }
        said.push(`${screen.name} is as in ${called(LOG ? 'login' : 'ui', from.id, nameOf('ui', from))}: ${n} pictures, its colours and places`);
      } else if (x.do === 'music') { login('music'); if (x.track) { const k = `bgm:${x.track}`; if (!(await api('/here', { method: 'POST', body: { keys: [k] } }))[k]?.here) wrong(`There is no track “${x.track}”. search (kind music) finds them.`); } file.music = String(x.track ?? ''); said.push(file.music ? `plays ${file.music}` : 'no music'); }
      else if (x.do === 'scenery') { login('scenery'); const p = step(x.on); for (const [k, v] of [['sky', x.sky], ['scenery', x.signs]]) if (v !== undefined) { if (v) delete p[k]; else p[k] = false; } if (x.version !== undefined) { if (x.version) delete file.version; else file.version = false; } said.push('changed the scenery'); }
      else if (x.do === 'box') { login('box'); const p = step(x.on), b = (p.boxes ??= {}), was = b[x.box] || [0, 0]; b[x.box] = [was[0] + N(x.dx, 'dx', 0), was[1] + N(x.dy, 'dy', 0)].map(Math.round); said.push(`moved the box ${x.box}`); }
      else wrong(`There is no “${x.do}”. There is: ${Object.keys(DOES).join(', ')}.`);
    } catch (e) { e.message = `actions[${i}] (${x.do}): ${e.message} Nothing was saved.`; throw e; }
  }
  // nothing empty is left behind
  const tidy = (o) => { for (const [k, v] of Object.entries(o)) if (isObj(v) && !isPic(v)) { tidy(v); if (!Object.keys(v).length) delete o[k]; } };
  const versions = Object.keys(rec.tree[COLOURS]?.places || {}).filter((k) => k.includes('@'));
  for (const [k, v] of Object.entries(rec.tree)) { if (isObj(v)) tidy(v); if (isObj(v) && !Object.keys(v).length) delete rec.tree[k]; }
  // (but a version of the bar is one also when nothing in it is moved)
  for (const k of versions) ((rec.tree[COLOURS] ??= {}).places ??= {})[k] ??= {};
  return said;
}

const row = (r, i) => `${i + 1}. ${r.name}${r.text !== undefined ? ` (text “${r.text}”)` : ''}${r.box ? ` at ${r.box[0]}, ${r.box[1]}, ${r.box[2]}x${r.box[3]}` : ''}${r.hidden ? ' [hidden]' : ''}${r.fixed ? ' [fixed in the order]' : ''}`;
export default [
  {
    name: 'read_look', title: 'Read a UI look or a login screen', readOnly: true,
    description: 'What a window of the game’s UI, or a step of its login, is made of, with a picture on which each piece has its number; without screen, the list of windows. Give id for one of the person’s looks, or leave it out for the game as it is. The numbers are what edit_look’s “what” takes.',
    input: obj({ kind: one(['ui', 'login'], 'ui: the bar, windows and buttons. login: the title, worlds and characters'), id: str('Its number, or its name'), screen: str('Which window or step, by its id or name ("inventory", "bar.main", "login.char")'), screen_size: arr(int(), 'For the bar: the player’s screen', { minItems: 2, maxItems: 2 }) }, ['kind']),
    async run(x, a) {
      if (!x.screen) { a.line(`The ${x.kind === 'ui' ? 'windows' : 'steps'}: ${(await screenList(x.kind)).map((s) => `${s.id} (${s.name})`).join(', ')}.`, x.kind === 'ui' && `The phone’s UI: ${(await phoneScreens()).map((s) => `${s.id} (${s.name})`).join(', ')}.`); if (x.id) { const r = await open(x.kind, await idOf(x.kind, x.id, a)); a.line(`${called(x.kind, r.id, nameOf(x.kind, r))} changes: ${Object.keys(r.tree).join(', ') || 'nothing yet'}.`); } return; }
      const rec = x.id ? await open(x.kind, await idOf(x.kind, x.id, a)) : { id: 0, kind: x.kind, tree: {}, words: { name: '' } };
      if (x.kind === 'ui' && isPhone(x.screen)) { await readPhone(x, rec, a); return; }
      const s = await drawScreen(await dressing(x.kind, rec, x.screen_size), x.screen, { labels: true });
      a.line(`${s.screen.name} (${s.screen.id}), ${x.id ? `with ${called(x.kind, rec.id, nameOf(x.kind, rec))}` : 'as the game has it'}. What is on it, the front first (x, y, size, from its top left corner):`, ...s.rows.map(row)).show(s.canvas);
      const spots = x.kind === 'ui' ? spotsOf(s.screen) : [];
      if (spots.length) a.line(`Slots, rows and tabs, for edit_look’s “slot” (where the game has them): ${spots.map((p) => `${p.name} at ${p.at.join(', ')}`).join('; ')}.`);
    },
  },
  {
    name: 'edit_look', title: 'Change the UI or the login', idempotent: false,
    description: `Changes how the game’s windows, bar and buttons look (kind ui) or its login screen (kind login): one look, for one screen at a time, or everything at once with recolour. Without id a new look is made. Only one look and one login screen are in the game at a time. Read the screen with read_look first for its numbers. Actions, each { "do": ... }: ${Object.entries(DOES).map(([k, v]) => `${k}: ${v}`).join(' | ')}. The phone’s UI is changed with edit (guide topic ui).`,
    input: obj({ kind: one(['ui', 'login']), id: str('Which look; left out: a new one'), name: str('What it is called'), screen: str('Which window or step ("inventory", "login.title")'), screen_size: arr(int(), 'For the bar: makes this version of it for screens of this size and up, [1280, 720]', { minItems: 2, maxItems: 2 }), actions: arr(DO, 'What to do, in order', { minItems: 1, maxItems: 300 }), publish: bool('Put it in the game too, in place of the one that is') }, ['kind', 'screen', 'actions']),
    async run(x, a) {
      const fresh = x.id === undefined, rec = fresh ? { id: await numberFor(x.kind), kind: x.kind, tree: {}, words: { name: x.name || (x.kind === 'ui' ? 'A new look' : 'A new login screen') } } : await open(x.kind, await idOf(x.kind, x.id, a));
      if (x.name) rec.words = { ...rec.words, name: x.name };
      if (x.kind === 'ui' && isPhone(x.screen)) {
        const said = await changePhone(rec, x.screen, x.actions, a), bad = await problemsOf('ui', rec);
        if (bad.length) wrong(`${bad.join(' ')} Nothing was saved.`);
        await save(rec);
        const name = called('ui', rec.id, nameOf('ui', rec));
        a.did(`${fresh ? 'made' : 'changed'} ${name}: ${said.slice(0, 2).join(', ')}`).line(`${fresh ? 'Made' : 'Changed'} ${name}, a draft:`, ...said.map((y) => `- ${y}`));
        await phonePictureOf(x.screen, rec, a);
        if (x.publish) { const l = await publish('ui', rec.id, a); if (l.length) a.line(`Published: ${l.join(', ')}. ${RESTART}`); }
        return;
      }
      if (x.actions.some((y) => y.do in PHONE_DOES)) wrong('phone and phone_colours are for the phone’s screens: screen "phone.main".');
      const d = await dressing(x.kind, rec, x.screen_size), s = d.screens.find((y) => y.id === x.screen) || d.screens.find((y) => y.name.toLowerCase() === x.screen.toLowerCase());
      if (!s) wrong(`There is no screen ${x.screen}. There is: ${d.screens.map((y) => `${y.id} (${y.name})`).join(', ')}.`);
      if (x.screen_size && x.kind === 'ui' && s.cls === 'StatusBar') {
        // (a version of its own for that size, begun as the one it had till now)
        const places = ((rec.tree[COLOURS] ??= {}).places ??= {}), key = `StatusBar@${x.screen_size.join('x')}`;
        if (!(key in places)) { places[key] = structuredClone(places[versionFor(Object.keys(places), 'StatusBar', ...x.screen_size)] || {}); a.line(`The bar has a version of its own now for screens of ${x.screen_size.join(' by ')} and up; smaller ones keep theirs.`); }
        if (x.actions.some((y) => ['replace_picture', 'recolour', 'text_colours'].includes(y.do))) a.note('Pictures and colours given to the game’s own pieces are on the bar of every size. For another one on this size only: hide the piece here, and add_picture.');
      } else if (x.screen_size) a.note('screen_size is for the bar only: everything else is the same on every screen.');
      const said = await change(d, s, x.actions, a), bad = await problemsOf(x.kind, rec);
      if (bad.length) wrong(`${bad.join(' ')} Nothing was saved.`);
      await save(rec);
      const name = called(x.kind, rec.id, nameOf(x.kind, rec)), again = await open(x.kind, rec.id), p = await drawScreen(await dressing(x.kind, again, x.screen_size), s.id);
      a.did(`${fresh ? 'made' : 'changed'} ${name}: ${said.slice(0, 2).join(', ')}${said.length > 2 ? '...' : ''}`).line(`${fresh ? 'Made' : 'Changed'} ${name}, a draft:`, ...said.map((y) => `- ${y}`)).show(p.canvas, `${s.name} now:`);
      if (x.publish) { const l = await publish(x.kind, rec.id, a); if (l.length) a.line(`Published: ${l.join(', ')}. ${RESTART}`); }
    },
  },
];
void UI_FILES; void num;
