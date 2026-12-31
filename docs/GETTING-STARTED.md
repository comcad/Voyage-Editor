# Getting started

## Installing

You need the assets folder the other two projects use ([how to make it](https://github.com/comcad/Voyage-Client/blob/main/docs/INSTALL.md#1-the-assets-folder)), and Docker, or Node.js 18 or newer.

```sh
git clone https://github.com/comcad/Voyage-Editor.git
cd Voyage-Editor
mkdir -p ../voyage-assets/customs
docker compose up -d --build
```

The first start makes `conf/editor.conf`. Put a password in it, restart, and open `http://<this machine>:3011`:

```toml
Editor.Password = "something long"
```

```sh
docker compose restart
```

Without Docker: `npm install`, then `node server.js`.

> [!WARNING]
> Whoever is signed in can change the game and put scripts on your server. **Never open port 3011 to the internet.** From elsewhere, use a VPN or an SSH tunnel: `ssh -L 3011:127.0.0.1:3011 you@server`, then open `http://localhost:3011`.

## Settings

In `conf/editor.conf`. Restart the editor after a change.

| Key | Default | What it is |
|---|---|---|
| `Editor.Host` | `"0.0.0.0"` | The address it listens on |
| `Editor.Port` | `3011` | The port. With Docker, change it in `docker-compose.yml` too |
| `Editor.Password` | `""` | The password. Without one, only the machine it runs on is let in |
| `Editor.AssetsDir` | `"../voyage-assets"` | The assets folder |
| `Editor.DataDir` | `"data"` | Your work: drafts, what is published, pictures, music |
| `Editor.GameUrl` | `""` | Where players open the game. **Try it** runs the game from there. Empty: port 3000 of the machine the editor is on |
| `Editor.ClientUrl` | `""` | Where the client answers, for the AI tools to check what players get |
| `Editor.ServerUrl` | `""` | Where the server's admin port answers, to show what monsters drop and shops sell in the game now. Empty: port 8585 of this machine |

## Finding your way about

Every tab is laid out the same.

**On the left, the list.** Search by name or number. Above it: **All**, **Game's** (what the game has), **Mine** (what you made or changed), **Imported** (what came in a pack). A mark on each says whether it is a draft or in the game.

**In the middle, what is open.** For most things that is a board with boxes: click one for its fields. Wires go from one box to another. Drag the background to move about, use the wheel to come closer, press **F** to see everything.

**At the top, the buttons**, always in the same places. One that has nothing to do is grey.

| Button | What it does |
|---|---|
| **Pictures...** | [Your pictures](PICTURES.md) for this tab |
| **Export zip** | [Saves it](IMPORT-EXPORT.md) with everything it needs |
| **Download GIF** | A moving picture of it |
| **JSON...** | It as [text](JSON.md), to change by hand |
| **Save** | Keeps your draft. Players see nothing of it |
| **Publish** | Puts it in the game |
| **More** | Copy it, change its number, unpublish, delete |

**At the bottom, the file.** Which file of the game this is, and which one publishing writes. Click a path to copy it.

### Keys

| Key | What it does |
|---|---|
| Ctrl + S | Save |
| Ctrl + Z, Ctrl + Y | Undo, redo |
| Ctrl + C, Ctrl + V | Copy, paste, where things can be |
| Ctrl + D | One more of it, on a map |
| Delete | Takes out what is picked |
| Arrow keys | Move it by one pixel; with Shift by ten |
| Shift + click | Pick several |
| Esc | Let go |

On a Mac, Cmd does the same as Ctrl.

## Your first change

1. **Items**, search for *Red Potion*, open it.
2. Click the box with its values and change **HP restored** to 500.
3. **Save**, then **Publish**.
4. Restart [Voyage-Server](https://github.com/comcad/Voyage-Server) and [Voyage-Client](https://github.com/comcad/Voyage-Client).
5. In the game, drink one.
6. Back in the editor: **More**, **Unpublish**. After a restart it is the game's own again.

Next: [How it works](HOW-IT-WORKS.md), or straight to a [tutorial](TUTORIALS.md).
