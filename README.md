# Coral Cay Kart Clash

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600/badge.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Eight karts, three laps, one very smug coconut. A complete kart racer that
runs in a desktop browser from static files — no build step, no network
requests, every picture painted in code and every sound synthesised.

You start last on the grid at Coral Cay Circuit, a sunset island track with
a harbour sweep, a lighthouse bend, palm-grove S-curves, a downhill with a
packed-sand shortcut, and a hairpin before the gantry. Hunt down Pico,
Wren, Saffron, Bodo, Luma, Kiko and Tansy.

## Play

Serve `game/` with any static file server and open `index.html`:

```sh
python3 -m http.server --directory game
# then open http://localhost:8000
```

Add `?demo=1` to watch the demo driver race hands-free.

## Controls

| Input | Action |
| --- | --- |
| ▲ ▼ ◀ ▶ or WASD | drive & steer |
| SHIFT (hold, steering) | drift — release for a boost |
| SPACE / right-click | use the item you are holding |
| Mouse hold + move | accelerate & steer with the mouse |
| P / M / R | pause / mute / restart |

Hold the throttle just as the start lights go green for a launch boost —
too eager and you bog down.

## Items

Grab a `?` box and the game deals you a comeback tool, weighted by race
position: leaders mostly get defence, eighth place gets the weather.

- **🌶 Turbo Chili** — a mouthful of fire: big boost.
- **★ Starfruit** — golden and untouchable: boost + invincible.
- **◯ Bubble Shield** — one free mistake; blocks a spin, then pops.
- **● Coconut** — dropped behind you; whoever clips it spins once.
- **☁ Monsoon Cloud** — a private raincloud parks over the kart ahead.

Glowing boost pads and the packed-sand **SHORTCUT** on the downhill reward
a brave racing line. The HUD tracks lap, position, the gap to the leader,
your item, speed, drift charge and a live minimap.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/track.js` — the Coral Cay ribbon: curves, hills, item rows,
  boost pads, the shortcut, the minimap outline.
- `game/src/sprites.js` — every picture, painted onto offscreen canvases.
- `game/src/render.js` — the pseudo-3D renderer.
- `game/src/hud.js` — HUD, menu, countdown, results.
- `game/src/items.js` / `game/src/racers.js` — the item table and the grid.
- `game/src/audio.js` — procedural WebAudio: engine, marimba, fanfare.
- `game/src/main.js` — race director: input, physics, rival drivers.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
