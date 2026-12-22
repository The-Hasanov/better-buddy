---
name: hatch
description: Make the 3D model for the user's better-buddy pet with Claude 3D Builds, then hatch it. Use when the user runs /better-buddy, or asks to hatch, create or replace their buddy.
---

# Hatch a buddy

An egg wobbles beside the user's message box until `~/.claude/better-buddy/model.json` exists. Your job is to make that file.

Read `~/.claude/better-buddy/identity.json` first. It holds the name, the species and the `look`. If it does not exist, tell the user to run `/better-buddy`, and stop.

## 1. Design it with 3D Builds

3D Builds is an artifact type. Find it with the artifact tools (`list_types`, title "3D Builds"), create an artifact from it with the title `<name> the <species>`, and follow the instructions that it returns. If this session has no such tools, tell the user that 3D Builds needs a Pro, Max or Ultra plan and the artifact connection, and stop. Do not make a different model in its place.

The model is only a character on a screen. Nobody prints it. So use `units` metric, `couldInjure` false, and make no Try it, Build it or stress test.

The plugin moves the parts, so keep this contract:

- Z is up, the front looks toward -Y, the feet are on z = 0, and x = 0 is the center. The height is about 60 mm. The creature's own left is +X.
- Each instance in `main.asm` is one part with an exact name. Always make `body`, `head`, `eye_left` and `eye_right`. Add what the creature has: `ear_left`, `ear_right`, `arm_left`, `arm_right`, `leg_left`, `leg_right`, `wing_left`, `wing_right`, `tail`.
- A detail starts with the name of the part that it moves with: `body_belly`, `head_snout`, `head_horn_left`, `eye_left_shine`, `tail_tip`. A flipper is an `arm`. A gill or an antenna is an `ear`.
- Let each part go 5 mm or more into its neighbor, so that a turn of 25 degrees shows no gap. These overlaps are correct.

The user sees it at about 48 x 24 pixels, so make it cute and clear at that size:

- The head is about half of the height. Each eye is 20 to 25% of the head's height, dark, on the front of the head, with one white shine.
- Use round, soft shapes, a short snout, a belly in a light color, and stubby legs.
- Use 4 to 6 bright colors with strong contrast between neighbors. The arms must have contrast with the body or stand away from it. Avoid colors darker than `#555555`, except for the eyes.
- Use no detail smaller than 2.5 mm. Put the tail to one side, so that it shows from the front.

`example/` beside this file is a complete design that works, with the traps already solved: each part is drawn at its final place and is fixed to `world` with `same_way: true`, because an STL export uses the part's own axes. Left and right parts use a `side` parameter of 1 or -1.

Build it, look at the picture from the front and from the side, and improve it until it is cute. Then save it to the artifact.

## 2. Export it

With `$cad` as the 3D Builds command from its instructions, and `<out>` as a new folder in your scratchpad, export each instance:

```sh
$cad <root>/project --body <instance> --stl <out>/<instance>.stl
```

Write `<out>/parts.json`: `[{ "name": "head", "file": "head.stl", "color": "#2ec4a6" }]`, one entry for each instance, with the color from its part file.

## 3. Hatch it

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/import-model.mjs" <out>
```

The script makes the model small, finds the joints and writes `model.json`. The egg hatches some seconds later. If the script reports a missing part or too much detail, correct the design and export it again.

Then tell the user, in two or three short sentences, who hatched: the name, the species, one trait and the artifact link. Say that a click pets it, and that it answers when a prompt contains its name.
