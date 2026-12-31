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

**Export zip** saves what is open, as it is in the editor, so someone else can import it and have it work the same way. Everything of yours it needs goes in with it, and everything those need in turn:

| Exporting | Takes along |
|---|---|
| A map | Its NPCs, monsters, reactors, pictures and music, and the maps its portals lead to |
| A page of the world map | Your maps that have a dot on it, your other pages it opens or goes back to, and its pictures |
| An NPC | Its dialogue and shop, the items in them, and the quests it gives or takes back |
| A monster | Its drops, its sounds, the skills it uses, and the monsters it turns into |
| A monster skill | The monsters it calls, and the other skills it does with it |
| A reactor | What it drops and brings out, the skills and items it waits for, and its sounds |
| An item | What is in it, and the monsters it summons |
| A quest | Its NPCs, items and monsters, and the quests before and after it |
| A class | Its quests, and the skills its jobs have. It goes along with whatever asks for one of its jobs |
| A skill | The classes of yours that have it, the skills it needs first, the items it uses up, and its sounds |
| A job of the game's | The quests of its questline, your changes to its skills, and the skills of yours it has |
| A UI look | Every picture it changed. Only what you changed goes in, so it fits any copy of the game |
| A login screen | Every picture on it and every one it changed, and its music |
| Entries of the Cash Shop | The items of yours they sell, and what is in a package. The game's own items are only named, as everyone has them |
| Anything of the Player tab | Only itself. The hair, faces, skin colours and coupons that a coupon or a beauty parlour gives are listed unticked, to add if you want them |
| Any of them | The pictures of yours it uses, in their folders, and the skills of yours it gives or asks for |

Pictures kept with it but not in use now go in too: the others in the same folders, and those called after it. A window lists what goes in, and you can untick what to leave out. The game's own things stay out, since everyone has them; one of the game's that you changed goes in.

```
map-990000001-My_Island.zip
├── voyage.json                         # everything in it: names, JSON, dialogues, drops, shops, picture folders
├── pictures/maps/Palm.png              # the pictures they use, by what they are for
├── music/Theme.mp3                     # the music its maps play
└── files/Reactor/9992000.img.json      # sets of art (and reactors) you put in customs by hand
```

> [!NOTE]
> Scripts you wrote by hand (`customs/scripts/...`) go in when what you export runs them: a portal's, an NPC's, a quest's, an item's, a reactor's or a map's, and the scripts and custom things those name in turn. A name or number that a script only puts together while it runs can't be found this way, so check the list in the export window.
>
> **A script runs on your game server and can do anything it can.** Only import scripts from someone you trust: the Import/Export tab lists each one, with **View** to read it, and you can untick any. One with the name of a different script of yours comes in as `<name>_2`, and what it came for runs that one. A newer one of a script you had from the zip before starts unticked; if you take it, yours is kept beside it as `.bak`. Scripts are in `customs/scripts` as soon as you import, not when you publish; restart Voyage-Server for them to be read. An event script only runs when the server's own `scripts/event` has one of the same name.

**Packs.** On the **Import/Export** tab, **Make a pack** saves any mix of your things as one zip: pick a kind, tick what goes in, go on with the next kind, give it a name, and **Export pack...**. It can have up to 1,000 things and 300 MB. What you ticked stays ticked in your browser until you take it out. A pack is imported as any zip is.

**The lists.** Every tab lists what there is with a small picture, and lets you pick **All**, **Game's**, **Mine** or **Imported**. The buttons over the editor are the same on every tab, in the same places: Pictures, Export zip, Download GIF, JSON, Save, Publish and More; one that has nothing to do there is greyed.

**Effects.** On the **Items** tab, **Effects**: what the Cash Shop sells to have hearts, an aura or friends about you. Somebody has it on, and stands, walks, jumps or fights as you pick. **New...** starts from a ready-made one (hearts, sparkles, fire, a halo, snow... in your colours, or a picture of yours flying about), from your pictures, or from a copy. It can be always the same, have other pictures for each thing they do, or be up to five things that follow them; they can leave fading copies of themselves too. Drag it to its place, draw on or time each picture, save it as a GIF, and put it in the Cash Shop from the same page. The game server learns of a new one when it restarts. In the game a double click puts it on and another, at least two seconds later, takes it off.

