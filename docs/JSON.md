# Editing the JSON by hand

A guide to the JSON behind everything Voyage-Editor makes: how to change it, how it is laid out, and what each field does.

**Contents**

- [Quick start](#quick-start)
- [How editing works](#how-editing-works)
- [Rules for all of it](#rules-for-all-of-it)
- [Maps](#maps)
- [The world map](#the-world-map)
- [Items](#items)
- [Equips](#equips)
- [Pet equips](#pet-equips)
- [Pets](#pets)
- [Hair, faces and skin colours](#hair-faces-and-skin-colours)
- [Beauty parlours](#beauty-parlours)
- [Coupons and expressions](#coupons-and-expressions)
- [Hit numbers](#hit-numbers)
- [Monsters](#monsters)
- [What monsters can do](#what-monsters-can-do)
- [Reactors](#reactors)
- [Sounds of monsters and reactors](#sounds-of-monsters-and-reactors)
- [NPCs](#npcs)
- [Quests](#quests)
- [Classes](#classes)
- [Skills](#skills)
- [The game's own jobs and skills](#the-games-own-jobs-and-skills)
- [UI looks](#ui-looks)
- [The Cash Shop](#the-cash-shop)
- [Text codes](#text-codes)
- [Lookup tables](#lookup-tables)
- [Where everything is kept](#where-everything-is-kept)
- [Fields that do nothing here](#fields-that-do-nothing-here)
- [When something goes wrong](#when-something-goes-wrong)

## Quick start

1. Open a map, item, equip, pet, hair, face, NPC, monster, reactor, quest, class, skill or UI look in the editor and click **JSON...**
2. Change what you want. Broken JSON is marked as you type.
3. Click **Apply**. The change is now in the editor, but not saved yet.
4. Click **Save** to keep it as a draft, or **Publish** to give it to players.
5. After publishing, restart Voyage-Server and Voyage-Client.

For example, to make the Red Potion (item `2000000`) heal 500 HP, change `hp` in its `spec`:

```json
{ "spec": { "hp": 500 } }
```

That is only the part to look for. Change the number where it is and leave the rest of the item as it was.

## How editing works

> [!IMPORTANT]
The bar along the bottom of the page shows which file what is open is in: the game's own under `voyage-assets`, and the one publishing writes under `voyage-assets/customs`. What comes after a › is where in the file to look. **All files...** lists every file it is in. In the **UI** and **Login screen** tabs, click a piece to see its file.

> Don't edit published files in `voyage-assets/customs` directly. The editor writes them again from its own records every time it starts and every time you publish, so your change is lost. Use **JSON...** instead.

The window has a page for each part of what is open:

| Page | Maps | Items | Equips | Monsters | NPCs | Quests |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| **Its file** (or **Its part of the file**) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Name** | ✓ | ✓ | ✓ | ✓ | ✓ | |
| **Drops** | | | | ✓ | | |
| **Shop** | | | | | ✓ | |
| **Dialogue** | | | | | ✓ | |

A pet has its file, its name and **What it says, wears and eats**. A quest's name is in its own JSON, at `QuestInfo` / `name`. A class, a skill and a job of the game's have two pages: **What it is** and **Name**. A skill of the game's has **Its part of the file** and **Name**, where `h1`, `h2`... are what each level says.

- **Tidy up** lays the text out again, with a line for each value.
- **Ctrl+F** finds and replaces (Cmd+F on a Mac). The arrows beside the line numbers fold a section.
- **Apply** checks every page you changed. If something is wrong it says what, and nothing is applied.
- On a map, **Undo** takes back everything you applied in one step.
- The number, and an equip's folder, can't be changed here. To get another number, make a new one from a copy with **New...**

Apply checks that the JSON can be read and has the right shape. It doesn't check that an item, a map or a picture you name exists.

## Rules for all of it

### Writing JSON

- Names and text go in double quotes. Numbers don't.
- Put a comma between entries, but not after the last one.
- JSON has no comments.
- A name can only be there once in the same `{ }`.
- In text, write `\n` for a new line, `\"` for a quote and `\\` for a backslash.

### Kinds of value

| Kind | Looks like | Used for |
|---|---|---|
| Number | `50`, `-10` | Most stats. Use whole numbers from -2147483648 to 2147483647 |
| Text | `"sp"` | Names, scripts, sets of art |
| Yes or no | `1` or `0` | Flags, such as `town` or `boss` |
| Point | `[12, -30]` | A place: x (right is more), then y (**down** is more) |
| Group | `{ ... }` | More fields inside |
| Numbered list | `{ "0": ..., "1": ... }` | Lists. The game's files use numbered names, not `[ ]` |

> [!WARNING]
> Keep the quotes the way the file has them. The server can fail to load a map if `"id": "100100"` in its `life` becomes `"id": 100100`, or if a coordinate such as `"x": 50` becomes `"x": "50"`.

### Names that start with `_`

These belong to the asset format, not to the game:

| Name | What it is |
|---|---|
| `_canvas` | A picture: the path of its PNG, from the folder of its family (`Map`, `Npc`, `Mob`, `Item`, `Character`) |
| `_w`, `_h` | That picture's width and height in pixels. Change them if you change the picture |
| `_uol` | A link: "the same as that one". `../0/weapon` goes up one, then to `0`, then `weapon` |
| `_sound`, `_ms` | A sound's path, and its length in milliseconds |
| `_order` | The order of the entries beside it, as a list of names in quotes. Entries missing from it come last |

A picture looks like this. `origin` is the point of the picture that is put at the thing's position:

```json
{ "origin": [18, 26], "_w": 37, "_h": 26, "_canvas": "0100100.img/stand/0.png" }
```

Pictures you brought in with **Pictures...** are `_custom/<maps, npcs, equips, items or mobs>/<name>.png`. One in a folder is named `<folder>_<name>`; moving it to another folder later doesn't change that.

### Animations

An animation is a numbered list of pictures, each shown for its `delay` in milliseconds. `a0` and `a1`, where a frame has them, are how solid it is as it starts and ends (0 to 255).

```json
{
  "0": { "origin": [24, 71], "delay": 200, "_w": 67, "_h": 73, "_canvas": "9270019.img/stand/0.png" },
  "1": { "origin": [24, 71], "delay": 200, "_w": 67, "_h": 73, "_canvas": "9270019.img/stand/1.png" }
}
```

## Maps

**Number:** 0 to 999999999. **Name page:** `streetName`, `mapName`.

### What a map holds

| Name | What it is |
|---|---|
| `info` | The map's settings |
| `0` to `7` | The eight layers of tiles and objects, from back to front |
| `back` | Backgrounds |
| `life` | NPCs and monster spawns |
| `portal` | Portals, and where players arrive |
| `foothold` | The ground |
| `ladderRope` | Ladders and ropes |
| `reactor` | Reactors (boxes and other things to hit) |
| `seat` | Seats, each a point |
| `miniMap` | The minimap's picture and scale |
| `ToolTip` | Areas that show a tooltip |
| `area` | Areas scripts can ask about |

> [!WARNING]
> The server needs `info`, `life`, `portal` and `foothold` to be there, even if one is just `{}`. A map also needs some ground and a portal of type 0. **More > Check the map** finds what is missing.

### `info`: the map's settings

| Field | What it does |
|---|---|
| `returnMap` | The map you go to when you die or use a return scroll |
| `forcedReturn` | Where you are put if you log in here. `999999999`: stay here |
| `bgm` | The music, as `Bgm00/GoPicnic`. Music of your own is `BgmCustom/<name>` |
| `town` | `1`: a town |
| `mapMark` | The mark by the minimap, such as `Henesys`, or `None` |
| `hideMinimap` | `1`: no minimap |
| `VRLeft`, `VRRight`, `VRTop`, `VRBottom` | The edges of what the view may show |
| `VRLimit` | `1`: players are kept inside those edges too |
| `cloud` | `1`: clouds drift by |
| `swim` | `1`: everyone swims |
| `fs` | How slippery the ground is (1 is normal, 0.2 is ice) |
| `fieldLimit` | What isn't allowed here: a [sum of numbers](#fieldlimit) |
| `fieldType` | The kind of map, for events and party quests. Leave it out of a normal map |
| `onUserEnter` | A script run each time someone enters: `scripts/map/onUserEnter/<name>.js` |
| `onFirstUserEnter` | A script run when the first player enters: `scripts/map/onFirstUserEnter/<name>.js` |
| `createMobInterval` | The least time, in milliseconds, before a monster with `mobTime` 0 comes back. 5000 when not set |
| `fixedMobCapacity` | The most monsters at once. 500 when not set |
| `everlast` | `1`: drops never vanish |
| `decHP` | HP lost over time |
| `protectItem` | An equip that, when worn, protects from `decHP` |
| `recovery` | How fast resting heals: 2 is twice as fast. Whole numbers only |
| `effect` | An effect on everyone, such as `Bubbling` |
| `link` | **Text.** Use another map's everything except `info` |

### `life`: NPCs and monsters

```json
{ "type": "m", "id": "0100100", "x": 120, "y": 95, "cy": 100, "fh": 12, "rx0": -80, "rx1": 320, "f": 0, "mobTime": 0 }
```

| Field | What it does |
|---|---|
| `type` | `"n"`: an NPC. `"m"`: a monster |
| `id` | **Text.** Which NPC or monster |
| `x`, `y` | Where it is |
| `cy` | The height of the ground there |
| `fh` | The number of the foothold it stands on |
| `rx0`, `rx1` | How far left and right it may walk |
| `f` | `1`: faces right |
| `hide` | `1`: hidden |
| `mobTime` | For monsters. `0`: comes back as usual. Above 0: seconds after it dies. `-1`: appears once and never comes back |
| `team` | Monster Carnival team, 0 or 1 |

`x`, `y`, `cy`, `fh`, `rx0` and `rx1` are all needed. One entry is one monster: for five snails, add five entries.

### `portal`: portals

```json
{ "pn": "out00", "pt": 2, "x": 940, "y": 100, "tm": 100000000, "tn": "in00" }
```

| Field | What it does |
|---|---|
| `pn` | Its name, which other portals lead to |
| `pt` | Its type, below |
| `x`, `y` | Where it is |
| `tm` | The map it leads to. `999999999`: nowhere |
| `tn` | The name of the portal you come out at. `""` when there is none, but keep the field |
| `script` | A script to run instead: `scripts/portal/<name>.js` |
| `hRange`, `vRange` | The size of the area that sets off a portal you touch. 100 when not set |
| `image` | Which picture a hidden portal has |
| `horizontalImpact`, `verticalImpact` | How hard a spring portal throws you |
| `onlyOnce` | `1`: works once |

| `pt` | Kind of portal |
|---|---|
| 0 | Where players arrive (name it `sp`) |
| 1 | Invisible, used with Up |
| 2 | The usual visible portal |
| 3 | Works when you touch it |
| 6 | Where a Mystic Door opens |
| 7 | Visible, runs a script |
| 8 | Invisible, runs a script |
| 9 | Runs a script when you touch it |
| 10 | Hidden until you are near |
| 11 | Hidden until you are near, with a script |
| 12, 13 | Springs, which throw you |

### `foothold`: the ground

Footholds are grouped by layer (0 to 7), then by group, then by number: `foothold` / layer / group / number.

```json
{
  "0": {
    "1": {
      "1": { "x1": -500, "y1": 100, "x2": 0, "y2": 100, "prev": 0, "next": 2 },
      "2": { "x1": 0, "y1": 100, "x2": 500, "y2": 60, "prev": 1, "next": 0 }
    }
  }
}
```

| Field | What it does |
|---|---|
| `x1`, `y1`, `x2`, `y2` | Where it starts and ends |
| `prev`, `next` | The footholds joined to its start and end. `0`: none |
| `forbidFallDown` | `1`: you can't drop down through it |
| `force` | Pushes whoever stands on it: below 0 is left, above 0 is right |

- Floors go from left to right, so `x1` is less than `x2`. A piece with the same `x1` and `x2` is a wall.
- Every number must be used only once **in the whole map**, whatever its layer or group.
- Where two pieces join, the end of one is exactly the start of the next.

### `ladderRope`, `seat`, `reactor`

```json
{
  "ladderRope": { "1": { "l": 1, "uf": 1, "x": 250, "y1": -200, "y2": 90, "page": 2 } },
  "seat": { "0": [140, 95] },
  "reactor": { "0": { "id": "2000", "x": 400, "y": 80, "reactorTime": 60, "f": 0, "name": "" } }
}
```

| Field | What it does |
|---|---|
| `l` | `1`: a ladder. `0`: a rope |
| `uf` | `1`: you can climb off the top |
| `y1`, `y2` | Its top and bottom |
| `page` | The layer you are drawn in while climbing |
| `reactorTime` | Seconds before the reactor comes back |
| `id` (reactor) | **Text.** Which reactor |
| `name` (reactor) | A name for scripts to find it by |

### Layers: tiles and objects

```json
{
  "info": { "tS": "woodMarble" },
  "tile": { "0": { "x": 90, "y": 120, "u": "bsc", "no": 0, "zM": 4 } },
  "obj": { "0": { "oS": "houseGS", "l0": "house9", "l1": "basic", "l2": "1", "x": 300, "y": 110, "z": 3, "f": 0, "zM": 7 } }
}
```

| Field | What it does |
|---|---|
| `info` / `tS` | The tile set. All tiles of a layer come from this one |
| `u`, `no` | Which tile: its kind, and its number in that kind |
| `oS`, `l0`, `l1`, `l2` | Which object: its set (a file in `Map/Obj`), then three steps into it. All text |
| `z` | The order in the layer: higher is in front. A layer's objects are all behind its tiles, so an object in front of them goes in a higher layer. For a tile you can leave it out: then its kind says (`bsc` 0, sides -2, edges and slopes -3, corners -4), and of two alike the later one is in front |
| `zM` | For objects: the order of those with the same `z`. For tiles it does nothing here |
| `f` | `1`: turned the other way |
| `hide` | `1`: hidden at first |
| `tags` | Names the server can show or hide the object by, separated by commas |
| `name` | An object with a name shows nothing until the server switches it on, unless its art starts by itself |

| Tile kind (`u`) | What it is |
|---|---|
| `bsc` | The middle |
| `enH0`, `enH1` | Top and bottom edges |
| `enV0`, `enV1` | Side edges |
| `edU`, `edD` | Corners |
| `slLU`, `slRU`, `slLD`, `slRD` | Slopes |

Pictures of your own are the set `custom`, both for tiles and for objects:

| Used as | Values |
|---|---|
| Tile | The layer's `tS` is `"custom"`, the tile's `u` is the picture's name, and `no` is `0`. `x`, `y` is its top left corner |
| Object | `oS` is `"custom"`, `l0` is `"pictures"`, `l1` is the picture's name, and `l2` is `"0"`. `x`, `y` is the middle of its bottom edge |

Tiles and objects are only pictures. Players stand on footholds.

### `back`: backgrounds

```json
{ "bS": "grassySoil", "no": 1, "ani": 0, "x": 116, "y": -71, "rx": -5, "ry": -3, "type": 4, "cx": 0, "cy": 0, "a": 255, "front": 0, "f": 0 }
```

| Field | What it does |
|---|---|
| `bS`, `no` | The set (a file in `Map/Back`) and which picture in it |
| `ani` | `1`: use the set's animated pictures |
| `x`, `y` | Where it is |
| `rx`, `ry` | How it moves with the view. `-100`: fixed to the map. `0`: fixed to the screen. For a drifting type, how fast it drifts |
| `type` | How it repeats, below |
| `cx`, `cy` | The space between copies. `0`: the picture's own size |
| `a` | How solid it is, 0 to 255 |
| `front` | `1`: in front of everything |

| `type` | Repeats | Drifts by itself |
|---|---|---|
| 0 | No | No |
| 1 | Across | No |
| 2 | Down | No |
| 3 | Both ways | No |
| 4 | Across | Across |
| 5 | Down | Down |
| 6 | Both ways | Across |
| 7 | Both ways | Down |

### A small whole map

```json
{
  "info": { "version": 10, "cloud": 0, "town": 0, "returnMap": 100000000, "forcedReturn": 999999999, "mobRate": 1, "bgm": "Bgm00/GoPicnic", "hideMinimap": 0, "mapMark": "None", "fieldLimit": 0, "VRTop": -650, "VRLeft": -800, "VRBottom": 150, "VRRight": 800 },
  "0": { "info": {}, "tile": {}, "obj": {} },
  "1": { "info": {}, "tile": {}, "obj": {} },
  "2": { "info": {}, "tile": {}, "obj": {} },
  "3": { "info": {}, "tile": {}, "obj": {} },
  "4": { "info": {}, "tile": {}, "obj": {} },
  "5": { "info": {}, "tile": {}, "obj": {} },
  "6": { "info": {}, "tile": {}, "obj": {} },
  "7": { "info": {}, "tile": {}, "obj": {} },
  "back": {},
  "life": {
    "0": { "type": "m", "id": "0100100", "x": 100, "y": 0, "cy": 0, "fh": 1, "rx0": -200, "rx1": 400, "f": 0, "mobTime": 0 }
  },
  "reactor": {},
  "foothold": { "0": { "1": { "1": { "x1": -750, "y1": 0, "x2": 750, "y2": 0, "prev": 0, "next": 0 } } } },
  "ladderRope": {},
  "portal": {
    "0": { "pn": "sp", "pt": 0, "x": 0, "y": -10, "tm": 999999999, "tn": "" },
    "1": { "pn": "out00", "pt": 2, "x": 600, "y": 0, "tm": 100000000, "tn": "" }
  }
}
```

## The world map

**Maps > World map.** Each page of it is one thing with a number: `1` is the world itself, `1000` and more are the game's other pages (`1010` is Victoria Island, the game's `WorldMap010`), and `1200` to `1999` are for pages of your own (`WorldMap200` and up).

```json
{
  "info": { "parentMap": "WorldMap" },
  "BaseImg": { "0": { "_canvas": "_custom/maps/Isles.png", "_w": 640, "_h": 470, "origin": [320, 235], "z": 0 } },
  "MapList": {
    "0": { "spot": [-120, 40], "type": 1, "mapNo": { "0": 985000200 }, "title": "The cove", "desc": "Bring a boat." }
  },
  "MapLink": {
    "0": { "toolTip": "The far isles", "link": { "linkMap": "WorldMap201", "linkImg": { "_canvas": "_custom/maps/Light.png", "_w": 90, "_h": 50, "origin": [-200, -160], "z": 1 } } }
  }
}
```

| Name | What it is |
|---|---|
| `info` / `parentMap` | The page a right click goes back to, by the game's name for it |
| `BaseImg` / `0` | What the page is drawn on, 640 by 470. Its `origin` is the page's middle; everything below is counted from there |
| `MapList` | The dots, numbered from `0` without gaps |
| `MapList` / `spot` | Where the dot is: `[right, down]` from the middle |
| `MapList` / `type` | How it looks: `0` a town, `1` a field, `2` a dungeon, `3` a small place |
| `MapList` / `icon` | A picture of your own for the dot, in place of `type` |
| `MapList` / `mapNo` | The maps it stands for, numbered from `0`. Whoever is on one of them is shown at this dot |
| `MapList` / `title`, `desc` | What is said when it is pointed at. Without a `title` it is the map's own name |
| `MapList` / `path` | A picture shown while it is pointed at (the way there, on the game's pages) |
| `MapLink` | The areas that open another page, numbered from `0` |
| `MapLink` / `toolTip` | The area's name |
| `MapLink` / `link` / `linkMap`, `linkImg` | The page it opens, and the picture that lights up while it is pointed at, placed by its `origin` |

A page of your own can only be reached when an area on another page opens it. Unpublishing one of the game's pages brings the game's own back.

## Items

**Number:** 2000000 to 5999999. The first digit is the tab: `2` Use, `3` Set-up, `4` Etc, `5` Cash. **Name page:** `name`, `desc`.

```json
{
  "info": {
    "icon": { "origin": [-3, 30], "_w": 27, "_h": 30, "_canvas": "Consume/0200.img/02000000/info/icon.png" },
    "iconRaw": { "origin": [-3, 30], "_w": 27, "_h": 27, "_canvas": "Consume/0200.img/02000000/info/iconRaw.png" },
    "price": 25,
    "slotMax": 200
  },
  "spec": { "hp": 50, "pad": 5, "time": 180000 }
}
```

This one heals 50 HP and gives 5 weapon attack for 3 minutes. `icon` is the picture with a shadow, and `iconRaw` is the one without.

### `info`

| Field | What it does |
|---|---|
| `price` | What it sells for |
| `unitPrice` | What each one of a stack that can be recharged costs to fill up. The game counts it in 1/32 of a meso; an empty stack costs this times `slotMax` |
| `slotMax` | How many fit in a slot |
| `cash` | `1`: a Cash item |
| `quest` | `1`: a quest item |
| `only` | `1`: you can only have one |
| `tradeBlock` | `1`: can't be traded |
| `notSale` | `1`: can't be sold |
| `reqLevel` | The level needed |

**Scrolls** (2040000 and up) add these. The stats a scroll gives use the same `inc...` names as [equips](#stats-it-gives).

| Field | What it does |
|---|---|
| `success` | The chance it works, in percent |
| `cursed` | The chance it destroys the equip when it fails, in percent |

Which equips a scroll fits comes from its number, so make a new one from a copy of a scroll for the same kind of equip.

**Throwing stars, arrows and bullets** also have these. The number says what throws one: 2071000 to 2079999 for stars of your own, 2060100 to 2060999 for arrows for bows, 2061100 to 2061999 for crossbows, 2333000 to 2339999 for bullets.

| Field | What it does |
|---|---|
| `incPAD` | The weapon attack it adds to whoever throws it |
| `rechargeable` | `1`: a stack that runs out stays, shops fill it up. `0`: it is gone. Two stacks never merge either way; only the game's own arrows without this do. Without it, stars and bullets are rechargeable and arrows aren't |
| `unitPrice` | What a shop asks for each one it fills up, such as `0.3`. It is counted in 1/32 of a meso, and a rechargeable one needs it |

Beside `info` they have `bullet`: what flies, as numbered frames pointing left, each with an `origin` (the point that goes along the line) and a `delay`. `rotatePeriod` in it turns it round as it flies, once in that many milliseconds. The Cash Shop's covers (5021100 to 5021999 for stars, 5020100 to 5020999 for arrows, 5022100 to 5022999 for bullets) have `bullet` and `hit`, played where it strikes.

### `spec`: what using it does

| Field | What it does |
|---|---|
| `hp`, `mp` | HP and MP it restores |
| `hpR`, `mpR` | The same, in percent of your most |
| `time` | How long the effects below last, in **milliseconds** (60000 is a minute) |
| `pad`, `mad` | Weapon attack, magic attack |
| `pdd`, `mdd` | Weapon defense, magic defense |
| `acc`, `eva` | Accuracy, avoidability |
| `speed`, `jump` | Speed, jump |
| `morph` | What it turns you into (a file in `Morph`) |
| `moveTo` | The map it takes you to. `999999999`: the nearest town |
| `poison`, `seal`, `darkness`, `weakness`, `curse` | `1`: cures it. `weakness` cures slow too |
| `consumeOnPickup` | `1`: used the moment it is picked up |
| `npc`, `script` | Runs `scripts/item/<script>.js`, spoken by that NPC |

The stat effects only work with a `time`. None of these numbers can be more than 32767 (except `time` and `moveTo`): to heal more than that, use `hpR` and `mpR`.

## Equips

**Number:** 1000000 to 1999999. **Name page:** `name`, `desc`.

```json
{
  "info": {
    "islot": "Wp", "vslot": "Wp", "walk": 1, "stand": 1, "attack": 1, "afterImage": "swordOL", "sfx": "swordL",
    "reqJob": 1, "reqLevel": 30, "reqSTR": 80, "reqDEX": 0, "reqINT": 0, "reqLUK": 0,
    "incPAD": 45, "incSTR": 2, "attackSpeed": 5, "tuc": 7, "price": 50000, "cash": 0
  }
}
```

This shows only the stats: the equip's icons and its look on a character are beside them. Changes made to `info` only affect newly made equips; ones players already have keep their stats.

### Who can wear it

| Field | What it does |
|---|---|
| `reqLevel` | Level needed |
| `reqSTR`, `reqDEX`, `reqINT`, `reqLUK` | Stats needed |
| `reqPOP` | Fame needed |
| `reqJob` | Jobs that can wear it. `0`: all. `-1`: beginners only. Otherwise add up `1` warrior, `2` magician, `4` bowman, `8` thief, `16` pirate, and `32` for beginners among others. `64`: none of the game's |
| `reqMade` | The classes of yours that can wear it, by number: `{ "0": 4100, "1": 5200 }`. Left out, each of your classes goes by its own `wears` |

For warriors and pirates, `reqJob` is 1 + 16 = `17`. For one class of yours and nobody else, `reqJob` is `64` with that class in `reqMade`. The editor sets both under **Who can wear it**.

### Stats it gives

| Field | Stat | Field | Stat |
|---|---|---|---|
| `incSTR` | STR | `incPAD` | Weapon attack |
| `incDEX` | DEX | `incMAD` | Magic attack |
| `incINT` | INT | `incPDD` | Weapon defense |
| `incLUK` | LUK | `incMDD` | Magic defense |
| `incMHP` | Max HP | `incACC` | Accuracy |
| `incMMP` | Max MP | `incEVA` | Avoidability |
| `incSpeed` | Speed | `incJump` | Jump |

These are averages: an equip that drops can come out a little better or worse.

### Everything else in `info`

| Field | What it does |
|---|---|
| `tuc` | How many scrolls it can take |
| `price` | What it sells for |
| `attackSpeed` | 2 faster, 4 or 5 fast, 6 normal, 7 or 8 slow, 9 slower |
| `cash` | `1`: a Cash equip |
| `only` | `1`: you can only have one |
| `tradeBlock` | `1`: can't be traded |
| `equipTradeBlock` | `1`: can't be traded once worn |
| `notSale` | `1`: can't be sold |
| `islot`, `vslot` | Where it is worn, and what it covers |
| `walk`, `stand`, `attack` | Which way of walking, standing and attacking a weapon uses |
| `afterImage`, `sfx` | The trail and sound of a weapon's swing |

| `islot` | Worn as | `islot` | Worn as |
|---|---|---|---|
| `Cp` | Cap | `Af` | Face accessory |
| `Ma` | Top | `Ay` | Eye accessory |
| `MaPn` | Overall | `Ae` | Earrings |
| `Pn` | Bottom | `Pe` | Pendant |
| `So` | Shoes | `Me` | Medal |
| `Gv` | Gloves | `Be` | Belt |
| `Sr` | Cape | `Ri` | Ring |
| `Si` | Shield | `Tm`, `Sd` | Mount, saddle |
| `Wp` | One-handed weapon | `WpSi` | Two-handed weapon |

### How it looks when worn

Each pose (`stand1`, `walk1`, `swingO1`...) holds numbered frames, and each frame holds the parts to draw:

```json
{
  "stand1": {
    "0": { "weapon": { "origin": [25, 7], "map": { "hand": [6, -5] }, "z": "weapon", "_w": 41, "_h": 13, "_canvas": "Weapon/01302000.img/stand1/0/weapon.png" } },
    "1": { "weapon": { "_uol": "../0/weapon" } },
    "2": { "weapon": { "_uol": "../0/weapon" } }
  }
}
```

- `map` is the point of the character the part is held by, and where that point is: `navel`, `hand`, `handMove` or `brow`.
- `z` is what it is drawn in front of or behind. The names are listed, front first, in `Base/zmap.img.json`.
- Most caps keep their pictures once, in `default` and `backDefault`, and their poses link to those.

Placing parts is much easier in the editor's **Animate** view.

## Pet equips

**Number:** the game's are 1802000 to 1832000. Your own: 1802064 to 1802099, or 1803000 to 1809099 with the last three digits below 100. **Name page:** `name`, `desc`.

```json
{
  "info": { "icon": { ... }, "iconRaw": { ... }, "cash": 1, "reqLevel": 0, "tuc": 7 },
  "5000000": {
    "stand0": { "0": { "origin": [16, 40], "_w": 32, "_h": 20, "_canvas": "_custom/equips/crown.png" }, "1": { "_uol": "0" } },
    "move": { "0": { ... } }
  },
  "5000004": { "_uol": "5000000" }
}
```

Each pet that can wear it has its animations here, by the pet's number, with a picture for each of the pet's frames. `origin` is where the pet stands, counted from the picture's corner. A frame, or a whole pet, can be the same as another (`_uol`). A frame that isn't here shows nothing.

| Field in `info` | What it does |
|---|---|
| `reqLevel` | The level its pet needs |
| `tuc` | How many scrolls it can take |
| `incSTR` and the like | What it gives its owner while it is worn (see [Equips](#stats-it-gives)) |
| `cash` | `1`, as for all of them |
| `forPets` | Only these pets can use it: `{ "5000000": 1, "5000200": 1 }`. Left out: every pet (clothes: every one they are drawn for). The game refuses it on any other pet, and where another pet comes to stand in its place it isn't shown and does nothing |
| `pickupMeso`, `pickupItem`, `longRange`, `sweepForDrop`, `pickupOthers`, `ignorePickup`, `consumeHP`, `consumeMP` | For tools (the game's, 1812000 to 1812007, and your own, 1812008 to 1812999): 1 for what the pet does with it, one or several. One of your own is worn in the place of the game's tool for the first that is 1, in this order: `pickupMeso`, `pickupItem`, `consumeHP`, `consumeMP`, `sweepForDrop`, `longRange`, `pickupOthers`, `ignorePickup`. Potions are only given by the first pet |

## Pets

**Number:** 5000200 to 5000999 for your own. **Name page:** `name`, `desc`, and `descD`, what it says once it is a doll.

```json
{
  "info": { "icon": { ... }, "iconRaw": { ... }, "iconD": { ... }, "iconRawD": { ... }, "hungry": 2, "life": 90, "cash": 1 },
  "stand0": { "0": { "origin": [19, 39], "lt": [-19, -39], "rb": [19, 0], "delay": 1200, "_w": 38, "_h": 39, "_canvas": "_custom/pets/kitty.png" } },
  "interact": {
    "0": { "command": "c1", "inc": 1, "prob": 60, "l0": 1, "l1": 30, "success": { "0": { "act": "rest0", "0": "c1_s1" } }, "fail": { "0": { "act": "stand1", "0": "c1_f1" } } }
  },
  "food": { "0": { "l0": 1, "l1": 30, "success": { "0": { "act": "love", "0": "f1_s1" } }, "fail": { "0": { "act": "cry", "0": "f1_f1" } } } }
}
```

| Field in `info` | What it does |
|---|---|
| `iconD`, `iconRawD` | Its icon once its time is over and it is a doll |
| `hungry` | How fast it gets hungry. `0` never |
| `life` | How many days it lives when it comes from a monster, a quest or an NPC's shop. In the Cash Shop its entry says for how long |
| `permanent` | `1`: it never becomes a doll |
| `nameTag`, `chatBalloon` | The style of its name tag and balloon, shown while it wears a Pet Name Tag or a Pet Quote Ring |
| `autoReact` | `1`: cross now and then as you attack; it needs an animation `angry_short` |
| `cash` | `1`, as for every pet |
| `evol` | `1`: it turns into another pet |
| `evolReqItemID` | `0`: an egg, which hatches when it is called out. `5380000`: with a Rock of Evolution, at Garnox |
| `evolReqPetLvl` | From which level, 15 at least |
| `evolNo`, `evol1` to `evol5`, `evolProb1` to `evolProb5` | Into how many pets, which, and the share of each |

**Animations** face left. Every pet needs `stand0`, `stand1`, `move`, `jump` and `hang`; `fly`, `hungry` and `rest0` are played too. A frame's `origin` is under its feet; that of `hang` is 16 below it, so that it is on its owner's back. Others are played as answers, by `act`.

**`interact`** is what it obeys: `command` names the words, `prob` is how often it does (percent), `inc` the closeness it gives, `l0` and `l1` its levels. **`food`** is what it answers to being fed. The lines themselves are on the page **What it says, wears and eats**:

```json
{
  "lines": { "c1": "sit|sit down", "c1_s1": "Like this?", "c1_f1": "Not now.", "f1_s1": "Yum!", "f1_f1": "I'm full.", "e_levelup": "I grew!" },
  "like": 5000000,
  "clothes": {},
  "food": []
}
```

| Field | What it is |
|---|---|
| `lines` | Each line by its key. A command's words have `&#124;` between them. `e_levelup`, `e_prelevelup`, `e_rest`, `e_HPAlert`, `e_NOHPPotion`, `e_NOMPPotion` and the list `autoSpekaing` (the game's own spelling) are said of itself |
| `like` | A pet of the game's: it wears the same clothes, as they are drawn on that one |
| `clothes` | Pictures of its own for a pet's equip: number, animation, frame |
| `tag` | A name tag of its own: `w`, `c` and `e` (left end, middle, right end), and `clr`, the colour of the name. Published under the pet's own number, which `nameTag` then is |
| `balloon` | A balloon of its own: `nw`, `n`, `ne`, `w`, `c`, `e`, `sw`, `s`, `se`, `arrow` and `clr` |
| `food` | Cash Shop foods it eats beside the usual ones |

## Hair, faces and skin colours

**Number:** hair 35000 to 39990, by tens; faces 22050 to 29099, the last two digits 50 to 99; skin colours 20 to 99. **Name page:** `name`, without the colour. A colour of a hair is its number plus 0 to 9, one of a face its number plus 0 to 900 by hundreds. One of the game's own keeps its number: published, it takes the place of the game's file in the customs folder, and a colour nothing was done to stays the game's; unpublished, the game's own is back.

```json
{
  "default": { "hairOverHead": { "origin": [19, 15], "map": { "brow": [-4, -5] }, "z": "hairOverHead", "_w": 38, "_h": 27, "_canvas": "_custom/hairs/waves.png" } },
  "backDefault": { "backHair": { ... } },
  "own": {
    "like": 0, "base": 0, "iris": [],
    "colours": {
      "0": { "name": "Black", "game": 0, "paint": null, "pics": {} },
      "1": { "name": "Teal", "game": 0, "paint": { "main": "#444444", "to": "#20b0a0", "shade": 100, "hue": 0, "sat": 0, "light": 0 }, "pics": {} }
    }
  }
}
```

A hair has its parts in `default` (from the front) and `backDefault` (from behind). A pose that has pictures of its own is there by its name, as in the game's files; the others use those two. A face has `default` / `face`, the plain one, and each expression by its name, `0`, `1`... with a `face` and a `delay`. An expression of yours that this face has its own pictures for is `own` and the item's number.

| Field in `own` | What it is |
|---|---|
| `like` | The one of the game's it was copied from. `0`: none. For a skin colour, the game's skin it is made of |
| `base` | Which of the colours the pictures are drawn in |
| `colours` | Each colour by its digit: its `name`; `game`, one of the game's whose pictures it uses for what is still the game's; `paint`; and `pics`, pictures of its own by their path |
| `paint` | What it is coloured with: `main` becomes `to`, lighter and darker with it. `shade` is how strong the shadows are, in percent; `hue`, `sat` and `light` turn it further. A skin colour has one for all of it |
| `iris` | For a face: the colours that are its eyes', the only ones that change |
| `pics` | For a skin colour: pictures of its own, as `body/stand1/0/body` or `head/front/head` |

## Beauty parlours

**Number:** the NPC's. It has no name of its own.

```json
{
  "says": "How about a new look?",
  "closed": 0,
  "styles": { "0": { "style": 35000, "colours": "all", "gender": -1, "coupon": 0, "meso": 5000 } }
}
```

| Field | What it is |
|---|---|
| `says` | What it says first |
| `closed` | `1`: it offers none of these for now |
| `style` | A hair, a face or a skin colour of yours |
| `colours` | `"all"`, or the digits of those it offers: `[0, 2]` |
| `gender` | `0` men, `1` women, `-1` everyone |
| `coupon`, `meso` | What it takes: one of that item, that many mesos, or both |

## Coupons and expressions

They are items, in the **What it is** page of an item: coupons 5155000 to 5159999, expressions 5160020 to 5160099. Beside `info` they have `own`:

```json
{ "own": { "style": { "styles": { "0": { "style": 35000, "colours": "all", "gender": -1 } }, "use": "bag", "at": {} } } }
```

| Field | What it is |
|---|---|
| `style` / `styles` | What a coupon gives. With several, or several colours, the player picks |
| `style` / `use` | `"bag"`: used anywhere. `"salon"`: only at the NPCs in `at` |
| `face` | An expression's frames, `0`, `1`... each with a `face` and a `delay` |

The game's own expressions can be changed too: 5160000 to 5160014 in their items, and the ones without an item (1 to 7 for F1 to F7, 100 for the blink) in a record that is only this:

```json
{ "own": { "who": "faces", "faces": { "0": 20000 }, "face": { "delay": 5000, "0": { "delay": 1000, "face": {} } } } }
```

| Field | What it is |
|---|---|
| `who` | `"all"`: every face shows these pictures. `"faces"`: only those in `faces`. `"times"`: every face keeps its own pictures, and only the `delay`s are used |
| `faces` | Faces by their first number (black eyes); each counts in every eye colour |
| `face` / `delay` | How long all of it lasts, in ms (5000 when left out) |

## Hit numbers

**Number:** 5600000 to 5600999. An item with `info/cash` 1, and its pictures in `own/numbers`:

```json
{ "own": { "numbers": { "NoRed1": { "7": { "_canvas": "_custom/items/seven_big.png", "_w": 37, "_h": 39, "origin": [18, 38], "z": 0 } }, "NoRed0": {}, "gap": 2 } } }
```

| Field | What it is |
|---|---|
| `NoRed1`, `NoRed0` | A hit: its first digit, and the rest, `0` to `9`. `NoRed0` / `Miss`: a miss |
| `NoCri1`, `NoCri0` | A critical, the same. `NoCri1` / `effect`: the splash behind it |
| `gap` | Pixels more (or fewer) between two digits, -30 to 60 |
| `bigger` | How large a first digit made from the others is, in percent of them; 0 leaves them alone. For the editor only |

A digit that isn't there is the game's. The game's own are changed in one record that has no item, number 1, with `NoViolet1`, `NoViolet0` (the damage you take) and `NoBlue1`, `NoBlue0` (healing) beside these.

## Monsters

**Number:** 100000 to 9999999. **Name page:** `name`.

### `info`: its stats

```json
{
  "level": 10, "maxHP": 250, "maxMP": 20, "exp": 25,
  "PADamage": 40, "PDDamage": 10, "MADamage": 0, "MDDamage": 10,
  "acc": 40, "eva": 5, "speed": -30, "pushed": 10, "bodyAttack": 1, "undead": 0, "elemAttr": "F3I2"
}
```

> [!WARNING]
> The server won't load a monster without `maxHP`, `level`, `PADamage`, `PDDamage`, `MADamage` and `MDDamage`.

| Field | What it does |
|---|---|
| `level` | Its level |
| `maxHP`, `maxMP` | HP and MP. The most HP is 2147483647 |
| `exp` | EXP it gives |
| `PADamage`, `MADamage` | Weapon attack, magic attack |
| `PDDamage`, `MDDamage` | Weapon defense, magic defense |
| `acc`, `eva` | Accuracy, avoidability |
| `speed`, `flySpeed` | How fast it walks or flies, added to 100: `-30` is 70% |
| `chaseSpeed` | The same, while it chases someone |
| `pushed` | The damage a hit must do to knock it back |
| `fixedDamage` | Every hit does exactly this much |
| `invincible` | `1`: can't be hurt |
| `bodyAttack` | `0`: touching it doesn't hurt |
| `firstAttack` | `1`: attacks before it is hit |
| `undead` | `1`: Heal hurts it |
| `elemAttr` | [Its elements](#elements) |
| `boss` | `1`: a boss |
| `hpTagColor`, `hpTagBgcolor` | The colours of a boss's HP bar at the top of the screen |
| `HPgaugeHide` | `1`: the bar at the top shows only for whoever is hitting it |
| `hideName`, `hideHP` | `1`: no name, or no HP bar over it |
| `noFlip` | `1`: never turns around |
| `publicReward` | `1`: anyone can pick up its drops |
| `explosiveReward` | `1`: its drops scatter wide |
| `removeAfter` | Seconds until it disappears by itself |
| `revive` | What it turns into when it dies: `{ "0": 8800001 }` |
| `selfDestruction` | It blows up: `action`, and either the `hp` it does so at or `removeAfter` seconds |
| `buff` | An item whose effect players get when it dies |
| `link` | Look like another monster. It only borrows the looks and attacks: its stats still have to be here |

The boss HP bar at the top only shows for monsters that have a portrait in the game's art.

### Poses and attacks

| Name | When |
|---|---|
| `stand`, `move`, `jump`, `fly` | Standing, walking, jumping, flying. With `fly` it flies; without `move` or `fly` it stays where it is |
| `hit1`, `die1` | Hit, dying |
| `regen` | Appearing |
| `chase` | Chasing someone |
| `attack1`, `attack2`... | Its attacks |
| `skill1`, `skill2`... | Using its skills |

An attack's frames have an `info` beside them. Number attacks from 1 without gaps.

| Field in an attack's `info` | What it does |
|---|---|
| `type` | 0 close, 1 a shot, 2 a ball, 3 spots on the ground, 4 spots at a set height |
| `range` | Its reach: `lt` and `rb` (the box's top left and bottom right), or `sp` and `r` (a point and a radius) |
| `attackAfter` | Milliseconds before it hits |
| `PADamage` | Attack to use in place of the monster's own |
| `magic` | `1`: magic damage |
| `conMP` | MP it uses |
| `disease`, `level` | A [skill](#monster-skills) it puts on whoever it hits, and that skill's level |
| `knockback` | `1`: knocks back |
| `deadlyAttack` | `1`: leaves you with 1 HP |
| `mpBurn` | MP it takes away |

### `skill`: its skills

`info` / `skill` is a list numbered from 0 without gaps. `action` is which `skill1`, `skill2`... pose it takes.

```json
{ "0": { "skill": 120, "level": 1, "action": 1, "effectAfter": 900 }, "1": { "skill": 114, "level": 3, "action": 2, "effectAfter": 600 } }
```

See the [skill numbers](#monster-skills), and [What monsters can do](#what-monsters-can-do) for skills of your own (levels 177 to 255). One that isn't there is left out: the monster never uses it. An attack gives a curse with its blow by `disease` (the skill) and `level` in its own `info`.

### Drops page

```json
[
  { "item": 0, "chance": 700000, "min": 20, "max": 40, "quest": 0 },
  { "item": 2000000, "chance": 100000, "min": 1, "max": 3, "quest": 0 },
  { "item": 4031864, "chance": 500000, "min": 1, "max": 1, "quest": 30100 }
]
```

| Field | What it does |
|---|---|
| `item` | Which item. `0`: mesos |
| `chance` | Out of 1000000: `1000000` is always, `100000` is 10%, `1000` is 0.1% |
| `min`, `max` | How many |
| `quest` | Only drops for players on this quest. `0`: for everyone |

- `null` keeps the server's own drops. `[]` means it drops nothing.
- Your list takes the place of the server's whole list for this monster.
- The server's drop and meso rates still apply.
- There can be up to 200 entries.

> [!WARNING]
> For mesos, `max` has to be **more** than `min`. If they are the same, the server fails when it makes the drop. The number of mesos is always less than `max`.

### Sounds page

What it sounds like. A sound that isn't there is the game's own (a new monster has none); `null`: all are the game's.

```json
{ "Damage": "Mob/0100100/Damage", "Die": "BgmCustom/ouch", "Attack1": "" }
```

See [Sounds of monsters and reactors](#sounds-of-monsters-and-reactors).

## What monsters can do

One skill is one record, on the Mobs tab under **Skills**. Its number is what it does and its level: `120003` is Seal (`120`), level 3. Levels 1 to 176 are the game's, 177 to 255 yours.

```json
{ "mpCon": 5, "interval": 20, "hp": 60, "prop": 80, "time": 10, "x": 50, "lt": [-300, -150], "rb": [300, 100],
  "also": { "0": { "skill": 121, "level": 1 } },
  "effect": { "0": { "_canvas": "_custom/mobskills/chill_0.png", "_w": 90, "_h": 90, "origin": [45, 80], "delay": 90 } },
  "affected": { "0": { "_canvas": "...", "_w": 40, "_h": 40, "origin": [20, 40], "delay": 90 }, "pos": 1 } }
```

| Value | What it is |
|---|---|
| `interval` | Seconds before the monster can use it again |
| `mpCon` | MP it takes. A monster without that much doesn't use it |
| `hp` | Only once the monster has this much of its HP or less, in percent. `100`: always |
| `prop` | How often it works, in percent |
| `time` | How many seconds it lasts |
| `x`, `y`, `count` | How strong it is. What they mean depends on the skill: the board says, and offers those it has |
| `lt`, `rb` | How far it reaches: `[left, up]` and `[right, down]` from the monster's feet |
| `0`, `1`... | For 200: the monsters it calls, by number |
| `limit` | For 200: how many of them there can be at once |
| `summonEffect` | For 200: how they appear, a number of `Effect/Summon.img`. `0`: at once |
| `also` | Other skills it does at the same moment, each `{ skill, level }`. An addition of Voyage's |
| `effect` | Plays once on the monster as it is used, its point at the feet |
| `mob` | Loops over the head of each monster that has it. `icon: 1`: a small icon, still |
| `affected` | Loops on a cursed player. `pos: 1`: at the head, else at the feet |
| `tile` | For 131: the clouds, each a list of frames (`tile/0`, `tile/1`...), mixed over its reach |

For 129, where players are sent is the monster's: `info` / `ban`, `{ "banMsg": "...", "banMap": { "0": { "field": 100000000, "portal": "sp" } } }`.

## Reactors

The boxes, plants, levers and altars of a map: hit, stepped into, or with a skill used or an item dropped on them.

**Number:** 1 to 9999999; the game's own stop at 9980001. **Name page:** `name`, which only the editor shows.

```json
{
  "info": {},
  "0": {
    "0": { "origin": [25, 50], "_w": 50, "_h": 50, "_canvas": "_custom/reactors/crate.png", "delay": 120 },
    "hit": { "0": { "origin": [22, 50], "_w": 50, "_h": 50, "_canvas": "_custom/reactors/crate.png", "delay": 80 } },
    "event": { "0": { "type": 0, "state": 1 } }
  },
  "1": {}
}
```

| Field | What it does |
|---|---|
| `0`, `1`, `2`... | Its states, from 0 without a gap, 100 at most. It starts in 0 |
| a state's `0`, `1`... | Its picture, or the frames of its animation |
| `repeat` | `1`: the animation goes over and over |
| `hit` | Frames played once as it leaves the state |
| `event` | What moves it on. A state without one is an end |
| `quest` (beside `info`) | A quest's number: only those doing it can hit it |
| `info` / `link` | Use the states of another reactor |
| `info` / `activateByTouch` | `1`: it notices being stepped into. The editor sets it |

An `event` has `"0"`, `"1"`..., each with a `type` and the `state` it goes to. Time (101) comes last.

| `type` | Moves it on |
|---|---|
| `0` | Any hit |
| `1`, `2` | A hit facing right, facing left |
| `3`, `4` | The same, in the air |
| `5` | A skill used inside `lt` to `rb`: `"activeSkillID": { "0": 1001004 }` |
| `6`, `7` | Someone steps into it; everyone has stepped out |
| `100` | An item dropped inside `lt` to `rb`: `"0"` is the item, `"1"` exactly how many |
| `101` | Time: `timeOut` ms, written beside the events |

> [!WARNING]
> The server goes by the first event of a state for hits, steps, skills and items. Use one sort in a state, and time besides.

### What it does page

`null`: what the game server has for it (its own script and drops). For one of your own, `null` is nothing.

```json
{
  "drops": [{ "item": 2000000, "chance": 600000, "min": 1, "max": 3, "quest": 0 }, { "item": 0, "chance": 1000000, "min": 50, "max": 150, "quest": 0 }],
  "acts": [{ "what": "monsters", "id": 100100, "count": 2 }, { "what": "message", "text": "It broke open!", "to": "player" }],
  "back": 30
}
```

`drops` are written as [a monster's](#drops-page). `back` is after how many seconds one put on a map comes back; each on a map has its own `reactorTime`.

| `what` | Values |
|---|---|
| `monsters` | `id`, `count` (1 to 50) |
| `npc` | `id` |
| `message` | `text`, `to` |
| `music` | `bgm`, as `Bgm00/GoPicnic` |
| `sound` | `sound`, as under Sounds. Everybody on the map hears it |
| `warp` | `map`, `portal`, `to`. One only |

`to` is `player` (who set it off) or `map` (everybody on it).

It happens when a player moves it into a state that is an end, that leads back, or that stays. Time alone never makes it happen. A script of your own in `customs/scripts/reactor/<number>.js` stays, and goes before this.

## Sounds of monsters and reactors

| A monster's | When |
|---|---|
| `Damage`, `Die`, `Regen` | It is hit, dies, appears |
| `Attack1` to `Attack8`, `AttackF` | It uses that attack (`F`: the 9th) |
| `Skill1` to `Skill16`, `SkillF` | It uses that skill (`F`: the 17th) |
| `CharDam1`, `CharDam2`, `CharDamF` | Attack 1, 2 or 9 lands on a player. The game has none for the others |

A reactor's are by the state a hit makes it leave: `"0"`, `"1"`...

| Value | What it is |
|---|---|
| `Mob/0100100/Die` | A monster's of the game's, its number in seven digits |
| `Reactor/2000/0/Hit` | A reactor's |
| `Skill/1001004/Use` | A skill's |
| `BgmCustom/ouch` | An MP3 you brought in |
| `""` | Silence |

## NPCs

**Number:** 1 to 9999999. **Name page:** `name`, and `func` for the line under it.

```json
{
  "info": {},
  "stand": {
    "0": { "origin": [23, 69], "delay": 2350, "_w": 46, "_h": 69, "_canvas": "9010000.img/stand/0.png" },
    "1": { "origin": [23, 69], "delay": 150, "_w": 46, "_h": 69, "_canvas": "9010000.img/stand/1.png" }
  }
}
```

- `stand` is how it looks. Any other pose (`say`, `eye`, `hand`...) is played now and then.
- With a `move` pose, it walks between `rx0` and `rx1` on the map.

| Field in `info` | What it does |
|---|---|
| `hideName` | `1`: no name under it |
| `speed` | How fast it walks |
| `link` | **Text.** Look like another NPC |
| `trunkPut`, `trunkGet` | What a storage keeper charges to store and to take out |

### Shop page

```json
{
  "sells": [
    { "item": 2000000, "price": 50, "max": 100, "off": false },
    { "item": 1302000, "price": 5000, "max": 1, "off": false }
  ],
  "buys": [{ "item": 4000000, "price": 10, "off": false }],
  "wish": false,
  "closed": false
}
```

| Field | What it does |
|---|---|
| `sells` | What players can buy. `max` is the most at once |
| `buys` | What players can sell to it, and what it pays |
| `price` | In mesos |
| `off` | `true`: shown in grey and can't be traded for now |
| `wish` | `true`: asks players what else they would like as they leave |
| `closed` | `true`: closed for business |

`null` means it has no shop. Each list can have 200 entries. An NPC with a dialogue **and** a shop only opens the shop from its dialogue's `shop` action.

### Dialogue page

A dialogue is boxes (`nodes`) and the wires between them. Publishing turns it into a script for the server.

```json
{
  "nodes": [
    { "id": "start", "type": "start", "x": 0, "y": 0, "data": {} },
    { "id": "n2", "type": "ask", "x": 300, "y": 0, "data": { "text": "Do you want a #bRed Potion#k?" } },
    { "id": "n3", "type": "check", "x": 600, "y": 0, "data": { "what": "canHold", "id": 2000000, "n": 1 } },
    { "id": "n4", "type": "act", "x": 900, "y": 0, "data": { "what": "item", "id": 2000000, "n": 1 } },
    { "id": "n5", "type": "say", "x": 1200, "y": 0, "data": { "text": "Here you go!" } },
    { "id": "n6", "type": "say", "x": 900, "y": 200, "data": { "text": "Make some room first." } }
  ],
  "wires": [
    { "from": ["start", "next"], "to": ["n2", "in"] },
    { "from": ["n2", "yes"], "to": ["n3", "in"] },
    { "from": ["n3", "yes"], "to": ["n4", "in"] },
    { "from": ["n3", "no"], "to": ["n6", "in"] },
    { "from": ["n4", "next"], "to": ["n5", "in"] }
  ]
}
```

Each node has its own `id`, a `type`, `data`, and `x` and `y` for its place on the board. A wire goes from a node's way out to another node's `in`. A way out with no wire ends the talk.

| `type` | What it does | `data` | Ways out |
|---|---|---|---|
| `start` | Where it begins. There has to be one | | `next` |
| `say` | Says a line | `text` | `next` |
| `ask` | Asks yes or no | `text` | `yes`, `no` |
| `choice` | Gives a list to pick from | `text`, `options` (a list of texts) | `o0`, `o1`, `o2`... one for each option |
| `check` | Tests something | `what`, `id`, `n` | `yes`, `no` |
| `act` | Does something | `what`, `id`, `n`, `portal` | `next` |
| `end` | Ends the talk | | |

| `check`: `what` | Yes when | `id` | `n` |
|---|---|---|---|
| `level` | Their level is at least `n` | | Level |
| `job` | Their job is `n` | | Job number |
| `item` | They have the item | Item | How many |
| `meso` | They have the mesos | | Mesos |
| `questStarted` | They are on the quest | Quest | |
| `questDone` | They finished the quest | Quest | |
| `gender` | They are that gender | | 0 male, 1 female |
| `canHold` | They have room for the item | Item | How many |

| `act`: `what` | What it does | `id` | `n` |
|---|---|---|---|
| `item` | Gives an item, or takes it with `n` below 0 | Item | How many |
| `meso` | Gives mesos, or takes them with `n` below 0 | | Mesos |
| `exp` | Gives EXP | | EXP |
| `fame` | Gives fame | | Fame |
| `warp` | Sends them to a map (and a `portal`, if you name one) | Map | |
| `startQuest` | Starts a quest | Quest | |
| `completeQuest` | Finishes a quest | Quest | |
| `shop` | Opens its shop and ends the talk | | |

`act` doesn't check first. Before giving or taking something, use a `check`.

## Quests

**Number:** 1 to 32767. The game's own go up to 29933, so 30000 and up is free for yours.

A quest has four parts. In `Check`, `Act` and `Say`, `0` is **starting** the quest and `1` is **finishing** it.

| Part | What it is |
|---|---|
| `QuestInfo` | Its name and what the quest log says |
| `Check` | What it needs |
| `Act` | What it gives and takes |
| `Say` | What the NPC says |

### A whole quest

This one is quest 30150. If yours has another number, change the `#a` code in its log text to match (see [text codes](#text-codes)).

```json
{
  "QuestInfo": {
    "name": "Snails Everywhere",
    "area": 30,
    "0": "#p1012100# is looking for help.",
    "1": "Hunt #b10 #o100100#s#k and bring back #b5 #t4000019#s#k.\n\n#o100100# #a301501#\n#t4000019# #c4000019#/5",
    "2": "I helped #p1012100# with the snails."
  },
  "Check": {
    "0": { "npc": 1012100, "lvmin": 5 },
    "1": {
      "npc": 1012100,
      "mob": { "0": { "id": 100100, "count": 10 } },
      "item": { "0": { "id": 4000019, "count": 5 } }
    }
  },
  "Act": {
    "0": {},
    "1": {
      "exp": 200,
      "money": 1000,
      "item": { "0": { "id": 4000019, "count": -5 }, "1": { "id": 2000000, "count": 10 } }
    }
  },
  "Say": {
    "0": {
      "0": "There are snails all over the place!",
      "1": "Could you help me?",
      "yes": { "0": "Thank you! Come back when you are done." },
      "no": { "0": "Maybe another time, then." }
    },
    "1": {
      "0": "You did it! Here is something for your trouble.",
      "stop": { "mob": { "0": "There are still too many snails." }, "item": { "0": "Did you bring the shells?" } }
    }
  }
}
```

> [!IMPORTANT]
> Items to bring aren't taken by `Check`. To take them, give them in `Act` with a `count` below 0, as above.

### `QuestInfo`

| Field | What it does |
|---|---|
| `name` | The quest's name |
| `0`, `1`, `2` | What the quest log says before it starts, while it is under way, and when it is done |
| `area` | [Where in the quest log](#quest-log-areas) it is |
| `parent`, `order` | Puts quests with the same `parent` (text) together as one chain, in this order |
| `summary`, `demandSummary`, `rewardSummary` | More text for the log: a summary, what is needed, and what you get |
| `autoStart` | `1`: starts without an NPC, from the light bulb |
| `autoAccept` | `1`: with `autoStart`, starts by itself |
| `autoComplete` | `1`: can be finished without the NPC |
| `timeLimit` | Seconds to finish it in |

### `Check`: what it needs

| Field | What it needs |
|---|---|
| `npc` | The NPC that gives it (in `0`) or takes it back (in `1`) |
| `lvmin`, `lvmax` | The lowest and highest level |
| `job` | One of these jobs: `{ "0": 100, "1": 110 }` |
| `item` | Items: `id`, `count`. In `0`, `"count": 0` means they must **not** have it |
| `mob` | Monsters to hunt: `id`, `count` |
| `quest` | Other quests: `id`, `state` (0 not started, 1 under way, 2 done) |
| `interval` | Minutes before it can be done again. Without it, once only |
| `start`, `end` | When it can be started, as text: `"2027010100"` is 1 January 2027, 00:00 |
| `dayOfWeek` | Only on these days: `{ "sat": 1, "sun": 1 }` |
| `pop` | Fame |
| `endmeso` | Mesos, in `1` |
| `startscript`, `endscript` | It is run by a script: `scripts/quest/<number>.js` |

### `Act`: what it gives

| Field | What it does |
|---|---|
| `exp` | EXP |
| `money` | Mesos. Below 0 takes them |
| `pop` | Fame |
| `item` | Items, below |
| `nextQuest` | The quest offered right after this one |
| `skill` | Skills: `id`, `skillLevel`, `masterLevel`, and `job` for who gets it |
| `buffItemID` | An item whose effect they get |
| `quest` | Sets other quests' `state`: `id`, `state` |

| Field of an item | What it does |
|---|---|
| `id` | Which item |
| `count` | How many. Below 0 takes them |
| `prop` | Not there: always given. `-1`: they pick one of all the items with `-1`. Above 0: one of them is given at random, and a higher number is more likely |
| `period` | Minutes until it expires |
| `gender` | 0 male, 1 female, 2 both |
| `job` | Only for these jobs. Add up `1` beginner, `2` warrior, `4` magician, `8` bowman, `16` thief, `32` pirate |

These job numbers aren't the same as an equip's `reqJob`.

### `Say`: the lines

| Field | What it is |
|---|---|
| `0`, `1`, `2`... | The lines, one after another. The last one before starting asks yes or no |
| `yes`, `no` | What is said after they accept or refuse |
| `stop` | In `1`: what is said when they aren't done, by what is missing: `npc`, `item`, `mob`, `quest`, `info`, or `default` |
| `lost` | In `1`: what is said when they lost a quest item |
| `ask` | `1`: the lines are questions with choices (`#L0#...#l`) |

## Classes

A class of your own is several jobs, from the 1st to the 4th. Its number says what it fights as: thousands from 4 to 9, then 1 warrior, 2 magician, 3 bowman, 4 thief or 5 pirate, then `00`. So `4400` is a thief's class, and the next would be `5400`. What it fights as decides the HP and MP each level gives, the stats its damage comes from, and which of the game's gear it can wear.

```json
{
  "info": { "icon": { "origin": [-4, 30], "_w": 26, "_h": 30, "_canvas": "_custom/jobs/ninja.png" } },
  "jobs": {
    "0":  { "name": "Ninja",  "level": 10, "quests": { "0": 30000, "1": 30001 } },
    "10": { "name": "Shadow", "level": 30, "quests": { "0": 30002 } }
  }
}
```

| Key in `jobs` | Which job | Its number (class `4400`) |
|---|---|---|
| `0` | The 1st, which a Beginner becomes | 4400 |
| `10`, `11`, `12` | The 2nd, 3rd and 4th of the first branch | 4410, 4411, 4412 |
| `20`, `21`, `22`, up to `90`... | The same for the other branches | 4420... |

| Field | What it is |
|---|---|
| `name` | What the job is called |
| `level` | The level it takes |
| `quests` | Its questline, in order. Finishing the last one makes you the job |
| `info` / `icon` | The picture at the top of the skill window |
| `wears` | Whose equips the class can wear, added up like an equip's `reqJob` (`32` beginners). It goes beside `info` and `jobs`. Left out: beginners' and those of what it fights as |

Publishing puts what each quest of a questline asks of who starts it into the quest: the job before, the level, and the quest before it done. What else they need, say and give is in the quests themselves.

## Skills

A skill of your own has a number from 1 to 499. In the game it has a number for each job it is given to: the job's times 10000, plus 8000 (500 for a passive), plus its own. Skill 3 of job 4410 is `44108003`.

```json
{
  "info": { "jobs": { "0": 4400, "1": 112 }, "needs": { "0": { "skill": 1, "level": 5 } } },
  "own": { "type": "attack", "status": "stun", "sound": { "use": "Skill/1121008/Use" } },
  "action": { "0": "brandish1" },
  "elemAttr": "f",
  "icon": { }, "iconMouseOver": { }, "iconDisabled": { },
  "effect": { "0": { }, "1": { } },
  "hit": { "0": { } },
  "level": {
    "1": { "mpCon": 8, "damage": 120, "attackCount": 1, "mobCount": 2, "lt": [-120, -80], "rb": [-5, 5] }
  }
}
```

| Field | What it is |
|---|---|
| `info` / `jobs` | The jobs that have it, yours or the game's |
| `info` / `needs` | Skills of yours to learn first, each to a level |
| `action` | The pose of the character using it |
| `poseTime` | How long that pose holds the character still, in ms (100 to 10000). None: as long as the pose takes. Its pictures, and when it hits, don't change |
| `hitTime` | When it hits, or its shot leaves, in ms from the cast (0 to 10000). None: when the pose strikes |
| `castAgain` | How soon the same skill can be cast again, in ms from the cast (100 to 60000), its key held or pressed again. None: once the pose is over. Not for `passive` and `jump` |
| `moveAfter` | Lets the character move before the pose is over: `cast`, at once, or `hit`, once it hits. The next attack still waits for the pose's end |
| `elemAttr` | `f` fire, `i` ice, `l` lightning, `s` poison, `h` holy |
| `effect`, `effect0` | Pictures on whoever uses it, both at once. Their point is the feet |
| `ball` | What flies. `rotatePeriod` in it: how long a spin takes, in ms |
| `hit` | Pictures on each monster it hits |
| `affected` | Pictures on everyone a buff or a heal reaches |

A frame can also fade (`a0` to `a1`, 0 to 255) and grow (`z0` to `z1`, in percent) while it shows. See [Animations](#animations).

### `own`: what it does

| Field | What it is |
|---|---|
| `type` | `attack`, `shot`, `magic`, `buff`, `heal`, `passive`, `teleport` or `jump` |
| `shape` | For an attack: `rush`. For a shot: `pierce`, `blast` or `rain`. For magic: `area` or `sweep`. None: the plain kind |
| `status` | What it does to monsters: `stun`, `freeze`, `poison`, `slow` or `seal` (how often is `prop`, for how long `time`) |
| `noAmmo` | `1`: a shot that needs no arrows, stars or bullets |
| `each` | `1`: a shot flies one ball or item for each of its hits. Without it, one does them all |
| `uses` | For `attack`, `shot` and `magic`: what it uses up, whatever the weapon: `star`, `bullet`, `arrow`, or several as `"star,arrow"`. Not together with `noAmmo` |
| `ammo` | Only these items of them, as a list: `{ "0": 2070006, "1": 2070016 }`. None: any the player's level allows. The first in the Use tab is taken |
| `takes` | How many it uses up each time. None: 1 |
| `throws` | `1`: the item it uses up is seen flying |
| `air` | `1`: magic that can be used in the air |
| `cure` | `1`: a heal that also cures |
| `weapon` | The weapons it works with, as text: `"30,40"`. The number is the 2nd and 3rd digits of the weapon's own. None: any |
| `sound` | `use` and `hit`: a game skill's (`Skill/1121008/Use`) or a track of yours (`BgmCustom/Boom`) |

### `level`: its levels

From `1` up to 30 at most, with no gaps.

| Field | What it is |
|---|---|
| `mpCon`, `hpCon` | MP and HP it costs |
| `cooltime` | Seconds before it can be used again |
| `damage` | Weapon damage of each line, in percent |
| `mad` | The power of a magic attack; on a buff or a passive, magic attack |
| `attackCount`, `mobCount` | Lines on each target, and targets (15 at most) |
| `lt`, `rb` | Its reach from the feet, facing left: the top left and bottom right corners. A buff with it reaches the party |
| `range` | How far an attack, a shot or a teleport goes |
| `prop`, `time`, `slow` | The chance of its `status`, how long it (or a buff) lasts in seconds, and how much slower |
| `hp` | HP healed, in percent |
| `mastery` | 1 and up: 10 is 60% |
| `pad`, `pdd`, `mdd`, `acc`, `eva`, `speed`, `jump` | What a buff or a passive adds |
| `maxHp`, `maxMp`, `critRate`, `critDamage` | The same, in percent |
| `booster`, `allStat`, `stance`, `magicGuard`, `powerGuard`, `invincible`, `expUp`, `mesoUp`, `soulArrow` | For a buff: attack speed (-2 is faster), then percentages as the game's own buffs have them; `soulArrow` is 0 or 1 |

Summons, mists, skills held down and combo counters can't be made.

## The game's own jobs and skills

They are under **The game's** on the Jobs and Skills tabs. Nothing in `voyage-assets` outside `customs` is changed, and unpublishing one gives players the original again.

A **skill** is its part of `Skill/<job>.img.json`, exactly as the game keeps it, so what is in it differs from skill to skill. These work in any of them:

| Field | What it is |
|---|---|
| `level` | Its levels from `1`, 40 at most. The [fields](#level-its-levels) are the game's: `x`, `y` and `z` mean something else for each skill |
| `poseTime`, `castAgain`, `hitTime`, `moveAfter` | As for a skill of your own |
| `invisible` | `1`: not shown to someone who hasn't learned it |
| `masterLevel` | How far it goes without a mastery book |
| `req` | Skills needed first: `{ "1120003": 5 }` |
| `own` / `sound` | Its sounds, if not the game's. Nothing else can be in `own` here |

What a skill of the game's does is part of the game. Adding a value it doesn't have may do nothing. `poseTime`, `castAgain`, `hitTime` and `moveAfter` don't change a skill while its key is held down, such as Hurricane.

A **job** is a name, an icon and, if you want, a questline of your own:

```json
{ "info": { "icon": { } }, "level": 120, "quests": { "0": 30010 } }
```

Finishing the questline makes someone of the job before it, at that level, this job. The game's own way of becoming it stays open as well.

## UI looks

A look holds only what differs from the game's UI, by file and by place in it:

```json
{
  "UI/UIWindow.img": {
    "Item": {
      "backgrnd": { "_canvas": "_custom/ui/My_bag.png", "_w": 175, "_h": 289 },
      "BtFull": { "normal": { "0": { "origin": [4, 0] } } }
    }
  },
  "UI/CustomUI.img": {
    "every": { "#000000": "#ffffff" },
    "windows": { "StatWin": { "#9c6563": "#ffcc00" } }
  }
}
```

- A value goes in place of the game's. An object is gone into, so what you don't name stays as it was. `null` takes something out.
- A picture needs `_canvas`, `_w` and `_h`. Bring it in with **Pictures...** first. Ones called `made--...` were made by the editor, when you recoloured or painted something.
- `origin` is the point the game places a picture by: a **larger** `x` moves it to the **left**, and a larger `y` moves it **up**. Buttons have one for each state, so change them all.
- `UI/CustomUI.img` is the colours of text and plain boxes: the game's colour, then yours, as `"#rrggbb"` or `"rgba(r, g, b, a)"`. `every` is for all windows, and a window in `windows` comes before it. **Text colours** in the panel is the easy way to find them.
- `mobile` in `UI/CustomUI.img` is the phone's UI (MOBILE UI), which has no asset files: `colours` swaps a colour everywhere in it, and `rules` changes one piece:

```json
"mobile": {
  "colours": { "#f0b22e": "#ff7bac" },
  "rules": {
    ".mh-glass": { "round": 4, "fill": ["rgba(40, 20, 60, 0.8)", "rgba(20, 10, 30, 0.8)"] },
    ".mh-b-bag": { "icon": { "_canvas": "_custom/ui/My_bag.png", "_w": 32, "_h": 32 } },
    ".mh-tab.mh-on": { "fill": "#ff7bac", "ink": "#ffffff" }
  }
}
```

| In a rule | What it does |
| --- | --- |
| `fill` | Its background: a colour, or two for top and bottom |
| `picture`, `fit`, `corner` | A picture behind it. `fit` is `stretch` (when left out), `cover`, `whole`, `tile` or `frame`; `corner` is how many pixels of a frame's corners keep their size |
| `ink` | Its text and drawn icons |
| `edge`, `line` | Its outline's colour, and how many pixels thick |
| `round` | How round its corners are, in pixels |
| `see` | How solid it is, from `0` to `1` |
| `size` | In percent, `25` to `400` |
| `move` | `[right, down]` in pixels |
| `icon` | A picture in place of its drawn icon |
| `shadow` | `false` takes its shadow and glow away |
| `hide` | `true` hides it |

### `places`: what is moved or added in a window

`places` in `UI/CustomUI.img` is by window, under the names the editor's JSON shows (`StatWin`, `InventoryWin`, `StatusBar`...):

```json
"places": {
  "StatWin": {
    "size": 130,
    "pieces": {
      "0": { "pic": "UI/UIWindow.img/Stat/BtDetail", "move": [-40, 0] },
      "1": { "kind": "text", "at": [60, 38], "say": "Hero {}", "ink": "#cc0000" },
      "2": { "kind": "area", "at": [10, 200, 150, 60], "move": [0, -20] }
    },
    "pictures": {
      "0": { "text": "My server", "x": 40, "y": 12, "font": 14, "at": "front" }
    }
  }
}
```

A window has `size` (50 to 300 percent), `see` (how solid, `0` to `1`), `face` (its font), `pieces`, `pictures` and `layers`. Each piece says what it is for:

| For | Write |
| --- | --- |
| A picture or button | `pic`: its place in the asset files |
| A text | `"kind": "text"` with `at`: `[across, down]`, where the game writes it |
| A plain box | `"kind": "box"` with `at`: `[across, down, width, height]` |
| Everything inside a frame | `"kind": "area"` with `at`: `[across, down, width, height]` |
| A slot, a row of a list or a tab | `"kind": "spot"` with `at`: `[across, down, width, height]`. It is clicked and dropped on where you move it, empty or not. `room`: how many pixels around it take the mouse too, `1` to `40` |

An area or a slot can have `part`: `"small"` or `"full"`, for the inventory's two sizes. Without it, the rule is for both.

`at` is always where the game has it, from the window's top left corner, not where you moved it to.

| And what becomes of it | |
| --- | --- |
| `move` | `[right, down]` in pixels |
| `hide` | `true` hides it. A hidden button can't be pressed |
| `size` | In percent, `25` to `400` |
| `see` | How solid it is, from `0` to `1` |
| `flip` | `true` turns a picture round |
| `ink`, `edge` | A text's colour, and an outline round it |
| `font`, `bold`, `face` | A text's size in pixels, `true` or `false`, and its font: `Arial`, `Tahoma`, `Georgia`, `Verdana`, `Courier New`, `Impact` or `Comic Sans MS` |
| `say` | Words in place of the game's. `{}` is where the game's go |

`pictures` are yours: see the table under [Login screens](#login-screens). They take all of it but `link`.

`layers` changes what is drawn over what:

```json
"layers": {
  "0": { "put": "UI/UIWindow.img/Stat/BtDetail", "over": "own:0" },
  "1": { "put": "text:60,38", "over": "" }
}
```

They are done one after the other: `put` goes right over `over`, or under everything when `over` is `""`. The rest keeps the game's order. Both name a layer:

| Layer | Write |
| --- | --- |
| A picture or button | Its place in the asset files, as in `pic` |
| A text, a plain box | `text:across,down`, `box:across,down,width,height`, as in `at` |
| A picture or words of your own | `own:` and its number in `pictures`. In a login screen the screen comes first: `own:char:0`, or `own:all:0` |
| A character, or the character info | `group:player1`, `player2`, `player3` or `info`, on the login's `char` screen only |

The bar can have versions by screen size: `StatusBar` is for every size, and `StatusBar@1280x720` for screens of 1280 by 720 and larger, up to the next one. A version stands by itself: nothing of `StatusBar` is added to it.

### Finding a name

Click a piece under **Phone** in the UI tab and rest the mouse on its name to see what it is called here.

The files a look can change: `StatusBar`, `UIWindow`, `Basic`, `ChatBalloon`, `NameTag`, `CashShop`, `ITC`, `GuildBBS`, `GuildMark`, `MapleTV`, `BuffIcon`, `Logo`, `tutorial`, `DialogImage`, `CashShopPreview` and `ITCPreview` in `UI`. The login screen has a tab of its own.

## Login screens

A login screen changes `UI/Login.img`, `Map/Back/login.img` and `Map/Obj/login.img` the way a UI look changes its files. The rest is in `UI/CustomLogin.img`:

```json
{
  "UI/CustomLogin.img": {
    "size": [1280, 720],
    "zoom": 120,
    "music": "BgmUI/Title",
    "screens": {
      "all": { "colour": "#10182c", "sky": false },
      "title": {
        "back": { "_canvas": "_custom/ui/Castle.png", "_w": 1280, "_h": 720 },
        "boxes": { "sign": [0, 60] },
        "pictures": {
          "0": { "text": "Welcome!", "x": 560, "y": 40, "font": 32, "ink": "#ffffff", "edge": "#000000", "at": "front" }
        }
      },
      "char": { "pieces": { "0": { "pic": "UI/Login.img/CharSelect/BtDelete", "hide": true } } }
    }
  }
}
```

| Field | What it does |
| --- | --- |
| `size` | The login's screen, `[across, down]`, 480 to 3840. 800 by 600 when left out |
| `zoom` | How large its signs, buttons and boxes are, in percent, `50` to `500` |
| `music` | A track (`BgmUI/Title`, or yours as `BgmCustom/<name>`), or `""` for none |
| `version` | `false` takes the version number away |
| `around` | What is round the login in the player's window: `colour`, or `picture` and `fit` |
| `colours` | Text colours: the game's, then yours |
| `screens` | By screen: `title`, `world`, `char`, `race`, `explorer`, `knight`, `aran`, and `create` (all three kinds of new character) and `all` |

In a screen:

| Field | What it does |
| --- | --- |
| `back`, `fit`, `colour` | A background picture and how it fills the screen, or one colour |
| `sky`, `scenery` | `false` takes the game's sky, or its signs and scenery, away |
| `boxes` | How far a box is moved, `[right, down]`, with all that is on it: `sign`, `id`, `pw` and `check` on the title; `board`, `looks`, `name` and `who` when making a character |
| `pieces`, `layers` | As in [`places`](#places-what-is-moved-or-added-in-a-window). Not in `all` or `create` |
| `pictures` | Pictures and words of your own |

On `char`, a piece can also be for a whole character. Instead of `pic` or `kind`, write `group`: `player1`, `player2` or `player3` (whoever stands in that place, with the name, lights and lamp), or `info` (the scroll about the character picked). It takes `move`, `size`, `see` and `hide`, and `"apart": true` leaves the lamp where it is:

```json
"char": { "pieces": { "0": { "group": "player2", "move": [60, -120], "apart": true } } }
```

A picture of your own:

| Field | What it does |
| --- | --- |
| `frames` | Its pictures, `{ "0": { "_canvas", "_w", "_h", "delay" } }`. More than one is an animation |
| `text` | Words in place of `frames`, with `font`, `bold`, `face`, `ink` and `edge` |
| `x`, `y` | Its top left corner |
| `size`, `see`, `flip` | Percent, how solid, and turned round |
| `hide` | `true` hides it |
| `at` | `sky` (behind everything), `back` (behind the buttons) or `front` |
| `drift` | `[right, down]` in pixels a second |
| `bob` | `[pixels, seconds]`: floats up and down |
| `link` | A web page it opens when clicked |

## The Cash Shop

What the Cash Shop sells is a list of entries. Each has an SN, a number of eight digits, and the first ones say where it is: 2 02 00012 is on tab 2 (Equip), sub-tab 02. The tabs are 1 Event, 2 Equip, 3 Use, 4 Set-up, 5 Etc, 6 Pet, 7 Package and 8, what is sold for mesos on the Etc tab.

```json
{ "ItemId": 1002999, "Count": 1, "Price": 2400, "Period": 90, "Priority": 9, "Gender": 2, "OnSale": 1, "Class": 0 }
```

| Field | What it is |
| --- | --- |
| `ItemId` | What it sells: an item, an equip, a pet (5000000 and on) or a package (9100000 to 9109999) |
| `Count` | How many players get. Of equips and pets, and for mesos, it is always one |
| `Price` | In NX, or mesos where the SN starts with 8. At 0 the shop gives it for nothing, but only with Maple Points picked and to who has none of it; for mesos 0 can't be sold |
| `Period` | How many days it lasts. 0 is the shop's usual 90, -1 never runs out. What is bought for mesos never runs out |
| `Priority` | Its place on the sub-tab: the highest first, and the lower item number first among the same |
| `Gender` | Who can buy it: 0 male, 1 female, 2 anyone |
| `OnSale` | 1 when players can see and buy it |
| `Class` | Its sticker: 0 New, 1 Sale, 2 Hot, 3 Event, -1 none |
| `Category`, `CategorySub` | Another tab and sub-tab than its SN says. Not for what is sold for mesos |
| `Order` | Its place among those of the same `Priority`, in the item number's stead. Dragging sets it |
| `Name` | A package's name |
| `Package` | What is in a package, as SNs: `{ "0": 60000006, "1": 20000012 }`. They needn't be on sale themselves |
| `Removed` | 1 takes an entry of your own out at the next publish. The game's own can only go off sale |

Publishing writes all of it to one file, `Etc/CustomCashShop.img.json`, and of the game's own entries only the values you changed:

```json
{ "items": { "20000644": { "Price": 999 }, "20090000": { "ItemId": 1002999, "Count": 1, "Price": 2400, "Period": 90, "Priority": 9, "Gender": 2, "OnSale": 1, "Class": 0 } } }
```

An entry whose item players don't have (one of yours that isn't published, or was taken out) is written as not on sale, and comes back by itself with the item. The game server and the client read the file each time somebody opens the shop, so nothing has to be restarted for it. A new item of yours does need Voyage-Server restarted before it can be bought.

Whole drafts of the shop are kept in the editor's `data/cashshop/kept`, one file each.

## Languages

A language is `{ "locale": { "code": "pt-BR", "name": "Português (Brasil)" }, "texts": { file: { path: text } } }`. Number 1 is the game's own English, changed; 2 to 999 are translations.

| Value | What it is |
|---|---|
| `locale.code` | What browsers call it: two or three small letters, and a country if need be |
| `locale.name` | What players see it called |
| `texts["String/Mob.img"]["100100/name"]` | What a text of a game file says: the file, and the way to it there |
| `texts["Server.img"]["Welcome, {1}!"]` | A line the server or a script sends, by the line itself; `{1}`, `{2}` are what changes in it |
| `texts["Client.img"]["Quit Game"]` | One of the client's own words, by itself |

[LOCALE.md](LOCALE.md) has the rest: the codes in texts, the published files, and which language a player gets.

## Text codes

For quests, dialogues and what NPCs say:

| Code | Shows | Code | Shows |
|---|---|---|---|
| `#b` | Blue from here | `#t2000000#` | An item's name |
| `#r` | Red | `#i2000000#` | An item's picture |
| `#g` | Green | `#c2000000#` | How many of it they have |
| `#d` | Purple | `#o100100#` | A monster's name |
| `#k` | Black (back to normal) | `#p1012100#` | An NPC's name |
| `#e` | Bold | `#m100000000#` | A map's name |
| `#n` | Not bold | `#q1001004#` | A skill's name |
| `#h #` | The player's name | `#s1001004#` | A skill's picture |
| `\n` | A new line | `#y1000#` | A quest's name |

- `#L0#Choice#l` is a choice to click. In the Dialogue page use a `choice` node instead.
- `#a301501#` is a quest's kill count, such as `3 / 10`: the quest's number, then one digit for which monster in its list, from 1. This one is quest 30150, first monster.
- In an item's `desc`, `#c...#` makes text orange.

## Lookup tables

### `fieldLimit`

Add up what you want. To forbid mounts and potions, that is 512 + 4096 = `4608`.

| Number | Not allowed |
|---|---|
| 1 | Jumping |
| 2 | Movement skills |
| 4 | Summoning |
| 8 | Mystic Door |
| 16 | Changing channel, going to the Cash Shop, using town scrolls |
| 64 | VIP Teleport Rocks |
| 128 | Minigames |
| 512 | Mounts |
| 4096 | Potions |
| 131072 | Dropping down from platforms |
| 524288 | (No EXP is lost by dying) |
| 4194304 | Dropping items |

### Elements

`elemAttr` is a letter and a number for each element: `"F3I2"` is weak to fire and strong against ice.

| Letter | Element | Number | Meaning |
|---|---|---|---|
| `F` | Fire | `1` | Immune |
| `I` | Ice | `2` | Strong: takes less |
| `L` | Lightning | `3` | Weak: takes more |
| `S` | Poison | `4` | Normal |
| `H` | Holy | | |
| `D` | Dark | | |
| `P` | Physical | | |

Any other letter or number stops the monster from loading.

### Monster skills

| Number | Skill | Number | Skill |
|---|---|---|---|
| 100, 110 | Weapon attack up (itself, all) | 129 | Banish |
| 101, 111 | Magic attack up | 131 | Poison mist |
| 102, 112 | Weapon defense up | 132 | Reversed controls |
| 103, 113 | Magic defense up | 133 | Undead |
| 114 | Heal | 134 | No potions |
| 115 | Haste | 135 | Can't move |
| 120 | Seal | 136 | Fear |
| 121 | Darkness | 140 | Immune to weapon attacks |
| 122 | Weakness | 141 | Immune to magic |
| 123 | Stun | 142 | Hard skin |
| 124 | Curse | 143 | Reflects weapon damage |
| 125 | Poison | 144 | Reflects magic damage |
| 126 | Slow | 145 | Reflects both |
| 127 | Dispel | 200 | Summon |
| 128 | Seduce | | |

Each skill's levels are in `Skill/MobSkill.img.json`. 115, 134, 135, 136 and 142 do nothing on the game server, so none can be made that do those.

### Quest log areas

| `area` | Where | `area` | Where |
|---|---|---|---|
| 6 | Hero With The Lost Memory | 41 | Leafre |
| 10 | Job | 44 | Mu Lung + Nihal Desert |
| 15 | Cygnus Knights | 45 | Masteria |
| 20 | Maple Island | 46 | Temple of Time |
| 30 | Victoria Island | 47 | Party Quest |
| 33 | Elnath Mt. + Aquaroad | 48 | World Tour |
| 37 | Ludus Lake | 49 | Malaysia |
| 50 | Event | 51 | Title |

### Job numbers

| Number | Job | Number | Job |
|---|---|---|---|
| 0 | Beginner | 1000 | Noblesse |
| 100 | Warrior | 1100 | Dawn Warrior |
| 200 | Magician | 1200 | Blaze Wizard |
| 300 | Bowman | 1300 | Wind Archer |
| 400 | Thief | 1400 | Night Walker |
| 500 | Pirate | 1500 | Thunder Breaker |
| | | 2000, 2100 | Legend, Aran |

Later jobs follow on: 110 Fighter, 111 Crusader, 112 Hero; 120 Page; 130 Spearman; and so on.

## Where everything is kept

| What | The file publishing writes in `customs` |
|---|---|
| Map | `Map/Map/Map<first digit>/<9 digits>.img.json` |
| Item | `Item/<Consume, Install, Etc or Cash>/<first 4 of 8 digits>.img.json`, shared with its neighbours |
| Equip | `Character/<folder>/<8 digits>.img.json` |
| Monster | `Mob/<7 digits>.img.json` |
| Monster skill | `Skill/MobSkill.img.json`, shared with every monster skill |
| NPC | `Npc/<7 digits>.img.json` |
| Quest | `Quest/QuestInfo`, `Check`, `Act` and `Say` (`.img.json`), shared with every quest |
| Class | `Etc/CustomJobs.img.json`, and `Skill/<job>.img.json` for each of its jobs |
| Skill | `Skill/<job>.img.json` for each job that has it, with that job's own skills left as they are |
| A job of the game's | `Etc/CustomJobs.img.json`, `Skill/<job>.img.json` for its icon, and `String/Skill.img.json` |
| A skill of the game's | `Skill/<job>.img.json`, `String/Skill.img.json`, and `Sound/Skill.img.json` if its sounds changed |
| UI look | The UI files it changes, `UI/<name>.img.json`, and `UI/CustomUI.img.json` for colours, places and the phone. One look at a time |
| Login screen | `UI/CustomLogin.img.json`, and `UI/Login.img.json`, `Map/Back/login.img.json` and `Map/Obj/login.img.json` where it changed them. One at a time |
| The Cash Shop | `Etc/CustomCashShop.img.json`: only what differs from the game's own |
| An expression of the game's | `Item/CustomExpressions.img.json`, all of them together. The faces' own files stay as they are |
| The game's hit numbers | `Item/CustomHitNumbers.img.json`. `Effect/BasicEff.img.json` stays as it is |
| Names | `String/Map`, `Npc`, `Mob`, `Eqp`, `Consume`, `Skill`... (`.img.json`) |
| Drops | `server/mob-drops.json` |
| Shops | `server/admin-shops.json` |
| Dialogues | `scripts/npc/<number>.js` |

Your work itself is in the editor's `data` folder: drafts in `data/<maps, items, equips, mobs, mobskills, npcs, quests, pets, hairs, faces, skins, expressions, hitnumbers, salons, jobs, skills, gamejobs, gameskills, ui, logins or cashshop>/<number>.json`, and what is published in the `published` folder beside them. **Back up `data`**: `customs` can be made again from it.

## Fields that do nothing here

The game's files have these, but neither Voyage-Server nor Voyage-Client uses them. They do no harm.

| Where | Fields |
|---|---|
| Map `info` | `mobRate`, `lvLimit`, `lvForceMove`, `partyOnly`, `dropExpire`, `noMapCmd`, `moveLimit`, `mapDesc`, `autoLieDetector`, `reactorShuffle`, `entrustedShop`, `snow`, `rain` |
| Map `life`, `portal` | `limitedname`, `hideTooltip` |
| Monster `info` | `hpRecovery`, `mpRecovery`, `summonType`, `mobType`, `noregen`, `rareItemDropLevel`, `mbookID` |
| Items and equips | `recoveryHP`, `recoveryMP`, `expireOnLogout`, `bigSize`, `epicItem` |

You may see other fields that aren't in this guide. Leave them as they are unless you know what they do.

## When something goes wrong

| What you see | What to do |
|---|---|
| "This isn't JSON" | Look at the line it names, and the one above it: most often a comma is missing or there is one too many |
| "... is there twice in the same place" | Two entries have the same name or number. Give one of them another |
| "There is no place for ..." | That page doesn't have such a field. Check the spelling, capitals too |
| The change isn't in the game | Was it **published**, not just saved? Restart Voyage-Server and Voyage-Client, then reload the game |
| Nobody can enter a map | Use **More > Check the map**. Look for quotes that were added or lost |
| A monster doesn't appear | Check the six stats it has to have, its skills and `elemAttr`, then the server's log |
| A picture is missing | Check its `_canvas` path. It starts from the family's folder, so without `Npc/` or `Mob/` |
| You want the game's own back | **More > Unpublish** (on a map, **Stop publishing**) |
