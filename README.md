# Sector VI

A browser first-person shooter built with Three.js. Hold a desert outpost against waves of hostile troops across dunes, banded sandstone buildings, and furnished interiors.

## Run

Double-click `index.html` to play. No server or install is needed.

The game is bundled into `dist/game.js`, a classic script, so it also works from `file://`. Browsers block module scripts and `fetch` from `file://`, which is why the bundle is a plain script.

Weapon `.glb` models are loaded with `fetch`, which `file://` blocks. To use them, serve the repository root over HTTP instead, for example `python3 -m http.server 8000`, then open http://localhost:8000.

After changing anything in `src/`, rebuild the bundle with `npm install` (once) and `npm run build`.

Furniture in the buildings (table, dining chairs, steel shelf) uses CC0 models from Poly Haven via the `fitout-assets` package. The files live in `assets/furniture/` and are bundled into `dist/game.js`. Each has a SHA-384 checksum from the package, and the authors are listed in `assets/furniture/LICENSES.md`. Crates and cabinets are still procedural boxes.

Three.js 0.160.0 is vendored under `vendor/three/` (MIT, see `vendor/three/LICENSE`), so no internet connection is needed.

## Mission

Clear three waves of hostile troops (8, 12, then 16 kills). The HUD shows the current wave and kill progress. Clearing the last wave shows SECTOR SECURED; dying shows MISSION FAILED. Click to restart either way.

## Enemies

- **Soldier** – infantry rifleman, mid range
- **Breacher** – armored close-range shotgunner
- **Drone** – low-altitude quadrotor, hovers and fires light rounds
- **Tank** – slow armored vehicle with a heavy cannon
- **Fighter Jet** – orbits overhead at altitude and fires missiles; when destroyed it falls

Wave 1 spawns soldiers and drones, wave 2 adds breachers and tanks, and wave 3 adds fighter jets.

## Controls

- WASD move, Shift sprint, Space jump
- Mouse aim, left click fire, R reload
- 1 M4A1 · 2 AK-47 · 3 AWM · 4 Glock 19 · 5 M17

## Project layout

- `index.html` – page, HUD, start overlay, import map
- `src/game.js` – scene, terrain, buildings, weapons, troop AI, player controls
- `assets/models/` – optional `.glb` weapon models
- `assets/images/` – original SVG art: title banner, weapon icons (shown in the HUD), and enemy icons (shown on the start screen)

## Weapon models

Each weapon loads `assets/models/<id>.glb` if present (`m4a1`, `ak47`, `awm`, `glock19`, `m17`). The model is scaled to fit and should have its barrel pointing down the −Z axis. If a file is missing or fails to load, a built-in placeholder model is used.

Only add models whose licenses allow redistribution in this repository.
