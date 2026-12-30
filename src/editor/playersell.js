/**
 * Who gets the hair, faces and skin colours of the Player tab: beauty parlours (NPCs that offer them, the game's or
 * yours, each beside what it does already), coupons (items that give one, sold in the Cash Shop), and new expressions
 * (items every face can use). playertab.js has the page; this is what it shows for these three.
 */
import { isWhose, noneWords } from './whose.js';
import { h, fill, toast, dialog, settled, restartNotice, openOnTab, savedElsewhere } from './ui.js';
import { api, sendPicture } from './api.js';
import { pngOf, shrink } from './picedit.js';
import { drawHead, model, sourceCanvas, styleThumb } from './playerstage.js';
import { shared } from './preview.js';
import { isHits } from './hits.js';
import { playerHits } from './playerhits.js';
import { newSalon } from './newsalon.js';
import { GAME_EMOTES, emoteOf } from './emotes.js';
import { COUPONS, EMOTES, EXPRESSIONS, cleanCoupon, cleanSalon, coloursFor, inColourNo, isExpression, isOwn, isStyle, kindOfStyle, numbered, ownEmote, styleOf, offeredTo, styleGender } from './player.js';

/** All of them, by what they are called: one, and in the list. */
export const SELL = { salon: ['Beauty parlour', 'Beauty parlours'], coupon: ['Coupon', 'Coupons'], expr: ['Expression', 'Expressions'], hits: ['Hit numbers', 'Hit numbers'] };
/** The part of the tab a record belongs to. */
export const sectionOf = (rec) => (isStyle(rec.kind) ? rec.kind : rec.kind === 'salon' ? 'salon' : rec.kind === 'hits' || (rec.kind === 'item' && isHits(rec.id)) ? 'hits' : rec.kind === 'emote' || isExpression(rec.id) || emoteOf(rec.kind, rec.id) ? 'expr' : 'coupon');
/** What the expression of a record is called in a face: the game's name for one of its own, or one made here. */
export const exprKey = (rec) => emoteOf(rec.kind, rec.id)?.key || ownEmote(rec.id);
/** The game's NPCs who change looks already. */
const SALONS = [1012103, 1012105, 1052004, 1052100, 2010001, 2010002, 2012008, 2041007, 2041010, 2041013, 2090100, 2090102, 2090103, 2100006, 2100007, 2100008, 9120100, 9120102, 9200100, 9200101, 9200102, 9201015, 9201017, 9201018, 9201062, 9201064, 9201065, 9201069, 9270024, 9270025, 9270026, 9270036];
const isCanvas = (n) => !!n && typeof n === 'object' && typeof n._canvas === 'string';
/** Who shows one of the game's expressions as it is changed: what it is called, and in the list. */
const WHO_SHOWS = { all: ['Every face', 'every face'], faces: ['Only some faces', 'some faces'], times: ['Only the times', 'only the times'] };
const WHO = [[-1, 'Everyone'], [0, 'Men'], [1, 'Women']], ONLY = ['men only', 'women only'], KIND = { hair: 'hairstyle', face: 'face', skin: 'skin colour' }, fail = (e) => toast(e.message, true);
const values = (o) => numbered(o).map((k) => o[k]), listed = (l) => Object.fromEntries(l.map((v, i) => [i, v]));

