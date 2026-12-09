# Garden

Canvas 2D mini game on the dedicated `/garden` page, available on desktop and mobile.
Garden is opt-in (`showGarden` defaults to `false`, stored under the `gardenEnabled` key: the old `showGarden` key
held an auto-written `true` from when the default was on); Settings enables the page link in navigation.
A direct visit while disabled shows a link to Settings and does not mount the scene.
The garden card fills the available viewport with an 8px inset, without a title, stats or footer. Edit and fullscreen buttons sit in its upper-right corner. Fullscreen hides app navigation and chat without using the browser Fullscreen API.
Exit fullscreen or Escape restores the UI; leaving the page resets this transient mode. Everything it paints lives in its own folder under
`src/components/garden/`, one file per thing, listed in that folder's `index.ts`:

| Folder | What | Contract |
|---|---|---|
| `plants/` | Maco SVG and Daybook Canvas species | `plants/maco/` contains the SVG renderer; `plants/paint.ts` paints Daybook-only foliage |
| `pots/` | Layout dimensions | The scene uses the illustrated Maco pot paired with each species |
| `creatures/` | Insects, seeds | `Creature` + `GardenWorld` in `creatures/kit.ts` |
| `tools/` | Watering can, trowel | plain paint functions |
| `layouts/` | Where pots stand + scenery behind them | `GardenLayout` / `LayoutSlot` in `layouts/kit.ts` |
| `decor/` | Room pieces: cabinet, hanging stand, items on the cabinet, wood/plaster textures | `Decor` in `decor/index.ts` |

`gardenScene.ts` is the engine: frame loop, plant bitmaps, landing spots, water, digging, night tint. It gets slot positions and scenery hooks from its layout.

A new plant starts as a seedling. Use Add plant to pick a species, then preview the seedling on a shelf or a free part of the desk. Move the pointer or tap the scene to preview. Click the spot or select Place plant to confirm.

## Maco plants and pots

- Daybook pairs every species with an illustrated Maco pot. The picker and desk scene keep the original orientation of the Maco artwork.
- The browser loads Maco's SVG engine when it needs to draw. The scene aligns the pot's illustrated foot to the shelf and uses the soil opening to position the plant and the watering animation.
- The six matching Daybook species keep their saved keys and progress. Maco plants reach full foliage after 21 waterings. Flowers and other species-specific growth can follow. A growing plant gets one missed day before wilting and recovers when watered. Daybook-only foliage keeps its original stages.

## Desk layout

- `desk.ts` places four plant slots on the shelves and five on the desk. The window, desk, shelves and equipment are
  in a static WebP behind the canvas. Narrow screens can scroll across the scene.
- Tap a plant or pot to water it whenever you like. Double-click a grown plant to dig it out and open the replacement picker.
- Use Arrange plants to drag a pot along a shelf or onto a free part of the desk. The pot base snaps to the plank, and
  dropping onto another pot swaps their positions. Positions are saved with the garden. The arrow
  keys also move a focused pot.
- Arrange plants also allows moving decorative objects and books between shelves and the desk. The desk lamp stays on the desk, and its pool of light follows it. Decoration positions are saved with the garden.
- While dragging across an obstruction, an item stays at its last clear position. Grab the artwork directly to move a plant or decoration. The outline follows the silhouette and turns amber at a blocked position. Passing over a pot leaves it still, and releasing directly on it swaps the pots.
- Drag the glass or sill to slide the right pane over the fixed left pane. Both panes use the same glazing, so they obscure more of the view where they overlap. The outdoor panorama stays in place as the lighting changes. A sky mask keeps the night sky, stars, and moon behind the foliage.
- Drag the sheer curtain or its rail to cover the window. Both the window and the curtain also respond to the arrow keys, Home, and End.
- Curtain cloth (`curtainCloth.ts`, drawn by `GardenCurtainFabric.vue`): a fold is a depth profile, not a sine. Pleats are evenly spaced at the rail and wander lower down, each fold has its own depth, and bunched cloth has fewer, fatter folds. Steep cloth is thicker and so more opaque; light follows the surface normal. The folds are lit on a coarse grid and interpolated (full-resolution per-pixel trig was 87 ms, now ~12 ms), and the cloth is repainted at most once per frame.
- Curtain motion (`curtainSway.ts`): 32 strips, each a short chain of points pinned at the rail. Changes in the rail's speed kick the points below, so the hem lags, overshoots and settles on its own; a breeze (stronger with the window open) keeps it breathing. `warpCloth` pulls each pixel sideways by its strip's offset, so no seams. No keyframes or `skewX`. Idle cloth renders at 30 fps, touched cloth at full rate; reduced motion paints it static.
- Dark mode brings cool moonlight through the window onto the wall and desk. Drawing the curtain softens it. Three recessed ceiling spots and the desk lamp add warm light and can be toggled independently.
- Settings enables or disables the Garden page. Old layout preferences are ignored. The nine desk slots use plant
  indices 0–8. Saved plants in the former hanging slots 9–10 stay in storage.

