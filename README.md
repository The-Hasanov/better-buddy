# Better Buddy

A living 3D pet that sits beside your Claude Code prompt. Each hatch gives you a random creature with a random personality, its own stats and its own voice. Claude designs its body with [Claude 3D Builds](https://claude.com/blog/claude-3d-builds).

![Dumpling the baby dragon in 15 poses, and an egg](docs/poses.png)

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install better-buddy --marketplace The-Hasanov/better-buddy
```

Then hatch your buddy:

```
/better-buddy
```

An egg appears and wobbles while Claude makes the 3D model. This takes some minutes and uses your plan limits.

## What it does

- **It looks around.** It watches the message box while you type, and the chat while Claude works. It does not spin.
- **It feels things.** It jumps when a turn ends well, flinches at errors, dances, stretches, and sleeps when nothing happens.
- **It likes you.** Move the pointer over it and it follows. Click it to pet it. Click it four times quickly to tickle it. It counts, and you become friends.
- **It talks.** Say its name in a prompt and it answers in its own speech bubble. It also comments on the work from time to time.
- **It is unique.** 16 creatures, 16 traits, 5 stats, 4 rarities, and a new 3D model for each hatch. Stats change how it acts: a curious buddy looks around more, and a cheeky one teases you.

| Command | Result |
|---|---|
| `/better-buddy` | Hatch a buddy, or show its card |
| `/better-buddy new` | Hatch a new one. The old one stays in `~/.claude/better-buddy/friends` |

## Requirements

- Claude Code 2.1.355 or later in the terminal, in fullscreen mode (`/tui fullscreen`). Earlier versions are not tested. The desktop app is not tested.
- A plan with Claude 3D Builds (Pro, Max or Ultra), and the artifact tools in the session. Node.js 22 or later.

## Privacy

With **Own voice** on, the plugin sends short parts of your last prompt and of Claude's reply (400 characters each) to a small Claude model on your own account. It masks the credentials that it finds first. This counts toward your usage. Turn **Own voice** off in the plugin's settings, and your buddy uses fixed lines and sends nothing.

## How it works

1. `hooks/roll.ts` rolls the creature, the name, the personality and the stats.
2. The `hatch` skill tells Claude to design the creature in 3D Builds as separate parts: head, eyes, ears, arms, wings, tail.
3. `scripts/import-model.mjs` makes the STL files small, finds the joints and writes `~/.claude/better-buddy/model.json`.
4. `hooks/render.ts` draws the mesh with light and depth into block characters, and `hooks/behavior.ts` moves the parts.

## Develop

```sh
claude --plugin-dir .
claude plugin test .
claude plugin validate .
```

## License

MIT
