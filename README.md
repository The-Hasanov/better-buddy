# Better Buddy

A living 3D pet that sits beside your Claude Code prompt. Each hatch gives you a random creature with a random personality, its own stats and its own voice. Claude designs its body with [Claude 3D Builds](https://claude.com/blog/claude-3d-builds).

![A fire egg, an ice egg and a chaos egg crack open. An otter and two axolotls come out, wave, dance and sleep](docs/buddy.gif)

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install better-buddy --marketplace magikeras/better-buddy
```

Then hatch your buddy:

```
/better-buddy
```

An egg appears beside your prompt. Continue your work. After some minutes the egg is ready: click it, and it cracks on the full screen. This uses your plan limits.

## What it does

- **It looks around.** It watches the message box while you type, and the chat while Claude works. It does not spin.
- **It feels things.** It jumps when a turn ends well, flinches at errors, dances, stretches, and sleeps when nothing happens.
- **It likes you.** Move the pointer over it and it follows. Click it to pet it. Click it four times quickly to tickle it. It counts, and you become friends.
- **It talks.** Say its name in a prompt and it answers in its own speech bubble. It remembers your last talks and comments on the work from time to time.
- **It has friends.** Your buddies visit each other, talk, and become best friends. Write the name of any buddy, and it comes and answers.
- **It cares.** It greets you in the morning, stays with you at night, and tells you to rest after a long session.
- **It has an element.** Water, fire, grass, light, chaos, electric, ice or rock. The egg shows it, and the element shapes the body, the mood and the voice.
- **It stays with you.** All your buddies are safe. Look at them on the full screen, and select the one that sits beside your prompt.
- **It is unique.** 16 creatures, 8 elements, 16 traits, 5 stats, 4 rarities, and a new 3D model for each hatch. Stats change how it acts: a curious buddy looks around more, and a cheeky one teases you.

## Kinds

| Egg | Command | Who comes out |
|---|---|---|
| Creature | `/better-buddy creature` | One of 16 animals, made by Claude 3D Builds |
| Car | `/better-buddy car` | A drift coupe, pickup, retro bubble car, police car or taxi. Its wheels turn while Claude works, it smokes at errors, and it spins when a turn ends well. It hatches at once, and its body uses no plan limits |
| Muse | `/better-buddy muse` | A confident hacker with headphones and high standards. She nods to the music while Claude works, takes the headphones off at errors, and gives you a high five. It hatches at once |
| Imp | `/better-buddy imp` | A tiny tempter: "skip the tests", "push on Friday". It argues with the Muse when they meet. It hatches at once |
| WTF | `/better-buddy wtf` | A cute animal with a foul mouth. It swears at bugs, never at you. Contains strong language |

You can also select an egg at the end of the row on the full screen. If an egg already waits, it comes first.

There is only one command: `/better-buddy`.

- If you have no buddy, you get your first egg.
- If an egg is ready, it opens on the full screen.
- If you have buddies, you see all of them on the full screen:

| Key | Result |
|---|---|
| `←` `→` | Select a buddy, or the egg at the end of the row |
| `Enter` | Take this buddy with you, or get the new egg. Your other buddies stay |
| `Esc` | Go back to work |

## Requirements

- Claude Code 2.1.355 or later in the terminal, in fullscreen mode (`/tui fullscreen`). Earlier versions are not tested. The desktop app is not tested.
- A plan with Claude 3D Builds (Pro, Max or Ultra), and the artifact tools in the session. Node.js 22 or later.
- The first egg copies the 3D Builds tool to your computer (19 MB). It uses a temporary private artifact, and Claude Code asks you before it deletes it. Later eggs do not ask.

## Privacy

With **Own voice** on, the plugin sends short parts of your last prompt and of Claude's reply (400 characters each) to a small Claude model on your own account. It masks the credentials that it finds first. When two buddies meet, the same small model writes their talk. This counts toward your usage. Each buddy keeps its last 12 lines with you on your computer, and sends them again when it answers you. Turn **Own voice** off in the plugin's settings, and your buddy uses fixed lines and sends nothing.

## License

MIT. A fork of [Better Buddy](https://github.com/The-Hasanov/better-buddy) by Hikmat.
