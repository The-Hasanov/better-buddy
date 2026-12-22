# Better Buddy

A living 3D pet that sits beside your Claude Code prompt. Each hatch gives you a random creature with a random personality, its own stats and its own voice. Claude designs its body with [Claude 3D Builds](https://claude.com/blog/claude-3d-builds).

![A fire egg, an ice egg and a chaos egg crack open. An otter and two axolotls come out, wave, dance and sleep](docs/buddy.gif)

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install better-buddy --marketplace The-Hasanov/better-buddy
```

Then hatch your buddy:

```
/better-buddy
```

An egg appears beside your prompt. Continue your work. The first egg needs some minutes, and later eggs need less than one minute. When the egg is ready, click it, and it cracks on the full screen. This uses your plan limits.

## What it does

- **It looks around.** It watches the message box while you type, and the chat while Claude works. It does not spin.
- **It feels things.** It jumps when a turn ends well, flinches at errors, dances, stretches, and sleeps when nothing happens.
- **It likes you.** Move the pointer over it and it follows. Click it to pet it. Click it four times quickly to tickle it. It counts, and you become friends.
- **It talks.** Say its name in a prompt and it answers in its own speech bubble. It remembers your last talks and comments on the work from time to time.
- **It has friends.** Your buddies visit each other, talk, and become best friends. Write the name of any buddy, and it comes and answers.
- **It cares.** It greets you in the morning, stays with you at night, and tells you to rest after a long session.
- **It has an element.** Water, fire, grass, light, chaos, electric, ice or rock. The egg shows it, and the element shapes the body, the mood and the voice.
- **It plays.** All your buddies live on a playground with a slide, a swing and a ball. They play, dance, run after each other and sleep. Throw the ball, and they run to catch it and throw it back. Select there the one that sits beside your prompt.
- **It is yours.** Change its size, or export its 3D model for a 3D app or a 3D printer.
- **It can be rare.** Most buddies are common or uncommon. A rare buddy glows on the playground, and a legendary one has a golden glow and sparks. Their eggs shine when they open.
- **It is unique.** 43 creatures, 8 elements, 16 traits, 5 stats and 4 rarities. Each creature has its own 3D template, and the element gives it colors and a small mark. Small differences in size, tail and colors make each hatch new. Stats change how it acts: a curious buddy looks around more, and a cheeky one teases you.

There is only one command: `/better-buddy`.

- If you have no buddy, you get your first egg.
- If an egg is ready, it opens on the full screen.
- If you have buddies, you see all of them on the playground:

| Key | Result |
|---|---|
| `←` `→` or a click | Select a buddy, or the egg in the nest |
| A click on the selected buddy | Pet it |
| A click on the grass | Throw the ball there. All buddies that are awake run for it |
| A click on an apple in the tree | The apple falls, and the nearest buddy eats it. A new apple grows after less than a minute |
| `b` | Throw the ball to the selected buddy |
| `Enter` | Take this buddy with you, or get the new egg. Your other buddies stay |
| `s` | Change its size: tiny, small, medium or large. The size is also for the place beside your prompt |
| `e` | Export its 3D model to `~/Downloads`: `.glb` with colors for 3D apps, `.stl` (60 mm) for a 3D printer. The `.stl` is a simple model with small holes, so repair it in your slicer before you print |
| `v` | Send it to the void. It waves, says goodbye, becomes ash and flies away. This deletes the buddy, its memories and its friendships, and you cannot undo it. The plugin asks you first |
| `Esc` | Go back to work |

## Requirements

- Claude Code 2.1.355 or later in the terminal, in fullscreen mode (`/tui fullscreen`). Earlier versions are not tested. The desktop app is not tested.
- A plan with Claude 3D Builds (Pro, Max or Ultra), and the artifact tools in the session. Node.js 22 or later.
- The first egg copies the 3D Builds tool to your computer (19 MB). It uses a temporary private artifact, and Claude Code asks you before it deletes it. Later eggs do not ask.

## Privacy

With **Own voice** on, the plugin sends short parts of your last prompt and of Claude's reply (400 characters each) to a small Claude model on your own account. It masks the credentials that it finds first. When two buddies meet, the same small model writes their talk. This counts toward your usage. Each buddy keeps its last 12 lines with you on your computer, and sends them again when it answers you. Turn **Own voice** off in the plugin's settings, and your buddy uses fixed lines and sends nothing.

## License

MIT
