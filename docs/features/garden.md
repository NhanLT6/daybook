# Garden

Canvas 2D mini game at the bottom of Insights. Everything it paints lives in its own folder under
`src/components/garden/`, one file per thing, listed in that folder's `index.ts`:

| Folder | What | Contract |
|---|---|---|
| `plants/` | Maco SVG plants and Daybook Canvas species | `plants/maco/` contains the Maco renderer and catalog; `plants/paint.ts` paints Daybook-only plants |
| `pots/` | Pot shapes and colours | `Pot` + `paintPot` in `pots/kit.ts` |
| `creatures/` | Insects, seeds | `Creature` + `GardenWorld` in `creatures/kit.ts` |
| `tools/` | Watering can, trowel | plain paint functions |
| `layouts/` | Where pots stand + scenery behind them | `GardenLayout` / `LayoutSlot` in `layouts/kit.ts` |

`gardenScene.ts` is the engine: frame loop, plant bitmaps, landing spots, water, digging, night tint. It never
knows about a shelf; it asks its `layout` (default `shelfLayout`).

## Maco plants

- The Maco renderer comes from `plant-your-habit` at `650c1e8`. Daybook draws its plant SVG onto a cached Canvas bitmap and uses its existing pots, watering animation and creature landing spots. The picker and both garden layouts use the same art.
- The browser loads the renderer when it first draws a Maco plant. `plants/maco/timing.ts` holds the renderer's growth milestones for the watering rules, and `growth.test.ts` checks that the values match.
- Existing keys for snake plant, prickly pear, bird of paradise, echeveria, desert rose and pitcher plant now use the Maco art. Their saved growth is carried over, and plants that were fully grown start at their final appearance. The other Daybook species remain available.
- A Maco plant can use one drop per day. It reaches full foliage after 21 watering days, with more growth for species that have rewards such as flowers or offsets. While it is still growing, the first missed day is free, each further missed day adds 20% wilt and watering removes 60%. Fully grown plants can be dug up as before.
- Daybook-only species still grow one stage per drop and do not wilt. The can limit and how logs earn drops apply across the whole garden.

## Layouts
- A slot carries the **plant index** in the garden state, so the same plant shows in every layout that places
  that index (watering in one shows in all).
- `shelf.ts`: two planks + floor, 9 slots. `row.ts`: `rowLayout(count)`, 1–3 pots in a row on the surface, no
  scenery; it uses the first `count` slots, so adding pots later keeps the plant already in pot 1.
- The user picks one in Settings → Garden (`settingsStore.gardenLayout`, default `one`). The choices live in
  `layouts/index.ts` (`GARDEN_LAYOUTS`: label, canvas height, factory); 2 or 3 plants is one more entry there.
  `GardenPanel` rebuilds the scene when the choice changes. Plants in slots the layout does not show are kept.
- `maxVisitors` on a layout caps how many insects are out at once (the row: one per pot, so a lone plant gets one
  visitor at a time). Creatures with `visitor: false` (drifting seeds) don't count.

## Succulents
`plants/rosette.ts` paints the Daybook red-edged echeveria: leaves on the golden angle, built in 3D and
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
