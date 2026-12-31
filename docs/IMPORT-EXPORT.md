# Zips and packs

A **zip** is one thing with all it needs. A **pack** is many things in one zip. Both are made and brought in here, and both are how you share what you make.

## Zips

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

## Packs

On the **Import/Export** tab, **Make a pack** saves any mix of your things as one zip: pick a kind, tick what goes in, go on with the next kind, give it a name, and **Export pack...**. It can have up to 1,000 things and 300 MB. What you ticked stays ticked in your browser until you take it out. A pack is imported as any zip is.

## Bringing one in

**Import** opens a pack or a zip and shows what is in it before anything is brought in:

- **Numbers.** Each thing keeps its number if it is free. If you or the game have a different one there, you are asked at once what to do with each: give the new one another number (the next free one is filled in, or type your own), replace yours, or leave it out. Everything that names it, texts included, follows.
- **Again.** Something you have from an earlier zip is updated where it is, even under another number. If it is the same, it is left alone.
- **Missing.** If something in the zip uses an NPC, item, map or picture that is neither in the zip nor here, you are asked whether to delete it: the NPC from the map, the item from the shop, the portal that leads nowhere. Untick what you want to keep.
- **Pictures and music.** One with the name of a different one here comes in as `<name>_2`.

What comes in are drafts. Look at them, then **Publish them all**. Zips made by older versions of the editor can be imported too.

## What came from another game's files

**Brought in all at once.** What comes from another game's files in one go is kept in the editor, in `data/packs/`: `<name>.json` says what came, `files/` has it, laid out as the assets are. Players and the game server have none of it until you publish it. The lists show it under **Imported**, and each thing opens, changes, sells and goes in a zip like one of yours: **Publish** puts it in `customs` as it came or as you changed it, with its pictures, **Unpublish** takes it out again, and **More**, **Put it back as imported** throws your changes away. Hair and faces open under their own number, with every colour that came.

**Imported things as packs.** **Import/Export**, **Make a pack**, **What you imported, as packs** makes a file for each sort (hats, clothes, weapons, hair, faces, chairs...) of everything under **Imported**, as it came. They are kept in `data/packs/made/`. Drop one or several of them on **Import**, here or in another editor, and what is in them is under **Imported** there; nothing goes in the game until it is published. What is there already is left alone, and so is a number that something else has.

## Moving to another machine

Zips are for sharing. To move everything, copy the editor's `data/` folder: drafts, what is published, pictures, music and packs are all in it. Start the editor there, and it writes `customs` from it.

## Before you share

- Open the list in the export window: is anything in it you didn't mean to give away?
- Only share what you drew or may share. **Never put the game's own pictures or other people's work in a pack.**
- Try it yourself: import it into an editor that has none of your things.