**Chairs.** On the **Items** tab, **Chairs**: someone sits on the chair as in the game. Drag the chair, or use the arrow keys, until it is right; each of its parts can hang from the head or stand at the feet, and be in front of the character or behind.

**Throwables.** On the **Items** tab, **Throwables**: throwing stars, arrows, bullets, capsules, and the Cash Shop's covers that change how they look. Someone throws one at a monster while you change it, and its picture is shown up close below, to drag to its place on the line it flies along. Bring in one picture or many, drawn pointing left, or make an animation of one (**Make an animation...**); **Animate** shows it large, frame by frame, to move, size, turn and paint, as for a skill; a star can be turned round as it flies. **Rechargeable** says whether a stack that runs out stays, to be filled up at any shop: stars and bullets are unless you say otherwise, arrows aren't. Two stacks never merge, ticked or not; only the game's own arrows do. **What it is** has a box for each sort: a throwing star, an arrow for bows or for crossbows, a bullet or a capsule. Ticking another turns yours into that (one of the game's stays, and you get a copy of your own), with a free number of that sort, since the number says what throws it; what of yours sells or drops it names the new one. **New...** makes one of your own.

**Languages.** On the **Locale** tab: **New language...**, pick one, and write beside each text what it says in it. All of the game's text is there in 19 parts, from item names to what NPCs say in their scripts, what the server announces and the client's own windows. What you type is kept as you type. **To do** shows what is left and **To check** what lost one of its codes; the same words elsewhere are filled in with them; a panel shows the text as the game does, with its colours and names.

**More** has find and replace over everything, a **spreadsheet** (CSV) to send to whoever translates and bring back, and bringing in the text files of the game from another country. **English, the game's own** is there too: change what the game says as it is, for everybody.

**Publish** gives it to players the next time they open the game, with no restart. Whoever's browser is in that language gets it by itself, anyone else picks it in System Options, and you can have everybody start in one. It all goes to `voyage-assets/customs/Locale`: the game's own files stay as they are, and unpublishing brings its own words back. Words that are part of a picture are changed on the **UI** tab. [How the files work](docs/LOCALE.md).

**Mounts.** On the **Items** tab, **Mounts**: the mounts and the saddles, with someone riding as in the game. Drag the mount, or the rider, in every animation, in one or in a single picture; each picture can have layers in front of the rider and behind. One still picture is enough for a new one: it is made to stand, walk, jump and swim. **It goes** and **Speed added** say how fast it is. Riding takes a saddle worn with it: any will do, and **Have a saddle go on it...** has one drawn on a mount of your own. Mounts of your own are 1903000 to 1909999, saddles 1913000 to 1919999.

**Import** opens a pack or a zip and shows what is in it before anything is brought in:

- **Numbers.** Each thing keeps its number if it is free. If you or the game have a different one there, you are asked at once what to do with each: give the new one another number (the next free one is filled in, or type your own), replace yours, or leave it out. Everything that names it, texts included, follows.
- **Again.** Something you have from an earlier zip is updated where it is, even under another number. If it is the same, it is left alone.
- **Missing.** If something in the zip uses an NPC, item, map or picture that is neither in the zip nor here, you are asked whether to delete it: the NPC from the map, the item from the shop, the portal that leads nowhere. Untick what you want to keep.
- **Pictures and music.** One with the name of a different one here comes in as `<name>_2`.

What comes in are drafts. Look at them, then **Publish them all**. Zips made by older versions of the editor can be imported too.

## 🪟 UI Looks

A **look** is what you change of the game's UI. The **UI** tab opens on what players see now, to look through, and lists your looks: you can have as many as you like.

1. **New...**, and give it a name. Or just change something in **The game's own**: that begins a look too.
2. Pick a window on the left, or search for one or for a piece. What no window shows is under **All the pictures**.
3. Click a piece to change it. Click again in the same place to get at what is under it.
4. **Publish** puts it in the game. Restart Voyage-Client, and players see it when they next load the game.

