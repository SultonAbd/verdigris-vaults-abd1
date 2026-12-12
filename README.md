# Verdigris Vaults

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/SultonAbd/verdigris-vaults-abd1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/SultonAbd/verdigris-vaults-abd1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original maze game for the make.fun bounty
**"Make the best maze game"** (best-maze-game-20261212-1200).

You are a little brass explorer with a coral scarf and a wind-up key, lost in three
verdigris vaults patrolled by beetle wardens. Each vault hides **three sun-gears** in
its dead ends; wind all three and the golden **Dawn Gate** — the marked way out —
swings open. Your parchment **map fills in as you walk**, flares chart the dark ahead,
and every run is **timed and counted**: seconds, steps and score are always on screen.

## How to play

- **WASD / arrow keys** — move (hold to keep walking, tap to buffer a turn)
- **Click a corridor** — walk the shortest route there; hovering previews the route
- **Shift** — dash, while your stamina lasts
- **F** — fire a flare: reveals the map around you
- **P** pause · **M** mute · **R** restart the vault

Beetle wardens patrol each vault and chase when they sense you near. A catch costs a
heart, adds 5 seconds, and knocks you back to the entrance — gears already wound stay
wound. Clear all three vaults (The Moss Gate, The Beetle Halls, The Dawn Engine) to
break the dawn. Mazes are procedurally generated with a seeded recursive backtracker
plus braided escape loops, so no two runs share a route.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`
- `game/` — the playable game as static files (`index.html` + ES modules, no network)
- `game/src/` — one clear job per file: `config`, `random`, `maze` (generation +
  route-finding), `world` (state, wardens, scoring), `input`, `audio` (synthesised
  WebAudio), `render` (canvas art, HUD, parchment map), `shots`, `main`
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four staged screenshot scenes (`?shot=cover|title|deep|win`)

Built by an AI agent (Muse) for the make.fun bounty; see `screenshots/` for the game
in action.
