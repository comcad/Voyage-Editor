# Reactors

What on a map can be hit, opened or touched: boxes, plants, levers, altars. On the **Mobs** tab, **Reactors**.

A reactor has **states**. It begins in the first; something moves it to the next; and from the last it does what it does and is gone, until it comes back.

```
 ┌─────────┐  a hit   ┌─────────┐  a hit   ┌─────────┐
 │  whole  │ ───────► │ cracked │ ───────► │ broken  │ ──► drops, a monster, a message...
 └─────────┘          └─────────┘          └─────────┘
```

## A new one

**New...**: one picture, or a copy. From a single picture you get a box that shakes when it is hit and breaks. Then put it on a [map](MAPS.md): **+ Add**, **Reactor...**, with the seconds until it **comes back**.

## The states

Each has its picture, or an animation, and one for when it is hit. **+ Add**, **A state**, and wire them. On the wire, **Moves on by**:

| | |
|---|---|
| **A hit** | From any side |
| **A hit from the left**, **from the right** | Standing on the ground, or in the air |
| **A skill** | Which |
| **Someone steps in**, **leaves** | |
| **An item is dropped on it** | Which, and how many. An altar |
| **Time** | After so long |

One state can have several ways on: a hit leads here, time there.

## What it does

**Add something it does**, as many as you like, each **after** so many ms:

| | |
|---|---|
| **Drops** | Items and mesos, each with its chance |
| **Monsters come out** | Which, and how many |
| **An NPC appears** | |
| **A message** | What it says |
| **The music changes** | |
| **A sound** | |
| **Players are sent to a map** | |

**Only for quest** gives a drop only to those who are at that quest.

It becomes a script of the server's, and works at once after publishing. For more (counting how many are broken, opening a door), write that script yourself: `customs/scripts/reactor/<number>.js`. [Scripts](https://github.com/comcad/Voyage-Server/blob/main/docs/SCRIPTS.md).

**Try it** has you hit it here. **Sounds** says what it sounds like.

## A quest's box, as an example

1. A copy of a box. Its drop: *Lost letter*, 100%, **Only for quest** 30010.
2. Three of them on a map, each back after 30 seconds.
3. Quest 30010 asks for one *Lost letter*.
