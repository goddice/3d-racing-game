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
- Left mouse fire, right mouse scope (AWM), R reload, 1-5 switch weapon
- T opens the Sector VI chat, Enter sends, Esc closes it

### Weapons

M4A1, AK-47, AWM, Glock 19, and M17 (`WEAPONS` in `src/game.js`).

### Assets

The current build uses procedurally generated placeholder geometry for the banded building, furniture, weapons, desert landscape, and camouflaged troops. No third-party models are bundled. To use licensed models, replace the builders in `src/game.js` (`buildBuilding`, `makeTroop`, `buildWeaponModel`) with a glTF loader, after checking each asset's license.

### Known limitations

- Enemies fire without line-of-sight checks.
- Troops do not move; they stand and shoot when within range.
