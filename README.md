# Better Buddy: a 3D virtual pet for Claude Code

Better Buddy is a Claude Code plugin that puts a living 3D pet beside your terminal prompt. Hatch an egg, get a random creature, and let it keep you company while you code.

![A 3D baby dragon stands beside the Claude Code prompt. It says hello, is happy when Claude finishes a haiku, and answers when the user writes its name](docs/beside-prompt.gif)

Each buddy comes out of an egg. Run `/better-buddy` to open the playground, where all your buddies play together:

![Better Buddy, a 3D terminal pet for Claude Code. A legendary bunny comes out of an ice egg. Then the bunny, a panda, a dragon, a leopard and a forklift play on the playground with a ball, a slide and a swing](docs/buddy.gif)

## Install the Claude Code plugin

```
/plugin install better-buddy --marketplace The-Hasanov/better-buddy
```

Then run `/better-buddy` to get your first egg. It grows for about one minute. Click the egg when it is ready.

## Your buddy

- **Each one is different.** 43 creatures, 8 elements, 4 rarities, and its own personality. The eye color, the ears, the smile, the freckles and the teeth also change.
- **It reacts.** It watches you type, is happy when a turn ends well, and sleeps when nothing happens.
- **It talks.** Write its name in a prompt, and it answers.
- **It has friends.** Your buddies visit each other and play together.

Click your buddy to pet it. Click it four times quickly to tickle it.

![The animals of Better Buddy, in their natural colors](docs/creatures.png)

### The rarity sets the colors

| Rarity | Chance | Colors of an animal |
|---|---|---|
| Common | 55% | Natural colors |
| Uncommon | 30% | A natural body, with details in the colors of its element |
| Rare | 12% | All colors of its element |
| Legendary | 3% | The colors of its element, with gold details |

![A lion cub and a panda, from common on the left to legendary on the right](docs/rarities.png)

### Hide it or change its size

Write a short prompt with its name, or use the command. The words can vary: "please hide, Mochi" also works. Claude does not get these prompts.

| Prompt | Command | Result |
|---|---|---|
| `Mochi hide` | `/better-buddy hide` | The buddy hides, also in new sessions |
| `Mochi come back` | `/better-buddy show` | The buddy comes back |
| `Mochi bigger`, `Mochi smaller` | `/better-buddy bigger` | The size changes by one step |
| `Mochi tiny` | `/better-buddy tiny` | Sets the size: `tiny`, `small`, `medium` or `large` |

## The playground

Run `/better-buddy` again to see all your buddies.

| Input | Result |
|---|---|
| `←` `→` or click | Select a buddy, the egg or the gift box |
| `Enter` | Take the buddy with you, or get a new egg |
| Click the grass, or `b` | Throw the ball |
| Click an apple | A buddy eats it |
| `r` | Change the name. Two buddies cannot have the same name |
| `s` | Change the size |
| `e` | Export the 3D model to `~/Downloads` (`.glb` and `.stl`) |
| `v` | Send the buddy to the void. This deletes it permanently |
| `Esc` | Go back to work |

You can print the `.stl` file of an animal. Cars, and animals from before version 1.0.1, can have small holes: repair them in your slicer first.

## The gift box

A gift box waits on the playground. Select it, then press `Enter` or click it again: a small living car comes out. You can open the gift one time only.

The car has eyes in its windshield and a smile on its bumper. While Claude works, its wheels turn and the exhaust makes small clouds. At an error, dark smoke comes out of the hood. When a turn ends well, it spins and the tires smoke. Select it on the playground to change its look:

| Key | Result |
|---|---|
| `c` | The next color: red, orange, yellow, green, blue, purple, white or black |
| `t` | The next style: SUV, sedan, muscle car, sports car, Formula 1 car, retro car, cyber car or forklift |

![The eight car styles: SUV, sedan, muscle car, sports car, Formula 1 car, retro car, cyber car and forklift](docs/cars.png)

## The Muse and the Imp

Two creatures in the eggs are not animals. The Muse is a hacker with headphones and high standards. The Imp whispers "skip the tests" and "push on Friday". They argue when they meet. If one of them is in your egg, it comes out at once.

## Requirements

- Claude Code 2.1.355 or later, in a terminal, in fullscreen mode (`/tui fullscreen`)
- For the best picture, use kitty, Ghostty or iTerm2 3.5 or later: the buddy and the playground then have real pixels. Other terminals show them with block characters.
- The Claude desktop app shows the buddy with small colored boxes. This is new, and it is not tested in the real app.
- Node.js 22 or later. It makes the 3D body of each animal on your computer. Eggs use no plan limits, but talks do.

The official `/buddy` pet can sit beside yours. If the terminal has room for only one, you see the official pet. To turn it off, run `/buddy` and select "no buddy".

Version 1.0.0 and earlier copied a tool of 19 MB to `~/.claude/better-buddy/tool`. The plugin does not use it now, so you can delete that folder.

## Privacy

A small Claude model on your own account writes what your buddies say to you and to each other. The model gets:

- short parts of your last prompt and of Claude's reply (400 characters each). The plugin first masks the credentials that it finds
- the last 12 lines between you and your buddy, which stay on your computer

To send nothing, turn off **Own voice** in the plugin settings. Your buddy then uses fixed lines.

## License

MIT. The plugin contains [Manifold](https://github.com/elalish/manifold) 4.0.0, which has the Apache-2.0 license (`scripts/vendor/manifold-3d/LICENSE`).
