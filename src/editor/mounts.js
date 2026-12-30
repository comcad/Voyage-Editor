/**
 * Mounts and what goes with them (19xxxxx): which numbers there are, and reading their animations. Used by the page
 * (mount.js), the zips (refs.js) and the editor's server.
 *
 * A mount (190xxxx; 193xxxx: the ones a skill calls) has its animations by name, each with numbered frames, and each frame
 * with its parts and a delay. Every part has map/navel: where the navel of who rides it is, from the point the mount
 * stands on. A saddle (191xxxx) has the same by the number of each mount it is drawn on.
 */
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
export const numbered = (o) => Object.keys(isObj(o) ? o : {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);

export const isMount = (id) => { const c = Math.floor(id / 10000); return c >= 190 && c <= 193; };
export const isSaddle = (id) => Math.floor(id / 10000) === 191;
export const MOUNT_OWN = [1903000, 1909999], SADDLE_OWN = [1913000, 1919999];
/** The numbers for mounts (or saddles) of your own: the last two digits stay below 64, as a cash saddle fits no others. */
export function* mountNumbers(saddle) { const [a, b] = saddle ? SADDLE_OWN : MOUNT_OWN; for (let n = a; n <= b; n++) if (n % 100 < 64) yield n; }

/** The ones a skill calls, which the game has no names for. */
export const CALLED_BY = { 1932000: 'Battleship', 1932001: 'Spaceship', 1932002: 'Spaceship 2', 1932003: 'Yeti', 1932004: 'Yeti 2', 1932005: 'Witch’s Broomstick', 1932010: 'Balrog' };
/** The animations, as they are called here. */
export const MOUNT_POSES = { stand1: 'Standing', walk1: 'Walking', jump: 'Jumping', prone: 'Lying down', tired: 'Tired', ladder: 'On a ladder', rope: 'On a rope', fly: 'Swimming', stand2: 'Standing, two-handed', walk2: 'Walking, two-handed' };
/** Those that are the same as another in most: what they are a link to. */
export const TWINS = { stand2: 'stand1', walk2: 'walk1', rope: 'ladder' };
export const climbs = (pose) => pose === 'ladder' || pose === 'rope';

/** The mounts a saddle is drawn on. */
export const riddenWith = (t) => Object.keys(isObj(t) ? t : {}).filter((k) => /^0?19[03]\d{4}$/.test(k) && isObj(t[k])).map(Number).sort((a, b) => a - b);
const keyOf = (t, mount) => Object.keys(t || {}).find((k) => /^\d+$/.test(k) && Number(k) === Number(mount));
/** What a saddle has for a mount: its animations. */
export const drawnOn = (t, mount) => t?.[keyOf(t, mount)];
export function takeOffMount(t, mount) { const k = keyOf(t, mount); if (k === undefined) return; delete t[k]; if (Array.isArray(t._order)) t._order = t._order.filter((x) => String(x) !== k); }
export function putOnMount(t, mount, acts) { takeOffMount(t, mount); t[mount] = acts; if (Array.isArray(t._order)) t._order.push(String(mount)); }

/** The animations there are, the known ones first. */
export const posesOf = (acts) => { const all = Object.keys(isObj(acts) ? acts : {}).filter((k) => k !== 'info' && !k.startsWith('_') && !/^\d+$/.test(k) && isObj(acts[k])); return [...Object.keys(MOUNT_POSES).filter((k) => all.includes(k)), ...all.filter((k) => !MOUNT_POSES[k])]; };
/** The animation this one is the same as, or ''. */
export const sameAs = (acts, pose) => { const u = acts?.[pose]?._uol; return typeof u === 'string' && isObj(acts[u]) ? u : ''; };
/** An animation's frames: [{ '0': part, ..., delay }]. */
export const framesIn = (acts, pose) => { const n = acts?.[sameAs(acts, pose) || pose]; return numbered(n).map((k) => n[k]).filter(isObj); };
export const partsIn = (f) => numbered(f).filter((k) => isPic(f[k]));
export const delayIn = (f) => Math.max(10, Number(f?.delay) || 100);

/** A copy of what is at a path of `root` with every link in it put through. */
function whole(root, path, deep = 0) {
  let v = path.reduce((o, k) => (o === null || typeof o !== 'object' ? undefined : o[k]), root);
  if (deep > 12 || v === undefined) return undefined;
  if (isObj(v) && typeof v._uol === 'string') { const at = path.slice(0, -1); for (const s of v._uol.split('/')) { if (s === '..') at.pop(); else if (s && s !== '.') at.push(s); } return whole(root, at, deep + 1); }
  if (!isObj(v)) return structuredClone(v);
  if (isPic(v)) return structuredClone(v);
  const out = {};
  for (const k of Object.keys(v)) { if (k === '_order') continue; const x = whole(root, [...path, k], deep); if (x !== undefined) out[k] = x; }
  return out;
}
const linksIn = (v, top = true) => isObj(v) && Object.values(v).some((x) => isObj(x) && ((typeof x._uol === 'string' && !(top && /^\w+$/.test(x._uol))) || linksIn(x, false)));
/**
 * Has every frame hold its own parts, so that one can be moved without another; an animation that is all the same as its
 * twin becomes one link to it. `at`: the mount, for a saddle. What was so already stays as it is.
 */
export function untangle(t, at = null) {
  const key = at === null ? null : keyOf(t, at), acts = at === null ? t : t[key];
  if (!isObj(acts) || !(linksIn(acts) || typeof acts._uol === 'string')) return;
  const base = key === null ? [] : [key], own = key === null ? null : whole(t, base), list = own || Object.fromEntries(posesOf(acts).map((p) => [p, whole(t, [...base, p])]).filter(([, v]) => isObj(v)));
  for (const [p, of] of Object.entries(TWINS)) if (list[p] && list[of] && JSON.stringify(list[p]) === JSON.stringify(list[of])) list[p] = { _uol: of };
  if (own) t[key] = list; else Object.assign(t, list);
}

/** What keeps a mount or a saddle from working, for Publish. */
export function mountProblems(rec) {
  const t = rec.tree || {}, out = [];
  if (!isPic(t.info?.icon)) out.push('It has no icon: nothing of it shows in the inventory or the shop.');
  if (!String(rec.words?.name || '').trim()) out.push('It has no name.');
  if (isSaddle(rec.id)) { if (!riddenWith(t).length) out.push('It is drawn on no mount yet: it can be worn, but nobody sees it.'); return out; }
  if (!framesIn(t, 'stand1').length) out.push('It has no picture of it standing (stand1): whoever rides it would sit in the air.');
  if (Math.floor(rec.id / 10000) === 190 && !Number(t.info?.tamingMob) && !Number(t.info?.cash)) out.push('Nobody can ride it: say how fast it goes.');
  return out;
}
