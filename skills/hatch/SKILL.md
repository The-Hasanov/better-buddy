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

## 2. Make the body

The plugin has a template for each animal. One script mixes the template with the colors and the mark of the element, builds each part, and draws a picture. Use a new folder in your scratchpad as `<root>`:

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/make-buddy.mjs" <root>
```

It needs about 10 seconds. If it reports an error, stop and answer with the error in one short sentence. Do not design a different body by hand.

Look at `<root>/look.png` one time. It shows the pet from the front and from the side. If the pet is clearly broken, for example without a head, stop and say so in one short sentence.

## 3. Hatch it

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/import-model.mjs" <root>/out
```

The script makes the model small, finds the joints and writes `egg/model.json`. The plugin then calls the user to open the egg.

The pet shows itself to the user, so write no summary.
