/**
 * What edit_map and make_map can do to a map: for each action what it does, what it needs and what else it may have. The
 * tools' schema, the words an action may have, and the guide's page "actions" are all made from this.
 */
export const COPIED = ['ground', 'tiles', 'objects', 'backgrounds', 'ropes', 'seats', 'npcs', 'monsters', 'reactors', 'portals'];
export const GROUP_NAMES = ['npcs', 'monsters', 'portals', 'ropes', 'seats', 'reactors', 'objects', 'tiles', 'backgrounds', 'ground'];
export const THINGS_ON = {
  copy_from: ['Takes parts of any map as they are there', `map, what (a list of ${COPIED.join(', ')})`, 'area [left, top, right, bottom] of that map, dx, dy: puts them here exactly as they are there, order, turns and joined ground included; for what build_ground can’t do', { map: '110000000', what: ['ground', 'tiles', 'objects'], area: [0, -300, 900, 340], dx: -400, dy: 0 }],
  build_ground: ['Ground, a platform or a hill from a tile set, with its footholds', 'x (its left end), y (its floor), width', 'tiles (a tile set; the one the map has most of when left out), rows of body under the edge, 60 each (2; 0 is a thin platform: a top edge and a bottom edge, no body or walls), layer, slope_left, slope_right (steps of 60 down), down_to (the y of the ground it rises from: a hill or a step that one walks onto, made one with it)', { x: -200, y: -120, width: 540, rows: 0 }],
  place_foothold: ['Ground to stand on with nothing drawn', 'points [[x, y], ...]', 'layer: ground to stand on with nothing drawn', { points: [[0, 100], [90, 100], [180, 130]] }],
  place_object: ['A piece of an object set', 'set, piece ("house9/basic/1"), x', 'y (x, y: the middle of its bottom edge; on the ground when y is left out), layer 0-7 (the ground’s when left out, so that people walk in front of it; higher layers cover them), z, zM, flip, hide, by_origin: true (x, y are its own point, as read_map’s records and open tell them), seats: false (a bench gets its seats by itself)', { set: 'acc1', piece: 'grassySoil/nature/19', x: 300 }],
  place_tile: ['One tile', 'set, piece ("bsc/0"), x, y', 'layer, z (higher is in front, among the tiles of its layer; when left out as its kind has it: bsc 0, sides -2, edges and slopes -3, corners -4; then the later one is in front)', { set: 'grassySoil', piece: 'enH0/0', x: 0, y: 0 }],
  place_background: ['A background, by where players see it', 'set, piece ("0")', 'x, y (as stored), or shows_at [x, y] (where on the map the middle of its bottom edge is seen by a player at seen_from [x, y], the start when left out), repeat (no, across, down, both), moves (0 stands with the screen, 100 with the map; or [across, down]), gap [across, down] between copies, animated, front, behind: true (behind the other backgrounds; else it is in front of them), flip, see 0-255, drift', { set: 'grassySoil', piece: '3', shows_at: [100, -120], moves: [40, 20] }],
  backgrounds_like: ['All the backgrounds of another map in place of this one’s', 'map (whose backgrounds)', '', { map: '100000000' }],
  place_picture: ['A picture of the person’s own', 'picture (a source)', 'x, y, width, as (object, background, tile), layer, z, name, flip, front, behind, moves, repeat, gap, shows_at, seen_from', { picture: { url: 'https://...' }, x: 200, width: 160 }],
  place_npc: ['An NPC, on the ground', 'npc (which)', 'x, y (on the lowest ground there when left out; else the first at or under it), faces, roam', { npc: 9010000, x: 120 }],
  place_monster: ['Monsters, one or many spread out', 'monster (which)', 'count, x or from and to, y, respawn, roam', { monster: 'Slime', count: 8, from: -600, to: 600 }],
  place_portal: ['A portal, with the way back when asked', 'x', 'y, name, to_map, to_portal, kind (visible, invisible, touch, script), script, back: true also makes the way back on that map (back_x, back_y: where; near where players arrive when left out)', { x: 700, to_map: 100000000, back: true }],
  place_rope: ['A rope or ladder one can climb, with its picture', 'x, top, bottom', 'ladder: true, layer', { x: 60, top: -120, bottom: -20, ladder: true }],
  place_seat: ['One place to sit', 'x, y', '', { x: 40, y: 0 }],
  place_seats: ['Seats on the benches and chairs that are there', '', 'on: objects (paths; every bench and chair on the map when left out): seats where their pictures have them', {}],
  place_reactor: ['Something that is hit or used', 'reactor (its number), x, y', 'respawn, name', { reactor: 2000, x: 0, y: 0 }],
  move: ['Moves things, by or to', 'what (a path or a list, as read_map lists: "life/3")', 'dx, dy, or x, y', { what: ['2/obj/4', '2/obj/5'], dx: 30, dy: 0 }],
  change: ['Changes any values of things', 'what (a path or a list), values {...}', '', { what: '2/obj/4', values: { z: 5, f: 1 } }],
  remove: ['Takes things off, one by one or all of a sort', `what (one or a list), or all_of (one or a list of ${GROUP_NAMES.join(', ')})`, 'picture: false (a rope’s picture stays; else it goes with the rope)', { all_of: ['tiles', 'ground'] }],
  settings: ['The map’s name, music and edges', '', 'name, street, music, town, return_map, limits [left, top, right, bottom] (what the view may show), and any of info’s own fields in values', { limits: [-1100, -900, 1100, 300], values: { hideMinimap: 1 } }],
};
/** The guide's page of them. */
export const actionsPage = () => `# What edit_map can do

edit_map and make_map take actions, a list of { "do": ..., ... }, done in order, up to 400 at once. If one can't be done, none is. preview: true shows how it would be and saves nothing.

${Object.entries(THINGS_ON).map(([k, [does, need, may, example]]) => `**${k}**: ${does}.\n- ${need ? `needs ${need}` : 'needs nothing'}${may ? `; may have ${may}` : ''}\n- ${JSON.stringify({ do: k, ...example })}`).join('\n\n')}

**Around it**: view with player [x, y] and screen_size shows the game's own screen (add beside to have another map's next to it); lint_map finds what looks or plays wrong; analyze_map compares with the game's maps; history with change shows what a change did, undo takes it back.`;
