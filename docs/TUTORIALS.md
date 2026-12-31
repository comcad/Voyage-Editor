# Tutorials

Four things from start to finish. Each takes a quarter of an hour or so. They assume that the [editor, server and client](GETTING-STARTED.md) run, and that you have a character that is a [GM](https://github.com/comcad/Voyage-Server/blob/main/docs/COMMANDS.md).

1. [A sword](#1-a-sword)
2. [An NPC with a quest](#2-an-npc-with-a-quest)
3. [An island with a monster](#3-an-island-with-a-monster)
4. [A class with a skill](#4-a-class-with-a-skill)

## 1. A sword

**You learn:** equips, pictures, publishing, and going back.

1. **Items**, **Equips**, **New...**, **a copy of**: search *Sword*, and take the plain one.
2. Name it *Ember*. The number is filled in.
3. On the board, click **Settings**: **Weapon attack** 40, **Level needed** 20, **Attack speed** 5, **Upgrade slots** 7.
4. Click a pose. **Draw on it**: paint the blade red. In the window, say that it is for all of them.
5. Do the **Icon** as well, or players see the old one in their bag.
6. **Animate**, and play the swings. Does it lie in the hand? If not, drag it.
7. **Save**, **Publish**. Restart the server and the client.
8. In the game: `!item <its number>`. Put it on and hit something.

**Try next:** let a monster drop it. **Mobs**, *Fire Boar*, **Drops**, **Give it drops of its own**, *Start from what it drops now*, then add Ember with 0.05%.

## 2. An NPC with a quest

**You learn:** NPCs, the dialogue board, quests, and how a map ties it together.

**The NPC**

1. **NPCs**, **New...**, a copy of someone, or a picture of your own. Name: *Mira*. Line under it: *Baker*.
2. **Dialogue**, **Start it with a line**: *Fresh bread! Well, there would be, if I had any mushrooms.*
3. **Save**.

**The quest**

4. On Mira's board: **Quests**, **A new quest for it...** It is numbered 30000 or more.
5. Name: *Mushroom bread*. **Lowest level**: 10.
6. Start lines: *I need #b10 #t4000001##k for my bread. Will you get them?* The last line is the one with yes and no.
7. **+ Add**, **Item to bring**: Orange Mushroom Cap (4000001), 10.
8. **End lines**: *Wonderful! Here, take a loaf.*
9. **What finishing it gives**: 500 EXP, 1,000 mesos, and five of any bread.
10. While it is under way: *Mira wants mushroom caps: #c4000001# of 10.*
11. **Save**.

**Into the world**

12. **Maps**, *Henesys*. **+ Add**, **NPC...**, *Mira*, and click where she should stand.
13. **Publish** the map, Mira and the quest. Restart both.
14. In the game, go to Henesys with a character of level 10 or more. A light bulb is over her head.

**Didn't work?** No bulb: the level, or the quest isn't published. She isn't there: the map isn't, or the server wasn't restarted.

**Try next:** a second quest that needs the first, and a shop that sells the bread, opened by a choice in her dialogue.

## 3. An island with a monster

**You learn:** ground, tiles, portals, life.

1. **Maps**, **New...**, **Start empty**, 1600 wide and 800 high. Number 990000001 or the next free one. Name: *Crab Rock*.
2. **Background...**: a sky, then a sea. Choose ones that repeat across.
3. **Tile...**: a set with grass. Lay a row across the lower third; they snap together. Put one with an edge at each end.
4. **Ground (footholds)**: click along the top of the tiles from left to right, and **Enter**. *This* is what one stands on.
5. A smaller piece higher up, in the same way, and a **Rope** between the two.
6. **Place to arrive (sp)** near the left, a little above the ground.
7. **Monster...**: *Lorang*, five times, on both levels. Set how far each walks so that none goes over the edge.
8. **Portal** at the left end. Kind **2**. **Leads to map**: 104000000 (Lith Harbor), **Leads to portal**: one of those there.
9. **Settings**: **Music**, **Return map** 104000000.
10. **Check the map**, and put right what it says. **Try it**: walk everywhere, climb, fight.
11. **Publish**.
12. Now the way in. Open Lith Harbor, add a **Portal**, kind 2, leading to 990000001 and the name of your portal there. Publish that as well.
13. Restart both, and walk in.

**Try next:** [a dot on the world map](WORLD-MAP.md), and a [box that drops things](REACTORS.md).

## 4. A class with a skill

**You learn:** jobs, skills, questlines.

**The skill**

1. **Skills**, **New...**, *Ember Slash*, **Close attack**, **In front of you**.
2. **Levels**: 20 of them. At the first: damage 130%, 1 hit, 3 targets, 8 MP. At the last: 220%, 2 hits, 6 targets, 20 MP. **Even it out**.
3. **How it works**: element **fire**, the motion **Brandish**.
4. **On you, as it is cast**, **Make an animation...**: one picture of a flame, **Slash across**. Do the same for **On each monster it hits**, with **Burst into a ring**.
5. Look at the preview. If the hit comes before the picture reaches them, set **Hits after** a little higher.
6. **Save**.

**The class**

7. **Jobs**, **New...**, *Emberblade*, it fights as a **warrior**.
8. On the first job: its name, level 10. **Skills**, **Add a skill...**, *Ember Slash*.
9. **Questline**, **Add a quest...**: *The first ember*, given by an NPC of yours. **Open** it: what must they bring?
10. Publish the skill, the quest and the class. Restart both.
11. In the game: `!job <the number of the job>`, or do the quest with a Beginner of level 10. `!maxskill` for the points.

**Try next:** a second job at level 30, and a [look for the Skills window](UI.md) in its colours.
