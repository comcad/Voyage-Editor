# Languages

How the **Locale** tab keeps a language, and how the game shows it.

## Where the text comes from

| Part | From |
|---|---|
| Names, descriptions, quests, hints | The game's text files: `String/*.img`, `Quest/*.img` and a few more |
| What NPCs say in scripts | The scripts of Voyage-Server, gathered into `own/words.json` |
| Server messages, command answers | The source of Voyage-Server, gathered the same way |
| The client's windows and notices | The source of Voyage-Client, gathered the same way |

After the server's or client's lines change, run `node tools/words.mjs` in Voyage-Editor with the other two repositories beside it. A line that isn't in the list is added on the tab with **Add a line...**.

## Codes in a text

| Code | What it is |
|---|---|
| `{1}`, `{2}` | Something that changes: a name, a number. Put them in the order your language wants |
| `#b` `#r` `#g` `#d` `#k` | Blue, red, green, purple, black from here on |
| `#e` `#n` | Bold, and no longer bold |
| `#t2000000#` `#o100100#` `#p1012100#` `#m100000000#` | The name of an item, a monster, an NPC, a map |
| `#i2000000#` | An item's picture |
| `#h #` | The player's name |
| `#L0#` ... `#l` | A choice to click |
| `\n` | A new line |

Names put in by a code come in the player's language by themselves.

## What publishing writes

All of it goes to `voyage-assets/customs/Locale`. No file of the game is changed.

| File | What it holds |
|---|---|
| `languages.img.json` | Which languages there are: `{ "2": { "code": "pt-BR", "name": "Português (Brasil)" } }`, with `"first": 1` on the one everybody starts in |
| `2/String/Mob.img.json` | What that file's texts say: `{ "100100/name": "Caracol" }` |
| `2/Server.img.json` | What the server's lines say |
| `2/Client.img.json` | What the client's own words say |
| `1/...` | The game's English, changed. For game files each is `[what it said, what it says]`, and counts only while the game still says the first |

Unpublishing deletes those files, and the game says what it always did.

## Which language a player gets

The first of these that is published:

1. `?lang=pt-BR` in the address
2. What they picked in the game: **System Options**, **LANGUAGE** (there once a language is published)
3. The one everybody starts in: the language published last, or none when you untick **Everybody starts in it**
4. Their browser's language
5. English

It is read when the game's page opens, so a change is seen after a reload. The server isn't restarted.

## What the server says

The server sends its lines in English to everybody. The client looks each one up in the published files as it arrives, and shows it in the player's language, so two players on one map can each have their own. What players type, and their names, are never changed.

## Not from here

Words that are part of a picture, as on most buttons: change those on the **UI** tab.