export function playerSell(x) {
  const { btn, group } = x, rec = () => x.rec();
  let shown = 0, npcs = null, gives = new Map();   // the offer on the character; the game's salons; what NPCs and items are called
  const styles = () => { const own = x.own(); return ['hair', 'face', 'skin'].flatMap((k) => own[k].map((r) => ({ ...r, k }))); };
  const rowOf = (n) => { const k = kindOfStyle(n), { id } = styleOf(k, n); return styles().find((r) => r.k === k && r.id === id) || null; };
  const first = (r) => inColourNo(r.k, r.id, r.colours[0]?.[0] || 0);
  const offers = () => values(rec().kind === 'salon' ? rec().tree.styles : rec().tree.own?.style?.styles);
  const setOffers = (l) => { if (rec().kind === 'salon') rec().tree.styles = listed(l); else rec().tree.own.style.styles = listed(l); };
  async function called(kind, id) { const key = `${kind}${id}`; if (!gives.has(key)) { try { const l = await api(`/c/${kind}?q=${id}`); gives.set(key, l.find((r) => r.id === id)?.name || ''); } catch { return ''; } } return gives.get(key); }
  /** A name put in a page once it is known. */
  const named = (kind, id, or = '') => { const el = h('span', null, or || String(id)); called(kind, id).then((n) => { if (n) el.textContent = n; }); return el; };
  const icon = (node) => h('img', { class: 'pl-icon', alt: '', src: isCanvas(node) ? `/assets/Item/${node._canvas}` : null });
  const gameSalons = async () => (npcs ??= await Promise.all(SALONS.map(async (id) => ({ id, name: await called('npc', id) }))));
  const pickNpc = async (title) => {
    const games = await gameSalons();
    return dialog(title, (close) => {
      const rows = h('div', { class: 'pick-list' }), box = h('input', { type: 'search', placeholder: 'Any NPC, by number or name' }), run = settled(async (q) => {
        const l = q ? await api(`/c/npc?q=${encodeURIComponent(q)}`).catch(() => []) : games;
        fill(rows, q ? null : h('p', { class: 'muted' }, 'The game’s own salons. Type to find any other NPC, yours too.'), l.map((r) => btn([h('strong', null, r.name || 'No name'), ` ${r.sub || ''} `, h('span', { class: 'muted' }, r.id)], () => close(r))));
      });
      box.addEventListener('input', () => run(box.value.trim())); run('');
      return [box, rows];
    });
  };
  const pickStyle = async (title = 'Which one?') => {
    await x.loadOwn();
    return dialog(title, (close) => {
      const l = styles();
      return l.length ? h('div', { class: 'pl-pick' }, l.map((r) => btn([styleThumb(r.k, first(r), 58, r.gender), h('span', null, r.name || r.id), h('small', { class: 'muted' }, `${KIND[r.k]}${r.gender >= 0 ? `, ${ONLY[r.gender]}` : ''}${r.live ? '' : ', not published yet'}`)], () => close(r)))) : h('p', { class: 'empty' }, 'You have made no hair, face or skin colour yet. Make one first.');
    }, { wide: true });
  };

  /** The face the game's expressions are shown on: the one worn, when it is the game's. */
  const gameFace = () => (isOwn('face', styleOf('face', model.face).id) ? (model.gender ? 21000 : 20000) : model.face);
  /** One of the game's expressions, to change: its pictures copied from the face it is shown on. Gives how it is kept. */
  async function changeOf(e) {
    const { assets } = shared(), node = (await assets.json(`Character/Face/${String(gameFace()).padStart(8, '0')}.img`))?.[e.key], face = await framesOf(gameFace(), e.key, `x${e.id}`, true);
    if (!numbered(face).length) throw new Error('This face has no pictures for it. Put on another face first.');
    if (Number(node?.delay) > 0) face.delay = Number(node.delay);
    return { face, who: 'all', faces: {} };
  }

  // ---------------------------------------------------------------- the list
  function rows(k, q) {
    const own = x.own(), whose = x.showGame(), hit = (r) => !q || String(r.id).startsWith(q) || String(r.name || '').toLowerCase().includes(q.toLowerCase()), now = rec();
    const chip = (r) => (r.live ? h('span', { class: `chip${r.waits ? ' warn' : ' on'}` }, r.waits ? 'changed' : 'published') : r.draft ? h('span', { class: 'chip' }, 'draft') : null);
    const line = (r, pic, sub) => btn([pic, h('span', null, h('strong', null, r.name || r.id), h('small', { class: 'muted' }, sub)), chip(r)], () => x.open(k === 'salon' ? 'salon' : 'item', r.id), { class: now && now.id === r.id && sectionOf(now) === k ? 'on' : null });
    if (k === 'salon') {
      const mine = own.salons.filter((r) => isWhose(r, whose) && hit(r)), l = mine.map((r) => line(r, h('span', { class: 'pl-face' }, '✂'), `${r.id} · ${r.closed ? 'closed' : `${r.styles} offered`}`));
      return l.length ? l : h('p', { class: 'empty' }, noneWords(whose, q) || 'No NPC offers your styles yet. Make a beauty parlour with New...: of a new NPC, or of one that is there, which goes on doing what it did.');
    }
    if (k === 'expr') {
      const face = (e) => { const c = h('canvas', { class: 'pl-thumb', width: 58, height: 58, 'aria-hidden': 'true' }); drawHead(c, { face: gameFace(), hair: model.hair }, { expr: { name: e.key, frame: e.key === 'blink' ? 1 : 0 } }); return c; };
      const row = (e, c) => btn([face(e), h('span', null, h('strong', null, c?.name || e.name), h('small', { class: 'muted' }, `${e.how}${c?.who ? ` · ${WHO_SHOWS[c.who][1]}` : ''}`)), c ? chip(c) : null], () => x.openExpression(e), { class: x.gameEmote() === e.key ? 'on' : null });
      const all = GAME_EMOTES.map((e) => [e, own.changed.find((c) => c.key === e.key)]).filter(([e, c]) => hit({ id: e.id, name: `${c?.name || ''} ${e.name}` }));
      if (whose === 'game') return all.map(([e, c]) => row(e, c));
      const mine = own.expressions.filter((r) => isWhose(r, whose) && hit(r)).map((r) => line(r, icon(r.icon), String(r.id)));
      if (whose === 'pack') return mine.length ? mine : h('p', { class: 'empty' }, noneWords(whose, q));
      if (whose !== 'mine') return [mine, all.map(([e, c]) => row(e, c))];
      const changed = all.filter(([, c]) => c).map(([e, c]) => row(e, c));
      return mine.length || changed.length ? [mine, changed.length ? h('p', { class: 'muted pl-sub' }, 'The game’s, changed') : null, changed] : h('p', { class: 'empty' }, q ? 'Nothing by that number or name.' : 'An expression is an item: whoever has it can put it on a key and make that face. Make one with New..., or change one of the game’s: they are under Game’s.');
    }
    if (k === 'hits') return hits.rows(q, whose, line, chip);
    const l = own.coupons.filter((r) => isWhose(r, whose) && hit(r)).map((r) => line(r, icon(r.icon), String(r.id)));
    return l.length ? l : h('p', { class: 'empty' }, noneWords(whose, q) || 'A coupon is an item that gives a style. Sell it in the Cash Shop. Make one with New...');
  }
  /** An NPC's salon, asked for from another tab: begun when it has none. */
  async function openFor(id) {
    await x.loadOwn();
    const npc = (await api(`/c/npc?q=${id}`)).find((r) => r.id === id);
    await openSalon({ id, name: npc?.name || '' });
  }
  async function openSalon(r) {
    if (x.own().salons.some((s) => s.id === r.id)) { await x.open('salon', r.id); return; }
    if (!await x.leave()) return;
    gives.set(`npc${r.id}`, r.name);
    x.show({ kind: 'salon', id: r.id, tree: cleanSalon({}), words: {}, state: { assets: false, draft: false, live: false } }, true);
  }

  // ---------------------------------------------------------------- a new one
  /** A picture of a head, or of a face it makes, as an item's icon: the two an item has. */
  async function iconOf(who, expr = null, name = 'icon') {
    const c = Object.assign(document.createElement('canvas'), { width: 58, height: 58 });
    await drawHead(c, who, { expr });
    const p = await sendPicture(`/pictures/item/${name}-${Date.now().toString(36)}?folder=Icons`, await pngOf(shrink(c, 32, 32))), node = { origin: [0, 32], z: 0, _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png` };
    return { icon: node, iconRaw: structuredClone(node) };
  }
  const wearing = (r) => ({ [r.k]: first(r), gender: r.gender >= 0 ? r.gender : model.gender });
  const describe = (l) => {
    const say = l.map((o) => { const r = rowOf(o.style); return r ? `the ${KIND[r.k]} #c${r.name}#${o.colours === 'all' && r.colours.length > 1 ? ` in a colour of your choice` : ''}` : ''; }).filter(Boolean);
    return say.length ? `Gives you ${say.length > 1 ? `one of these: ${say.join(', ')}` : say[0]}. (one-time use)` : '';
  };
  async function newCoupon(r) {
    const { id } = await api(`/player/free-item/${COUPONS[0]}/${COUPONS[1]}`), o = { style: r.id, colours: 'all', gender: -1 };
    x.show({ kind: 'item', id, tree: { info: { ...(await iconOf(wearing(r), null, `c${id}`)), cash: 1 }, own: { style: cleanCoupon({ styles: { 0: o }, use: 'bag', at: {} }) } }, words: { name: `${r.name} Coupon`, desc: describe([o]) }, state: { assets: false, draft: false, live: false } }, true);
    toast('A coupon for it. Publish it, then put it on sale.');
  }
  /** An expression's frames from a face's: its pictures copied, as pictures of yours. */
  async function framesOf(face, key, id, asIs = false) {
    const { assets } = shared(), node = (await assets.json(`Character/Face/${String(face).padStart(8, '0')}.img`))?.[key], list = !node ? [] : isCanvas(node.face) ? [node] : numbered(node).map((f) => node[f]), out = [];
    for (const [i, f] of list.entries()) {
      const c = isCanvas(f?.face) && await sourceCanvas(f.face._canvas.replace(/^Character\//, ''));
      if (!c) continue;
      const p = await sendPicture(`/pictures/item/e${id}-${i}-${Date.now().toString(36)}?folder=${encodeURIComponent('Expressions')}`, await pngOf(c));
      out.push({ face: { origin: [...f.face.origin], map: structuredClone(f.face.map), z: 'face', _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png` }, ...(asIs && !Number(f.delay) ? {} : { delay: Number(f.delay) || 1000 }) });
    }
    return listed(out);
  }
  function newOne(k) {
    if (k === 'hits') { hits.newOne(); return; }
    if (k === 'coupon') { pickStyle('What does the coupon give?').then((r) => { if (r) newCoupon(r).catch(fail); }); return; }
    if (k === 'salon') {
      gameSalons().then(newSalon).then(async (r) => { if (!r) return; await openSalon(r); if (r.made) toast(`${r.name} is made. Add the styles it offers, then publish.`); }).catch(fail);
      return;
    }
    dialog('A new expression', (close) => [h('p', null, 'What does it start from? Every one of its frames can be drawn on afterwards.'), btn('Draw it myself, from the plain face...', () => close('draw'), { class: 'primary' }), h('div', { class: 'pl-emotes' }, [['default', ['The plain face']], ...Object.entries(EMOTES)].map(([key, [name]]) => btn(name, () => close(key))))]).then(async (key) => {
      if (!key) return;
      const drawn = key === 'draw';
      if (drawn) key = 'default';
      try {
        toast('Making it...');
        const { id } = await api(`/player/free-item/${EXPRESSIONS[0]}/${EXPRESSIONS[1]}`), face = await framesOf(isOwn('face', styleOf('face', model.face).id) ? 20000 : model.face, key, id);
        if (!numbered(face).length) throw new Error('That face has no pictures for it.');
        const name = 'My expression', { icon: i, iconRaw } = await iconOf({ face: model.face, gender: model.gender }, { name: key, frame: 0 }, `e${id}`);
        x.show({ kind: 'item', id, tree: { info: { icon: i, iconRaw, cash: 1 }, own: { face } }, words: { name, desc: 'On the KeyConfig, configure this expression on a button of your choice. Press the button and watch your character make the face.' }, state: { assets: false, draft: false, live: false } }, true);
        if (drawn) await x.draw('0/face');
      } catch (e) { fail(e); }
    });
  }

  // ---------------------------------------------------------------- the panels
  const text = (label, value, fn, more = {}) => h('label', { class: 'pl-name' }, label, h(more.long ? 'textarea' : 'input', { type: more.long ? null : 'text', rows: more.long ? 3 : null, maxLength: more.max || 60, value: value || '', placeholder: more.hint || null, oninput: (e) => { fn(e.target.value); x.soon(); } }));
  const words = (k, v) => { rec().words = { ...rec().words, [k]: v }; };
  /** Who an offer reaches: those it is for, of those its hair or face is for; null when that is nobody. */
  const whom = (o, r) => offeredTo(o, { own: { gender: r.gender } });
  /** One thing offered: what it is, its colours, for whom, and in a salon what it costs. */
  function offerRow(o, i, l) {
    const r = rowOf(o.style), salon = rec().kind === 'salon', all = o.colours === 'all';
    const put = () => { setOffers(l); x.touch(); };
    return h('div', { class: `pl-offer${i === shown ? ' on' : ''}` },
      h('div', { class: 'pl-offer-top' }, btn([r ? styleThumb(r.k, first(r), 58, r.gender) : h('span', { class: 'pl-thumb pl-none' }, '?'), h('span', null, h('strong', null, r?.name || `${o.style}: it isn’t there any more`), h('small', { class: 'muted' }, r ? `${KIND[r.k]}${r.gender >= 0 ? `, ${ONLY[r.gender]}` : ''}${r.live ? '' : ', not published yet'}` : 'Take it out'))], () => { shown = i; x.redraw(); x.panel(); }, { class: 'pl-offer-what', title: 'Show it on the character' }),
        btn('×', () => { l.splice(i, 1); shown = 0; put(); }, { class: 'quiet', 'aria-label': 'Take it out', title: 'Take it out' })),
      r ? h('div', { class: 'tool-row' }, h('label', null, 'For ', h('select', { onchange: (e) => { o.gender = Number(e.target.value); put(); } }, WHO.map(([v, n]) => h('option', { value: v, selected: v === whom(o, r), disabled: r.gender >= 0 && v !== r.gender }, n)))),
        whom(o, r) === null ? h('span', { class: 'muted' }, `Nobody gets it here: it is for ${ONLY[r.gender]}.`) : null,
        r.k !== 'skin' && r.colours.length > 1 ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: all, onchange: (e) => { o.colours = e.target.checked ? 'all' : [r.colours[0][0]]; put(); } }), `All ${r.colours.length} colours`) : null) : null,
      r && !all ? h('div', { class: 'pl-colours' }, r.colours.map(([c, n]) => btn([h('span', { class: 'pl-dot', style: { background: coloursFor(r.k)[c]?.[1] || '#888' } }), n], () => { o.colours = o.colours.includes(c) ? o.colours.filter((v) => v !== c) : [...o.colours, c].sort(); if (!o.colours.length) o.colours = [c]; put(); }, { class: o.colours.includes(c) ? 'on' : null, 'aria-pressed': o.colours.includes(c) }))) : null,
      salon && r ? h('div', { class: 'tool-row' }, h('label', null, 'Mesos ', h('input', { class: 'pl-meso', type: 'number', min: 0, max: 2147483647, value: o.meso || 0, onchange: (e) => { o.meso = Math.max(0, Math.round(Number(e.target.value)) || 0); put(); } })),
        o.coupon ? h('span', null, 'and one ', named('item', o.coupon), ' ', btn('no', () => { o.coupon = 0; put(); }, { class: 'quiet', title: 'It takes no coupon' })) : btn('and a coupon...', async () => { const c = await pickCoupon(); if (c) { o.coupon = c.id; gives.set(`item${c.id}`, c.name); put(); } })) : null);
  }
  const pickCoupon = () => dialog('Which coupon does it take?', (close) => {
    const list = h('div', { class: 'pick-list' }), box = h('input', { type: 'search', placeholder: 'Any item, by number or name' }), run = settled(async (q) => { const l = await api(`/c/item?q=${encodeURIComponent(q || '5150')}`).catch(() => []); fill(list, l.map((r) => btn([h('strong', null, r.name || r.id), ` ${r.id}`], () => close(r)))); });
    box.addEventListener('input', () => run(box.value.trim())); run('');
    return [h('p', { class: 'muted' }, 'It is taken when the style is given. The game’s own hair and face coupons begin with 515.'), box, list];
  });
  const addOffer = async () => { const r = await pickStyle(); if (!r) return; const l = offers(); if (l.some((o) => o.style === r.id && rec().kind !== 'salon')) { toast('It is in there already.'); return; } l.push({ style: r.id, colours: 'all', gender: -1, ...(rec().kind === 'salon' ? { coupon: 0, meso: 0 } : {}) }); shown = l.length - 1; setOffers(l); x.touch(); };

  function salonPanel() {
    const t = rec().tree, l = offers(), game = SALONS.includes(rec().id);
    return [h('p', { class: 'muted' }, game ? 'This is one of the game’s salons. Its own styles stay as they are: players are asked whether they want those, or yours.' : 'Whatever this NPC does already stays: players are asked what they want.'),
      text('What it says first', t.says, (v) => { t.says = v; }, { long: true, max: 400, hint: 'Hello! What can I do for you today?' }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!t.closed, onchange: (e) => { t.closed = e.target.checked ? 1 : 0; x.touch(); } }), 'Closed: it offers none of these for now'),
      group('What it offers', l.length ? l.map((o, i) => offerRow(o, i, l)) : h('p', { class: 'muted' }, 'Nothing yet.'), btn('Add a style of mine...', addOffer, { class: 'primary' }))];
  }
  const onSale = async (id) => { const s = await api('/shop'); return s.items.filter(([, g, d, l]) => { const t = d || l || g; return t?.ItemId === id && t.OnSale && !t.Removed; }).map(([sn, , d, l]) => ({ sn, live: !!l && !d })); };
  function shopGroup(tab, price0) {
    const says = h('p', { class: 'muted' }, 'Looking...'), more = h('div', { class: 'tool-row' }), { id } = rec();
    onSale(id).then((l) => { says.textContent = !l.length ? 'It isn’t in the Cash Shop yet.' : l.every((e) => e.live) ? 'It is on sale.' : 'It is in the shop as a draft: publish the shop to sell it.'; fill(more, l.length ? btn('Open it in the shop', () => openOnTab('cash', l[0].sn)) : null, btn(l.length ? 'Sell it another way...' : 'Put it on sale...', () => sell(tab, price0), { class: l.length ? null : 'primary' })); }).catch(() => { says.textContent = ''; fill(more, btn('Put it on sale...', () => sell(tab, price0))); });
    return group('In the Cash Shop', says, more);
  }
  /** Puts it on sale: its price asked, and what isn't published yet published with it. */
  async function sell([cat, sub], price0) {
    const { id } = rec(), price = h('input', { type: 'number', min: 0, max: 999999999, value: price0, required: true }), days = h('input', { type: 'number', min: 1, max: 3650, value: 90 }), ever = h('input', { type: 'checkbox', checked: true, onchange: () => { days.disabled = ever.checked; } }), now = h('input', { type: 'checkbox', checked: true }), note = h('p', { class: 'error', role: 'alert' });
    days.disabled = true;
    const done = await dialog('Put it on sale', (close) => h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); note.textContent = '';
      try {
        if (now.checked) { const why = problems().stop; if (why.length) { note.textContent = why.join(' '); return; } }
        if (!(await x.save())) return;
        const { sn } = await api(`/shop/free?cat=${cat}&sub=${sub}`);
        await api('/shop', { method: 'PUT', body: { entries: { [sn]: { ItemId: id, Count: 1, Price: Math.round(Number(price.value)), Period: ever.checked ? -1 : Math.round(Number(days.value)) || 90, Priority: 9, Gender: 2, OnSale: 1, Class: 0 } } } });
        if (now.checked) {
          const with2 = await publishLooks(true);
          rec().state = await api(`/c/item/${id}/publish`, { method: 'POST', body: {} });
          await api(`/c/cash/${sn}/publish`, { method: 'POST', body: {} });
          close({ sn, with2 });
        } else close({ sn });
      } catch (err) { note.textContent = err.message; }
    } }, h('label', null, 'Price (NX)', price), h('label', { class: 'check' }, ever, 'It never runs out'), h('label', null, 'Otherwise it lasts (days)', days), h('label', { class: 'check' }, now, 'Publish it all now: this item, what it gives, and the shop entry'), note,
    h('div', { class: 'dialog-foot' }, h('button', { class: 'primary', type: 'submit' }, 'Put it on sale'))));
    if (!done) return;
    savedElsewhere('cash', done.sn); x.head(); x.lookup(); x.panel(); x.redraw();
    if (done.with2) restartNotice(`${rec().words.name} is on sale${done.with2.length ? `, and ${done.with2.join(', ')} ${done.with2.length > 1 ? 'are' : 'is'} published with it` : ''}.`); else toast('It is in the shop as a draft. Publish it on the Cash Shop tab.');
  }
  const nameParts = () => [text('Name', rec().words?.name, (v) => words('name', v)), text('What players read about it', rec().words?.desc, (v) => words('desc', v), { long: true, max: 400 })];
  const iconPart = (again, says = 'Make its icon from the look') => { const i = rec().tree.info?.icon; return h('div', { class: 'tool-row' }, icon(i), btn(says, again), btn('Draw...', async () => { try { const n = await x.drawIcon(i); if (n) { Object.assign(rec().tree.info, { icon: n, iconRaw: structuredClone(n) }); x.touch(); } } catch (e) { fail(e); } }), btn('A picture...', async () => { const { picturesWindow } = await import('./pictures.js'), p = await picturesWindow('item', { pick: true }); if (!p) return; const n = { origin: [Math.round((p.w - 32) / 2), Math.max(p.h, 32)], z: 0, _w: p.w, _h: p.h, _canvas: `_custom/items/${p.name}.png` }; n.origin[1] = p.h; Object.assign(rec().tree.info, { icon: n, iconRaw: structuredClone(n) }); x.touch(); })); };
  function couponPanel() {
    const s = (rec().tree.own ??= {}).style ??= cleanCoupon({}), l = offers(), at = values(s.at);
    return [...nameParts(), btn('Write that for me', () => { words('desc', describe(offers())); x.touch(); x.panel(); }, { class: 'quiet' }), iconPart(async () => { const r = rowOf(offers()[shown]?.style); if (!r) { toast('Say what it gives first.'); return; } try { Object.assign(rec().tree.info, await iconOf(wearing(r), null, `c${rec().id}`)); x.touch(); } catch (e) { fail(e); } }),
      group('What it gives', h('p', { class: 'muted' }, l.length > 1 ? 'The player picks one of these.' : 'One coupon, one style. With more in it the player picks one.'), l.map((o, i) => offerRow(o, i, l)), btn('Add another...', addOffer)),
      group('Where it is used', h('div', { class: 'segmented' }, [['bag', 'From the bag, anywhere'], ['salon', 'At a beauty parlour']].map(([v, n]) => btn(n, () => { s.use = v; x.touch(); }, { class: s.use === v ? 'on' : null, 'aria-pressed': s.use === v }))),
        h('p', { class: 'muted' }, s.use === 'bag' ? 'A double-click on it opens the choice. It can be taken at these beauty parlours too:' : 'Only these NPCs take it:'),
        at.map((n, i) => h('div', { class: 'tool-row' }, named('npc', n), h('span', { class: 'muted' }, n), btn('Take off', () => { at.splice(i, 1); s.at = listed(at); x.touch(); }, { class: 'quiet' }))),
        btn('Add an NPC...', async () => { const r = await pickNpc('Which NPC takes it?'); if (r && !at.includes(r.id)) { gives.set(`npc${r.id}`, r.name); s.at = listed([...at, r.id]); x.touch(); } })),
      shopGroup([5, 0], 2900)];
  }
  function exprPanel() {
    const e = emoteOf(rec().kind, rec().id);
    if (e && !numbered(rec().tree.own?.face).length) return [...(rec().kind === 'item' ? nameParts() : []), group('Its pictures', h('p', { class: 'muted' }, 'Each face shows its own.'), btn('Change its pictures or times', () => x.startChange(e), { class: 'primary' }))];
    const t = rec().tree, g = (t.own ??= {}).face ??= {}, frames = numbered(g), at = x.at(), key = exprKey(rec()), times = e && t.own.who === 'times';
    const go = (f, hold) => { x.setAt(`${f}/face`); x.stage.setExpr(key, Number(f)); x.stage.hold(hold ? Number(f) : null); x.panel(); };
    return [e ? whoShows(e, t.own) : null, ...(rec().kind === 'emote' ? [] : [...nameParts(), iconPart(async () => { try { await x.ready(); const f = at ? Number(at.split('/')[0]) : 0; Object.assign(t.info, await iconOf({ face: model.face, gender: model.gender }, { name: key, frame: f, node: x.live() }, `e${rec().id}`)); x.touch(); } catch (err) { fail(err); } })]),
      group(times ? 'Its times' : 'Its pictures', h('p', { class: 'muted' }, times ? 'Pick a frame and say how long it shows. A face with fewer frames takes the times of those it has.' : e ? 'They began as those of the face it was shown on.' : 'Every face shows these, whatever the eye colour. A face of yours can have its own for it: on its own page, under Expressions.'),
        h('div', { class: 'frame-strip' }, frames.map((f) => btn(Number(f) + 1, () => go(f, true), { class: at === `${f}/face` ? 'on' : null, title: 'Hold this frame' })), frames.length ? btn('▶', () => { x.stage.hold(null); x.stage.setExpr(key); }, { title: 'Play it' }) : null),
        at ? x.frameTools(frames, { g, prefix: '', put: (v) => { t.own.face = v; }, timesOnly: times }) : h('p', { class: 'muted' }, times ? null : 'Pick a frame to draw on it, move it, or say how long it shows.'),
        key === 'blink' ? null : h('label', { class: 'field' }, 'All of it lasts (ms)', h('input', { type: 'number', min: 100, max: 600000, placeholder: '5000', value: g.delay || '', onchange: (ev) => { const n = Math.round(Number(ev.target.value)); if (n > 0) g.delay = Math.min(600000, Math.max(100, n)); else delete g.delay; x.touch(); } })),
        frames.length ? null : btn('Draw...', () => x.draw('0/face'), { class: 'primary' }), frames.length ? null : btn('Picture...', async () => { await x.pickPicture('0/face'); const f = rec().tree.own.face[0]; if (f) { f.delay ??= 1000; x.touch(); } })),
      rec().kind === 'emote' ? null : shopGroup([5, 3], 1000)];
  }
  /** Who shows one of the game's expressions as it is changed here. */
  function whoShows(e, own) {
    const who = own.who || 'all', faces = values(own.faces), put = (l) => { own.faces = listed(l); x.touch(); };
    return group('Who shows it', h('div', { class: 'segmented pl-shows' }, Object.entries(WHO_SHOWS).map(([k, [n]]) => btn(n, () => { own.who = k; if (k === 'faces' && !faces.length) own.faces = listed([styleOf('face', gameFace()).id]); x.touch(); }, { class: who === k ? 'on' : null, 'aria-pressed': who === k }))),
      h('p', { class: 'muted' }, who === 'all' ? `Everyone who makes this face shows the pictures below: every player and every NPC with a player’s face, whichever face they have. The eyes are part of the pictures, so while it shows everyone has the eye colour you drew, whatever their own is.` : who === 'faces' ? 'Players with one of these faces show the pictures below, in the eye colour you drew, whatever their own is. All other faces stay as they are.' : 'Every face keeps its own pictures and its own eye colour. Only how long each frame shows, and how long it all lasts, is changed.',
        who !== 'times' ? ' A face you made keeps what you drew for it.' : ''),
      who === 'faces' ? [h('div', { class: 'part-list' }, faces.map((n) => h('div', { class: 'tool-row' }, styleThumb('face', n), h('span', { class: 'muted' }, n), btn('Take off', () => put(faces.filter((f) => f !== n)), { class: 'quiet' })))), btn('Add a face...', async () => { const n = await x.pickGame('face'), id = n && styleOf('face', n).id; if (id && !faces.includes(id)) put([...faces, id]); })] : null);
  }
  /** On a style's own page: who can get it. */
  function whoGets() {
    const r0 = rec(), list = h('div', { class: 'part-list' }), saved = r0.state.draft || r0.state.live;
    if (saved) api(`/player/uses/${r0.kind}/${r0.id}`).then((l) => fill(list, l.length ? l.map((u) => btn([h('span'), h('span', null, u.name || u.id), u.kind === 'salon' ? 'beauty parlour' : 'coupon'], () => x.open(u.kind, u.id))) : h('p', { class: 'muted' }, 'Nobody yet. Offer it somewhere, or sell a coupon for it.')), () => {});
    const go = (fn) => async () => { if ((x.changed() || !saved) && !(await x.save())) return; await x.loadOwn(); const r = styles().find((s) => s.k === r0.kind && s.id === r0.id); if (r) fn(r); };
    const own = r0.tree.own, its = styleGender(r0.tree), pick = r0.kind === 'skin' ? null : h('div', null, h('div', { class: 'segmented', role: 'group', 'aria-label': 'Who it is for' }, WHO.map(([v, n]) => btn(v < 0 ? n : `${n} only`, () => { if (v < 0) delete own.gender; else own.gender = v; x.touch(); }, { class: v === its ? 'on' : null, 'aria-pressed': v === its }))),
      h('p', { class: 'muted' }, its < 0 ? 'Men and women can get it, unless a coupon or a parlour offers it to one of them only.' : `Only ${its ? 'women' : 'men'} are offered it, by every coupon and every beauty parlour. Whoever wears it already keeps it.`));
    return group('Who can get it', pick, list, h('div', { class: 'tool-row' }, btn('Make a coupon for it...', go((r) => newCoupon(r).catch(fail))), btn('Offer it at a beauty parlour...', go(async (r) => {
      const n = await pickNpc('Which NPC offers it?');
      if (!n) return;
      const there = x.own().salons.some((s) => s.id === n.id);
      if (there) await x.open('salon', n.id); else await openSalon(n);
      if (rec()?.kind !== 'salon') return;
      const l = offers(); l.push({ style: r.id, colours: 'all', gender: -1, coupon: 0, meso: 100000 }); shown = l.length - 1; setOffers(l); x.touch();
      toast('Say what it costs, then publish.');
    }))));
  }

  // ---------------------------------------------------------------- publishing
  function problems() {
    if (sectionOf(rec()) === 'hits') return hits.problems();
    const r = rec(), stop = [], note = [], k = sectionOf(r), l = k === 'expr' ? [] : offers();
    if (k !== 'salon' && r.kind !== 'emote' && !String(r.words?.name || '').trim()) stop.push('It has no name.');
    const e = k === 'expr' && emoteOf(r.kind, r.id);
    if (e && r.tree.own?.who === 'faces' && !values(r.tree.own.faces).length) stop.push('It is for some faces only, but none is picked.');
    if (k === 'expr' && !(e && r.kind === 'item') && !numbered(r.tree.own?.face).some((f) => isCanvas(r.tree.own.face[f]?.face))) stop.push('It has no pictures.');
    if (k !== 'expr' && !l.some((o) => rowOf(o.style))) stop.push(k === 'salon' ? 'It offers nothing yet.' : 'It gives nothing yet.');
    if (k === 'coupon' && r.tree.own.style.use === 'salon' && !values(r.tree.own.style.at).length) stop.push('It is used at a beauty parlour, but no NPC takes it.');
    for (const o of l) { const r2 = rowOf(o.style); if (r2 && whom(o, r2) === null) note.push(`Nobody gets ${r2.name} here: it is offered to ${o.gender ? 'women' : 'men'} and is for ${ONLY[r2.gender]}.`); }
    if (l.some((o) => !rowOf(o.style))) note.push('Something in it isn’t there any more: it is left out.');
    if (k === 'salon' && l.some((o) => rowOf(o.style) && !o.meso && !o.coupon)) note.push('Some of it costs nothing.');
    return { stop, note };
  }
  /** Publishes the styles in it that aren't, when that is wanted: their names, or null to stop. */
  async function publishLooks(sure = false) {
    if (['expr', 'hits'].includes(sectionOf(rec()))) return [];
    await x.loadOwn();
    const wait = [...new Set(offers().map((o) => rowOf(o.style)).filter((r) => r && (!r.live || r.waits)))].map((r) => ({ k: r.k, id: r.id, name: r.name }));
    // (an NPC of yours that isn't in the game yet goes in with its parlour)
    if (rec().kind === 'salon') { const s = await api(`/c/npc/${rec().id}/state`); if (!s.assets && !s.live && s.draft) wait.unshift({ k: 'npc', id: rec().id, name: `the NPC ${await called('npc', rec().id) || rec().id}` }); }
    if (!wait.length) return [];
    if (!sure && !confirm(`${wait.map((r) => r.name).join(', ')} ${wait.length > 1 ? 'aren’t' : 'isn’t'} published as ${wait.length > 1 ? 'they are' : 'it is'} now. Publish ${wait.length > 1 ? 'them' : 'it'} too?`)) return [];
    for (const r of wait) await api(`/c/${r.k}/${r.id}/publish`, { method: 'POST', body: {} });
    return wait.map((r) => r.name);
  }
  function published(with2) {
    if (sectionOf(rec()) === 'hits') { hits.published(); return; }
    const r = rec(), k = sectionOf(r), e = emoteOf(r.kind, r.id), also = with2.length ? `, with ${with2.join(', ')}` : '';
    if (e) { restartNotice(`${r.words?.name || e.name} is published. ${r.tree.own?.face ? { all: 'Every face shows it.', faces: 'The faces you picked show it; the others stay as they are.', times: 'Every face keeps its pictures, with these times.' }[r.tree.own.who || 'all'] : ''}`, r.kind === 'emote' ? 'Voyage-Client' : undefined); return; }
    if (k === 'salon') { if (with2.length) restartNotice(`What it offers is published${also}.${with2[0].startsWith('the NPC ') ? ' Put the NPC on a map (Maps tab) so players can find it.' : ''}`); else toast('Published. The game server reads it at once.'); } else restartNotice(`${r.words.name} is published${also}. ${k === 'coupon' ? 'Put it on sale in the Cash Shop, or give it out in another way.' : 'Players need the item to make the face: put it on sale, or give it out in another way.'}`);
  }
  const hits = playerHits({ ...x, rec, icon, nameParts, iconPart, shopGroup, own: () => x.own() });
  return {
    hits, rows, newOne, changeOf, openFor, problems, publishLooks, published, whoGets,
    opened() { shown = 0; hits.opened(); },
    npcName: () => gives.get(`npc${rec().id}`) || x.own().salons.find((s) => s.id === rec().id)?.name || '',
    /** Who the offer picked is for: men (0), women (1) or anyone (-1). */
    forWhom() { if (sectionOf(rec()) === 'expr') return -1; const o = offers()[shown], r = o && rowOf(o.style); return r ? whom(o, r) ?? r.gender : -1; },
    /** What the character wears: the offer picked. */
    wears() { if (sectionOf(rec()) === 'expr') return {}; const o = offers()[shown], r = o && rowOf(o.style); return r ? { [r.k]: inColourNo(r.k, r.id, o.colours === 'all' ? r.colours[0]?.[0] || 0 : o.colours[0]) } : {}; },
    panel: () => { const k = sectionOf(rec()); return k === 'salon' ? salonPanel() : k === 'coupon' ? couponPanel() : k === 'hits' ? hits.panel() : exprPanel(); },
  };
}
