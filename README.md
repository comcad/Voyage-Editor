<div align="center">

<img src="https://github.com/user-attachments/assets/f3327f7f-5a19-403d-b881-d540287cdf14" width="120" height="120" alt="Voyage Editor logo" />

# Voyage Editor: Version 83 Editor

**An open-source version 83 game editor that runs in your browser.**
Pure JavaScript · Part of Voyage, with Voyage-Client and Voyage-Server

<br />

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2018-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white)
[![Voyage-Client](https://img.shields.io/badge/Client-Voyage--Client-blue?style=flat-square)](https://github.com/comcad/Voyage-Client)
[![Stars](https://img.shields.io/github/stars/comcad/Voyage-Editor?style=flat-square&logo=github)](https://github.com/comcad/Voyage-Editor/stargazers)
[![Forks](https://img.shields.io/github/forks/comcad/Voyage-Editor?style=flat-square&logo=github)](https://github.com/comcad/Voyage-Editor/forks)
[![Last commit](https://img.shields.io/github/last-commit/comcad/Voyage-Editor?style=flat-square)](https://github.com/comcad/Voyage-Editor/commits/main)

</div>

<br />

**Voyage Editor** is an open-source **version 83 game editor**: maps, items and equips, NPCs, monsters, quests, classes and skills, pets, mounts, hair and faces, the Cash Shop, the game's UI and its login screens. It opens in a web browser, draws maps with [Voyage-Client](https://github.com/comcad/Voyage-Client)'s own renderer, and publishes what you make into the shared assets folder's `customs` folder, where Voyage-Client and [Voyage-Server](https://github.com/comcad/Voyage-Server) read it. It works like a patch system: the assets stay as the extractor made them, and `customs` holds the files that stand in for theirs.

The repository contains the editor page, the small Node.js server that serves it and writes the `customs` folder, and a Dockerfile for running it.


## 🧭 The Voyage Projects

Voyage is made up of five projects that work together, all reading one assets folder made from your own game files:

| Project | What it does |
|---|---|
| [Voyage-Client](https://github.com/comcad/Voyage-Client) | The web client: serves the game to browsers and relays them to the game server |
| [Voyage-Server](https://github.com/comcad/Voyage-Server) | The game server: reads the same assets, with an admin page |
| **Voyage-Editor** (this one) | The editor for maps, items, NPCs, monsters, quests, classes, skills, looks, the UI and the Cash Shop: publishes what you make into the assets' `customs` folder |
| [Voyage-Wz-Extractor](https://github.com/comcad/Voyage-Wz-Extractor) | Turns your own `.wz` files into the assets folder the others read |
| [Voyage-Bots](https://github.com/comcad/Voyage-Bots) | Bots that play on the server like real players, run from a page of their own |

```
voyage-assets/                 # made by the extractor from your own .wz files
├── Map/ Npc/ String/ ...
└── customs/                   # what Voyage-Editor publishes: files that stand in for the assets' own
Voyage-Client/
Voyage-Server/
Voyage-Editor/
Voyage-Bots/
# each pointed at ../voyage-assets
```

## ✨ Features

| | Area | What's included |
|---|---|---|
| 🗺️ | **Maps** | Open any of the game's maps and see it as players do: backgrounds, tiles, objects, NPCs, monsters and portals, drawn by the game's own renderer. A map opens to be edited; **Try it** runs the game on it as it is being made: walk, fight, sit, break boxes and take portals to other maps (scripts, shops and what NPCs say are the server's, so not there). **Edit** opens what you see, at the same place, and **+ Add** puts things on it **World map** puts dots on the world map for maps of yours, moves the game's own, and makes whole new pages of it. |
| 🧱 | **Map making** | Start a map of your own, empty or as a copy of another; its name and street name, and every setting of its `info` |
| 👾 | **Life** | Add, move and remove NPCs and monsters, picked by name or number |
| 🚪 | **Portals** | Add and move portals and wire them to another map's portal, with every portal type explained |
| 🪜 | **Ground** | Footholds drawn along the ground, ropes and ladders, seats and reactors |
| 🎨 | **Scenery** | Tiles, objects and backgrounds by set, on any of the eight layers, with snapping and animation if you want them. Your own pictures work as any of the three: as tiles, their edges catch on the tiles beside them (hold Shift to place one freely). A layer's tiles all come from one set, so yours go on a layer of their own; the editor finds one |
| 🎵 | **Music** | A map's music: any of the game's tracks or one of your own, with a preview; **Import MP3...** brings a track in and sets it |
| ✅ | **Checks** | Before publishing, a list of what would go wrong on the map (no ground, no place to arrive, something standing on nothing) |
| ↩️ | **Undo** | Undo and redo every change, and drafts that only the editor sees until you publish |
| 📦 | **Zips** | **Export zip** saves anything here (a map, item, equip, pet, NPC, monster or quest) with everything of yours it needs; the **Import/Export** tab brings one in, asking about anything that is missing, and makes **packs**: any mix of your things as one file. See [Zips](#-zips) |
| 🗡️ | **Items & equips** | A board of nodes: the item, its stats, its icon, what using it does; an equip's worn look as one node for each pose, with each frame's parts (picture, point, layer, the points it is joined by) and a character wearing it, animating |
| 🐾 | **Pets** | On the Items tab. The game's pets changed, or pets of your own, from one still picture or from a copy: it is made to move, obeys commands, talks, eats, wears clothes, hatches or evolves, and can be tried beside a character. **Pet equips** makes what they wear, from one picture for many pets. See [Pets](#-pets) |
| 💇 | **Player** | Hair, faces with their expressions and skin colours of your own, on a character to try them on; given by the game's beauty parlours or your own NPCs, or by coupons in the Cash Shop; and hit numbers. See [Player](#-player) |
| 🧑 | **NPCs** | Its looks as a board (poses and their frames) beside a **preview** of it playing each pose, its **quests** (the ones it gives and takes back: open one, let it go, attach another or make a new one for it), and its **dialogue** as a board of lines, yes/no questions, choices, checks and actions, published as its script for Voyage-Server |
| 🎬 | **Animate** | An equip worn by a character, or an NPC or a monster, large, in any pose and frame, playing or still: click a part and drag it into place, size it (that picture or all of it, by percent or by its height in pixels), turn it about the point it is held by, flip it, paint its pixels or put it in another layer, and see it on the character as you go. **Save** makes what you changed pictures of yours; the game's own pictures are left as they are |
| 🖌️ | **Draw** | A drawing board right in the editor, for a picture that is there or a new one: **Draw...** beside a picture, **Draw one...** in every window of pictures. Pencil, eraser, fill, line, box, circle, text (typed right onto the picture: font, height, bold, soft or sharp, with an outline; drag it to its place), darker and lighter, select and move, copy and paste (a picture from another program too), flip, mirror, brush sizes, layers, undo and redo; the picture's own colours, shades of any colour and the game's own hair, skin and eye shades. Mouse, pen or finger |
| 👾 | **Mobs** | A monster's stats (with plain names), its poses and their frames, a preview and Animate, and its **drops**: items and mesos, each with its chance, published into the `customs` folder where Voyage-Server reads them in place of its database's. Make one from a copy or from a picture |
| 💀 | **What monsters can do** | On the Mobs tab, under **Skills**: a curse, a heal, a guard, a call for others, a cloud that hurts. The game's changed, or your own: how strong, how often, how far, from how little HP, whom it calls, several at once, and its animations, with a preview of a monster using it (saved as a GIF). Give it to a monster there or on the monster's own board, or have an attack give a curse with its blow |
| 📦 | **Reactors** | On the Mobs tab: the boxes, plants, levers and altars of a map, the game's changed or your own from one picture or a copy. Its states on a board, each wired to the next by what moves it on (a hit, a step, a skill, an item dropped on it, time), and **what it does** when it breaks without writing code: drops, monsters, an NPC, a message, music, a sound, a trip to another map. **Try it** has you hit it before it is in the game |
| 🔊 | **Sounds** | What a monster sounds like when it is hit, dies, appears and attacks, and what hitting a reactor does: listen to each, bring in an MP3, take another monster's, or silence it |
| 📜 | **Quests** | A quest as a flow, from the NPC that gives it to what finishing it gives, with the items to bring, monsters to hunt, quests needed and items given wired in; levels, EXP, mesos and fame in boxes of their own |
| 🥷 | **Jobs** | Classes of your own that start as a Beginner: up to four jobs (and more branches), each with its name, its level, its skills and the **questline** that makes you one, all on one board. The class's quests are made and changed right there. The game's own jobs can be changed too: their name, icon and skills, and a questline of yours to become one |
| ✨ | **Skills** | Skills of your own for any job, yours or the game's: attacks, shots, magic, buffs, heals, passives, teleports and flash jumps, with levels, an icon, sounds, a live preview, and **animations** made from one picture that moves, a few pictures, a sheet of frames or a GIF. The game's own skills can be changed too: every level's numbers and words, looks, icon and sounds. For either kind you say how long the character stands still and whether it can move before the motion is over |
| 🪟 | **UI** | The game's whole UI to look through, on a computer and on a phone, and looks of your own for it: click any piece of over 100 windows, as the game draws them, and give it a picture of your own, paint it, recolour it, move it, resize it or hide it, text included. Put pictures and words of your own on a window, make it larger, and give the bar a version for each screen size. Recolour a window or everything at once with sliders or a ready-made colour (with the text turned light on a dark one), set the colours of text, try the buttons, and take the pictures out to a paint program and back. See [UI looks](#-ui-looks) |
| 🚪 | **Login Screens** | Login screens of your own, from the title to making a character: your background, pictures, animations and words on each screen, every sign, button and text moved, hidden or changed, a larger or wider screen, and its music. See [Login screens](#-login-screens) |
| 🛒 | **Cash Shop** | What it sells, as players see it: tabs, order, prices, days, stickers and packages, with your own published items in it. Players have it the next time they open the shop, without a restart. See [Cash Shop](#-cash-shop) |
| 🌐 | **Locale** | The game in other languages, and what it says in its own: every name, quest, NPC line, server message and window, side by side with the translation. Players pick theirs in System Options |
| 🤖 | **AI apps** | Connect your own AI app and say what you want in plain words: an NPC with a look and a questline, new items and gear, a monster, a map, a class, another look for the UI. It can do everything the editor can, sees pictures of what it makes, and each change it makes can be undone. See [AI Apps](#-ai-apps) |
| 📤 | **Unpublish** | Takes anything back out of `customs`: players get the game's own again |
| 📍 | **Which files it is** | The bar along the bottom of the page shows the file of what is open: the game's own, and the one publishing writes. Click a path to copy it; **All files...** lists the rest, such as where its name, drops, shop or script is |
| 📝 | **JSON by hand** | **JSON...** opens anything here (a map, item, equip, pet, NPC, monster or quest) as JSON to change by hand, with search, folding and what is wrong shown by its line; **Apply** puts it in the editor, and Save and Publish keep it. [The guide](docs/JSON.md) explains every field |
| 🖼️ | **Pictures** | **Pictures...** on each tab but Quests: pictures of your own for what is made there, one by one or a whole folder at a time, sorted into folders (a sword's frames together, say): drag pictures onto a folder, from the window or from your computer. The button is beside **Export zip**, or beside **New...** while nothing is open. The ones for maps are under **Your pictures...** when adding an object, a tile or a background. **Music...** beside it on the Maps tab does the same for MP3s |

## 🧩 How It Works in a Browser

```
┌──────────────────┐     HTTP      ┌──────────────────┐   reads    ┌─────────────────────────┐
│     Browser      │ ◄───────────► │    server.js     │ ─────────► │     voyage-assets/      │
│   (Editor.js)    │               │ Express + store  │   writes   │ └── customs/            │
└──────────────────┘               └────────┬─────────┘ ─────────► └────────────▲────────────┘
                                            │                                   │ read
                                   ┌────────┴─────────┐              ┌──────────┴──────────┐
                                   │      data/       │              │    Voyage-Client    │
                                   │ drafts, pictures │              │    Voyage-Server    │
                                   └──────────────────┘              └─────────────────────┘
```

The browser draws maps with the client's renderer from the assets `server.js` serves (the `customs` folder's files first). Your drafts and what you published are kept in `data/`; publishing writes the files players and the game server need into `customs`, where Voyage-Client and Voyage-Server read them.

## 📋 Requirements

- A folder of version 83 `*.wz` files (your own), extracted with the [Voyage-Wz-Extractor](https://github.com/comcad/Voyage-Wz-Extractor)
- [Voyage-Client](https://github.com/comcad/Voyage-Client) and [Voyage-Server](https://github.com/comcad/Voyage-Server) pointed at the same assets folder, to play what you make
- **Either** Node.js ≥ 18 **or** Docker

## 🚀 Quick Start: Run the Editor

### 1. Clone the repo

```sh
git clone https://github.com/comcad/Voyage-Editor.git
cd Voyage-Editor
```

### 2. Extract assets

The WZ extractor lives in its own repo: **[Voyage-Wz-Extractor](https://github.com/comcad/Voyage-Wz-Extractor)** (pure Node, zero dependencies).

> [!NOTE]
> Use your own version 83 `.wz` files.

```sh
cd ..                                # beside Voyage-Editor, not inside it
git clone https://github.com/comcad/Voyage-Wz-Extractor
cd Voyage-Wz-Extractor
node wz-extract.mjs <path-to-wz-folder> ../voyage-assets
cd ../Voyage-Editor
```

The assets folder is shared: Voyage-Editor, Voyage-Client and Voyage-Server all point at the same one (here `voyage-assets`, beside the repos; `Editor.AssetsDir` in `conf/editor.conf`). If you already run the client, use its assets folder.

### 3. Run it

<details>
<summary><b>🐳 Option A: Docker</b></summary>

<br />

Builds the image (installs dependencies and bundles the editor page), then runs it with the assets folder mounted in, on port 3011. (For another port, change it both in `docker-compose.yml` and in `Editor.Port`.)

```sh
cd Voyage-Editor
mkdir -p ../voyage-assets/customs   # where publishing writes; the rest of the assets is mounted read-only
docker compose up --build -d
# → http://<your-host-ip>:3011
```

Manage it with `docker compose logs -f`, `docker compose restart` and `docker compose down`. Settings live in `conf/editor.conf` and your work in `data/`, both mounted into the container; the assets folder is `../voyage-assets` unless `VOYAGE_ASSETS` says otherwise (a `.env` file beside `docker-compose.yml` will do).

</details>

<details>
<summary><b>🟢 Option B: Node directly</b></summary>

<br />

```sh
cd Voyage-Editor
npm install
node server.js
# → http://localhost:3011
```

The server bundles the editor page (`src/editor/main.js` → `public/Editor.js`) on start via `build.mjs`. Run `node build.mjs` to rebuild it on its own.

</details>

### 4. Edit

Open `http://<host>:3011` and sign in with `Editor.Password` (without one, the editor answers only the machine it runs on). Open a map by its name or number, change it, **Save** a draft, and **Publish** when it is ready. 🛠️

**Change number...** beside a map's number gives it another one: what is published of it moves too, and the portals, dialogues, quests and items of yours that lead to it follow. Scripts you wrote by hand are left as they are; the editor lists those that say the old number.

## 📚 Documentation

The guides are in [`docs/`](docs/README.md):

| | |
|---|---|
| **Start here** | [Getting started](docs/GETTING-STARTED.md) · [How it works](docs/HOW-IT-WORKS.md) · [Tutorials](docs/TUTORIALS.md) · [Pictures, sounds and music](docs/PICTURES.md) |
| **The world** | [Maps](docs/MAPS.md) · [The world map](docs/WORLD-MAP.md) · [NPCs](docs/NPCS.md) · [Quests](docs/QUESTS.md) · [Monsters](docs/MONSTERS.md) · [Reactors](docs/REACTORS.md) |
| **Things** | [Items and equips](docs/ITEMS.md) · [Pets](docs/PETS.md) · [Chairs, effects and mounts](docs/CHAIRS-EFFECTS-MOUNTS.md) · [Throwables](docs/THROWABLES.md) · [The Cash Shop](docs/CASH-SHOP.md) |
| **Players** | [Jobs](docs/JOBS.md) · [Skills](docs/SKILLS.md) · [Hair, faces, hit numbers](docs/PLAYER.md) |
| **The screen** | [The UI](docs/UI.md) · [Login screens](docs/LOGIN-SCREENS.md) · [Languages](docs/LOCALE.md) |
| **Sharing and AI** | [Zips and packs](docs/IMPORT-EXPORT.md) · [AI apps](docs/AI.md) |
| **To look up** | [Numbers](docs/NUMBERS.md) · [The JSON](docs/JSON.md) · [When something goes wrong](docs/TROUBLESHOOTING.md) |

## ⚙️ Settings

`conf/editor.conf` (TOML) holds every setting. The editor creates it from the tracked `conf/editor.conf.dist` on first start; that template documents each key and its default. `editor.conf` is gitignored, so your settings stay local.

Other `conf/*.conf` files are read too (each key in only one file), and `node server.js --conf <dir>` reads another folder. **Restart the editor after a change.**

| Key | Default | Meaning |
|---|---|---|
| `Editor.Host` | `"0.0.0.0"` | Address the editor listens on |
| `Editor.Port` | `3011` | Port the editor listens on |
| `Editor.Password` | `""` | The password to sign in with; without one the editor answers only the machine it runs on |
| `Editor.AssetsDir` | `"../voyage-assets"` | The assets folder, shared with Voyage-Client and Voyage-Server, relative to `server.js`; publishing writes its `customs` folder. In Docker everything else in it is mounted read-only, so the original assets can't be changed from the editor |
| `Editor.DataDir` | `"data"` | Where your drafts, what you published, your pictures and your music are kept, relative to `server.js` |
| `Editor.GameUrl` | `""` | Where players open the game, as your browser reaches it (`"http://192.168.1.10:3000"`): **Try it** on the UI, Login Screens and Maps tabs runs the game from there. Left empty, port 3000 of the machine the editor is opened at. An editor behind HTTPS needs an https address here |
| `Editor.ClientUrl` | `""` | Where Voyage-Client answers (`"http://192.168.1.10:3000"`), only for the AI tools' `check_live`, which tells whether players get what you published |
| `Editor.ServerUrl` | `""` | Where Voyage-Server's admin port answers (`"http://192.168.1.10:8585"`), for what the game has of its own that isn't in the assets: monsters' drops, NPCs' shops, scripts. Left empty, port 8585 of this machine, or of the one running Docker, is tried. No password is needed: the two share the `customs` folder, where the editor leaves its key (`server/editor-key`) |

## 📦 Zips

**Export zip** saves what is open with everything of yours it needs: a map with its NPCs, monsters, pictures and music, a class with its quests and skills. On the **Import/Export** tab, **Make a pack** saves any mix of things as one zip, and **Import** shows what is in a zip before anything is brought in, asks what to do about numbers that are taken, and brings it in as drafts.

[Zips and packs](docs/IMPORT-EXPORT.md) has the rest.

> [!IMPORTANT]
> **A script in a zip runs on your game server and can do anything it can.** Only import scripts from someone you trust. The Import/Export tab lists each one, with **View** to read it.

## 🪟 UI Looks

A **look** is what you change of the game's UI: over 100 windows, the bar for each screen size, and the phone's. **Try it** runs the game's own interface; **Edit** takes the window apart, to move, resize, repaint, reword, add to and delete from. One look is in the game at a time, and **Unpublish** gives players the game's own UI again.

[The UI](docs/UI.md) has the rest.

## 🚪 Login Screens

The same for what players see before the game: the title, worlds, characters, and every step of making one, with your background, pictures, animations, words and music, up to 3840 by 2160.

[Login screens](docs/LOGIN-SCREENS.md) has the rest.

## 🐾 Pets

On the **Items** tab: the game's pets changed, or your own from one picture, which is made to walk, jump and hang on a back. They obey, talk, eat, evolve and wear clothes.

[Pets and what they wear](docs/PETS.md) has the rest.

## 💇 Player

Hair, faces, skin colours, expressions and hit numbers, yours or the game's changed, on a character to try them on, and who gives them to players: beauty parlours, coupons, the Cash Shop.

[Player](docs/PLAYER.md) has the rest.

## 🛒 Cash Shop

The shop by its own tabs, in the order players see it: what is on sale, for how much, for how long, in which order, with packages and with what you made yourself.

[The Cash Shop](docs/CASH-SHOP.md) has the rest.

## 🤖 AI Apps

The editor is an MCP server, so an AI app that supports MCP can make things in it for you:

1. On the **AI** tab, give your app a name and click **Make a key**.
2. Copy what is shown into your app: a text to paste into its chat, a settings file, an address, or a small program to start.
3. Ask for something: *"Make an NPC called Mira, a red-haired witch who lives in Ellinia, with three quests about a missing cat."*

What it makes is saved as drafts on the other tabs. Each key says whether its app may publish and whether it may write server scripts. Everything it changed is listed on the AI tab, with an **Undo** for each. [docs/AI.md](docs/AI.md) has the rest.

## 🗂️ Customs

Publishing writes the assets folder's `customs` folder, laid out like the assets folder itself:

```
voyage-assets/
└── customs/
    ├── Map/Map/Map1/100000000.img.json      # your Henesys, in place of the assets' own
    ├── Map/Map/Map9/990000001.img.json      # a map of your own: only customs has it
    ├── Item/Consume/0200.img.json           # the potions' file, with yours in it
    ├── String/Map.img.json                  # the names, with yours in them
    ├── Npc/_custom/npcs/guide.png           # a picture of your own
    └── Sound/BgmCustom.img/Theme.mp3        # music of your own: a map plays it as BgmCustom/Theme
```

- A map, an NPC or an equip is written as its whole file.
- An item or a quest is put into the file the assets keep it in with its neighbours, and its name into the String file it belongs to.
- A class is written to `Etc/CustomJobs.img`, with a skill book for each of its jobs (`Skill/<job>.img`). A skill joins the book of each job it is given to; the game's own skills in it stay as they are.
- A changed skill or job of the game's goes into a copy of its job's skill book in `customs`. Unpublish it and the game's own is back.
- A UI look is put into copies of the UI files it changes (`UI/UIWindow.img`...), with its pictures in `UI/_custom/ui/`, and its text colours, what it moved and added in windows, and the phone's UI in `UI/CustomUI.img`.
- A login screen is the same: copies of `UI/Login.img`, `Map/Back/login.img` and `Map/Obj/login.img` where it changed them, and all the rest in `UI/CustomLogin.img`.
- The Cash Shop is one file, `Etc/CustomCashShop.img`, with only what differs from the game's own.
- Music you bring in is written at once as the music set `BgmCustom` (`Sound/BgmCustom.img`), so a map plays a track of yours as `BgmCustom/<name>`, the way it plays the game's `Bgm00/GoPicnic`. Players hear it once a map that plays it is published.
- A published NPC's dialogue is written as its script, `scripts/npc/<number>.js`, which Voyage-Server runs in place of a script of its own for that NPC.
- Published reactors' drops are written to `server/reactor-drops.json`, and the rest of what they do to `scripts/reactor/<number>.js`; a script you wrote there by hand stays. Sounds go into `Sound/Mob.img` and `Sound/Reactor.img`, whole, with yours in them.
- Published monsters' drops are written to `server/mob-drops.json`; Voyage-Server gives each monster listed there those drops in place of its database's (Voyage-Client never hands that folder out). What the game server has for one of the game's own monsters or NPCs shows on its **Drops** or **Shop** box, with a button to start from it.
- Every file is written whole, with everything published in it. **Unpublish** takes yours out again, and players get the assets' own.

**The game's own, changed.** Open anything of the game's, change it and publish it: it keeps its number, and your version is used in place of the original by players and the game server alike. That goes for maps, NPCs, monsters and their skills, items, equips, pets, mounts, chairs, quests, reactors, jobs and skills, hair, faces, skin colours, the pages of the world map and the shop's entries. The original file isn't touched, and is what players get again after **Unpublish**.

After **Publish** or **Unpublish**, restart Voyage-Server and Voyage-Client for the change to take effect: they read the `customs` folder as they start, and the editor reminds you each time.

> [!IMPORTANT]
> Don't change a published file in `customs` by hand: the editor writes those again from its own records (`data/`) at every publish and every time it starts, so the change is lost. Open the thing in the editor and use **JSON...** instead: what you change there is part of the record, so it stays. [docs/JSON.md](docs/JSON.md) explains the JSON.

The editor only ever takes out files it wrote itself (`data/customs-written.json` lists them). A file you put in `customs` by hand stays, and the editor builds on it: a String file of yours gets the names put into it. The assets folder itself is never written to.

**Brought in all at once.** What comes from another game's files in one go is kept in the editor, in `data/packs/`: `<name>.json` says what came, `files/` has it, laid out as the assets are. Players and the game server have none of it until you publish it. The lists show it under **Imported**, and each thing opens, changes, sells and goes in a zip like one of yours: **Publish** puts it in `customs` as it came or as you changed it, with its pictures, **Unpublish** takes it out again, and **More**, **Put it back as imported** throws your changes away. Hair and faces open under their own number, with every colour that came.

**Imported things as packs.** **Import/Export**, **Make a pack**, **What you imported, as packs** makes a file for each sort (hats, clothes, weapons, hair, faces, chairs...) of everything under **Imported**, as it came. They are kept in `data/packs/made/`. Drop one or several of them on **Import**, here or in another editor, and what is in them is under **Imported** there; nothing goes in the game until it is published. What is there already is left alone, and so is a number that something else has.

> [!CAUTION]
> The sign-in is a password over plain HTTP. Keep the port off the internet (or behind HTTPS), and without a password reach it through an SSH tunnel: `ssh -L 3011:127.0.0.1:3011 you@server`, then open `http://localhost:3011`.

## 📁 Project Layout

<details>
<summary><b>Click to expand the directory tree</b></summary>

```
Voyage-Editor/
├── data/                 # your drafts, what you published, your pictures and your music: gitignored
├── public/
│   ├── index.html
│   ├── editor.css
│   ├── ui-screens.json   # where the game draws each piece of its windows, for the UI tab
│   ├── ui-mobile.json    # the phone's screens, for the UI tab
│   ├── AiWorker.mjs      # built: the tools AI apps use. Gitignored too
│   ├── LookWorker.js     # built: recolours many pictures at once. Gitignored, as Editor.js is
│   └── Editor.js         # built editor bundle: gitignored, generated at build/boot
├── src/
│   ├── editor/
│   │   ├── main.js       # entry point: sign-in and the tabs
│   │   ├── maps.js       # the map editor's bar, panel and pickers
│   │   ├── mapview.js    # the canvas: drawing, picking, dragging
│   │   ├── worldmapboard.js # Maps > World map: dots, areas and pages (worldmaps.js: what a page is)
│   │   ├── mapplay.js    # Try it: the game running on the map, in a frame
│   │   ├── mapdoc.js     # a map being edited: its tree, undo, checks
│   │   ├── things.js     # items, equips, NPCs and quests, as boards of nodes
│   │   ├── classes.js    # the boards of a class and of a skill of your own
│   │   ├── gameboards.js # the boards of the game's own jobs and skills
│   │   ├── made.js       # classes and skills: their numbers, what a skill can do, what publishing makes of them (also used by the server)
│   │   ├── effects.js, gif.js # making a skill's animation from pictures, a sheet or a GIF; saving one as a GIF
│   │   ├── looks.js      # the UI tab and the Login Screens tab
│   │   ├── lookpieces.js, lookrules.js # what is moved, hidden, reworded and added in a window
│   │   ├── loginscreens.js, loginart.js # the login's screens, and your pictures on them
│   │   ├── petboard.js   # a pet's board and making one (pets.js: what a pet is; petmake.js: one picture made into a pet; petextras.js: clothes, selling; pettry.js: Try it)
│   │   ├── petequip.js   # what pets wear: its board and making one (petwear.js: what one is and where it goes, also used by the server; petfit.js: putting it on pets)
│   │   ├── playertab.js  # the Player tab (player.js: what a style is and the files made of it; playerstage.js: the character; playerdraw.js: drawing on it; playersell.js: beauty parlours, coupons, expressions; emotes.js: the game's own expressions, changed; playerhits.js: hit numbers, hits.js: what a set of them is)
│   │   ├── cashshop.js   # the Cash Shop tab (shop.js: what an entry is; shopview.js, shopdialogs.js: the game's window, adding and publishing)
│   │   ├── looksphone.js, mobilecss.js # the phone's UI
│   │   ├── uiart.js, uilook.js # a look's pictures; what is in a look (also used by the server)
│   │   ├── recolour.js, lookworker.js # colours of a picture changed, in the page or beside it
│   │   ├── skillview.js  # a skill shown as a character uses it
│   │   ├── mobskills.js, mobskillboard.js, mobskillview.js # what monsters can do (also used by the server); its board; a monster shown using it
│   │   ├── nodes.js      # the node board: dragging, wiring, panning, zooming
│   │   ├── studio.js     # the Animate view: an equip on a character, or an NPC, to move, turn and paint live
│   │   ├── drawboard.js  # the drawing board, wherever a picture is drawn or painted
│   │   ├── picedit.js    # pictures changed in the editor: turned, flipped, sized and moved
│   │   ├── preview.js    # an equip worn by a character (the client's character.js), and an NPC playing its poses
│   │   ├── dialogue-script.js # an NPC's dialogue made into its script (also used by the server)
│   │   ├── reactordata.js, sounddata.js # reactors and sounds as data: what is wrong with one, the script and files made of it (also used by the server)
│   │   ├── reactors.js, reactortry.js, sounds.js # a reactor's board, Try it, and the sounds beside a board
│   │   ├── jsonedit.js   # the JSON... window: anything here changed by hand, checked before it is applied
│   │   ├── files.js, filebar.js # which files a thing is in (also used by the server); the bar that shows them
│   │   ├── lookspots.js, looktabs.js, lookjobs.js # a window's slots and rows; tabs of your own; the Skills window class by class
│   │   ├── lookvalues.js, lookbar.js # what of the game a look can show; the bar and the pieces that work
│   │   ├── lookcopy.js, lookshelf.js # copy and paste on a window; your pictures beside it
│   │   ├── lookplay.js, playkept.js # Try it for the UI and the login: the game in a frame, kept while you edit
│   │   ├── cashfx.js, effectmaker.js, effectitems.js # Items > Effects: the stage, the ready-made ones, their numbers
│   │   ├── chair.js, chairs.js, mount.js, mounts.js, throwable.js, throwables.js # chairs, mounts and throwables: each its stage and its numbers
│   │   ├── wearers.js, wearrule.js # who can wear an equip, classes of yours too (the rule is also used by the server)
│   │   ├── petart.js, petartdialog.js, crisp.js # a pet's name tag and balloon; pixel art moved without blurring
│   │   ├── newsalon.js, shopdrafts.js, packlists.js # a new beauty parlour; drafts of the shop; what was imported, as packs
│   │   ├── topbar.js, whose.js # the bar over what is open, and All / Game's / Mine / Imported: the same on every tab
│   │   ├── phoneshot.js  # a picture of one of the phone's screens, for AI apps
│   │   ├── clean.js      # names, drops and shops made safe (used by the page and the server)
│   │   ├── pack.js       # zips: gathering what one needs, reading one, bringing it in
│   │   ├── scripts.js    # the hand-written server scripts a thing runs, and what they name
│   │   ├── refs.js       # what a thing names (NPCs, items, pictures...), to follow, change or take out
│   │   ├── import.js     # the Import/Export tab, and the window Export zip opens
│   │   ├── packmaker.js  # Make a pack, on that tab
│   │   ├── pictures.js   # the Pictures... window: bringing pictures in, folders, picking one
│   │   ├── music.js      # music for maps: the list, the preview, MP3s brought in
│   │   ├── ai.js         # the AI tab: keys, how to connect, what AI apps changed
│   │   ├── zip.js        # zip files, written and read in the page
│   │   └── ui.js, api.js # small helpers
│   └── *.js              # the map renderer and what it uses, copied from Voyage-Client (map.js, assets.js, ...)
├── ai/
│   ├── server.mjs        # the MCP server: requests, keys, uploads, undo (keys.mjs, history.mjs)
│   ├── worker.mjs        # the tools, on a thread of their own (shim.mjs: what the page's code needs outside a browser)
│   ├── tools/            # what each tool does: people, maps, gear, skills, UI, pictures and the rest
│   ├── kit.mjs, draw.mjs, pics.mjs # what the tools share: arguments, drawing, pictures brought in
│   ├── guide.mjs         # what AI apps are told (actions.mjs: all that edit_map can do)
│   └── bridge.mjs        # voyage-mcp.mjs, for apps that start a program
├── docs/
│   ├── AI.md             # making things with an AI app
│   └── JSON.md           # the JSON explained: how each kind is laid out, and what its fields do
├── own/                  # the client's own pictures (the bar's emoji button), the same as Voyage-Client's own folder
├── conf/
│   ├── editor.conf.dist  # settings template; server.js creates editor.conf from it
│   └── editor.conf       # your local config (gitignored)
├── server.js             # Express server: sign-in, the page, the assets to draw with, the editor's routes
├── store.mjs             # drafts and what is published (data/), and writing the customs folder from them
├── localestore.mjs, scripttext.mjs, tools/words.mjs # its part for languages; what scripts and the client say, gathered into own/words.json
├── shop.mjs, playerstore.mjs, reactorstore.mjs # its parts for the Cash Shop, for hair, faces and beauty parlours, and for reactors and sounds
├── gamedata.mjs          # what the game server has of its own (drops, shops, scripts), read from its admin port
├── png.mjs               # the small PNG reader/writer they use
├── packs.mjs             # a great many things brought in at once from another game's files (data/packs)
├── packfiles.mjs         # those same things as files to keep or give away, and such files brought in
├── build.mjs             # bundles src/editor → public/Editor.js (esbuild)
├── configmgr.mjs         # reads conf/*.conf (TOML)
├── editorconfigs.mjs     # server.js's settings
├── package.json          # Node dependencies
├── Dockerfile, docker-compose.yml, .dockerignore
├── LICENSE.txt
├── .gitignore            # data/, node_modules/, conf/*.conf are excluded
└── README.md
```

`src/*.js` are Voyage-Client's own files: when the client's renderer changes, copy them over again.

</details>

## ❓ FAQ

<details>
<summary><b>What is a game editor?</b></summary>

<br />

A tool for changing what is in a game, or adding to it: its maps (where the ground is, where monsters spawn, where portals lead), its items, its monsters, its quests and the rest. Voyage Editor is one for version 83 that runs in a web browser and draws each map with the game client's own renderer, so a map looks the same in the editor as it does to players.

</details>

<details>
<summary><b>How do players get what I make?</b></summary>

<br />

Publishing writes it into the assets' `customs` folder. [Voyage-Client](https://github.com/comcad/Voyage-Client) serves those files in place of the assets' own, and players get them the next time they change maps. [Voyage-Server](https://github.com/comcad/Voyage-Server) reads the same files when it restarts, so the game server knows the new ground, spawns and stats too.

</details>

<details>
<summary><b>Does it change my extracted assets?</b></summary>

<br />

No. The assets folder is only ever read; everything goes into `customs`. Delete a file from `customs` (or stop publishing it in the editor) and the game is as the assets have it again.

</details>

<details>
<summary><b>Can I use it with another server?</b></summary>

<br />

The files it writes are the game's own JSON, laid out as the assets are, so any server that reads Voyage's assets folder can use them. A server that reads XML `wz` folders can't read them as they are.

</details>

<details>
<summary><b>Where are my drafts?</b></summary>

<br />

In `data/` (`Editor.DataDir`): a folder for each kind (`maps/`, `npcs/`, `equips/`, `items/`, `quests/`, `mobs/`, `skills/`, `ui/`...), with what you published in `published/` and the pictures you imported in `pictures/`, and the music you imported in `music/`. Keep it with the editor: it is what the `customs` folder is written from.

</details>

## 💬 Community

Questions, feedback, or want to help test? Come hang out on Discord.

[![Discord](https://img.shields.io/badge/Discord-discord.gg%2FSCVxm6tB4g-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/SCVxm6tB4g)

## 🙏 Credits

- **Renderer:** [Voyage-Client](https://github.com/comcad/Voyage-Client), whose map renderer draws every map here (the editor began as the client's admin page)
- **Server:** [Voyage-Server](https://github.com/comcad/Voyage-Server)

## 📄 License

- **License:** [PolyForm Noncommercial License 1.0.0](LICENSE.txt)


## ⚠️ Disclaimer

### No Game Assets Included
This repository contains **no** copyrighted game assets: no `.wz` files, extracted images, audio, maps or any other game data. It contains only source code.

To use this software, you must supply your own legally obtained copy of the game files. You are solely responsible for making sure you have the legal right to possess and use them. The contributors do not provide, host, link to or distribute these files, and will not help anyone obtain them.

### Intended Use
This software is provided for educational, research and interoperability purposes, and for use with self-hosted servers on a private, non-commercial basis. It is not intended to circumvent any technological protection measure, to replace or compete with any official product or service, or to be used for commercial gain.

The contributors do not sell this software, charge for access or accept payment for in-game items or advantages. Anyone who does so with this software acts on their own account and at their own risk.

### License Scope
The PolyForm Noncommercial license in this repository applies **only** to the source code written by the contributors. It grants no rights to any third party's trademarks, assets or other intellectual property.

### No Warranty
THIS SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR CONTRIBUTORS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER LIABILITY ARISING FROM THE USE OF THIS SOFTWARE.

### Your Responsibility
You are responsible for complying with all applicable laws, and with any license or terms of service that apply to the game files and servers you use.


<div align="right">

[⬆ Back to top](#voyage-editor-version-83-editor)

</div>
