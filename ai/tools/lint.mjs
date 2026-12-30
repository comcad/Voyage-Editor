/**
 * What looks or plays wrong on a map, though everything on it is there: found from its numbers, before anyone looks at a
 * picture. The limits are what the game's own maps keep to (measured over them), so what they do too isn't told.
 */
import { pictureOf } from '../draw.mjs';
import { boxOf, edges, floating, freeSeats } from './mapkit.mjs';

/** How high and how far one jumps at the usual speed (the game client's: 555 up, 2000 down, 125 across, falling 670 at most). */
export const JUMP = 77, ACROSS = 125;
const UP = 555, PULL = 2000, FALL = 670;
/** How far across one gets while coming down on something `rise` above where one jumped (below: less than 0). */
export function reach(rise) {
  if (rise > JUMP) return -1;
  const down = JUMP - rise, full = (FALL * FALL) / (2 * PULL), t = UP / PULL + (down <= full ? Math.sqrt((2 * down) / PULL) : FALL / PULL + (down - full) / FALL);
  return ACROSS * t;
}
const yAt = (n, x) => n.y1 + ((n.y2 - n.y1) * (Math.max(n.x1, Math.min(n.x2, x)) - n.x1)) / (n.x2 - n.x1);
/** The runs of ground of a map: footholds that go on without a gap. [{ l, r, top, bottom, parts, y(x) }], from the left. */
export function runsOf(doc) {
  const f = doc.footholds().filter((x) => x.n.x1 < x.n.x2), by = new Map(f.map((x) => [x.id, x])), seen = new Set(), out = [];
  for (const s of f) {
    if (seen.has(s.id)) continue;
    let a = s; const back = new Set([s.id]);
    while (by.has(Number(a.n.prev)) && !back.has(Number(a.n.prev)) && !seen.has(Number(a.n.prev))) { a = by.get(Number(a.n.prev)); back.add(a.id); }
    const parts = [];
    for (let b = a; b && !seen.has(b.id); b = by.get(Number(b.n.next))) { seen.add(b.id); parts.push(b.n); }
    const ys = parts.flatMap((n) => [n.y1, n.y2]);
    out.push({ l: parts[0].x1, r: parts[parts.length - 1].x2, top: Math.min(...ys), bottom: Math.max(...ys), parts, y: (x) => { const n = parts.find((p) => x >= p.x1 && x <= p.x2) || (x < parts[0].x1 ? parts[0] : parts[parts.length - 1]); return yAt(n, x); } });
  }
  return out.sort((p, q) => p.l - q.l);
}
const under = (runs, x, y) => { let best = null; for (const r of runs) if (x >= r.l && x <= r.r) { const g = r.y(x); if (g >= y - 12 && (!best || g < best.g)) best = { r, g }; } return best?.r || null; };
/**
 * Where one gets to, walking, jumping, climbing, dropping down and through the map's own portals, from where players
 * arrive: { runs, ropes, got (Set of runs), from }.
 */
