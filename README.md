# pokepet

A Pokémon partner for Claude Code. It lives in a small desktop window, like a desk pet, and shows the chat you have open as a battle scene. It evolves as the chat fills its context window, and it takes a special form, such as a Mega, after the chat is compacted. Its HP bar is your 5-hour usage limit, and the gender symbol shows whether your prompt cache is still warm.

![The pet window](docs/images/window.jpg)

**Version 1.2.0** · macOS · Claude Code desktop app or terminal

- [Install](#install)
- [What you see](#what-you-see)
- [Commands](#commands)
- [The window and its menu](#the-window-and-its-menu)
- [Partners](#partners)
- [Rare visitors](#rare-visitors)
- [Backgrounds](#backgrounds)
- [Files, network and privacy](#files-network-and-privacy)
- [Troubleshooting](#troubleshooting)
- [Uninstall](#uninstall)
- [Credits and legal](#credits-and-legal)

More reading: [How it works](docs/HOW-IT-WORKS.md) · [Examples](docs/EXAMPLES.md)

## Install

You need macOS and [Node.js](https://nodejs.org) (for `npm`, which setup uses to fetch the window's Electron).

At the prompt of a Claude Code terminal session:

```text
/plugin install pokepet --marketplace ifazren/pokepet
```

Answer `y` to add the marketplace, then press Enter to install for your user.

From a shell:

```bash
claude plugin install pokepet --marketplace ifazren/pokepet
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ifazren/pokepet`, then **Add plugin**.

This repository is private. Installing works for people who can read it on GitHub and whose Mac already has a git credential for github.com (an SSH key, or `gh auth login` followed by `gh auth setup-git`).

### First run

Open a new chat. The first time, pokepet sets itself up in the background and says so in a toast. It downloads the Pokémon sprites and the window's Electron into `~/.pokepet`, which takes about a minute. The window then opens by itself. Everything after that works offline.

If setup was interrupted, run `/pokepet setup` to finish it. The log is at `~/.pokepet/setup.log`.

## What you see

![A battle scene](docs/images/gen1-starters.png)

| Part | Meaning |
|---|---|
| **Pokémon** | Your partner, at the stage the chat has reached |
| **Lv** | How full the chat's context is: Lv1 is empty, Lv100 is where auto-compact starts |
| **HP bar** | How much of your 5-hour usage limit is left (green above 50%, yellow above 20%, red below). `??` until the first reply, or when your account reports no 5-hour limit |
| **♀ red** | The prompt cache is **hot**: the last request is still within its cache lifetime (5 minutes or 1 hour) |
| **♂ blue** | The prompt cache has gone **cold** |
| **Background** | A painted battle scene with its own small animation |

**How a partner grows.** A line with three stages shows its first stage below 40% context, its second from 40%, and its final stage from 75%. A line with two stages (most legendaries) changes at 50%. After a compaction, the partner takes its **special form** for the rest of that chat.

**The special-form rule.** The special form is the best form that has an animated sprite:
1. its **Mega**,
2. otherwise a **regional or other special form** (Hisuian Typhlosion, Alolan Raichu, Ash-Greninja, Gigantamax…),
3. otherwise its **Shiny**.

## Commands

Everything is under `/pokepet`:

| Command | Does |
|---|---|
| `/pokepet charmander` (any partner's key) | Picks your partner, here and for new chats |
| `/pokepet random-pokemon` | A random partner in each new chat |
| `/pokepet forest` (any background) | Picks the background |
| `/pokepet random` | A random background in each new chat |
| `/pokepet none` | No background |
| `/pokepet summon celebi` / `unown` / `jirachi` | Calls a rare visitor into this chat |
| `/pokepet summon off` | Sends the visitor away |
| `/pokepet window on` / `off` | Whether the window opens with new chats |
| `/pokepet dock` | Moves the pet into the Claude app's side panel (each chat shows its own pet there) |
| `/pokepet undock` | Sends it back to the desktop window. So does right-click → **Detach pet to desktop window** |
| `/pokepet setup` | Runs setup again (missing sprites, Electron) |

Partner keys are the base Pokémon's name in lower case, e.g. `bulbasaur`, `cyndaquil`, `froakie`, `rayquaza`, `typenull`. For Pikachu's line, use `pikachu`.

## The window and its menu

- **Left-drag** the pet to move the window. It remembers where you put it.
- **Right-click** the pet for the menu:
  - **Pokémon**: one submenu per generation (Gen 1–9), plus *Random each new chat*
  - **Background**: None, the seven paintings, or *Random each new chat*
  - **Rare visitor**: Celebi, Unown, Jirachi, or *Send it away*
  - **Settings**: *Always on top*, *Size* (Small, Normal, Large), *Open with new chats*
  - **Hide** and **Quit pet window**
- The **Poké Ball** in the menu bar shows or hides the window on a left-click and opens the same menu on a right-click.

**Side panel instead:** right-click the window → **Stick to Claude side panel**, or type `/pokepet dock`. The desktop window steps aside while the pet is docked. To take it back out, right-click in the Claude app → **Detach pet to desktop window**, or type `/pokepet undock`.

The window follows you. When you switch to another chat, it shows that chat's pet within about half a second. A menu pick applies to the chat on show, just like typing `/pokepet …` there.

## Partners

38 lines. Every one evolves with the context and changes form after a compaction.

| Gen | Starters | Others |
|---|---|---|
| 1 | Charmander → **Mega Charizard X** · Bulbasaur → **Mega Venusaur** · Squirtle → **Mega Blastoise** | Pichu → Pikachu → Raichu → **Alolan Raichu** · Mewtwo → Mega Mewtwo Y → **Mega Mewtwo X** |
| 2 | Chikorita → **Mega Meganium** · Cyndaquil → **Hisuian Typhlosion** · Totodile → **Mega Feraligatr** | |
| 3 | Treecko → **Mega Sceptile** · Torchic → **Mega Blaziken** · Mudkip → **Mega Swampert** | Groudon → Primal → **Shiny Primal** · Kyogre → Primal → **Shiny Primal** · Rayquaza → Mega → **Shiny Mega** |
| 4 | Turtwig, Chimchar, Piplup → **Shiny** final forms | Giratina → Origin → **Shiny Origin** |
| 5 | Snivy → **Shiny Serperior** · Tepig → **Mega Emboar** · Oshawott → **Hisuian Samurott** | Kyurem → White Kyurem → **Black Kyurem** |
| 6 | Chespin, Fennekin → **Shiny** · Froakie → **Ash-Greninja** | |
| 7 | Rowlet → **Hisuian Decidueye** · Litten, Popplio → **Shiny** | Cosmog → Cosmoem → Solgaleo → **Dusk Mane Necrozma** · Necrozma → Dusk Mane → **Ultra Necrozma** · Type: Null → Silvally → **Dragon Silvally** |
| 8 | Grookey, Scorbunny, Sobble → **Gigantamax** | Zacian → Crowned → **Shiny Crowned** |
| 9 | Sprigatito, Fuecoco, Quaxly → **Shiny** | |

Legendaries don't evolve, so they take their special form at 50% context and go Shiny in it (or swap forms) after a compaction.

## Rare visitors

![Rare visitors](docs/images/rare-visitors.png)

In about one new chat in twenty, a rare Pokémon turns up instead of your partner, for that chat only. Each one shows progress its own way:

- **Celebi, the time traveller.** The sky moves from dawn to noon to dusk to night as the context fills. A compaction rewinds time back to dawn with a sepia ripple, and Celebi turns Shiny.
- **Unown, the ancient message.** A row of Unown spells **C-L-A-U-D-E**, one letter per sixth of the context. A compaction breaks it into **? ! ?**.
- **Jirachi, the wish meter.** Seven wish stars light up one by one. It dozes early on, and glows when all seven are lit. A compaction grants the wish, the stars shoot into the sky, and Jirachi turns Shiny.

`/pokepet summon <name>` calls one any time.

## Backgrounds

![The seven backgrounds](docs/images/backgrounds.png)

Field, Cave, Sunset, Forest, Snow, Night and Volcano are AI-painted scenes, each with a looping animation that sits on what is painted: drifting clouds and butterflies, sparkling crystals, glitter on the sea, fireflies, falling snow, twinkling stars and a shooting star, rising embers.

## Files, network and privacy

pokepet keeps everything on your Mac:

| Where | What |
|---|---|
| `~/.pokepet/sprites/` | The Pokémon sprites, downloaded by setup |
| `~/.pokepet/runtime/` | The window's Electron (about 300 MB) |
| `~/.pokepet/setup.log` | The last setup's log |
| `/tmp/pokepet/` | Each chat's current scene for the window, the menu's catalog, and a per-chat status file |
| Electron's app-data folder | The window's position, size and on-top setting |

**Network.** Setup is the only time pokepet goes online. It downloads sprites from [PokeAPI's sprite collection](https://github.com/PokeAPI/sprites) on GitHub, falling back to the jsDelivr mirror of the same repository if GitHub doesn't answer, and fetches Electron through npm. Nothing about your chats leaves your Mac.

**What it reads from Claude Code.** Context fill, the 5-hour rate-limit reading, compactions and request timing, all through the mod API. It never reads your messages.

## Troubleshooting

| Symptom | Fix |
|---|---|
| No window appears | Run `/pokepet window on`. If setup never finished, run `/pokepet setup` and check `~/.pokepet/setup.log` |
| A Poké Ball instead of a Pokémon | That sprite isn't downloaded yet. Run `/pokepet setup` |
| The window shows another chat | It shows the chat the app drew last. Click into the chat you want |
| The menu's Pokémon list is empty | The catalog is written when a chat starts. Open a new chat, or run `/reload-plugins` |
| `electron: npm not found` in the setup log | Install Node.js, then run `/pokepet setup` |
| Something else | Each chat writes `/tmp/pokepet/<session>.status`, which holds the last drawing error, if any |

## Uninstall

```bash
claude plugin uninstall pokepet
```

Then quit the window from its menu, and remove the downloaded data:

```bash
rm -rf ~/.pokepet /tmp/pokepet
```

## Credits and legal

- Pokémon and all Pokémon character names, artwork and sprites are © Nintendo, Creatures Inc. and GAME FREAK inc. pokepet is an unofficial fan project. It is not affiliated with or endorsed by them. **This repository ships no Pokémon sprite files**: setup downloads them from [PokeAPI's sprites repository](https://github.com/PokeAPI/sprites) onto your own machine. The screenshots in `docs/images` show the pet in use.
- The battle backgrounds were AI-generated for this project.
- Built as a Claude Code mod (function hooks), with an Electron window.
- The code is under the [MIT License](LICENSE).
