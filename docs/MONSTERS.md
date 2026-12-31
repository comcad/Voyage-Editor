# Monsters

The **Mobs** tab has three lists: **Monsters**, **Skills** (what they can do) and [**Reactors**](REACTORS.md).

## A new one

**New...**: a copy of one that fights the way you want, or from a picture. Numbers are 100000 to 9999999; take yours from **9800000** on, where there is room. Copies are the best start: how high the values should be for a level is right already.

Then put it on a [map](MAPS.md), or call it as a GM: `!spawn <number>`.

## Its values

| Value | |
|---|---|
| **Level** | How hard it is to hit, and how much EXP it gives to whom |
| **Max HP**, **Max MP** | |
| **EXP it gives** | Before the server's rate |
| **Weapon attack**, **Magic attack** | |
| **Weapon defense**, **Magic defense** | |
| **Accuracy**, **Avoidability** | |
| **Speed** | -100 stands still, 0 is usual |
| **Damage that knocks it back** | A lower number is easier to push |
| **Hurts on touch** | |
| **Attacks first** | It comes for you before you hit it |
| **A boss** | It has an HP bar at the top, and stuns and slows don't work |
| **Undead** | Heal hurts it |
| **Elements** | Weak to, strong against, or untouched by fire, ice, lightning, poison, holy |
| **Drops are for everyone** | |
| **HP it gets back** | |

What is right for a level? Open one of the game's of that level, and look.

## How it looks

| Pose | |
|---|---|
| `stand`, `move` | Every one that walks has these |
| `fly` | In place of both, for one that flies |
| `jump` | With it, it jumps |
| `hit1` | It is hurt |
| `die1` | It dies. The last frame fades |
| `attack1`, `attack2`... | Its attacks |
| `skill1`... | It uses a [skill](#what-monsters-can-do) |

[Pictures](PICTURES.md). The point of each frame is on the ground, between its feet.

### An attack

The easiest way to one is a copy of a monster that attacks as you want. Its pictures are changed on the board, and **Its blow also gives** has an attack give a curse (poison, stun, darkness...).

How an attack works is in its `info`, with **JSON...**: its reach (`range`: a box from `lt` to `rb`), when it lands (`attackAfter`, in ms), how strong it is, what flies and what shows on the player. [All of it](JSON.md#monsters).

## Drops

**Drops**, **Give it drops of its own**. Each has:

| | |
|---|---|
| **An item**, or **mesos** | Mesos from so many to so many |
| **Chance** | In percent, before the server's rate. Equips have 0.01 to 0.1, usual items 40 to 60 |
| **How many** | At least, at most |
| **Only for quest** | It drops only for those who are at that quest |

Published, these are **all** it drops. For the game's own, the box shows what it drops now, with a button to begin from that.

Something that all monsters should drop is a [global drop](https://github.com/comcad/Voyage-Server/blob/main/docs/DROPS-SHOPS-RATES.md) on the server.

## Sounds

When it is hit, dies, appears and attacks. [Sounds](PICTURES.md#sounds).

## What monsters can do

**Skills**, on the same tab. The game's, or your own.

| It can | |
|---|---|
| **Curse players** | Seal, darkness, weakness, stun, poison, slow, seduce, reversed keys, undead, no potions, no motions, fear |
| **Dispel**, **banish** | Take buffs away; send players off |
| **Make itself stronger**, or all around | Attack, magic, defense, speed |
| **Protect itself** | Weapons do nothing; magic does nothing; damage comes back |
| **Heal** | Itself and those around |
| **Call monsters** | Which ones, how many at once and altogether |
| **Poison cloud** | A place that hurts |

For each: how strong, how long, how often (**Again after**), how far, for how many players, and from how little HP of its own. Its animations are made as for [skills](SKILLS.md), and the preview has a monster using it.

Give it to a monster on the skill's page, or on the monster's own board. A monster needs a pose `skill1` to use one.

## A boss, in short

1. A copy of a boss of the level you want.
2. **A boss**, HP, and drops for everyone.
3. Two or three attacks: one close, one far.
4. Skills by HP: at half it calls others, at a fifth it guards itself.
5. A map of its own, with one place for it and a **Respawn time** of hours.

A fight with phases, several bodies or a door that closes behind you is an [event](https://github.com/comcad/Voyage-Server/blob/main/docs/EVENTS.md) on the server.
