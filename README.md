# Better Buddy: a 3D virtual pet for Claude Code

Better Buddy is a Claude Code plugin that puts a living 3D pet beside your terminal prompt. Hatch an egg, get a random creature, and let it keep you company while you code.

![A 3D baby dragon stands beside the Claude Code prompt. It says hello, is happy when Claude finishes a haiku, and answers when the user writes its name](docs/beside-prompt.gif)

Each buddy comes out of an egg. Run `/better-buddy` to open the playground, where all your buddies play together:

![Better Buddy, a 3D terminal pet for Claude Code. A legendary bunny comes out of an ice egg. Then a bunny, a panda, a dragon and a kappa play on the playground with a ball, a slide, a swing and an apple](docs/buddy.gif)

## Install the Claude Code plugin

```
/plugin install better-buddy --marketplace magikeras/better-buddy
```

Then run `/better-buddy` to get your first egg. It takes some minutes, and later eggs take less than one minute. Click the egg when it is ready.

## Your buddy

- **Each one is different.** 43 creatures, 8 elements, 4 rarities, and its own personality.
- **It reacts.** It watches you type, is happy when a turn ends well, and sleeps when nothing happens.
- **It talks.** Write its name in a prompt, and it answers.
- **It has friends.** Your buddies visit each other and play together.

Click your buddy to pet it. Click it four times quickly to tickle it.

### Hide it or change its size

Write a short prompt with its name, or use the command. The words can vary: "please hide, Mochi" also works. Claude does not get these prompts.

| Prompt | Command | Result |
|---|---|---|
| `Mochi hide` | `/better-buddy hide` | The buddy hides, also in new sessions |
| `Mochi come back` | `/better-buddy show` | The buddy comes back |
| `Mochi bigger`, `Mochi smaller` | `/better-buddy bigger` | The size changes by one step |
| `Mochi tiny` | `/better-buddy tiny` | Sets the size: `tiny`, `small`, `medium` or `large` |

## Kinds

| Egg | Command | Who comes out |
|---|---|---|
| Creature | `/better-buddy creature` | One of 43 animals, made by Claude 3D Builds |
| Car | `/better-buddy car` | A drift coupe, pickup, retro bubble car, police car or taxi. Its wheels turn while Claude works, it smokes at errors, and it spins when a turn ends well. It hatches at once, and its body uses no plan limits |
| Muse | `/better-buddy muse` | A confident hacker with headphones and high standards. She nods to the music while Claude works, takes the headphones off at errors, and gives you a high five. It hatches at once |
| Imp | `/better-buddy imp` | A tiny tempter: "skip the tests", "push on Friday". It argues with the Muse when they meet. It hatches at once |
| WTF | `/better-buddy wtf` | A cute animal with a foul mouth. It swears at bugs, never at you. Contains strong language |

You can also select an egg with `←` `→` on the playground. If an egg already waits, it comes first.

## The playground

Run `/better-buddy` again to see all your buddies.

| Input | Result |
|---|---|
| `←` `→` or click | Select a buddy or the egg |
| `Enter` | Take the buddy with you, or get a new egg |
| Click the grass, or `b` | Throw the ball |
| Click an apple | A buddy eats it |
| `r` | Change the name. Two buddies cannot have the same name |
| `s` | Change the size |
| `e` | Export the 3D model to `~/Downloads` (`.glb` and `.stl`) |
| `v` | Send the buddy to the void. This deletes it permanently |
| `Esc` | Go back to work |

The `.stl` file has small holes. Repair it in your slicer before you print.

## Requirements

- Claude Code 2.1.355 or later, in a terminal, in fullscreen mode (`/tui fullscreen`). The desktop app is not tested.
- A plan with [Claude 3D Builds](https://claude.com/blog/claude-3d-builds) (Pro, Max or Ultra). Eggs and talks use your plan limits.
- Node.js 22 or later.

The official `/buddy` pet can sit beside yours. If the terminal has room for only one, you see the official pet. To turn it off, run `/buddy` and select "no buddy".

The first egg copies the 3D Builds tool (19 MB) to your computer through a temporary private artifact. Claude Code asks you before it deletes the artifact.

## Privacy

A small Claude model on your own account writes what your buddies say to you and to each other. The model gets:

- short parts of your last prompt and of Claude's reply (400 characters each). The plugin first masks the credentials that it finds
- the last 12 lines between you and your buddy, which stay on your computer

To send nothing, turn off **Own voice** in the plugin settings. Your buddy then uses fixed lines.

## License

MIT. A fork of [Better Buddy](https://github.com/The-Hasanov/better-buddy) by Hikmat.
