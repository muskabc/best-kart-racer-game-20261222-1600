# Prism Peak Kart Rally

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/muskabc/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/muskabc/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

An original top-down kart racer built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Eight racers, three laps of the Prism Peak Circuit, prism item boxes,
drift-boosts, and one very questionable dirt shortcut. Everything is
drawn and synthesised in code — no image, font or audio files, and the
game makes no network requests.

## Play

Serve the `game/` folder with any static HTTP server, or use the bundled
one:

```sh
node serve.ts        # then open http://localhost:8080
```

Pick your racer and a cup (Sunday Cruise, Rally, or Summit Cup), then
race. You start sixth on the grid; the other seven racers are AI rivals
who follow a racing line, drift the long bends, defend their position,
use items with human-ish hesitation, and occasionally gamble on the
shortcut.

## Controls

| Action | Keys |
| --- | --- |
| Drive / brake / reverse | `W` `A` `S` `D` or arrow keys |
| Drift | Hold `Shift` or `Space` while steering into a bend |
| Use item | `E` (also `F`, `Enter`, `Ctrl`) |
| Pause | `P` or `Esc` |
| Sound on/off | `M` |
| Restart / quit (pause & results) | `R` / `Q` |

Menus work with the mouse too: click a racer card, a cup, and START RACE.

## How it races

- **Drifting with intent.** Hold drift through a bend and the sparks
  change colour as the boost charges — white, then blue, then orange for
  the long hold. Release to fire the boost. A slide costs a little pace,
  so the fast line is a judgement call, not a reflex.
- **Items that flip races.** Prism boxes deal position-weighted items:
  leaders draw defensive tools (Prism Shield, Bubble Slick), the back of
  the pack draws comebacks (Triple Sunflare, Seeker Comet, Meteor Rush,
  Static Storm). A hit spins you exactly once, then you are driving again.
- **A track worth learning.** The circuit mixes a fast start straight, a
  climbing sweeper, a summit hairpin, a downhill kink and a chicane.
  Orange boost pads sit on corner exits, and a dirt chord cuts the
  hairpin bulge — much shorter, slower surface, only worth it with a
  boost burning. It is dashed on the minimap for racers who go looking.
- **Readable at speed.** Live position and lap counters, a standings
  tower with gaps, race clock and best lap, an item slot with roulette,
  a speedometer that calls out your drift charge, and a minimap with
  every racer as a coloured dot.
- **Feel.** Velocity is split into forward and sideways parts, so grip,
  slides, grass drag and dirt ruts all read clearly. Synthesised engine,
  item jingles and a four-bar music loop run through WebAudio; `M` mutes.

## Layout

- `game/` — the static game: `index.html` plus ES modules under
  `game/src/`, one job per file (track geometry, kart physics, AI,
  items, particles, audio, input, rendering, HUD, screens, race rules,
  screenshot scenes).
- `screenshots/` — four real renders of the game (grid, mid-race pack,
  charged drift, finish), taken with the deterministic `?shot=` scenes.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  make.fun library in `vendor/`.
- `serve.ts` — a tiny local static server for playing the game.
- `shots.json` — the screenshot scenes and their file names.

## Licence

MIT — see `LICENSE`.
