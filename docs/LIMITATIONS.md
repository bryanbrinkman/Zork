# Known limitations

## Scope
- The chapter covers the same loop as the supplied prototype: the clearing, the house (kitchen and
  living room), the cellar, the troll room, the gallery and the studio. The rest of the original map
  and its puzzles are not built. The two passages beyond the troll end in a message.
- Puzzles are limited to the prototype's loop. The trapdoor shuts behind you on the first descent, so
  the chimney is the way out; the game refuses the descent without the lantern to avoid a dead end.
  There is no inventory "drop" and no carrying limit. The lunch, garlic and leaflet can be taken and
  examined but have no further use.

## Visuals
- Everything is procedural. That keeps the build small and licence-clean, but it is not
  photogrammetry: surfaces hold up at walking distance and soften close up, and foliage is
  alpha-tested cards rather than modelled leaves.
- The troll is a sculpted, articulated figure built from deformed primitives with three
  hand-written animations (idle, swing, flinch). It is not a skinned, rigged character and reads
  best in lantern light. Replacing it with an authored glTF model is the obvious next step.
- Light shafts outdoors are a screen-space effect and only appear when you look toward the sun.
  Indoor shafts are fixed additive sheets, not true volumetrics.
- Interior windows show a blurred backdrop rather than the real forest, because the house interior
  and the clearing are separate scenes.
- Light drifts from mid-afternoon to dusk over about eighteen minutes of play and then holds. There is
  no night and no weather. The sky stays brighter at dusk than the ground light suggests.
- The crow and path birds are simple procedural shapes with wing animation only.

## Performance
- Verified only on software WebGL in a headless browser (see VERIFICATION.md). Frame rate on real
  GPUs was not measured. The high tier draws roughly a million triangles outdoors with 4096 shadow
  maps and ambient occlusion, and expects a discrete GPU. Phones default to the low tier.
- The first visit to the underground generates the cave mesh (about a second on desktop). It is
  normally pre-built while the title screen is up.
- Trees are culled in 44 m groups but have no lower-detail versions for distance.
- Resolution scales down automatically when frames run slow; this was never observed on a real GPU.
- The download is about 5 MB, most of it EZ-Tree's embedded textures.

## Audio
- Sound is synthesised, including a quiet generative score. The troll and the birds are clearly
  synthetic. Narration uses the device's built-in voices, so its quality varies by device.
- Audio could not be listened to in the test environment. The audio graph was only checked for
  running without errors.

## Input
- Touch controls were exercised only through emulation. Gamepads are not supported.
- Pointer lock needs a click on the view; some embedded browsers refuse it, in which case
  click-drag looks around instead.

## Rights
- The title string comes from the prototype. The MIT licence on the original source code does not
  cover the trademark. See the Rights section of the README.
- The lore references (calendar, maker's marks, the brass plate, parser responses) are short
  allusions written for this project, not text taken from any source.
