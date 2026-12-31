# How it works

## From an idea to the game

```
  you change it          Save                Publish            restart
 ───────────────►  open in the editor ──►  draft  ──►  voyage-assets/customs  ──►  players
                                           data/             ▲        │
                                                             └────────┘
                                                             Unpublish
```

| | Where it is | Who has it |
|---|---|---|
| **A draft** | `data/`, in the editor | You |
| **Published** | `voyage-assets/customs` | Players, once the client and the server have read it |

You can go on changing something that is published. Players keep the published one until you publish again.

## The original files are never changed

The assets folder is only read; with Docker the editor couldn't write to it if it wanted. Everything you publish goes into **`voyage-assets/customs`**, which is laid out in the same way. The client and the server look there first and take the game's own file when there is none.

So:

- **Changing one of the game's own things** puts your version in front of it, under the same number. **Unpublish** takes it away, and the original is back.
- **Making something new** adds a file that only `customs` has.
- Delete the whole `customs` folder, and you have the plain game.

This goes for everything: maps, items, equips, monsters, NPCs, quests, skills, jobs, pets, hair, faces, the UI, the login, the Cash Shop, languages.

## When players have it

| What | When |
|---|---|
| Most things | After a restart of **Voyage-Server** and **Voyage-Client**. The editor reminds you |
| A UI look, a login screen | After a restart of Voyage-Client, when they load the page again |
| Prices and tabs of the Cash Shop | The next time they open the shop. New items of yours need the server's restart |
| A language | The next time they open the game |
| What a beauty parlour offers | At once |
| An NPC's, quest's or reactor's script | At once |

With Docker, `docker compose restart` in each of the two folders.

## Going back

| You want back | Do this |
|---|---|
| Your last step | Ctrl + Z |
| What is published, instead of my draft | **More**, **Throw my draft away** |
| The game's own | **Unpublish**, or **Delete** |
| What an AI app changed | The **AI** tab: **Undo** beside each change |
| Everything as it was last week | A copy of `data/`, see below |

## Your work is in `data/`

```
data/
├── maps/  npcs/  items/  equips/  mobs/  quests/  skills/  ui/ ...   # drafts, one file each
├── published/     # what is published, the same way
├── pictures/      # your pictures, in their folders
├── music/         # your music
├── packs/         # what you imported in packs
└── customs-written.json   # which files in customs are the editor's
```

`customs` is written from it at every publish and every start. So:

- **Back up `data/`.** With it you can make `customs` again; from `customs` alone you can't get your drafts and pictures back.
- **Don't change a published file in `customs` by hand.** It would be written over. Use **JSON...** in the editor.
- A file you put into `customs` yourself stays: the editor only takes out what it wrote.

```sh
tar czf editor-$(date +%F).tar.gz data
```

## One at a time

Several people can use the editor, but what is saved last counts. Don't have two of you work on the same map.

## What the editor can't make

- Rules the game doesn't have: party quests, events, bosses with phases of their own. Those are [scripts and code of the server](https://github.com/comcad/Voyage-Server/blob/main/docs/EVENTS.md).
- Summons, mists, skills held down, combo counters.
- Rates, drops for all monsters at once, commands: [the server](https://github.com/comcad/Voyage-Server/blob/main/docs/MAKING-THINGS.md).
