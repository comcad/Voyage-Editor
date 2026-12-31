# Skills

The **Skills** tab: your own for any job, and the game's to change.

## A new one

**New...**, a name, and what kind:

| Kind | What it does | Ways |
|---|---|---|
| **Close attack** | Hits with the weapon in hand | **In front of you**; **Charge**: you dash, pushing them along |
| **Shot** | Something flies out | **One target**; **Through them all**; **Bursts** on the first; **Rains down** around you |
| **Magic attack** | Damage from magic and INT | **One target**; **All around**; **A wave** |
| **Buff** | Stronger for a while, you or the party | |
| **Heal** | HP for you and the party | It can cure as well |
| **Passive** | Always on once learned | |
| **Teleport** | A way along at once | |
| **Flash jump** | A second jump in the air | |

It starts with 20 levels, an icon and usual values. The board has a box for each part, and a preview plays it on a monster as you change it.

## How it works

| | |
|---|---|
| **The motion** | What the character does: swing, stab, shoot, cast. All the game's are there |
| **Weapons** | Which it needs, or any |
| **Element** | Fire, ice, lightning, poison, holy |
| **What it does to them** | Stun, freeze, poison, slow, seal, with a chance and a time |
| **Uses up** | Stars, bullets, arrows, or only certain ones; how many; whether they are seen flying |
| **An item** | It takes one each time |
| **It can be used in the air** | For magic |
| **Needs first** | Another skill, to a level |

### Time

| | |
|---|---|
| **Stands still for (seconds)** | How long the character can't do anything else. Empty: as long as the motion |
| **Can move before the motion is over** | Walking or jumping away ends the motion early. The skill still does all it does |
| **Hits after (seconds)** | When the blow lands. Set it to where the picture strikes |
| **Can cast again after (ms)** | How soon it goes again with the key held. Shorter than the motion, the next cast cuts it off |
| **Cooldown** | On the levels: so many seconds before it can be used at all |

If an attack feels late, **Hits after** is too long. If it feels sticky, tick **Can move before the motion is over**.

## Levels

Up to 30, each with its own numbers. Fill in the first and the last and **Even it out** makes those between, or set **Each level by itself**.

| Value | |
|---|---|
| **MP it costs**, **HP it costs** | |
| **Damage (%)** | Of a normal hit, for each line |
| **Magic power** | How strong a spell is |
| **Hits on each** | How many lines each target takes |
| **Targets** | How many monsters, 15 at most |
| **Its reach** | The box it hits in, in pixels from the feet, drawn on the preview |
| **Lasts (seconds)** | The buff, or what it does to them |
| **Chance (%)** | How often that works |
| **Cooldown (seconds)** | |
| **Weapon attack**, **speed**, **critical chance** ... | What a buff or a passive gives. **Add a value...** has the rest |

The words players read are written from the values; you can write your own.

To see whether it is too strong, take one of the game's of the same job level, and work out *damage times lines times targets*. What is much more than that will be all anyone uses.

## How it looks

| | Its point |
|---|---|
| **On you, as it is cast**, and **a second layer** | At your feet. Facing left |
| **What flies** | Its middle. Flying left; it is turned the way it goes |
| **On each monster it hits** | Where the blow lands |
| **On everyone it reaches** | A buff, a heal |

Each is made as any [animation](PICTURES.md#making-it-move). From one picture: slash across, burst into a ring, spin, rain down and more, with how long, how large and how lively. In a sheet or a GIF, the frames.

**Icon**: 32 by 32. The one for the mouse and the grey one are made from it, with its corners rounded as the game's are.

**Sounds**: as it is used, and as it hits. The game's skills', or an MP3 of yours.

## Who has it

**Who has it**, **Give it to a job**: yours or the game's. In its book it takes its place after the others.

Publish the skill, and the class if that is new, and restart both. As a GM, `!maxskill` gives you all of your job.

## The game's own

Every level's numbers and words, looks, icon, sounds and time can be changed. What *sort* of skill it is stays, since that is in the game's code. **Unpublish** brings it back.

## What can't be made

Summons, mists that stay on the ground, skills that are held down, and combo counters.
