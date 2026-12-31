# Items and equips

The **Items** tab, **Items** (used, set up, etc, Cash) and **Equips** (worn).

## A new item

**New...**, and either:

- **a copy** of one that does nearly what you want, which is best, since what an item *does* depends on what sort it is; or
- **an empty one** with a picture.

The number says what sort it is, so take it from the right range:

| Numbers | Sort |
|---|---|
| 2000000 to 2029999 | Potions, food, buffs |
| 2030000 to 2030999 | Return scrolls |
| 2040000 to 2049999 | Scrolls for equips |
| 2060000 to 2079999, 2330000 | Arrows, stars, bullets: [Throwables](THROWABLES.md) |
| 2100000 to 2109999 | Summoning sacks |
| 2280000 to 2299999 | Skill and mastery books |
| 3015000 to 3019999 | [Chairs](CHAIRS-EFFECTS-MOUNTS.md) |
| 4000000 to 4999999 | Everything else: what monsters leave, quest items, ores |
| 5000000 to 5999999 | Cash |

### Its values

| Value | What it does |
|---|---|
| **HP restored**, **MP restored** | Points at once |
| the same in **%** | Of the whole bar |
| **Weapon attack**, **Speed** ... with **Lasts (ms)** | A buff for that long. 600000 is ten minutes |
| **Takes you to map** | A return scroll |
| **Works, % of the time**, **Destroys it, % of the time** | A scroll's chances |
| **Most in one slot** | How many stack |
| **Sells for** | What a shop pays |
| **Can't be traded**, **Can't be sold**, **One of a kind**, **Quest item** | As they say |

**Add a field** offers what it doesn't have yet. [All of them](JSON.md#items).

A box with prizes in it: open the item, and fill **What is in it**: each thing with its chance.

## A new equip

**New...**, then **a copy** of one that is worn the same way, or your own pictures.

| Numbers | Worn as | | Numbers | Worn as |
|---|---|---|---|---|
| 1000000 | Hat | | 1300000 | One-handed sword |
| 1010000 | Face | | 1310000 | One-handed axe |
| 1020000 | Eyes | | 1320000 | One-handed mace |
| 1030000 | Earrings | | 1330000 | Dagger |
| 1040000 | Top | | 1370000 | Wand |
| 1050000 | Overall | | 1380000 | Staff |
| 1060000 | Bottom | | 1400000 | Two-handed sword |
| 1070000 | Shoes | | 1410000, 1420000 | Two-handed axe, mace |
| 1080000 | Gloves | | 1430000, 1440000 | Spear, polearm |
| 1090000 | Shield | | 1450000, 1460000 | Bow, crossbow |
| 1100000 | Cape | | 1470000 | Claw |
| 1110000 | Ring | | 1480000, 1490000 | Knuckle, gun |
| 1120000 | Pendant | | 1130000, 1140000 | Belt, medal |

Each goes on for 10,000 numbers.

### What it looks like

It is drawn on the character pose by pose. From one picture the editor makes the rest: put it in its place on the one standing there, and it goes with the hand, the head or the body in every pose. **Animate** puts single frames right: [how](PICTURES.md#animate).

What is behind what goes by its layer. A cape is behind, a hat in front of the hair. Another layer for a part is in **Animate**.

### Its values

| Value | What it does |
|---|---|
| **Level needed**, **STR needed** ... | Who can wear it |
| **Jobs that can use it** | Tick them, classes you published too. Nothing ticked is everyone |
| **STR**, **Weapon attack** ... | What it adds. The game varies them a little on what monsters drop |
| **Upgrade slots** | How many scrolls it takes |
| **Attack speed** | 2 is fastest, 9 slowest. 6 is normal |
| **Attack style** | How it is swung |
| **Knockback chance** | In percent |
| **Can't be traded**, **... once worn** | |
| **Cash item** | Worn over the others, for looks only |

Classes of your own can use what is for beginners, and what suits what they fight as. Say otherwise on [the class](JOBS.md).

## How players get it

On the page of the item itself:

| Way | Where |
|---|---|
| A monster drops it | **Drops**, on [the monster](MONSTERS.md#drops), or straight from here |
| An NPC sells it | **Shop**, on [the NPC](NPCS.md#a-shop) |
| A quest gives it | [The quest](QUESTS.md) |
| The Cash Shop | [Cash Shop](CASH-SHOP.md), **Add an item...** |
| A box has it in it | The box |
| You give it out | `!item <number>` in the game, as a GM |

## Changing one of the game's

Open it, change it, publish. Everyone who has one has the changed one: its looks, name and what it does. **What an equip adds is fixed when it is made**, so those people already have keep their numbers, and new ones get yours.

If you unpublish an item of your own, take it out of shops and drops too. People who have one keep something the game no longer knows, which is why it is better to leave it published.
