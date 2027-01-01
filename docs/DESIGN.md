# Design notes

## Scope of this pass

The prototype covered one loop: mailbox, boarded door, kitchen window, kitchen, living room (lantern,
sword, rug, trapdoor, trophy case), cellar, troll room, gallery, studio, and the chimney back up.
This pass keeps that loop and rebuilds how it looks, sounds and plays. No rooms beyond it were added.

## World structure

Three zones, each a Three.js scene built once and cached:

| Zone | Contents | Notes |
|---|---|---|
| `outdoor` | clearing, all four sides of the house, forest | one continuous walkable terrain, 80 × 76 m playable |
| `house` | living room and kitchen | one continuous interior, joined by a doorway |
| `cave` | cellar, troll room, gallery, studio | one continuous underground space |

Moving between zones (window, trapdoor, chimney) uses a short fade with an audio crossfade.
Inside a zone there are no loads; room names change as you walk.

Compass: +x is east, −z is north. The boarded front door faces west and the usable window is on the
east wall, so the player has to walk around the house to get in.

## Rendering

- Physically based materials throughout. Textures are generated per material as albedo, normal and
  roughness maps from tileable noise (`engine/textures.js`), then modulated by a low-frequency
  world-space layer so repeats are not visible on large walls.
- Outdoor light: analytic sky, an environment map baked from it, one shadow-casting sun that follows
  the player, exponential fog.
- Post chain: MSAA scene pass, ground-truth ambient occlusion, a radial light-shaft pass driven by
  the sun's screen position, bloom, ACES tone mapping, then vignette and grain.
- Trees: recursive branch generator producing a tube-mesh skeleton plus alpha-tested leaf cards with
  outward-facing normals, back-lit translucency and wind sway. Five generated variants are instanced.
- Underground: rooms and tunnels are defined as a signed-distance field (rounded boxes and capsules
  perturbed by 3D noise) and meshed with marching cubes. The same field is used for collision, so
  what you see is what you bump into. Rock is shaded with triplanar albedo, roughness and normals.
  The gallery and studio are built rooms set inside the rock.
- Indoors: the sun really shines through the gaps between the boards (shadow-mapped), with additive
  light sheets and dust for the visible beams.
- The lantern is a shadow-casting spotlight plus a fill light carried on the camera.

## Quality tiers

| | low | medium | high |
|---|---|---|---|
| Render scale | 0.75 | 1 | 1 |
| Shadow map | 1024 | 2048 | 4096 |
| MSAA | off | 2× | 4× |
| Ambient occlusion | off | off | on |
| Bloom, light shafts | off | on | on |
| Grass and tree density | 30% / 60% | 60% / 85% | 100% |

Touch devices default to low.

## Audio

All sound is synthesised with the Web Audio API: three ambience beds (forest wind, muffled house,
cave drone) crossfaded by zone, a convolution reverb whose level follows the zone, surface-dependent
footsteps (grass, dirt, wood, rug, stone), and one-shot effects (mailbox, window, rug, trapdoor,
pickup, sword, troll, drips, birds).

## Game rules

- Score is out of 100 and each award can only be earned once.
- The underground is dark. Without the lantern you get a warning after a few seconds and are driven
  back upstairs if you stay.
- The troll blocks the two onward passages. It takes three hits with the sword; it hits back, and
  three wounds put you back at the cellar stairs. Without the sword you cannot hurt it.
- The chapter completes when the painting is placed in the trophy case.

## Adding a zone

A zone is an object with `scene`, `spawn`, `groundY(x,z)`, `blocked(x,z,r)`, `surface(x,z)`,
`roomAt(x,z)`, `interactables`, `refresh(state)` and `update(dt,t,player)`. Register its builder in
`main.js`, add room text in `game/text.js`, and handle its interaction ids in `Game.interact`.