export function ways(doc) {
  const runs = runsOf(doc), items = doc.items(), ropes = items.filter((y) => y.kind === 'rope').map((y) => ({ path: y.path.join('/'), x: y.x, top: Math.min(y.n.y1, y.n.y2), bottom: Math.max(y.n.y1, y.n.y2), over: !!Number(y.n.uf) })), portals = items.filter((y) => y.kind === 'portal').map((y) => y.n);
  const points = new Map(runs.map((r) => { const xs = new Set([r.l, r.r]); for (const p of r.parts) xs.add(p.x1); for (let x = r.l + 30; x < r.r; x += 30) xs.add(x); return [r, [...xs].map((x) => [x, r.y(x)])]; }));
  const far = (across, rise) => { const d = reach(rise); return d >= 0 && across <= d + 4; };
  const jump = (a, b) => {   // (from a to b, in one jump or by letting oneself drop)
    if (b.l > a.r + 700 || b.r < a.l - 700) return false;
    for (const [x, y] of points.get(a)) { const near = Math.max(b.l, Math.min(b.r, x)); if (far(Math.abs(near - x), y - b.y(near))) return true; }
    for (const [x, y] of points.get(b)) { const near = Math.max(a.l, Math.min(a.r, x)); if (far(Math.abs(near - x), a.y(near) - y)) return true; }
    return false;
  };
  const grab = (a, r) => { const x = Math.max(a.l, Math.min(a.r, r.x)), y = a.y(x); return Math.abs(x - r.x) <= reach(0) && y >= r.top - 12 && y - r.bottom <= JUMP + 8; };
  const leave = (r, b) => { const x = Math.max(b.l, Math.min(b.r, r.x)), y = b.y(x); return Math.abs(x - r.x) <= (y > r.top + 40 ? reach(0) + Math.max(0, y - r.bottom) / 4 : 12) && y >= r.top - 12; };
  const got = new Set(), climbed = new Set(), queue = [], add = (r) => { if (r && !got.has(r)) { got.add(r); queue.push(r); } };
  for (const p of portals) add(under(runs, p.x, p.y));
  const spring = portals.some((p) => p.pt === 12 || p.pt === 13);
  while (queue.length) {
    const a = queue.pop();
    for (const b of runs) if (!got.has(b) && jump(a, b)) add(b);
    for (const r of ropes) if (!climbed.has(r) && grab(a, r)) {
      climbed.add(r);
      for (const b of runs) if (!got.has(b) && leave(r, b)) add(b);
      for (let more = true; more;) { more = false; for (const s of ropes) if (!climbed.has(s) && [...climbed].some((q) => Math.abs(q.x - s.x) <= reach(0) && s.bottom >= q.top - 12 && s.top <= q.bottom + JUMP)) { climbed.add(s); more = true; for (const b of runs) if (!got.has(b) && leave(s, b)) add(b); } }
    }
  }
  return { runs, ropes, got, climbed, spring };
}
/** Places to look from: along the ground one gets to, its ends too, at most `most`. */
export function standing(w, doc, most = 24) {
  const out = [], e = edges(doc), seen = new Set();
  for (const r of [...w.got].sort((p, q) => (q.r - q.l) - (p.r - p.l))) for (let x = Math.max(r.l + 5, e.l); x <= Math.min(r.r - 5, e.r); x += Math.max(1, Math.min(600, Math.min(r.r - 5, e.r) - x) || 600)) { const y = Math.round(r.y(x)), k = `${Math.round(x / 400)},${Math.round(y / 300)}`; if (!seen.has(k)) { seen.add(k); out.push([Math.round(x), y]); } }
  if (out.length <= most) return out;
  out.sort((p, q) => p[0] - q[0]);
  return Array.from({ length: most }, (_, i) => out[Math.round((i * (out.length - 1)) / (most - 1))]);
}
const inBox = (b, x, y, by = 0) => x >= b.l - by && x <= b.r + by && y >= b.t - by && y <= b.b + by;
const at = (r) => `x ${Math.round(r.l)} to ${Math.round(r.r)}, y ${Math.round(r.top)}${Math.round(r.bottom) !== Math.round(r.top) ? `-${Math.round(r.bottom)}` : ''}`;
const some = (l, line, most = 6) => `${l.slice(0, most).map(line).join('; ')}${l.length > most ? `; and ${l.length - most} more` : ''}`;
/**
 * All of it: [{ rule, text, count }]. `rule`: floating, rope_top, rope_bottom, unreachable, invisible_ground,
 * false_ground, outside, portal_outside, npc_hidden, empty_stretch, doubled, stamped, seats.
 */
