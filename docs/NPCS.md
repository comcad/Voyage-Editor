# NPCs

The **NPCs** tab: the game's and your own, each with how it looks, what it says, what it sells and its quests.

## A new one

**New...**: from a picture, or as a copy of another. It needs a name; the **line under its name** (*Weapon Seller*) is up to you. Numbers go to 9999999. The next free one from 9991000 is filled in.

Then put it somewhere: open a [map](MAPS.md), **+ Add**, **NPC...**.

## Its looks

A board of poses, each with its frames. `stand` is how it is most of the time. Any other pose is played now and then: it says something, blinks, waves. One with a `move` pose walks about between the two points the map gives it.

[Pictures](PICTURES.md) has how to draw, bring in and animate them. Someone usual is 60 to 80 pixels high, facing left.

## What it says

The **Dialogue** board. What an NPC says is a line of boxes, wired from left to right. **+ Add**, or right-click:

| Box | What it is | What comes out of it |
|---|---|---|
| **Say a line** | A text, with Next | On to the next |
| **Ask yes or no** | A question | Yes, no |
| **Give a choice** | A text with a list to pick from | One for each choice |
| **Check** | Is something so? | Yes, no |
| **Action** | Something happens | On to the next |

Drag from a dot on the right of a box to the box that follows. Where no wire goes, the talk ends.

**Check** can ask:

| | |
|---|---|
| Level is at least | Has mesos |
| Job is | Has started a quest, has finished one |
| Has an item, so many | Is male, is female |
| Has room for an item | |

**Action** can:

| | |
|---|---|
| Give an item, or take one (a count below 0) | Send to a map |
| Give mesos, or take them | Start a quest, finish a quest |
| Give EXP | Open its shop |
| Give fame | Open its beauty parlour |

> [!TIP]
> Before giving something, check **Has room for an item**. Before taking mesos, check **Has mesos**. Otherwise the talk goes on as though it had worked.

### Words with colour, names and pictures

| Write | For |
|---|---|
| `#b...#k` | Blue, and back to black. `#r` red, `#d` purple, `#g` green |
| `#e...#n` | Bold |
| `#h #` | The player's name |
| `#t2000000#`, `#i2000000#` | An item's name, its picture |
| `#m100000000#`, `#o100100#`, `#p1012100#` | The name of a map, a monster, an NPC |

[All of them](JSON.md#text-codes).

### A taxi, as an example

1. **Give a choice**: *Where to?* with *Henesys* and *Ellinia (1,000 mesos)*.
2. From *Henesys*: **Action**, Send to map 100000000.
3. From *Ellinia*: **Check**, Has mesos 1000. From *no*: **Say a line**, *That isn't enough.* From *yes*: **Action**, Give mesos -1000, then **Action**, Send to map 101000000.

### When you need more

**Show the script** shows what the board becomes: a script of the server's, in JavaScript. For what boxes can't do (random things, once a day, other players), write it by hand: [scripts](https://github.com/comcad/Voyage-Server/blob/main/docs/SCRIPTS.md). It goes in `voyage-assets/customs/scripts/npc/<number>.js`. An NPC has either a board or a script.

## A shop

**Shop**, **Give it a shop**. Two lists:

| | |
|---|---|
| **It sells** | Items, each with its price |
| **It buys** | What it pays for something, where that should differ from what the item **sells for** |

Any shop fills up stars and bullets, for what [the item](THROWABLES.md) says.

An NPC with a shop and no dialogue opens it when clicked. With a dialogue, use the action **Open its shop**.

For one of the game's, the box shows what it sells now, with a button to start from that.

## Its quests

The **Quests** box lists what it gives and takes back. **Attach a quest...**, **A new quest for it**, or let one go. [Quests](QUESTS.md) has the rest.

## A beauty parlour

**Make it a beauty parlour**: which hair, faces and skins it offers, for whom, for mesos or a coupon. [Player](PLAYER.md).

## Changing one of the game's

Its looks and name change, and it still says what it said. Make a dialogue, and yours takes the place of the server's script. **Unpublish** gives both back.

Be careful with NPCs who do important things: those who make you a warrior, storage keepers, whoever starts a party quest. A dialogue of yours replaces **all** of what they do.
