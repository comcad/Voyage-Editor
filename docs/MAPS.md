# Maps

The **Maps** tab opens any map as players see it, and makes new ones.

## Opening one

Search on the left by name or number. It opens to be edited. At the top:

| | |
|---|---|
| **Edit** | Click things and move them |
| **Try it** | The game runs on this map, as it is now, saved or not |
| **Check the map** | What would go wrong |
| **World map** | [Where it is on the world map](WORLD-MAP.md) |
| **Settings** | Its name, music and rules |

In **Try it** you walk (arrow keys), jump (Alt), attack (Ctrl) and use portals (up). NPCs don't talk and scripts don't run there: those are the server's.

## A new map

**New...**:

- **Start as a copy** of a map. The quickest: ground, look and size are there.
- **Start empty**: you say how large it is, and lay everything yourself.

Your own maps are best numbered from **990000000**; the next free one is filled in. The number also says a little: the first digit is the area the game takes it to be in.

## Moving about

| | |
|---|---|
| Wheel | Closer, further |
| Drag the background, or with the right button | Move the view |
| F | The whole map |
| V or Esc | Back to picking things |

**Show ▾** hides what is in the way: backgrounds, scenery, footholds, portals, NPCs and monsters. Choose one layer to pick things only from that.

## Adding

**+ Add**, then click on the map.

| | What it is |
|---|---|
| **NPC...** | Someone to talk to. It stands on the ground below |
| **Monster...** | A place where a monster appears, and comes back |
| **Portal** | A way to another map, or to somewhere else on this one |
| **Place to arrive (sp)** | Where players come out. Every map needs one |
| **Reactor...** | A box, a plant, a lever: [reactors](REACTORS.md) |
| **Ground (footholds)** | What one stands on |
| **Rope**, **Ladder** | To climb |
| **Seat** | A place to sit |
| **Tile...** | The pieces ground is drawn with |
| **Object...** | Houses, trees, signs |
| **Background...** | What is far behind |
| **Your pictures...** | Any of the last three from pictures of yours |

## The ground

**What you see is not what you stand on.** Tiles are only pictures. The ground is made of footholds: lines, drawn from left to right.

1. **+ Add**, **Ground (footholds)**.
2. Click at each corner of the ground, from left to right. Each click carries on from the one before.
3. A double click or **Enter** ends it.

- The ends of two footholds in the same place are joined, and one walks from one to the other. A gap is a cliff.
- A line straight down is a wall.
- **Can't drop down**: down and jump doesn't go through. Give it to the lowest ground.
- **Slipperiness** in the map's settings makes ice.

Leave some ground beyond the last thing one can see, and put a wall at each end.

## Tiles, objects, backgrounds

A map has **eight layers**, 0 at the back to 7 in front. Players walk in the layer of the ground they stand on, so what is in a later one is in front of them.

- All tiles of one layer come from **one set** (grass, snow, wood). Take another layer for another set.
- Tiles snap to each other. Hold **Shift** to put one freely.
- An object is found by set, group and piece; its picture is beside it.
- **Backgrounds** repeat across, down, both ways, or drift by themselves. **Moves with the view** says how much one moves as you walk: 0 stays with the map, -100 stays on the screen, and between those it looks far away.
- **In front of everything** puts a background before the players: fog, leaves.

## Life

Click a monster or an NPC:

| Field | What it is |
|---|---|
| **Walks left to**, **Walks right to** | How far it goes |
| **Respawn time (s)** | How long until it comes back. 0 is the server's usual, -1 never. Bosses have hours |
| **Faces right** | Which way it looks |
| **Hidden** | Not shown |

How many monsters there are at once goes by the number of places and **Monster respawn rate**.

## Portals

| Field | What it is |
|---|---|
| **Its name** | What other portals call it: `out00`, `west` |
| **Leads to map** | A number, or pick one |
| **Leads to portal** | The name of the portal there where one comes out |
| **Kind** | See below |
| **Script** | A script of the server's, for the kinds that run one |

| Kind | |
|---|---|
| 0 `sp` | Where players arrive. Not seen |
| 1 `pi` | Not seen: for coming out at, or a secret way |
| 2 `pv` | The usual one, glowing blue. Up goes through it |
| 3 `pc` | One goes through by touching it |
| 6 `tp` | Where a Mystic Door opens in a town |
| 7 `ps` | Seen, and runs a script |
| 8 `psi` | The same, not seen |
| 9 `pcs` | Runs a script by touching it |
| 10 `ph` | Hidden until you are near |
| 11 `psh` | The same, with a script |

A way goes one way. For the way back, the other map needs a portal as well, with **Leads to** this one: open that map (it can be the game's), add one, publish both.

A script lets a portal ask for a level or an item: [portal scripts](https://github.com/comcad/Voyage-Server/blob/main/docs/SCRIPTS.md).

## The map's settings

| Setting | What it does |
|---|---|
| **Map name**, **Street name** | What the minimap and the world map say |
| **Music** | A track of the game's or [yours](PICTURES.md#music) |
| **Minimap mark** | The little picture beside the name |
| **A town** | A town's rules: one comes here after dying, and scrolls bring one here |
| **Return map** | Where one goes after dying, and with a return scroll |
| **Log-in return map** | Where one is after logging out here and in again |
| **Restrictions** | No jumping, no skills, no mounts, no minimap and so on |
| **Underwater** | One swims |
| **View: left, top, right, bottom** | How far the view goes. Outside of it nothing is seen |
| **Time limit (s)**, **Timed out to** | Out after so long, and where to |
| **Level needed** | Below it, no entry |
| **HP lost over time**, **Item that protects** | As in El Nath |
| **Spawn every (ms)** | How often monsters come back |
| **Drops stay**, **Drops vanish after (s)** | How long things lie about |
| **Shops allowed** | Players' stores |
| **Script, on entering** | A [map script](https://github.com/comcad/Voyage-Server/blob/main/docs/SCRIPTS.md) |

**Add a field** has the rest. [All of them](JSON.md#maps).

## Before publishing

**Check the map** looks for: no ground, no place to arrive, no view limits, someone without ground, two portals of one name, ground without length or joined to nothing.

Then **Save**, **Publish**, restart both. As a GM: `!warp 990000001`.

A map nobody can get to is no use. Put a portal to it on one of the game's maps, or have [an NPC](NPCS.md) take people there, and [show it on the world map](WORLD-MAP.md).

## Changing one of the game's

The same way. It keeps its number, so every portal and quest that leads there still does. **Unpublish** gives the original back.

If you take a map out of the game while someone is on it, they are told so and find themselves in Henesys.

## Another number

**Change number...**, beside its number. Portals, dialogues, quests and items of yours that lead to it follow. Scripts you wrote yourself don't; the editor lists them.
