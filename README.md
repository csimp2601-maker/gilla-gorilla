# Knuckle Island

A WebXR game where you move only by pushing off things with your hands. No build step.

**Play:** https://csimp2601-maker.github.io/gilla-gorilla/ (open it in a headset's browser for VR)

- `npm start`, then open http://localhost:8080
- `npm test` runs scripted hands against the real island
- Headsets only allow VR on https pages (or localhost), which is why this is hosted on GitHub Pages

| File | What it does |
| --- | --- |
| `js/locomotion.js` | Movement physics. Change `TUNE` at the top to change the feel |
| `js/world.js` | The island: every solid shape, the signs, the look |
| `js/input.js` | VR controllers, and pretend arms for keyboard, mouse and touch |
| `js/avatar.js` | The robot. Change `PAINT` for colours, and the part lists below it for shape |
| `js/sound.js` | Generated sounds |
| `js/main.js` | Game loop, menu, entering VR |

`vendor/` holds three.js 0.188.0 (MIT), minified.
