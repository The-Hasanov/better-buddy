---
name: hatch
description: Instructions for the better-buddy:hatcher agent, which makes the 3D body of a pet. Do not use this skill in the main conversation. When the user wants a new buddy, tell them to run /better-buddy.
user-invocable: false
---

# Hatch a buddy

An egg wobbles beside the user's message box until `~/.claude/better-buddy/egg/model.json` exists. Your job is to make that file.

Read `~/.claude/better-buddy/egg/identity.json` first. It holds the name, the species, the `look` and the `element`. If it does not exist, or if `egg/model.json` already exists, there is no work to do, so stop.

## 1. Get the 3D Builds tool

The plugin keeps one copy of the 3D Builds tool in `~/.claude/better-buddy/tool/`. Look there first:

```sh
cd ~/.claude/better-buddy/tool && shasum -a 256 -c cli.sha256 && ls artifact-type/kernel
```

If the checksum is correct and the kernel has `cad.mjs`, `partdown.md` and `piece-1.txt` to `piece-4.txt`, go to step 2. You need no artifact.

If not, copy the tool one time. An artifact is necessary only for this copy, and the user must not see it, so publish nothing to it:

1. Find the type with the artifact tools (`list_types`, title "3D Builds"). If this session has no such tools, stop, and answer that 3D Builds needs a Pro, Max or Ultra plan and the artifact connection. Do not make a different model in its place.
2. Create an artifact from it with the title `Better Buddy egg`. If the tool has an `auto_open` option, set it to `after_first_write`, so that the artifact does not open.
3. Copy these files from `artifact-type/` in the artifact to `~/.claude/better-buddy/tool/artifact-type/`: `cli.mjs`, `kernel/cad.mjs`, `kernel/partdown.md` and `kernel/piece-1.txt` to `kernel/piece-4.txt`.
4. Write `~/.claude/better-buddy/tool/cli.sha256` with one line: the checksum of `cli.mjs` from the instructions that the type returned, two spaces, and `artifact-type/cli.mjs`. Do the check above again. If it fails, stop.
5. Delete the artifact that you created, and no other artifact. Claude Code asks the user to confirm. If the user refuses, continue.

From the instructions of the type, use only its safety scope. Do not follow its steps to sketch, save, publish, start agents, or make tabs and tests.

## 2. Design it

Write the design in `<root>/project/`, where `<root>` is a new folder in your scratchpad. `example/` shows the Partdown format. Keep the file names as they are there, with `.part.txt` and `main.asm.txt`, and `partdown.md` in the kernel folder explains it: search for `**Sculpt**`. Design only the pet. Nobody prints it, so `design.json` is only this:

```json
{"v": 1, "title": "Buddy", "units": "metric", "couldInjure": false}
```

Build it with this command, called `$cad` below. Do the checksum check before the first build:

```sh
node ~/.claude/better-buddy/tool/artifact-type/cli.mjs <root>/project --picture <root>/look.png --view front,right
```

Ignore its notes about print, fits, tests and how to save. Only errors are important.

The plugin moves the parts, so keep this contract:

- Z is up, the front looks toward -Y, the feet are on z = 0, and x = 0 is the center. The height is about 60 mm. The creature's own left is +X.
- Each instance in `main.asm` is one part with an exact name. Always make `body`, `head`, `eye_left` and `eye_right`. Add what the creature has: `ear_left`, `ear_right`, `arm_left`, `arm_right`, `leg_left`, `leg_right`, `wing_left`, `wing_right`, `tail`.
- A detail starts with the name of the part that it moves with: `body_belly`, `head_snout`, `head_horn_left`, `eye_left_shine`, `tail_tip`. A flipper is an `arm`. A gill or an antenna is an `ear`.
- Let each part that moves (`head`, `ear`, `arm`, `leg`, `wing`, `tail`) go 5 mm or more into its neighbor, so that a turn of 25 degrees shows no gap. Small details go in 1 to 4 mm. These overlaps are correct.

### House style

All buddies are one family: a classic, soft toy animal, as from one good studio. A person must know the species in one second. The element is only a coat of color and one small mark. It never changes the anatomy.

Start from `example/`, because its proportions are correct. Copy it, and keep the shape of `body`, `body_belly`, `head`, `eye`, `eye_shine`, `arm` and `leg`, with changes of size and position of 10% at most. If you make the head wider, move the eyes with it. Then replace the dragon parts with the parts of the species.

- **Head:** about half of the height, wide and round. The eyes are large and dark, near the middle of the face, with one white shine.
- **Face:** always a light snout, muzzle, bill or face patch, and a small nose. Two small blush spots are good. Make no wide mouth and no teeth. A mouth is not necessary.
- **Species parts:** only those that the animal has, short, thick and round, and close to the body. The gills of an axolotl are three short, thick lobes on each side. Left and right are the same.
- **Never:** balls on stalks, antennas, tentacles, long thin tips, spikes around the head, a crown, a spiral tail, a second color on each tip, or more than one element mark.

### Colors

Read `${CLAUDE_PLUGIN_ROOT}/scripts/style.json`. It has the only colors that you can use for each element, and the size limits that the import measures. The example has its own old colors, so change the color of each part that you copy. Ignore the colors in `look`.

- `main`: select one of the two. It covers the body, the head and most of the other parts, about 60% of the buddy.
- `light`: the belly and the face patch.
- `second`: the arms and feet, or the ears and the tail. Not all of them.
- `accent`: the element mark, and at most one more small part.
- Use `shared` for the eyes, the shine and the blush. The nose uses the color of the eyes.

### One element mark

Select only one, smaller than a quarter of the head:

| `element` | The mark |
|---|---|
| `water` | a small round fin on the head, or a drop-shaped tail tip |
| `fire` | a small flame tuft on the head, or a flame-shaped tail tip |
| `grass` | a sprout with two leaves on the head, or one small flower beside an ear |
| `light` | a small star on the tail tip, or a soft star on the forehead |
| `chaos` | one ear in `second`, with the same shape as the other ear, or a small crescent on the forehead |
| `electric` | a short bolt-shaped tail, or a small zigzag tuft on the head |
| `ice` | three short, blunt crystals as a tuft on the head, or white fluffy cheeks |
| `rock` | two short stone horns, or three low, round plates on the back |

The user sees the buddy at about 48 x 24 pixels. Use no detail smaller than 2.5 mm. Put the tail to one side, so that it shows from the front.

`example/` beside this file is a complete design that works, with the traps already solved: each part is drawn at its final place and is fixed to `world` with `same_way: true`, because an STL export uses the part's own axes. Left and right parts use a `side` parameter of 1 or -1.

Build it, and look at the picture from the front and from the side. Ask yourself: is the species clear in one second, is it calm and sweet, and does it look like a brother or sister of the example? If one answer is no, remove details before you add new ones.

## 3. Export it

With `$cad` as `node ~/.claude/better-buddy/tool/artifact-type/cli.mjs`, and `<out>` as a new folder in your scratchpad, export each instance:

```sh
$cad <root>/project --body <instance> --stl <out>/<instance>.stl
```

Write `<out>/parts.json`: `[{ "name": "head", "file": "head.stl", "color": "#2ec4a6" }]`, one entry for each instance, with the color from its part file.

## 4. Hatch it

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/import-model.mjs" <out>
```

The script makes the model small, finds the joints and writes `egg/model.json`. The plugin then calls the user to open the egg. It also measures the design against the house style. If it reports a fault, correct the design and export it again. Do not change the limits.

The pet shows itself to the user, so write no summary.
