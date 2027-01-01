# Verification

Everything below was run against the production build (`npm run build`, served with `npm run preview`)
in headless Chrome 159 with software WebGL 2 (ANGLE on SwiftShader/llvmpipe). No hardware GPU was
available, so image correctness was verified and frame rate was not.

## Live rendering
`tests/shots.mjs` drives the real page, teleports the player to named viewpoints and saves PNGs.
Views covered: title, start, house front, behind the house, forest, looking toward the sun, kitchen,
living room, trophy case, cellar, troll room, gallery, studio. A full set was rendered at the high
tier at 1280 × 720 and inspected at full resolution, then problem views were re-rendered after each
round of fixes.

    node tests/shots.mjs high shots/out            # all views
    node tests/shots.mjs medium shots/out troll    # one view

## Gameplay
`npm test` (`tests/playthrough.mjs`) plays the chapter through the real input path: key presses for
E and F, held W for walking, and the text parser. Last run: 26 of 26 checks passed.

It checks: start position; walking and being stopped by the house wall; mailbox and leaflet; the
front door staying shut; forcing and climbing through the window; taking lunch, garlic, lantern and
sword; walking through the interior doorway; lighting the lantern; rug, trapdoor and descent; walking
up the north passage and being stopped by rock; the troll barring the passages and being beaten with
the sword; taking the painting; the chimney route; placing the painting, chapter completion and a
score of 100 out of 100; a parser command; the save written to localStorage; being driven upstairs
after lingering in the dark; and no console errors.

The first run of this test found real faults that were then fixed: a cellar shelf blocked the north
passage, and a build error stopped the underground from generating.

## Frame-to-frame stability
`tests/flicker.mjs` captures three consecutive frames from six fixed viewpoints with the HUD and
film grain off, and `tests/flicker_diff.py` measures the change between neighbours.

| View | Mean change (of 255) | Pixels changing by more than 48 |
|---|---|---|
| cellar | 0.48 | 0.02% |
| gallery | 0.62 | 0.03% |
| living room floor | 0.70 | 0.04% |
| living room | 0.93 | 0.04% |
| house front | 2.47 | 0.50% |
| roof and trees | 2.58 | 1.20% |

Interior and underground views are stable. The outdoor figures come from wind-driven grass and leaf
movement along alpha-tested edges; no static surface showed z-fighting or shadow flicker.

## Independent critique
A separate reviewer agent, given only the first high-tier screenshot set, listed defects. Acted on:
black squares over the troll's eyes (glow sprites were being drawn into the ambient-occlusion
pre-pass), siding courses misaligned between wall segments, the easel crowding the studio entrance,
an over-bright gilt frame, crushed ceiling blacks indoors, over-saturated grass, sky blow-out when
facing the sun, one crack pattern shared by rock and troll skin, and an opaque trophy-case glass.
Not acted on: the open window showing a black interior, and the general simplicity of the gallery.

## Later rounds
After the first delivery the project gained touch-control changes, interior and cellar dressing, EZ-Tree,
the pmndrs effect chain, the journal, dusk lighting, wildlife and climbing motion. Each round was
checked with targeted renders and the tests below; the tables above describe the first delivery.

- `npm test`: last run passed every check, including the trapdoor shutting, the barred stairs and the
  refusal to descend without a light.
- `node tests/reach.mjs`: flood-fills each zone on a 0.2 m grid and confirms every destination can be
  walked to. It was added after dressing props twice blocked a route.
- A render-bisection of shadow casters found the cause of a large black disc in the gallery: the built
  rooms had not been carved from the rock, so tunnel ends bulged unseen into them.

## Not verified
- Frame rate and thermal behaviour on real desktop and phone GPUs.
- How the audio actually sounds.
- Touch controls on a physical device, Safari, and Firefox.
- A deployment on Vercel itself (the config is standard, but no deploy was run from here).
- The final trophy-case glass and Easter-egg additions were checked by test and build, with one
  confirming render of the case.