| To | Do this |
|---|---|
| Use your own picture | **Use a picture...** (yours, sorted in folders), **From a file...**, or drop a file on the piece. One of another size can be fitted to the game's |
| Give a button all its states | Tick the box when you use a picture, or **Other states from normal**: lighter under the mouse, darker pressed, grey when off |
| Recolour | **Recolour**: the piece, the window or everything. **Swap light and dark** makes a dark look and turns the text light with it |
| Change the colour of text | **Text colours**, for this window or for every window |
| Move anything | Click it and drag it, or use the arrow keys: buttons, pictures, text, boxes, whoever stands in the window, the map in the minimap and the world map. Click again in the same place for what is under it |
| Move many things at once | Drag across the background: everything inside the frame is selected. Drag any of it, and all of it moves |
| Move item slots, rows and tabs | Drag one, or set them all under **Slots and tabs**: where the first goes, the step to the next, and how much around each can be clicked |
| Give a class its own tabs on the Skills window | Open **Skills** and choose the class above the window: it is shown as that class has it. **+ Add**, **A tab** puts the skills of another job on it (a 5th job for a Bishop, say), for that class and no other; **Window** lists its tabs, to put in order or take out. Players see an added one once they have the job before it, and can put points in it. Publish the job first |
| Delete a button, or anything else | **Edit**, click it, then **Delete** in its panel or the Delete key. Players then have it neither to see nor to click. **Put it back**, Undo or its eye in **Layers** brings it back |
| Say what a button does | **Edit**, click it, **What it does**: another window for a click to open (or nothing at all), its pictures under the mouse and pressed, when it is shown and, on the bar, which edge it keeps to. The game's buttons and yours have the same; on the bar it goes for every size |
| Put a button in the game's menu | Open **The bar: menu** (or **shortcuts**), **+ Add**, **A button for this menu**: say what is on it and what it opens. It is made to look like the others, the menu grows for it, and it is there in every size of the bar. Drag it to another row, or **Change its words...** later |
| Show something of the game | **+ Add**, **Something from the game**: stats, combat, what is worn, any item, bags, skills, quick slots, buffs, pets, the mount, quests, party, buddies, guild, map, boss, Monster Book, clock. Each can be a text, and many a bar that fills or a picture. In a text of yours, **Put one in...** adds a value among your words, as {party.1.name} |
| Add a tab | **+ Add**, **A tab**: say what is on it and what it turns to: a page of your own, one of the window's tabs, or (on the bar) some of the chat's lines. It is made like the tabs that are there, which make room for it. The page is then open to put things on; the buttons above the window go from one page to the other. Deleting the tab deletes its page |
| Move several things at once | Click them with Shift held, there or under **Layers**, or drag a box around them; then drag them, all of them go together. The arrow keys move them too, Delete deletes them, Escape lets go. On the bar's menus, **Select the whole menu** takes the menu with all its buttons |
| Resize, fade or turn a piece | Its panel, under **In this window**. That goes for this window only, even when others have the same button |
| Change words | Click the text: other words (`{}` is where the game's go), colour, outline, font and size |
| Add your own | **Add a picture...** or **Add text** on the window: behind everything or in front, still, drifting or floating |
| Make a whole window larger | **Size** in the window's panel, 50 to 300%. **Solid** makes it see-through |
| Put a piece over or under another | **Layers**, at the top of the panel: everything in the window, the front first. Drag one up or down, or use **Forward** and **Backward** |
| Find or hide a piece you can't click | Click it in **Layers**. The eye hides it and shows it again |
| Work in a paint program | **Download its pictures**, change them, keep their names, and **Bring pictures back...** |
| Start from someone else's | Import their zip, then **From another look...** takes one window of it, or all of it |
| Use it as a player does | **Try it**, which the tab opens on: the game's own interface runs there with a made-up character. Buttons, menus, tabs, dragging windows and keys all work, and the list on the left opens any window. No one is signed in and nothing you do there is kept. It comes from Voyage-Client on port 3000 of the same machine; if players open the game elsewhere, set `Editor.GameUrl` |
| Change a piece you see there | **Edit**, then click it: its window opens taken apart, with that piece picked. **Try it** goes back, with the change on |
| Add something | **+ Add**: a picture, a text, a button that opens something, an HP, MP or EXP bar, the character. It goes on the piece that is picked, or in the middle of the window |
| Compare with the game's | **The game's** shows how it was |

One look is in the game at a time. Publishing another takes its place, and the one before stays in the list as a draft. **Unpublish** gives players the game's own UI again. The game's own files are never written to.

### The bar on larger screens

**The bar** has a **Size of the screen** chooser: it shows the bar as it stands on a screen of that size, with its quick slots beside it on a wide one. What you change goes for every size, until you press **Make a version for...**: that size, and those above it up to the next version, then have a bar of their own. Someone who changes Screen Size in the game gets the largest version that fits. The size is that of the Screen Size option divided by UI Size.

A picture you give one of the game's buttons is on it in every version. For another one in one version only, hide the button there and add your own picture.

A recoloured button that is used in many windows changes in all of them; the panel says in how many.

**Phone** at the top of the list shows **MOBILE UI**, on 31 screens of its own: the buttons and bars over the game, the menu, items, shops, conversations, settings, and the touch stick and buttons. Click a piece and change its colours, outline, corners, size, shadow and place, put a picture behind it (stretched, repeated, or as a frame whose corners keep their size), give a button another icon, or hide it. A piece's other states (picked, held down, greyed out) are beside its name. **Recolour** does the whole phone UI at once, and **Colours, one by one** changes a colour everywhere it is used. It is part of the same look: one look dresses both.

## 🚪 Login Screens

The **Login Screens** tab works like the UI tab, for what players see before the game: the title, notices, worlds and their channels, characters, the PIN and PIC boxes, and every step of making a character.

| To | Do this |
|---|---|
| Use your own background | **Background and pictures**: a picture or one colour, for this screen or for every screen. The game's sky and its signs can be turned off |
| Add pictures, animations and words | **Add a picture...** (a GIF moves), **Add text**. They can drift, float, and open a web page when clicked |
| Move the game's own pieces | **Move** and drag: buttons, boxes to type in, lamps, scrolls, text. Drag across the background to move a whole part, such as the channel list |
| Move the characters | On **Characters**, drag one: the character goes with its name, light and lamp, and players click it where it stands. The scroll about the character picked moves as one too. Click again to get at one part |
| Put a piece over or under another | **Layers**, as in the UI tab. The game's sky is always at the bottom |
| Delete, resize or reword a piece | Click it and use its panel, or the eye in **Layers** |
| Make it larger or wider | **Size of the login**, up to 3840 by 2160. **Signs and buttons** says how large those are on it. Everyone sees all of it, fitted to their window |
| Change the music | **Music**: a track of the game's, one of yours, or none |

The tab opens on **Try it**: the login runs there as players get it, with made-up worlds and characters. Click Log in (a name and password are filled in), a world, a channel and Go, and you are at the characters, where making and deleting one works too; choosing one to play does nothing. **Edit**, then a click on any piece of it, opens that screen with the piece picked; **+ Add** puts something on the screen you are at; a screen picked in the list is where it starts.

One login screen is in the game at a time, beside the look of the UI. Restart Voyage-Client after publishing. On a phone, a large login with small signs and buttons makes them hard to tap.

## 🐾 Pets

**Pets** is on the **Items** tab, beside Items and Equips, and lists pets of your own and all of the game's.

One of the game's is changed as an item is: open it, change it, **Publish**, and players have yours in its place. **Unpublish** gives them the game's own again; its file is never touched.

| You want to | Do this |
|---|---|
| Make one | **New...**: a picture of it, facing left, is enough. It is made to breathe, waddle, jump and hang on a back, and gets its icon, a few commands and lines to change. Several pictures are its frames; or take a copy of any pet, or start empty |
| Give it an animation | Drop pictures on it, in the order of their names; or cut a strip into frames, use a GIF, or have one picture move. **Fill in what is missing** makes the rest from those it has |
| Animate it | **Animate**: the time of each frame, their order, where it stands, turned, painted, with the frame before shown through |
| See how it does | **Try it**: beside a character, walking, jumping, on a rope; give it a command, feed it, dress it |
| Have it obey and talk | **Obeys**, **Says** and **Food** on its board: words, how often, from which level, and what it answers |
| Dress it | **Wears**: a hat for pets, laid on each animation. A copy of a pet of the game's wears what that one does |
| Give it a name tag or a balloon of its own | **Settings**: one of the game's, or one picture of an empty tag or balloon. Its ends and corners stay as they are, and its middle grows with the name or the words. They show while the pet wears a Pet Name Tag or a Pet Quote Ring |
| Have it hatch or grow | **Evolves**: an egg hatches when it is called out; another is taken to Garnox with a Rock of Evolution, as the game's dragons and robos are. Up to five pets, each with its chance |
| Let players have it | **Sell in the Cash Shop...**, dropped by a monster, given by a quest or sold by an NPC, all from its page |
| Give it to somebody | **Export zip**: its pictures, clothes and lines go along. **Download GIF** is a picture of it moving |

Its number is one from 5000200 to 5000999, and can be changed.

### Pet equips

**Pet equips**, beside Pets, has what pets wear and use: hats, scarves and wings, the Meso Magnet and its like, the name tag and the quote ring. Change the game's own as any item, or make clothes of your own.

| You want to | Do this |
|---|---|
| Make one | **New...**: a picture of it, as it looks on a pet facing left, and the pets that wear it: one, several or all, your own too. Or a copy of one, or an empty one |
| Put it on | Drag it to its place on one pet, and set its size and how it is turned. It is then on every frame of every pet picked, going along with the head or the body. Click another pet to see it there; one that needs it can have a place of its own |
| Mend a frame | **Animate**: it is shown on the pet, large. Move, size, turn or paint it in one frame, show nothing in a frame, or have a whole animation the same |
| See how it does | **Try it**: on a pet that walks, jumps and climbs with a character |
| Use several pictures | They take turns from frame to frame. One named after an animation (`move`, `hang_1`) is for that animation |
| Make a pet tool | **New...**, **A pet tool**: tick what the pet does with it (pick up mesos, pick up items, reach further, walk over to things, take what others left, leave alone what is on your list, give HP or MP potions), one or several at once, and give it an icon. It goes in the place of the game's tool for the first of these, so a pet wears one or the other |
| Let only some pets use it | **Which pets can use it**: every pet, or only those you tick. This works for the game's own too, and for tools, the name tag and the quote ring. How clothes are drawn on a pet you leave out is kept, for when you let it back in |
| Let players have it | The Cash Shop, a monster, an NPC or a quest, from its page |

A pet it isn't put on can't wear it. Its number is one from 1802064 to 1802099, or from 1803000 to 1809099 with the last three digits below 100: the game puts no others on a pet. A tool of your own has a number from 1812008 to 1812999. Only the first pet gives potions, as in the game. A ring can be changed, but not copied: the game knows those by their own numbers.

## 💇 Player

The **Player** tab has hair, faces and skin colours of your own and the game's, and who gives yours to players.

| You want to | Do this |
|---|---|
| Draw it yourself | **New...**, then **Draw it myself**: the board opens on the character's head, with what is behind and in front of the part shown faint or full, and the character beside it moving in what you draw. **Use it, then draw...** goes on to the next part. **Draw...** is on every part, pose, expression, frame and icon, there already or not. An expression starts as a copy of the plain face. **Trace over** shows one of the game's, or another part of yours, to draw over |
| Change one of the game's | Open it and change it: any of its colours, or all of them. **Publish** puts yours in its place for everyone who has it, under the same number; a colour you did nothing to stays the game's. **Unpublish** brings the game's own back. Or **More**, **Copy into one of my own** |
| Make a hair | **New...**, drawn there, from one of the game's or from your own pictures. Each part (on top, under a hat, behind, from behind) is put in its place on the character, with what was there shown through |
| Give it colours | One is drawn, the others are made from it: pick a colour and its shading. Any picture of any colour can be changed by hand |
| Make a face | Its eyes and mouth for each expression, moving if you like, with the time of each frame. What you don't draw shows the plain face. Eye colours are made from the one you drew |
| Make a skin colour | One of the game's in another colour, the whole body and head in every pose, with fine adjustment |
| See it | The character in the middle: any skin, face, hair and clothes, every pose and expression, with a hat or without. **All poses** shows them at once; **Download GIF** saves it moving |
| Make an expression | **Expressions**: an item that whoever has it puts on a key, for every face |
| Change one of the game's expressions | **Expressions**, **The game's**: all 22 and the blink. **Change it** copies its pictures from the face the character wears, to draw on, move and time; the fifteen that are items have their name and icon there too. **Who shows it** says whether every face shows your pictures, only the faces you pick, or every face its own pictures with your times. The eyes are part of the pictures: whoever shows yours has the eye colour you drew while it lasts. **Unpublish** or **Delete** brings the game's own back |
| Make hit numbers | **Hit numbers**: an item that shows your digits over what its wearer hits, for everyone on the map. **New...** starts from the game's or one of yours. Hits, criticals (with the splash behind them) and the Miss: click a digit to draw it or bring in a picture, **Colours of all ten...** gives them all a new colour at once, **One picture with all ten...** cuts them out of a sheet. The room between digits and how much larger the first one is are set below. The stage plays them over a monster as you work |
| Change the game's hit numbers | **Hit numbers**, **The game's**: what everyone sees who wears no set, with the damage you take and healing too. What you don't change stays, and **Unpublish** or **Delete** brings the game's own back |
| Sell hit numbers | On the set's page: it goes to **Etc > Effect** in the Cash Shop. Players double-click it in the bag, or drag it onto **HIT NO.** in the Equipment window; one set at a time. What is on is no longer in the bag; double-click it in the Equipment window to take it off. It stops when the item runs out |
| Have a beauty parlour offer it | **Beauty parlours**, **New...**: a new NPC made on the spot (looking like another, or from a picture; publishing its parlour publishes it too, then put it on a map), or any NPC that is there, the game's or yours; which styles, for whom, for mesos or a coupon. What the NPC did before it still does: players are asked which they want |
| Keep it for men or for women | A hair or a face: **Who can get it**, **Men only** or **Women only**. No coupon and no beauty parlour offers it to the others, whatever they say. Whoever wears it already keeps it |
| Sell it | **Coupons**, or **Make a coupon...** on the style's page: the page says what players get, and puts it in the Cash Shop |

If you take out a style of your own that players wear, they have the first of the game's instead, until they choose another. The game's own dye salons know eight colours: one that a style of yours doesn't have shows as the colour it is drawn in.

Restart Voyage-Server and Voyage-Client after publishing a style, a coupon, an expression or hit numbers. What a beauty parlour offers and asks for is read at once.

## 🛒 Cash Shop

The **Cash Shop** tab shows the shop by its own tabs, in the order players see it, with everything it could sell: on sale or not.

| You want to | Do this |
|---|---|
| Find something | Search by name, item number or SN, in all tabs at once |
| Put it on or off sale, change its price, days, count, sticker or who it is for | Click it. Ctrl or Shift and click takes several, and what you change then is changed for all of them, prices by a percentage too |
| Take something out | Click it, or select several, then **Remove from the shop** (or the Delete key). What you added goes altogether; the game's own goes off sale and waits under **Not on sale**, to put back |
| Change the order | Drag it. Dropped on a tab at the left, it moves there |
| Sell something else | **Add an item...**: anything of the game's, and what you made yourself |
| Sell a package | **New package...**: its name, picture, price and what is in it |
| See it as players do | **As in the game** draws the shop's own window with your changes in it |
| Go back | Undo, or **Back to the original** for what you picked. **More** has it for the whole shop |
| Have several shops to choose from | **Drafts of the shop...**: import as many zips as you like, each is kept as a draft of its own. Look through them, publish the one you want, and go back to another later. **Keep the shop as it is now...** makes one of what you have |
| Give it to somebody | **Export zip**, of what you picked or of all you changed, with the items of yours it sells |

What you change waits until you publish it, and **Publish...** shows all of it first. Nothing has to be restarted for prices, tabs and the like: players have them the next time they open the shop. A **new item of your own** can be bought once Voyage-Server has been restarted. Until it is published, or when you take it out of the game later, the shop leaves it out by itself and players see nothing of it.

Players pay the price they saw when they came into the shop, also when you publish another meanwhile. The server charges it from its own files; the client is never asked.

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
