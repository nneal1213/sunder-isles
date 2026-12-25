# Sunder Isles

Game that Julius and I used to play

A two-player, turn-based catapult game for one shared computer, drawn like an old illustrated sea map. Plan on a top-down map, then step behind the catapult and judge the shot by eye.

**Version 1.0.2 (basic version)**

- 1.0.2: removed the pull-back bar, so power is judged by eye.
- 1.0.1: new graphics only. Ink-stroked cliffs and craters, a shoreline, shadows, 3D trees and a clearer aiming view. The rules are unchanged.
- 1.0: first complete version.

## Two modes

- **Classic** is `index.html`: the game as described below.
- **Advanced** is in `advanced/`: a first test build on the way to version 2.0. See [Advanced](#advanced-first-test-build).

## Play

Open `index.html` in a modern browser. There is nothing to install or build. You need an internet connection the first time, because the page loads Three.js and its fonts from the web.

## Rules

1. Each player secretly places a keep and three catapults on their own island.
2. Players take turns. Pick a catapult on the map and press **Take aim**.
3. Drag down to pull, drag sideways to turn, and let go to fire. Push back up to cancel.
4. The wind changes once per round. Read it from the flag, the clouds, the arrow and the sound.

You lose when any one of these happens:

- Your keep takes the number of hits chosen at the start (1 to 6).
- You lose the share of land chosen at the start (20% to 90%).
- Your last catapult is wrecked.

### Keyboard controls while aiming

| Key | Action |
| --- | --- |
| Left / Right | Turn |
| Down / Up | Pull more / less |
| Shift | Hold for finer control |
| Space | Fire |
| Escape | Back to the map |

## Tuning

The main settings are in the `TUNE` object at the top of the script in `index.html`, including island distance, crater size, gravity, launch speed and wind strength.

## How it works

- Everything is in one file: `index.html`.
- [Three.js](https://threejs.org) r128 draws the first-person view. The map is a flat canvas.
- Both views read the same data. The land is a signed distance field: a coastline with round holes subtracted.
- All drawings and sounds are made by code. There are no image or audio files.

## Advanced (first test build)

Classic's rules on a new random map every match. It exists to answer one question: are random maps with hills fun?

- **Random maps.** Two different islands, balanced for land, high ground, shelter and room to build. Unfair pairs are thrown away. Preview a map and ask for another before anyone places a piece.
- **Hills.** They hide pieces from first person, shelter what is behind them and give extra height to shoot from. A hit blasts a hill lower. Only once it is nearly flat does the land there sink.
- **Two shots.** The normal shot is a little flatter than Classic's, so hills can stop it. The high shot drops behind them, but takes longer to land. Hillsides are never steeper than the high shot can reach, so no spot is safe forever.

### Opening it

Advanced is split into several files, which browsers only load from a web address. To run it on your own computer, open a terminal in this folder, run `python3 -m http.server`, and go to <http://localhost:8000>.

### Its files

| File in `advanced/js/` | Job |
| --- | --- |
| `settings.js` | Every number to tune |
| `generator.js` | Makes random maps and rejects unfair ones |
| `terrain.js` | Shape of the ground: coast, hills, craters |
| `rules.js` | Setup, boulder flight, damage, winning |
| `paint.js`, `art.js` | Island pictures and ink drawings |
| `map.js`, `view.js` | Top-down map, first-person view (Three.js 0.188.0) |
| `sound.js`, `main.js` | Sound, menus and turns |

`settings.js`, `generator.js`, `terrain.js` and `rules.js` never touch the drawing code, so they can later run the same match on two computers.

After changing the maps or shots, run `node advanced/test/maps.mjs`. It checks that maps are fair and that every spot tested can be hit.

## Ideas for the advanced version

Terrain and height, larger natural-looking islands, starting resources, supply chains, building and gathering, weather, different battlegrounds, random events and unlocks.
