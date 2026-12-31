/**
 * The world map's pages: each is one of the game's files, Map/WorldMap/WorldMap010.img, and here one thing (kind "worldmap") by a
 * number: 1 is the world itself (WorldMap), 1000 and more the others (1010 is WorldMap010); 1200 to 1999 are for pages of yours.
 *   tree: as the file has it: info.parentMap (the page a right click goes back to); BaseImg.0, what it is drawn on, 640 by 470;
 *         MapList: { 0: { spot: [x, y] from its middle, type (which of the game's dots) or icon (a picture of yours), mapNo: { 0: a map, ... },
 *         title, desc, path (shown while it is pointed at) } }; MapLink: { 0: { toolTip, link: { linkImg (lights up), linkMap: the page it opens } } }
 *   words: { name }: only for the editor
 * What is published of one takes the place of the game's file; the game's own stays as it is.
 */
export const TOP_PAGE = 1, OWN_PAGES = [1200, 1999], PAGE_W = 640, PAGE_H = 470;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), isPic = (v) => isObj(v) && typeof v._canvas === 'string';
export const isPageId = (id) => id === TOP_PAGE || (Number.isInteger(id) && id >= 1000 && id <= 1999);
export const isOwnPage = (id) => id >= OWN_PAGES[0] && id <= OWN_PAGES[1];
/** What the game calls the page: "WorldMap010". */
export const pageName = (id) => (id === TOP_PAGE ? 'WorldMap' : `WorldMap${String(id - 1000).padStart(3, '0')}`);
/** Which page a name is, or null. */
export const pageId = (name) => (name === 'WorldMap' ? TOP_PAGE : /^WorldMap\d{3}$/.test(name || '') ? 1000 + Number(name.slice(8)) : null);
export const pageFile = (id) => `Map/WorldMap/${pageName(id)}.img`;
const pair = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(n) && Math.abs(n) <= 2000);
/** The rows of a list of the file's: [[key, row]], in order. */
export const rowsOf = (list) => Object.entries(isObj(list) ? list : {}).filter(([k, v]) => /^\d+$/.test(k) && isObj(v)).sort((a, b) => a[0] - b[0]);
/** What is wrong with a page as it is, in words, or null. */
export function pageProblem(tree) {
  if (!isObj(tree)) return 'It has to be one { ... }.';
  if (!isPic(tree.BaseImg?.[0])) return 'It needs what it is drawn on: BaseImg, as { 0: a picture }.';
  for (const k of ['info', 'MapList', 'MapLink']) if (tree[k] !== undefined && !isObj(tree[k])) return `${k} has to be { ... }.`;
  if (tree.info?.parentMap !== undefined && typeof tree.info.parentMap !== 'string') return 'info / parentMap is the name of a page: "WorldMap".';
  for (const [k, s] of rowsOf(tree.MapList)) {
    if (!pair(s.spot)) return `MapList / ${k} needs its spot, as [across, down] from the middle.`;
    if (s.icon !== undefined && !isPic(s.icon)) return `MapList / ${k} / icon has to be a picture.`;
    if (s.icon === undefined && ![0, 1, 2, 3].includes(Number(s.type))) return `MapList / ${k} / type is 0, 1, 2 or 3: which dot it is.`;
    if (s.mapNo !== undefined && !isObj(s.mapNo) || Object.values(s.mapNo || {}).some((n) => !/^\d{1,9}$/.test(String(n)))) return `MapList / ${k} / mapNo has to be { 0: a map's number, ... }.`;
    for (const t of ['title', 'desc']) if (s[t] !== undefined && (typeof s[t] !== 'string' || s[t].length > 500)) return `MapList / ${k} / ${t} has to be a text of at most 500 letters.`;
  }
  for (const [k, l] of rowsOf(tree.MapLink)) {
    if (!isObj(l.link) || !isPic(l.link.linkImg)) return `MapLink / ${k} needs its link, with linkImg: the picture that lights up.`;
    if (pageId(l.link.linkMap) === null && !/^WorldMap\d*$/.test(l.link.linkMap || '')) return `MapLink / ${k} / link / linkMap is the name of the page it opens: "WorldMap010".`;
  }
  return null;
}
/** A row put at the end of a list: its key. */
export function addRow(tree, list, row) { const all = (tree[list] ??= {}), n = Math.max(-1, ...rowsOf(all).map(([k]) => Number(k))) + 1; all[n] = row; return String(n); }
/** A row taken out: the ones after it move up, as the game reads them by number. */
export function dropRow(tree, list, key) { const rows = rowsOf(tree[list]).filter(([k]) => k !== key).map(([, v]) => v); tree[list] = Object.fromEntries(rows.map((v, i) => [i, v])); }
/** A page of your own to start from, on this picture. */
export const newPage = (picture, parent) => ({ info: { parentMap: pageName(parent) }, BaseImg: { 0: { ...picture, origin: [PAGE_W / 2, PAGE_H / 2], z: 0 } }, MapList: {}, MapLink: {} });
