# Saltwind Post — a dawn mail run over the Amber Isles

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/zws0a929/flight-game-20261220/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/zws0a929/flight-game-20261220/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

You fly the Amber Isles postal service's little cream-and-teal mail plane
at first light. Four sorties: thread the glowing guide rings between
islands, mind fuel, gusts and airframe damage, then grease the landing
on a named strip for a letter grade from the harbourmaster.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any
static server). No network, no build step.

- **← → / A D** bank and turn · **↑ ↓ / W S** climb and descend
- **Shift / Ctrl** throttle · **Space** air brake · **F** flaps
- **Mouse** steers too · **P** pause · **M** mute · **Enter** confirm

Throttle and pitch trade speed for height: climb too greedily and she
stalls; dive too hard and overspeed shakes the airframe apart. Flaps
lower the stall for the approach but add drag. Fuel burns with
throttle, wind drifts your track and gusts shove you off the ring line,
so every sortie is a small set of decisions. Touchdowns are graded on
sink rate, speed, centreline and heading — an S means the birthday cake
never even slid.

## Layout

- `game/src/config.js` — constants, palette, math helpers
- `game/src/input.js` — keyboard + mouse steering
- `game/src/world.js` — the Amber Isles heightfield, runways, surfaces
- `game/src/missions.js` — the four sorties and landing grading
- `game/src/physics.js` — flight model, wind, fuel, damage, touchdowns
- `game/src/audio.js` — WebAudio engine, slipstream and chimes
- `game/src/render.js` — chase camera, terrain mesh, rings, the aeroplane
- `game/src/hud.js` — lit instrument panel, HUD, title/results cards
- `game/src/main.js` — game flow, scoring, screenshot staging (`?shot=1..4`)
- `main.ts` — hands `game/` + `screenshots/` to `/output` with `dossier.json`

MIT licensed. An original game: its own islands, aeroplane, post and
harbourmaster.
