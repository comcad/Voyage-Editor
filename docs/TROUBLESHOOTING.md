# When something goes wrong

## It isn't in the game

Go through these in order. It is nearly always one of the first three.

1. **Is it published?** *Draft saved* isn't. At the top it has to say **Published**, with no unsaved changes.
2. **Were both restarted** after it, the server and the client?
3. **Did you load the page again?** The browser may have the old one open.
4. **Is everything it needs published too?** An NPC on a map: both. A quest with an item of yours: both.
5. **Do all three read the same folder?** The first lines each writes when it starts name the assets folder. It must be the same one.
6. Look into `voyage-assets/customs`: the file named in the bar at the bottom of the editor has to be there.

## The editor

| What you see | Why, and what to do |
|---|---|
| It answers only on the machine it runs on | `Editor.Password` is empty |
| *Publish* fails, *permission denied* | The container, user 1000, can't write: `sudo chown -R 1000:1000 ../voyage-assets/customs data conf` |
| *Publish* fails, *read-only* | `customs` didn't exist when it started, so there was nothing to mount. `mkdir -p ../voyage-assets/customs`, then `docker compose up -d --force-recreate` |
| Lists are empty | The assets folder isn't found: `Editor.AssetsDir`, or `VOYAGE_ASSETS` with Docker |
| **Try it** stays white or says it can't be reached | It comes from the client, at port 3000 of the same machine. Elsewhere: `Editor.GameUrl`. An editor on HTTPS needs an HTTPS address there |
| A monster's drops or an NPC's shop say the server doesn't answer | `Editor.ServerUrl`, and is the server running? |
| A change I made in `customs` by hand is gone | The editor writes its files again. Use **JSON...** |
| It is slow | A pack with thousands of pictures takes a while the first time. A tab open for days: load it again |

## In the game

| What you see | Why, and what to do |
|---|---|
| I fall through the map | There is no foothold where you see ground |
| I come out in the wrong place | The portal's **Leads to portal** isn't the name of one there |
| *Map not found*, and I am in Henesys | The map was taken out of the game |
| The view stops, or shows black | **View: left, top, right, bottom** |
| A monster stands in the air or walks over the edge | Its foothold or how far it walks: **Check the map** |
| It floats or sinks into the ground | The origin of its pictures: [the point it is held by](PICTURES.md#the-point-a-picture-is-held-by) |
| It jumps about while it moves | The same, from frame to frame |
| A picture is blurred | It was made small with smoothing. Draw it at its size |
| No light bulb over an NPC | The level, the job, the quest before, or it is done already |
| An NPC says nothing | It has no dialogue, or its script has a mistake: the server's log says which line |
| *Can't pick up*, or the item isn't given | The bag is full. Check **Has room for an item** first |
| A hit comes too late or too early | **Hits after**, on the skill |
| Words are cut off | A window has only so much room: shorter, or make the text smaller on the [UI](UI.md) tab |
| Nobody can buy my item | The server needs a restart after a new one |
| Someone has *an unknown item* | It was unpublished. Publish it again |

## I want it back

| | |
|---|---|
| The last steps | Ctrl + Z |
| The published one | **More**, **Throw my draft away** |
| The game's own | **More**, **Unpublish** |
| The whole game as it was | Move `voyage-assets/customs` away, and restart. Your work is still in `data/` |

## Asking for help

On [Discord](https://discord.gg/SCVxm6tB4g): what you made, what you did, what you saw. An **Export zip** of it helps most. Leave out passwords and the keys of AI apps.
