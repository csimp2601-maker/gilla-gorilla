# Gilla Gorilla

A WebXR game where you move only by pushing off things with your hands. No build step.

**Play:** https://csimp2601-maker.github.io/gilla-gorilla/ (open it in a headset's browser for VR)

- `npm start`, then open http://localhost:8080
- `npm test` runs scripted hands against the real maps
- Headsets only allow VR on https pages (or localhost), which is why this is hosted on GitHub Pages

| File | What it does |
| --- | --- |
| `js/locomotion.js` | Movement physics. Change `TUNE` at the top to change the feel |
| `js/station.js` | The space station: every solid shape, neon, signs, sky |
| `js/world.js` | Collision, and the first map (add `#island` to the address to play it) |
| `js/surface.js` | Bevelled shapes, hull textures and baked lighting |
| `js/input.js` | VR controllers, and pretend arms for keyboard, mouse and touch |
| `js/avatar.js` | The robot's colours (`TEAMS`), pose, fingers and face |
| `art/parts.py` | The robot's shape, one function per piece. Run `python art/build.py` after a change to rebuild `models/` |
| `js/sound.js` | Generated sounds |
| `js/main.js` | Game loop, menu, entering VR |

`vendor/` holds three.js 0.188.0 (MIT), minified.
