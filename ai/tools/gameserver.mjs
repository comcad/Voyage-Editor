/** What the game server has of its own that isn't in the assets (gamedata.mjs): drops, shops and scripts, read only. */
import { str, int, one, obj, ref, api, wrong, idOf, itemOf, nameOf } from '../kit.mjs';
import { SCRIPT_KINDS } from '../../gamedata.mjs';

const LONG = 24000;
const WHAT = {
  monster_drops: 'what a monster drops (id: the monster)', item_droppers: 'who drops an item (id: the item)', reactor_drops: 'what a reactor drops (id: the reactor)',
  shop: 'what an NPC sells (id: the NPC)', item_shops: 'which NPCs sell an item (id: the item)',
  scripts: 'the scripts of a kind, by name (kind, find: part of the name)', script: 'one script, whole (kind and name; for an NPC, quest or item its number is its name)',
};
const pct = (n) => `${Math.round(n / 100) / 100}%`, many = (d) => (d.max > 1 ? ` ${d.min}-${d.max}` : ''), quest = (d) => (d.quest > 0 ? `, only during quest ${d.quest}` : '');
const words = async (kind, id) => { const k = kind === 'item' && id < 2000000 ? 'equip' : kind, r = (await api(`/c/${k}?q=${id}`).catch(() => [])).find((x) => x.id === id); return r?.name ? `${id} ${nameOf(k, r) || r.name}` : String(id); };
const lines = (rows, f) => Promise.all(rows.map(f));

export default [{
  name: 'read_game_server', title: 'Read the game server’s own data', readOnly: true,
  description: `Reads what the game has that isn't in its files but on the game server: drops, shops and scripts, as they are now for the game's own things. Reading only: make_monster, set_shop, make_reactor and the script tools give a thing one of its own. what: ${Object.entries(WHAT).map(([k, v]) => `${k}: ${v}`).join(' | ')}.`,
  input: obj({ what: one(Object.keys(WHAT)), id: ref('Whose, by number or name'), kind: one(SCRIPT_KINDS, 'For scripts: which kind'), name: str('For script: its name'), find: str('For scripts: part of the name'), from: int('For a long script: the character to go on from', { minimum: 0 }) }, ['what']),
  async run(x, a) {
    const need = () => x.id ?? wrong(`${x.what} needs id: ${WHAT[x.what]}.`), get = (p) => api(`/gamedata/${p}`);
    if (x.what === 'monster_drops') {
      const id = await idOf('mob', need(), a), { drops } = await get(`mob-drops/${id}`);
      a.line(`On the game server, monster ${await words('mob', id)} drops ${drops.length ? 'each of these by its own chance, before the server’s drop rate:' : 'nothing.'}`, ...await lines(drops, async (d) => `- ${d.item ? await words('item', d.item) : 'mesos'}${many(d)}: ${pct(d.chance)}${quest(d)}`));
    } else if (x.what === 'reactor_drops') {
      const id = await idOf('reactor', need(), a), { drops } = await get(`reactor-drops/${id}`);
      a.line(`On the game server, reactor ${id} drops ${drops.length ? 'these (one time in so many):' : 'nothing.'}`, ...await lines(drops, async (d) => `- ${d.item ? await words('item', d.item) : 'mesos'}: 1 in ${d.chance}${quest(d)}`));
    } else if (x.what === 'item_droppers') {
      const id = (await itemOf(need(), a)).id, { mobs } = await get(`item-droppers/${id}`);
      a.line(`Item ${await words('item', id)} is dropped by ${mobs.length ? 'these, the likeliest first:' : 'no monster.'}`, ...await lines(mobs, async (d) => `- ${await words('mob', d.mob)}${many(d)}: ${pct(d.chance)}${quest(d)}`));
    } else if (x.what === 'shop') {
      const id = await idOf('npc', need(), a), { items } = await get(`shop/${id}`);
      a.line(items.length ? `NPC ${await words('npc', id)} sells:` : `NPC ${await words('npc', id)} has no shop on the game server.`, ...await lines(items, async (d) => `- ${await words('item', d.item)}: ${d.price ? `${d.price} mesos` : `${d.pitch} perfect pitch`}`));
    } else if (x.what === 'item_shops') {
      const id = (await itemOf(need(), a)).id, { npcs } = await get(`item-shops/${id}`);
      a.line(`Item ${await words('item', id)} is sold by ${npcs.length ? 'these:' : 'no NPC.'}`, ...await lines(npcs, async (d) => `- ${await words('npc', d.npc)}: ${d.price ? `${d.price} mesos` : `${d.pitch} perfect pitch`}`));
    } else {
      const kind = x.kind || wrong(`${x.what} needs kind: ${SCRIPT_KINDS.join(', ')}.`);
      if (x.what === 'scripts') { const r = await get(`scripts?kind=${encodeURIComponent(kind)}&q=${encodeURIComponent(x.find || '')}`); a.line(`${r.count} ${kind} scripts${x.find ? ` with “${x.find}” in their name` : ''}${r.count > r.names.length ? `, the first ${r.names.length}` : ''}: ${r.names.join(', ')}`); return; }
      const name = x.name || (x.id !== undefined && ['npc', 'quest', 'reactor', 'item'].includes(kind) ? String(await idOf(kind, x.id, a)) : wrong('script needs name.'));
      const { text } = await get(`script?kind=${encodeURIComponent(kind)}&name=${encodeURIComponent(name)}`), at = x.from || 0, part = text.slice(at, at + LONG);
      a.line(`The game’s own scripts/${kind}/${name}.js${text.length > LONG ? ` (characters ${at} to ${at + part.length} of ${text.length}${at + part.length < text.length ? `; from: ${at + part.length} goes on` : ''})` : ''}:`, '```js', part, '```');
    }
  },
}];
