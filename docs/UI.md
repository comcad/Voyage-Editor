# The UI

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
| Say where the game's menu opens | It stands over the button of yours that opens it, on every size of screen, by a click or by its key. A size with no such button has it over the nearest thing to one (the other menu's button, the options). Drag the menu by its frame to have it further off: that is kept as how far it is from the button. If it opens somewhere else, **The bar: menu** (or **shortcuts**), **Window**, **Put it over its button** puts it right for every size |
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

## The bar on larger screens

**The bar** has a **Size of the screen** chooser: it shows the bar as it stands on a screen of that size, with its quick slots beside it on a wide one. What you change goes for every size, until you press **Make a version for...**: that size, and those above it up to the next version, then have a bar of their own. Someone who changes Screen Size in the game gets the largest version that fits. The size is that of the Screen Size option divided by UI Size.

A picture you give one of the game's buttons is on it in every version. For another one in one version only, hide the button there and add your own picture.

A recoloured button that is used in many windows changes in all of them; the panel says in how many.

**Phone** at the top of the list shows **MOBILE UI**, on 31 screens of its own: the buttons and bars over the game, the menu, items, shops, conversations, settings, and the touch stick and buttons. Click a piece and change its colours, outline, corners, size, shadow and place, put a picture behind it (stretched, repeated, or as a frame whose corners keep their size), give a button another icon, or hide it. A piece's other states (picked, held down, greyed out) are beside its name. **Recolour** does the whole phone UI at once, and **Colours, one by one** changes a colour everywhere it is used. It is part of the same look: one look dresses both.

## A dark look in ten minutes

1. **UI**, **New...**, with a name.
2. Open any window, **Recolour**, **everything**, **Swap light and dark**. Move the sliders until you like it.
3. Look through Items, Equipment, Skills, a shop, a conversation. Where words are hard to read: **Text colours**.
4. **Phone**: do **Recolour** there too, or phones keep the old look.
5. **Try it**, then **Publish**, and restart the client.

## Bringing in the UI of another version

You need its pictures, as PNGs.

1. Begin with the window's background: click it, **Use a picture...**. If it is larger, let the window grow with it.
2. Give each button its picture for each state: normal, under the mouse, pressed, off.
3. Move the buttons to where they belong.
4. **Slots and tabs**: where the first slot is, and the step to the next.
5. Hide what the other version doesn't have, and add what it has with **+ Add**.
6. Do the bar at 800 by 600 first; then **Make a version for...** larger screens.

One window at a time. Until you publish, players keep what they have.

## Values you can show

**+ Add**, **Something from the game** lists all of them. In a text of your own they stand in braces, among your words:

```
HP {hp} of {maxhp}       {name}, level {level}       {mesos} mesos
```

**Put one in...** writes them for you. Many can be a text, a bar that fills, or a picture.