export async function lint(doc) {
  const out = [], items = doc.items(), e = edges(doc), water = !!Number(doc.tree.info?.swim), say = (rule, count, text) => { if (count) out.push({ rule, count, text }); };
  if (doc.tree.info?.link) return out;
  const w = ways(doc), { runs } = w, objs = [], tiles = [];
  for (const it of items) if (it.kind === 'obj' || it.kind === 'tile') { const b = await boxOf(doc, it); if (b) (it.kind === 'obj' ? objs : tiles).push({ it, path: it.path.join('/'), name: it.kind === 'obj' ? `${it.n.oS}/${it.n.l0}/${it.n.l1}/${it.n.l2}` : `${it.n.u}/${it.n.no}`, ...b }); }

  if (!water) {
    const f = await floating(doc);
    say('floating', f.length, `${f.length} object${f.length > 1 ? 's hang' : ' hangs'} in the air, touching no ground, tile or other object: ${some(f, (o) => `${o.path} (${o.piece}) at x ${o.x}, its bottom at y ${o.bottom}${o.gap === null ? '' : `, ${o.gap} above the ground`}`)}. Fine for clouds, lamps and signs.`);
  }
  const near = (x, y) => runs.reduce((m, r) => (x >= r.l - 12 && x <= r.r + 12 ? Math.min(m, Math.abs(r.y(x) - y)) : m), Infinity);
  const tops = w.ropes.filter((r) => r.over && near(r.x, r.top) > 12);
  say('rope_top', tops.length, `${tops.length} rope${tops.length > 1 ? 's or ladders lead' : ' or ladder leads'} up to no ground: ${some(tops, (r) => `${r.path} at x ${r.x}, its top at y ${r.top}`)}. Its top belongs at the floor it leads to (y 2 less to 2 more).`);
  const low = w.ropes.filter((r) => !w.climbed.has(r));
  if (!water) say('rope_bottom', low.length, `${low.length} rope${low.length > 1 ? 's or ladders' : ' or ladder'} can be got hold of from nowhere one gets to: ${some(low, (r) => `${r.path} at x ${r.x}, y ${r.top} to ${r.bottom}`)}. One jumps about ${JUMP} high.`);
  if (!water && !w.spring) {
    const no = runs.filter((r) => !w.got.has(r) && r.r - r.l >= 30);
    say('unreachable', no.length, `${no.length} of ${runs.length} runs of ground can’t be got to from where players arrive, by walking, jumping (${JUMP} up, about ${Math.round(reach(0))} across), climbing or dropping: ${some(no, (r) => { const from = [...w.got].map((g) => [g, Math.max(0, r.l - g.r, g.l - r.r), g.y(Math.max(g.l, Math.min(g.r, (r.l + r.r) / 2))) - r.bottom]).filter((q) => q[2] > 0).sort((p, q) => p[1] + p[2] - q[1] - q[2])[0]; return `${at(r)}${from ? ` (${Math.round(from[2])} above and ${Math.round(from[1])} beside the nearest one can)` : ''}`; })}. A rope, a ladder or a step between helps; fine when they aren’t for players.`);
  }
  // ground one sees nothing under, on a map whose ground is drawn with tiles and objects
  const art = [...tiles, ...objs], seen = runs.filter((r) => r.r - r.l >= 40).map((r) => { const bare = []; let n = 0; for (let x = r.l + 15; x < r.r - 10; x += 30) { if (x < e.l || x > e.r) continue; n++; const y = r.y(x); if (!art.some((b) => inBox(b, x, y + 4, 6))) bare.push(x); } return { r, n, bare }; }), all = seen.reduce((n, s) => n + s.n, 0), bareAll = seen.reduce((n, s) => n + s.bare.length, 0);
  if (all && bareAll / all < 0.25) { const l = seen.filter((s) => s.bare.length >= 2); say('invisible_ground', l.length, `${l.length} run${l.length > 1 ? 's' : ''} of ground with nothing drawn there, so players stand on air: ${some(l, (s) => `${at(s.r)} (bare from x ${Math.round(s.bare[0])} to ${Math.round(s.bare[s.bare.length - 1])})`)}. Take the footholds out too, or put tiles there.`); }
  // tiles that look like a floor, with no ground to stand on
  const falls = [];
  for (const t of tiles) if (t.it.n.u === 'enH0') { const fh = Array.isArray(t.node.foothold) ? t.node.foothold : Object.values(t.node.foothold || {}).filter(Array.isArray); if (fh.length < 2) continue; const x = t.it.x + 45, y = t.it.y + (fh[0][1] + fh[fh.length - 1][1]) / 2; if (x > e.l && x < e.r && near(x, y) > 20) falls.push({ ...t, x, y }); }
  say('false_ground', falls.length, `${falls.length} floor tile${falls.length > 1 ? 's have' : ' has'} no ground on ${falls.length > 1 ? 'them' : 'it'}, so players fall through: ${some(falls, (t) => `${t.path} at x ${Math.round(t.x)}, y ${Math.round(t.y)}`)}. place_foothold puts ground there.`);
  const gone = objs.filter((b) => b.r < e.l || b.l > e.r || b.b < e.t || b.t > e.b);
  say('outside', gone.length, `${gone.length} object${gone.length > 1 ? 's are' : ' is'} wholly outside the view (x ${e.l} to ${e.r}, y ${e.t} to ${e.b}), where nobody sees them: ${some(gone, (b) => `${b.path} (${b.name})`)}.`);
  const off = items.filter((it) => it.kind === 'portal' && [1, 2, 3, 7].includes(Number(it.n.pt)) && (it.x < e.l || it.x > e.r || it.y < e.t || it.y > e.b + 10));
  say('portal_outside', off.length, `${off.length} portal${off.length > 1 ? 's are' : ' is'} outside the view (x ${e.l} to ${e.r}, y ${e.t} to ${e.b}), where players can’t walk to: ${some(off, (p) => `${p.path.join('/')} (${p.n.pn}) at (${p.x}, ${p.y})`)}.`);
  // NPCs behind something: what is in a higher layer than the ground they stand on is drawn over them
  const hid = [];
  for (const it of items) if (it.kind === 'life' && it.n.type === 'n' && !Number(it.n.hide)) {
    const l = Number(doc.lifeLayer(it.n)), y = Number(it.n.cy ?? it.n.y), points = [-10, 0, 10].flatMap((dx) => [12, 30, 48].map((dy) => [it.x + dx, y - dy])), covers = objs.filter((b) => Number(b.it.layer) > l && points.filter(([px, py]) => inBox(b, px, py)).length >= 7);
    for (const b of covers) { const f = b.node && (b.node._canvas ? b.node : b.node[0]), c = f && await pictureOf(f, 'Map').catch(() => null); if (!c) continue; const g = c.getContext('2d'), n = points.filter(([px, py]) => { const qx = Math.round(b.it.n.f ? b.r - px : px - b.l), qy = Math.round(py - b.t); return qx >= 0 && qy >= 0 && qx < c.width && qy < c.height && g.getImageData(qx, qy, 1, 1).data[3] > 200; }).length; if (n >= 7) { hid.push({ id: it.n.id, x: it.x, y, b, l }); break; } }
  }
  say('npc_hidden', hid.length, `${hid.length} NPC${hid.length > 1 ? 's stand' : ' stands'} behind an object that covers ${hid.length > 1 ? 'them' : 'it'}: ${some(hid, (q) => `NPC ${q.id} at (${q.x}, ${q.y}) behind ${q.b.path} (${q.b.name}, layer ${q.b.it.layer})`)}. In layer ${some([...new Set(hid.map((q) => q.l))], (q) => String(q))} (theirs) or lower it is behind them.`);
  // stretches with next to nothing on them
  const wide = e.r - e.l, parts = Math.floor(wide / 800);
  if (parts >= 3 && objs.length >= 12) {
    const n = Array.from({ length: parts }, () => 0), put = (l, by) => { for (const b of l) { const k = Math.floor((((b.l + b.r) / 2 - e.l) * parts) / wide); if (k >= 0 && k < parts) n[k] += by; } };
    put(objs, 1); put(tiles, 1 / 3);
    const mean = n.reduce((p, q) => p + q, 0) / parts, thin = n.map((v, k) => [Math.round(e.l + (k * wide) / parts), Math.round(e.l + ((k + 1) * wide) / parts), Math.round(v)]).filter((q) => q[2] < mean / 4);
    say('empty_stretch', thin.length, `${thin.length} stretch${thin.length > 1 ? 'es' : ''} with next to nothing, next to the rest (about ${Math.round(mean)} pieces in as much): ${some(thin, ([l, r, k]) => `x ${l} to ${r} (${k})`)}.`);
  }
  const spots = new Map();
  for (const b of objs) { const k = `${b.name}@${b.it.x},${b.it.y},${b.it.n.f ? 1 : 0}`; (spots.get(k) || spots.set(k, []).get(k)).push(b); }
  const twice = [...spots.values()].filter((l) => l.length > 1);
  say('doubled', twice.length, `${twice.length} object${twice.length > 1 ? 's are' : ' is'} there twice, on the very same place: ${some(twice, (l) => l.map((b) => b.path).join(' and '))}. Remove one of each.`);
  // one piece again and again at the same distance, not edge to edge: it reads as a stamp
  const rows = new Map(), stamps = [];
  for (const b of objs) { const k = `${b.name}@${b.it.y}`; (rows.get(k) || rows.set(k, []).get(k)).push(b); }
  for (const l of rows.values()) {
    l.sort((p, q) => p.it.x - q.it.x);
    for (let i = 0; i + 4 < l.length;) { const gap = l[i + 1].it.x - l[i].it.x; let j = i + 1; while (j + 1 < l.length && Math.abs(l[j + 1].it.x - l[j].it.x - gap) <= 1) j++; if (j - i >= 4 && gap > (l[i].r - l[i].l) * 1.25) stamps.push([l[i], l[j], j - i + 1, gap]); i = Math.max(j, i + 1); }
  }
  say('stamped', stamps.length, `${stamps.length} row${stamps.length > 1 ? 's' : ''} of one piece at the same distance over and over, which reads as stamped: ${some(stamps, ([p, q, n, g]) => `${p.name}, ${n} of them ${g} apart at y ${p.it.y}, x ${p.it.x} to ${q.it.x}`)}. Vary the distance, the piece and which way it faces.`);
  const sit = await freeSeats(doc);
  say('seats', sit.length, `${sit.length} place${sit.length > 1 ? 's' : ''} to sit on its benches and chairs ${sit.length > 1 ? 'have' : 'has'} no seat: edit_map’s place_seats puts them there.`);
  return out;
}