## Legacy layout internals

- `room.ts`: `roomLayout(decor)`, a cool grey room seen straight on (pale cement-grey walls, light grey-washed
  floor, all furniture in one mid-brown wood darker than the floor, `SHELF_WOOD`), open on the right to a courtyard
  (a light well, about a third of the width): a bare cement back wall (faint horizontal trowel streaks, speckle
  noise), loose grey gravel of mixed sizes (no rake lines), a clump of Japanese snowbell (`decor/grove.ts`: 4
  wavering trunks rising close together near the right edge and running off the top of the picture, branches of
  oval leaves, a heap of pebbles over their feet; trunks are painted at 1/3 size in a 3x context so the bark
  painter's detail reads at trunk scale) on a bed of bigger pebbles, two textured stone slabs beside the room's sill down to the bottom edge,
  a timber sill and a dark post where the room's roof ends. No window, no sky, no lantern, no moss. The clump is cut
  into pieces (each trunk, each branch with its leaves), each a bitmap made once per size; `paintBehind` paints
  them back to front every frame, so branches of different trunks interleave (further back = darker), and turns
  each branch a little about its joint (wind, slow gusts). Each piece has a quarter-resolution dark silhouette drawn first,
  offset down-left, as its shadow (strength from `paintBehind`'s `sun`). Branches may reach into the room above
  the floor, in front of the room's post (`treeArea`); only the top of the picture cuts the crown.
  By day, soft leaf shade drifts on the courtyard floor (`paintShade`, drawn every frame under the light map).
  Three ceiling spotlights hung close under the ceiling (over the cabinet, the shelf and the stand; `spotsOf`) are
  off by day. In dark mode each one scallops the wall like a real spot near a wall: a hyperbola-shaped arch starting
  just below the can, brightest under its rounded top and fading downward (`paintScallop`, `SCALLOP`), a pool on the
  floor and a faint wide bounce. It goes into the light map (`lighten`) and, weaker, into a glow layer added with
  `screen` (`paintGlow`, plus a small lens glare). No visible beam haze: a beam is invisible in clean air. Plant
  shadows fall almost straight down, leaning away from the nearest lamp (`nightShadow`). At night the lamps are the
  main light, so the room (warm even fill, `NIGHT.room`) is brighter than the courtyard (the usual cool moonlight, with
  lamplight spilling a little past the threshold; `paintNightMap`).
  The courtyard trees' leaves use `plants/foliage.ts` `paintFoliageLeaf`: a
  stalk, a blade folded along its midrib (lit half lighter), foreshortening, a soft contact shadow, a per-leaf
  hue (`leafVariety`, derived from a number the plant already has so shapes stay the same), no bright outline.
  Other plants keep `paintLeaf`. From the left: a
  low wooden cabinet (`decor/cabinet.ts`, 0.75 scale) with an espresso machine (`DECOR`), the shelf
  (`shelfLayout`), then the tall hanging stand (`decor/stand.ts`, the shelf's own `paintFrame`) with two hanging
  slots (9 and 10, `HANGING_SLOTS`, only `trails` plants). The galvanised can rests on the shelf's bottom tier, which has four spots: three plants and the can (`canSpot`). Floor
  boards are all one length, each row's joints a third of a board on (a steady stagger). Narrow screens get the
  shelf alone, still lit from the right.
  Plants are drawn bigger than their pots (`LayoutSlot.plantScale`, shelf `PLANT_GROW` 1.15). Pothos' fullness is
  `POTHOS`, monstera's leaf count `MONSTERA` (7); no plant sets `Plant.size` now (Nhan found bigger too much).
  Bougainvillea uses Maco-style SVG foliage and paper bracts above its shallow illustrated pot, with its original four growth stages.
  One light source, from above the courtyard (`lightFromRight`: pots, plants, shelf, stand, cabinet and decor are
  painted lit from the upper left and mirrored). A point in the room is lit when its ray, traced back up at the
  part of the day's slant, clears the room's edge; the courtyard is always lit. `paintLight` (the layout's light
  map) is multiplied over everything each frame, plants included: white where lit, toward a shade colour away
  from it, with a soft edge. Sun colour is laid on the lit side in the backdrop.
  Time of day (`layouts/daylight.ts`): by day the room follows the viewer's clock (morning 5–10, noon 10–15,
  golden 15–18:30, dusk after; preview with localStorage `gardenDayPart`). Each `Daylight` sets sun colour,
  strength and slant, the room's shade, plant shadows on the wall (`castShadow` × length/opacity), the leaf rim
  (`rimLight`, baked into cached plant bitmaps) and a grade; dusk has no sun and a warm soft-light lamp glow.
  Dust drifts in the beam (`lightShaft`). The scene checks the clock once a minute. Dark mode is moonlight: the
  same light map in cool slate, plus the night colour filter; `Decor.lit` keeps the espresso power light glowing.
- `shelf.ts` provides the wooden shelf used by the legacy room renderer.

## Insects on screen

- Single visitors (bee, butterfly, ladybird, moth) are capped at **one at a time** (`MAX_VISITORS` in `gardenScene.ts`;
  a layout's `maxVisitors` overrides it, the legacy room uses 5). Creatures with `visitor: false` (drifting seeds) do
  not count.
- Fireflies are the exception: a **swarm** of 3–5 (`creatures/firefly.ts`: the female on a leaf plus males) shows
  many at once. A creature with `claimsStage()` is exempt from the cap and holds the stage: `world.stageHeld()` is
  true from when its swarm is due until the last firefly has gone, singles stay away, and a moth still out flies off
  (`moth.ts` checks `stageHeld`). The swarm starts once `world.visitorsOut()` is 0, members arrive over about nine
  seconds, the males drift off past the side of the scene when their time is up, and the swarm then rests 45–90 s
  (shorter, 3–6 s, at the very start). Roughly 55 s on, 50–95 s between swarms in a 20-minute simulation.
- Adding a group creature: give it `claimsStage` and let one member tick its clock, as the female does.

## Succulents
`plants/rosette.ts` paints echeveria rosettes for every succulent: leaves on the golden angle, built in 3D and
projected, each with a keel, dark rim and a small shadow. `RosetteLook` sets colours, tip blush, bloom, leaf
width and where the leaf is widest; `edge` gives a red margin that is full at the tip, gone by the middle of
the leaf and bleeds inward (red-edged echeveria).

## Seeds that drift
Plants flagged `drifts` (dandelion) get `Spots.seeds` read from the near-white pixels of their seed heads. The
`seed` creature (both themes) lets one go every few seconds, at most 3 in the air. The painted head keeps a
couple of gaps but never empties, so it does not look bare.

## Open
- A single pot on its own can look plain next to the full shelf. Decide later: a bit of scenery in `row.ts`
  (sill, saucer, light), or more ambient life around one plant.
- Floating plant: Document Picture-in-Picture was tried and dropped (the browser keeps a title bar and an opaque
  window). A transparent, frameless desktop plant needs a native shell (Tauri) plus garden state synced through
  the API; planned later, not started.
- Sound (idle / focus background): hook cues where the scene already has events — pour start, water landing,
  grown sparkle, dig — plus ambient per creature. Keep audio out of the paint code.
