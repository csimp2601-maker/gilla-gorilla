# Gilla Gorilla

A WebXR game where you move only by pushing off things with your hands. No build step.

**Play:** https://csimp2601-maker.github.io/gilla-gorilla/ (open it in a headset's browser for VR)

## Download

| For | File |
| --- | --- |
| VR headset (Quest 2 and newer) | [gilla-gorilla-vr.apk](https://github.com/csimp2601-maker/gilla-gorilla/raw/main/download/gilla-gorilla-vr.apk) |
| Windows PC (mouse and keyboard) | [gilla-gorilla-pc.exe](https://github.com/csimp2601-maker/gilla-gorilla/raw/main/download/gilla-gorilla-pc.exe) |

[How to install them](https://csimp2601-maker.github.io/gilla-gorilla/download/)

## Working on it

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

## Quest app

The app is a small shell that opens the game from this site, so game changes need no new APK. `download/` is the page that offers it.

- `app/twa-manifest.json` holds its name, version and address. Build it with Meta's `@meta-quest/bubblewrap-cli` (target Android 34) and sign it with the original key. That key is not in this repo; an APK signed with another key cannot update the installed one.
- It opens in a window. To open straight into VR instead, set `horizonOSAppMode` to `immersive`, and first put `app/assetlinks.json` online at `https://csimp2601-maker.github.io/.well-known/assetlinks.json` (that address needs a repo named `csimp2601-maker.github.io`). Without that file an immersive app does not open.

## PC app

`desktop/` wraps the same game files in Electron. `cd desktop && npm install && npm run build` makes `desktop/dist/gilla-gorilla-pc.exe`; copy it to `download/`. The game is copied inside, so rebuild it after changing the game.

`fonts/` holds Saira and Saira Condensed (Open Font License). `vendor/` holds three.js 0.188.0 (MIT), minified.
