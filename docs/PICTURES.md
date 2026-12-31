# Pictures, sounds and music

## What a picture should be

- **PNG** with a see-through background. GIFs, JPEGs and WebP are taken too; a GIF comes in as its frames.
- **As large as it is in the game.** Everything is drawn 1 to 1. A character is about 40 pixels wide and 65 high, an item's icon 32 by 32.
- **Facing left**, for anyone and anything that faces somewhere: the game turns it round for the other side.
- **Crisp.** The game's art is pixel art. A large picture made small looks soft; draw it at its size, or make it small without smoothing.

Names are letters, digits, `_` and `-`, up to 40 of them.

## Bringing them in

**Pictures...**, at the top of each tab, has the pictures for what is made there. Drop files on it, or a whole folder. Sort them into folders by dragging: a sword's frames together, for example. **Export zip** takes along the pictures a thing uses, and the others in their folder.

Or drop a file straight onto the place it is for: a frame, a piece of a window, an icon.

## Drawing

**Draw...** beside a picture opens it on the drawing board, **Draw one...** begins an empty one.

| Key | Tool | Key | Tool |
|---|---|---|---|
| B | Pencil | S | Select and move |
| E | Eraser | T | Text |
| G | Fill | D | Darker |
| L | Line | W | Lighter |
| R | Box | M | Mirror: both halves at once |
| C | Circle | `[` `]` | A smaller, a larger brush |

- **Alt + click** or the right button takes a colour from the picture.
- **+** and **-**, or the wheel, come closer and go away.
- Ctrl + C and Ctrl + V also take a picture from another program.
- There are layers, and the shades of the colour you have. For hair, skin and eyes the game's own shades are there.
- **Text** is typed onto the picture: font, height, bold, soft or sharp, with an outline.

## Making it move

Wherever something moves there are four ways to its frames:

| Way | For |
|---|---|
| **One picture that moves** | You have a single picture. Pick how. For a skill or an effect: spin, slash across, pulse, burst, circle around, rain down, flicker and more. For someone alive: breathe, hop, waddle, stretch, shake, float, swing |
| **Several pictures** | You drew the frames. They go in the order of their names: `walk_1`, `walk_2` |
| **A sheet** | One picture with all frames side by side. Say how many, and it is cut up |
| **A GIF** | Its frames and times come along |

### Animate

**Animate** shows it large, in its place: a sword in a hand, a monster on the ground.

- Pick a pose and a frame below. Drag the picture to its place, or use the arrow keys.
- **Size** in percent or in pixels, **turn**, **flip**, **draw on it**.
- Say whether a change is for this frame, this pose or everything.
- The frame before can show through, to see how far it moves.
- **Time** says how long a frame shows, in milliseconds. 100 to 150 is usual, 180 for someone who stands.

The game's pictures are never changed: what you touch becomes a picture of yours.

**Download GIF** saves it as it moves.

## The point a picture is held by

Each frame has a point, its *origin*, and the game puts that point where the thing is. For an NPC or a monster it is on the ground between the feet; for something worn it is the neck, the navel or the hand. If something jumps about while it moves, the origins of its frames differ. In **Animate** you put them right by dragging.

## Sounds

On a monster, a reactor or a skill, **Sounds**: listen to each, bring in an MP3, take one of the game's or silence it. A hit is best under half a second. Leave no silence at the start, or it comes late.

## Music

**Music...** on the Maps tab takes MP3s. A map plays yours like the game's: open its **Settings**, **Music**. The track goes round and round, so cut it where the end meets the beginning.

They are kept as the set `BgmCustom`; in JSON a track is `BgmCustom/<name>`.
