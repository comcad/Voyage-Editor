# Quests

The **Quests** tab shows a quest as a line, from the NPC that gives it to what one gets for it.

```
 given by ──► to start it ──► the quest ──► to finish it ──► handed in to ──► rewards
   NPC         level, job      its text       items, kills        NPC           EXP, items
```

## A new one

**New...**. Quests of your own have the numbers **30000 to 32767**. The game can't count higher.

1. **Given by**: an NPC. **Handed in to**: the same, or another.
2. **Lowest level**, **Highest level**, the jobs it is for.
3. **+ Add**, and wire in:

| | |
|---|---|
| **Item to bring** | How many of it. They are taken when it is handed in |
| **Monster to hunt** | How many of them, counted from when it is started |
| **Quest needed** | One that has to be done first |
| **Item given** | On starting it, or on finishing |

4. **What finishing it gives**: EXP, mesos, fame, items. **What starting it gives** the same way.
5. The words, see below.
6. **Save**, **Publish**, restart both.

## The words

| Where | What |
|---|---|
| **Name** | In the list of quests |
| **In the quest window before it is started** | Why one should |
| **While it is under way** | What to do. Name the things and places, in colour |
| **Once it is done** | What came of it |
| **Start lines** | What the NPC says when it offers it, line by line. The last one asks yes or no |
| **End lines** | When it is handed in |
| **The rest of it (yes, no, stop...)** | What is said after a yes and after a no, and when something is still missing |

`#t4000000#` writes an item's name and `#c4000000#` how many of it the player has, so a text such as *Mushroom caps: #c4000000# of 10* counts along. [All codes](JSON.md#text-codes).

## A row of quests

Give the second **Quest needed**: the first. **The quest that follows** opens the next one at once when this is finished, with no click in between.

A row that makes a player a job is a **questline**: [jobs](JOBS.md).

## What only the JSON has

The board shows what most quests need. These go in with **JSON...**, where [every field](JSON.md#quests) is explained:

| You want | Field |
|---|---|
| A reward to pick, or one by luck | `prop` of the item, in `Act` |
| An item for men or women, or for some jobs | `gender`, `job` |
| One that can be done again | `interval` in `Check`, in minutes. 1440 is a day |
| A time to finish it in | `timeLimit` in `QuestInfo`, in seconds |
| Only between two dates, or on some days | `start`, `end`, `dayOfWeek` |
| It starts from the light bulb, without an NPC | `autoStart` |
| A skill as a reward | `skill` in `Act` |
| A script | `startscript`, `endscript`, and [the script itself](https://github.com/comcad/Voyage-Server/blob/main/docs/SCRIPTS.md) |

## Trying it

As a GM: talk to the NPC. `!resetquest <number>` begins it anew, `!completequest <number>` finishes it. If the light bulb isn't over the NPC's head, you aren't one it is for: look at the level, the job and the quest before.

## Changing one of the game's

It keeps its number. Those who are at it go on with yours. Quests that have a script on the server still run it.
