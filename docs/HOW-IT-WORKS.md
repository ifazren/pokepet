# How pokepet works

pokepet has two halves:

1. **A Claude Code mod** (`hooks/`): function hooks that run inside every chat. It works out what the pet should look like and draws the scene.
2. **A desktop window** (`window/`): a small Electron app that shows the scene of the chat you have open.

```
 Claude Code chat (any number of them)            Desktop
 ┌────────────────────────────────────┐          ┌──────────────────┐
 │ hooks/register.tsx                 │          │ window/main.cjs  │
 │  session.measure → level, HP       │  scene   │  shows the chat  │
 │  turn.step       → cache heat      │ ───────▶ │  that drew last  │
 │  session.compact → special form    │ /tmp/    │                  │
 │  ui.render (band) → build + publish│ pokepet/ │  right-click menu│
 │  clock (0.8 s)   ← menu requests   │ ◀─────── │  → request.json  │
 └────────────────────────────────────┘          └──────────────────┘
```

## What the mod reads

| Hook | What it gives the pet |
|---|---|
| `session.measure` | Context tokens and the 5-hour rate-limit reading. **Lv** is tokens ÷ the auto-compact threshold (from `$.session.usage({ breakdown: 'summary' })`), so Lv100 is where compaction starts. **HP** is `100 − percentUsed` of the `five_hour` window |
| `turn.step` (main loop only) | When each request went out, and whether its cache write was the 5-minute or 1-hour kind. The cache is **hot** (♀) until that lifetime passes, then **cold** (♂). A 15-second clock tick re-checks it |
| `session.compact` | A real compaction of the main chat (not a subagent's, not a skipped one, not a `precompute`) switches the pet to its special form for the rest of the session |
| `session.start` | Restores your saved partner and background, rolls the 1-in-20 rare visitor, rolls random partner or background if you chose those, writes the menu's catalog, and opens the window |

State lives in `$.state` (per chat, survives mod reloads) and `$.store` (your choices across chats). The state contract is `types/index.d.ts`.

## Stages and special forms

Each line in `LINES` (in `hooks/register.tsx`) is `{ gen, stages, special }`:

```ts
charmander: { gen: 1, stages: ['Charmander', 'Charmeleon', 'Charizard'], special: 'Mega Charizard X' },
rayquaza:   { gen: 3, stages: ['Rayquaza', 'Mega Rayquaza'],             special: 'Shiny Mega Rayquaza' },
```

`stageIndex` picks the stage from the context fill: three stages split at 40% and 75%, two at 50%. After a compaction the line shows `special`.

`FORMS` maps every form's name to its sprite file and drawn height. `HOVERING` lists the forms that float above the base (Charizard, Rayquaza, Origin Giratina, Cosmog…).

## Drawing the scene

The scene is built as SVG strings, in layers:

1. **Backdrop**: a painted JPEG (`assets/bg/<name>.txt`, a data URL) cropped to fit, with that background's own SMIL animation drawn over it in the painting's coordinates (`FX` in `register.tsx`).
2. **Front**: the HP card (`hpCard`), the oval base, and the sprite: the animated GIF from `~/.pokepet/sprites/`, wrapped in an SVG sized from the GIF's header.
3. **Rare visitors** have their own front layers (`hooks/rare.ts`): Celebi's sky tint, Unown's letter row (one layer per letter), Jirachi's wish stars.

## How the window follows the chat you have open

The mod has no direct "this chat is on screen" signal. What it does have is this: the desktop app asks a chat to draw the band above its input only while that chat is shown.

So pokepet hooks `ui.render` for `AbovePrompt`, **returns an empty band** (so it takes no space in the chat), and uses the request as the signal:

- On every band draw, the chat writes its scene to `/tmp/pokepet/<session>.scene.json` (only when the scene changed) and the time to `/tmp/pokepet/<session>.seen`.
- The window polls that folder every 0.4 s and shows the chat with the newest `.seen`.
- When a chat ends, it writes `0` to its `.seen`, so a closed chat never wins.

## How the window's menu reaches a chat

The window can't call into Claude Code, so it writes a request file instead:

```json
{ "id": "1795…-k3x9", "session": "<chat on show>", "want": "forest", "at": 1795… }
```

Every chat checks `/tmp/pokepet/request.json` every 0.8 s. The chat whose session matches applies `want` exactly as if you had typed `/pokepet forest` (`applyPet`), once per request id, and only if the request is less than 10 seconds old. The menu's lists come from `/tmp/pokepet/catalog.json`, which each chat writes when it starts.

## Setup

The repository ships no Pokémon art. `tools/setup.sh` downloads it:

- every sprite listed in `tools/sprites.tsv` (`<file>\t<Showdown path>`), from PokeAPI's sprite collection on GitHub, falling back to the jsDelivr mirror. Files already there are skipped, so re-running only retries what failed.
- Electron, pinned to the version in `window/package.json`, into `~/.pokepet/runtime` via `npm` (running Electron's own `install.js` if npm skipped it).

The mod starts setup in the background on the first chat, while `~/.pokepet/setup.done` is missing, with a lock file so only one run goes at a time. When setup finishes, it opens the window.

## Adding a Pokémon line

1. Find the Showdown sprite paths on [PokeAPI](https://pokeapi.co): `https://pokeapi.co/api/v2/pokemon/<name>` → `sprites.other.showdown.front_default` (a shiny is `shiny/<id>`).
2. Add a line per sprite to `tools/sprites.tsv`: `<file>\t<path>`.
3. Add each form to `FORMS` (file and drawn height), and the line to `LINES` with its `gen`, applying the special-form rule.
4. Add the line's key to `Starter` in `types/index.d.ts`.
5. Run `/pokepet setup` to fetch the new sprites, then `claude plugin test .` and `claude plugin validate .`.

## Adding a background

1. Paint or generate a 3:2 scene with open ground in the lower right, shrink it to 480×320 JPEG, and save it as a data URL in `assets/bg/<name>.txt`.
2. Add an `FX` entry in `register.tsx` with its animation, positioned in a 240×160 frame (the painting's own coordinates).
3. Add the name to `BACKDROP_NAMES` and to `Backdrop` in `types/index.d.ts`.

## Testing

```bash
claude plugin test .      # the behaviour: stages, HP, cache heat, compaction, rare visitors, menu requests
claude plugin validate .  # the manifest, hooks and state contract
```
