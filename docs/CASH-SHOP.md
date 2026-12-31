# The Cash Shop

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

## Selling something you made, step by step

1. Publish the item itself.
2. **Cash Shop**, **Add an item...**, **Mine**, and pick it.
3. Say the price in NX, for how many days (0 is for good), how many at once, for men, women or both, and a sticker (NEW, SALE, HOT) if you like.
4. Drag it to the tab where it should be.
5. **Publish...** shows what changes. Go on.
6. Restart the server once, so it knows the new item. Prices and places later need no restart.

## What players pay with

NX Credit, Maple Points and NX Prepaid. As a GM you give some with `!givenx nx <player> <amount>` (`mp` or `np` for the others); voting and events are the [server's](https://github.com/comcad/Voyage-Server/tree/main/docs).

## Words

| | |
|---|---|
| **SN** | The number of an entry. An item can have several: one for a day, one for 90 |
| **Package** | One entry with several things in it |
| **On sale** | Whether it shows. Off sale it stays in the list |
