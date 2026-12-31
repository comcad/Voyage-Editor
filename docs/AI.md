# Making things with an AI app

Voyage-Editor is also an MCP server. Connect an AI app to it and say what you want in plain words, for example:

> Make an NPC called Mira, a red-haired witch in a black robe who lives in Ellinia. Give her three quests about a missing cat, with a hat as the last reward.

The AI looks things up, makes them, looks at pictures of what it made, and saves them as drafts, the same drafts you see on the other tabs.

## Set it up

1. Open the editor and go to the **AI** tab.
2. Give your app a name, choose what it may do, and click **Make a key**.
3. Pick how your app connects and copy what is shown. The key is shown only this once.
4. Start your app again and ask it for something.

| Your app | Use |
|---|---|
| Can change its own settings (most coding assistants) | **Let your AI do it**: paste the text into its chat |
| Has a settings file for MCP servers, such as Cursor or VS Code | **Settings file** |
| Only asks for an address | **Address only** |
| Starts a program | **Desktop app**: needs Node.js 18 or newer |

The app has to be able to reach the editor. An app on your computer or your network can. An AI on a website connects from its own servers, so for that the editor has to be on the internet with https.

> [!WARNING]
> Whoever has a key can change what is in the editor. Don't share it, and take it away on the AI tab when you no longer need it. Put https in front of the editor before you open it to the internet.

## What it can do

| You want | The AI uses |
|---|---|
| An NPC with a look, a dialogue and a shop | `make_npc`, `set_dialogue`, `set_shop` |
| Quests and questlines | `make_quests` |
| Items: potions, scrolls, chairs, boxes with prizes, throwing stars, arrows and bullets, effects to wear about you | `make_item` |
| Weapons and clothes | `make_equip` |
| Monsters: poses, attacks, skills, drops | `make_monster` |
| Reactors: boxes, plants, levers, altars, and what they do | `make_reactor` |
| What monsters and reactors sound like | `set_sounds` |
| Pets: animations, commands, lines, what they turn into | `make_pet` |
| What pets wear, from one picture for many of them | `make_pet_equip` |
| Hair, faces, skin colours and expressions for players, or the game's own expressions changed | `make_style`, `make_expression` |
| Hit numbers, or the game's own in other colours | `make_hit_numbers` |
| Who gives them: a beauty parlour, a coupon | `set_salon`, `make_coupon` |
| Maps: ground, platforms, ropes, portals, objects, who is on them | `make_map`, `edit_map`, `read_map` |
| To learn from the game's maps, compare with them, or take parts of them | `analyze_map`, `list_pieces`, `edit_map` (`copy_from`) |
| To find what looks or plays wrong on a map | `lint_map` |
| What monsters can do: curses, healing, guards, calling others, clouds | `make_monster_skill` |
| What the game server has of its own: drops, shops, scripts (reading only) | `read_game_server` |
| Classes and skills | `make_class`, `make_skill` |
| The UI, on computers and phones, and the login screen | `edit_look`, `read_look` |
| What the Cash Shop sells, where and for how much, with a picture of it | `read_shop`, `edit_shop`, `shop_drafts` |
| Pictures and music of your own | `make_picture`, `set_picture`, `organise_pictures`, `add_music`, `upload_link` |
| Another number for a map, a pet, what pets wear, a hair, a face, a skin colour or a monster skill | `change_number` |
| Anything else about anything | `open`, `edit`, `copy` |
| To see it, check it, put it in the game | `view`, `check`, `publish`, `unpublish` |
| To see whether players really get it | `check_live` |
| To share it | `export_zip`, `import_zip` |
| To go back | `history`, `undo` |

It can also change the game's own things, as you can. The game's files themselves are never touched.

### Languages

It can translate the game, or change what it says, thousands of texts at a time: *"translate all monster names to Spanish"*, *"in the whole game, say Shroom for Mushroom"*, *"go through the Portuguese and fix what lost a code"*. `read_language` shows what there is and what is left to do, `make_language` begins one, `change_language` writes up to 2,000 texts in one call, and `replace_in_language` finds and replaces everywhere. Each call can be undone as a whole.

## What it can't do

- Give a monster a skill that does something no monster of the game can do. It makes new ones from what they can do.
- Hear a sound. It can set them; you listen on the board, under Sounds.
- Change a part of what a monster of the game drops or one of its NPCs sells. It can read these from the game server, and gives the monster or NPC a whole list in their place. (The game server has to be running, with its admin page on: `Editor.ServerUrl`.)
- Make clothes, shoes, gloves or capes from one picture.
- See the phone's UI while the editor isn't open in a browser: your browser draws it. With the editor open, it gets a picture.
- Restart the game.

## Pictures

The AI can use a picture:

- from an address on the web (not from your own network)
- from your computer, with the desktop program, or sent to the address `upload_link` gives
- that it draws itself, as SVG or pixel by pixel
- from the game, in other colours
- that you brought in before, by its name

Plain backgrounds are cut out, and pictures are made the right size. The editor has no picture generator of its own. If your AI can make pictures, it can send them here.

One picture is enough for an NPC, an item, a hat, a weapon or a simple monster. Clothes that move with the body need a picture for every pose, so those are made from one of the game's in other colours.

## What a key may do

- **Publish**: put things in the game. Without it the AI only makes drafts, and can't replace pictures or music that are there.
- **Scripts**: write server scripts. They run on your game server, so this is off unless you turn it on.

You can change both at any time on the AI tab. They count from the next thing it does.

## Pictures of what it made

The AI gets a picture with each answer. It can also ask for one without the grid and lines (`clean`), or for the screen of a player standing somewhere (`player`), which is the one to judge a map's backgrounds by.

With `save_as` a picture is kept under a name. The AI can look at kept ones side by side, and gets an address to download each from. The newest 200 are kept, in `data/ai/renders`.

## Did players get it?

`check_live` compares what is published with the files the game reads, and with what the game client hands out. For the second, say where the client answers in `conf/editor.conf`, then restart the editor:

```toml
Editor.ClientUrl = "http://192.168.1.10:3000"
```

In Docker, `localhost` is the container itself, so give the machine's own address. The game server keeps what it has read until it is restarted, and the editor can't see whether it was.

## Undo

Each thing an AI does is listed on the AI tab with **Undo**. If something was changed again since, the editor asks first. A tool that goes wrong halfway leaves nothing behind. The last 400 changes are kept.

After publishing, and after undoing something that was published, restart Voyage-Server and Voyage-Client.

## When something goes wrong

| What you see | What to do |
|---|---|
| The key is missing or wrong | Make a new key and put it in the app's settings |
| Too many tries with a wrong key | Wait a minute |
| The app can't reach the editor | Open the editor's address in a browser on the same computer. Use that address in the app |
| It says it may not publish | Tick **Publish** for its key, or publish the draft yourself |
| It took too long | Ask for less at once |

## For those who write apps

The address is `/mcp` (streamable HTTP, answers as JSON). It takes revision 2026-07-28 of the protocol, and 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05 for apps that begin with `initialize`. The key goes in `Authorization: Bearer <key>`, or in the address as `/mcp/k/<key>`.

Files are sent with `POST /mcp/upload?name=<file name>`, the file's bytes as the body and the same key. The answer's `upload` can be given to a tool wherever it takes a picture.

What AI apps changed and their keys (only a print of each) are in `data/ai`.
