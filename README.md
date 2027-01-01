# Chapter I: The White House

A first-person Three.js adventure, continued from the single-file `zork-chapter-one.html` prototype.
You explore a forest clearing and an abandoned white house, find a way in, go down through the
cellar, get past a troll and bring a painting back to the trophy case.

Models and sound are generated in code at load time. Eight key surfaces use photographic scans from
ambientCG; the rest are generated. The forest trees and their bark and leaf textures come from EZ-Tree,
and the two title typefaces from Fontsource. Everything is bundled by the build.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ on http://localhost:4173
npm test           # headless end-to-end playthrough (needs `npm run preview` running)
```

Node 18 or newer. Runtime dependencies: `three`, `postprocessing` (effects), `@dgreenheck/ez-tree`
(trees), `zzfx` (sound effects) and two `@fontsource` typefaces. `npm run build:single` writes one
self-contained HTML file to `dist-single/`.

## Deploy to Vercel

The repo is a standard Vite app, and `vercel.json` pins the settings:

```bash
npm i -g vercel
vercel            # preview deployment
vercel --prod
```

Or import the repository in the Vercel dashboard; the framework preset is detected as Vite
(build command `npm run build`, output directory `dist`). No environment variables are needed.

## Controls

| | Desktop | Touch |
|---|---|---|
| Move | WASD or arrow keys, Shift to run | left thumb (stick appears where you touch) |
| Look | mouse (click the view to capture it), or drag | right thumb drag |
| Use | E or Space | Use button |
| Lantern | F | Lantern button, or tap the lantern chip |
| Type a command | Enter, then type | tap the command line |
| Pause | Esc | ≡ |
| Journal (tasks and map) | book button | book button |
| Examine a carried item | click its icon | tap its icon |

The pause menu has sound, music, narrator, look speed, quality and a frame-rate readout.

The command line understands things like `look`, `inventory`, `examine sword`, `open mailbox`,
`move rug`, `light lantern` and `attack troll`.

Progress saves automatically to `localStorage`. The title screen offers Continue when a save exists.
Quality (low, medium, high) is picked from the device and can be changed in the pause menu or with
`?q=high` in the URL.

## Project layout

```
index.html              UI shell
src/main.js             boot, main loop, carried lantern and sword
src/ui.js, style.css    HUD, log, prompts, overlays
src/engine/
  renderer.js           WebGL renderer, post chain (GTAO, light shafts, bloom, grade), quality tiers
  textures.js           procedural PBR texture library (albedo, normal, roughness)
  mats.js               shared materials, world-scaled UV helpers, anti-tiling macro variation
  noise.js              seeded noise
  audio.js              synthesised ambience, score, footsteps and effects (Web Audio + ZzFX)
  narrator.js           spoken narration through the browser's speech synthesis
  input.js              keyboard, pointer lock, touch
src/game/
  state.js              save data
  game.js               rules, parser, lantern and darkness, the troll fight, travel between zones
  player.js             movement, collision response, head bob
  text.js               all prose
src/world/
  outdoor.js            terrain, sky, forest, clearing
  house.js              house exterior
  interior.js           living room and kitchen
  cave.js               cellar, troll room, gallery, studio (signed-distance field + marching cubes)
  vegetation.js         tree, grass, fern and rock generators
  props.js, troll.js    object and character models
  dressing.js, cellar.js  set dressing for the house and cellar
  life.js               crow, path birds, falling leaves
tests/                  headless browser tests and screenshot tooling
docs/                   design notes, verification report, limitations
```

See `docs/DESIGN.md` for how the world is built, `docs/VERIFICATION.md` for what was tested and how,
and `docs/LIMITATIONS.md` for what is not done.

## Rights

The game design this project adapts comes from Zork I, whose source code Microsoft and Activision
released under the MIT License in November 2025. That licence covers the source code. It does not
cover the Zork name or other trademarks, packaging or marketing material.

- All prose in `src/game/text.js` was written for this project. None of it is copied from the original.
- All models, textures and sounds are original and procedural.
- The on-screen title is one constant, `TITLE` in `src/game/text.js`, carried over from the prototype.
  Check the trademark position before a public or commercial release under that name, or change it.

Surface scans (siding, floorboards, plaster, brick, rock, planks, forest floor, path) are from ambientCG
and are CC0. `tests/prep_textures.py` records which assets were used and how they were graded.
EZ-Tree, postprocessing, ZzFX and Three.js are MIT licensed; the Fontsource typefaces are OFL.
