# 3d-racing-game
A realistic 3D browser racing game built with Three.js

## Sector VI (3D FPS prototype)

A first-person shooter built with Three.js, set in a desert combat zone.

### Run

No build step is needed. Serve the folder over HTTP (ES modules do not load from `file://`), then open the page:

```
python3 -m http.server 8000
```

Open http://localhost:8000 and click to play. Three.js is loaded from unpkg via the importmap in `index.html`, so an internet connection is required.

### Controls

- WASD move, Shift sprint, Space jump, mouse look
- Left mouse fire, right mouse scope (AWM and SVD), R reload, 1/2 switch between primary and sidearm, F reset the firing range
- T opens the Sector VI chat, Enter sends, Esc closes it

### Weapons

Primaries: M4A1, AK-47, AWM, MP5, SVD, M249, Remington 870 (8-pellet shotgun).
Sidearms: Glock 19, M17, Desert Eagle.

Choose one primary and one sidearm in the loadout menu before deploying. Weapons are defined in `WEAPONS` in `src/game.js`.

### Operations and training

- Eight operations, each with its own location, layout, cover, cactus and dune placement, troop count and sky (the last one is a night mission). They are defined in `OPERATIONS` in `src/game.js`. Each mission is complete when all hostiles are down.
- Firing Range: scored boards at 25, 50, 75, 100 and 150 m with no enemies. Press F to reset the boards.

### Assets

The current build uses procedurally generated placeholder geometry for the banded building, furniture, weapons, desert landscape, and camouflaged troops. No third-party models are bundled. To use licensed models, replace the builders in `src/game.js` (`buildBuilding`, `makeTroop`, `buildWeaponModel`) with a glTF loader, after checking each asset's license.

### Known limitations

- Enemies fire without line-of-sight checks.
- Troops do not move; they stand and shoot when within range.
