# Project Context for Claude

## Project Overview
**daybook** - A Vue.js application for daily task logging to track what you've accomplished. It offers two approaches:
1. Vue app interface for inputting logs
2. Excel template integration for bulk work logging

## Tech Stack
- **Frontend**: Vue 3 + TypeScript + Composition API
- **UI Framework**: Vuetify 3 (Material Design) with dark theme support
- **Build Tool**: Vite (code splitting configured in vite.config.ts)
- **Package Manager**: **Yarn** (always use yarn over npm)
- **State Management**: Pinia
- **Testing**: Playwright (E2E)
- **Deployment**: Vercel (free tier, client-only app)

## Key Dependencies
- **Vue Ecosystem**: vue, vue-router, pinia
- **UI/UX**: vuetify, @vueuse/core, v-calendar, vue-sonner, @formkit/drag-and-drop (notes drag, mouse + touch)
- **Notes editor**: @tiptap (core pinned to starter-kit's exact version, starter-kit, extension-list, extension-image, extension-file-handler)
- **Charts**: chart.js, chartjs-plugin-datalabels, chartjs-plugin-annotation (target line)
- **Data Processing**: papaparse, file-saver, dayjs, lodash, rrule
- **Forms**: vee-validate, yup
- **HTTP**: axios

## Development Commands
```bash
yarn dev              # Start dev server
yarn build            # Production build
yarn type-check       # TypeScript checking
yarn lint             # ESLint with auto-fix
yarn test:e2e         # Run Playwright E2E tests
```

## Environment Setup
Required `.env` variables:
```env
VITE_XERO_USERNAME=    # Xero login email
VITE_XERO_PASSWORD=    # Xero password
VITE_XERO_CONTACT_NAME= # Contact name in Xero
VITE_XERO_TEMPLATE_PATH= # Download folder for Excel templates
```

## Key Features
- **Time Logging**: Individual and bulk time entry; log form has recent Project+Task quick picks and a Remaining chip (see `docs/features/daily-target.md`)
- **Daily Target**: Configurable workday hours (or no limit) — single source `useDailyTarget()`, never hardcode 8h (see `docs/features/daily-target.md`)
- **Xero Integration**: Automated work logging via Playwright
- **Jira Integration**: Ticket sync with daily auto-cache (Vercel API → jiraApi.ts → useJiraApi.ts)
- **Calendar View**: Visual time tracking overview
- **Data Export**: CSV export functionality
- **Charts**: Visual time tracking with Chart.js
- **Navigation**: Desktop (mdAndUp) has no top bar — a floating glass nav rail on the left (`App.vue`: brand, Home/Notes/Tasks/Events, theme toggle, Settings, account); small screens keep a compact top bar with a hamburger menu
- **Home layout**: form | one glass card holding the month chart (header with stats + Insights toggle) and the Logs toolbar/list | collapsible Insights column (see `docs/features/log-list-filters.md`)
- **Dark Theme**: Toggle in the nav rail (hamburger menu on small screens), persisted to localStorage
- **Categories**: Optional project grouping (see `docs/features/categories.md`)
- **Sticky Notes**: Card-based rich-text notes page (`/notes`) with pin (pinned-first), colors, search, drag reorder / drag-to-trash (mouse + touch), pasted images (Blobs in a separate `daybook-images` IndexedDB, corner-drag resize, click to zoom); the chat bar (`ChatBar.vue`, on every page, Ctrl+K) reads notes via the client-side `searchNotes` tool and Catch-up includes open note items (see `docs/features/notes.md`)
- **Onboarding**: first visit (signed out) opens the chat with a welcome + suggested questions; signed-out questions go to the public, rate-limited `/api/help` (5/day per IP, Daybook topics only). What the AI knows about the app lives in `src/common/appGuide.ts`: update it when a feature changes (see `docs/features/chat.md`)
- **Chat Bar**: Glass chat bar docked on every page (peek / bar / open: at rest only its top edge shows at the bottom of the screen, overlaying the page; Ctrl+K, `/`, a click or hovering the edge raises it), also the notification surface (toast from the peek, pill above the open chat, list in the panel; `NotificationIsland` is gone); history in localStorage (see `docs/features/chat.md`)
- **Garden**: opt-in mini game on its own `/garden` page (off by default, Settings → Garden), ported from the Talksum mock: Canvas 2D room corner with a 9-pot shelf, no caterpillar. Creatures: one file each in `src/components/garden/creatures/` (listed in `index.ts`, shared contract in `kit.ts`); light mode shows bee/butterfly/ladybird, dark mode shows moths (4 kinds, max 2) and fireflies that flash like real ones (a swarm of 3–5 that gathers over a few seconds, then flies off the side; only one other insect shows at a time, and none while a swarm is out); dandelion seeds (`seed.ts`, no `night` = both themes) drift off grown seed heads a few at a time, read from the head's white pixels (`Spots.seeds`, plants flagged `drifts`). Watering is unlimited (the drop economy was removed 2026-12-03); Add plant → picker → place the seedling on a shelf or the desk (new plants start at stage 1), growing plant → tap to water, grown plant → double-click to replant. The current page is the illustrated desk layout (`layouts/desk.ts`, `deskDecor.ts`, `GardenWindow.vue`, Arrange mode); `room.ts` below is legacy. Settings → Garden card (`showGarden`) only hides it; state is kept. Plants: one file each in `src/components/garden/plants/` (listed in `index.ts`, `Plant` contract + leaf helpers + `facing()` front/back depth rule in `kit.ts`, woody bark in `wood.ts`; trailing vines get the hang room below their shelf). Pots: one file each in `pots/` (shape + colours, one painter `paintPot` in `pots/kit.ts`). Tools: watering can and trowel in `tools/`. Layouts: `layouts/` decide where pots stand (`LayoutSlot`: plant index, position, scale, pot, hang room) and paint the scenery behind them — `room.ts` (`roomLayout(decor)`: cool grey room, from the left a cabinet with an espresso machine, the shelf (watering can on its bottom tier), a hanging stand with 2 pots for `trails` plants, then a gravel courtyard (light well) with a clump of wind-stirred trees (`decor/grove.ts`) on the right; its light from above the courtyard is the only light (`lightFromRight` mirrors left-lit painters, `paintLight` light map, time of day in `daylight.ts`); pieces and wood/plaster textures in `decor/`), `shelf.ts` (the 9-slot shelf the room places) and `row.ts` (`rowLayout(1–3)`, pots in a row, no scenery); the user picks one in Settings → Garden (`gardenLayout`, default `shelf` = Coffee corner, options in `layouts/index.ts`); a new arrangement is a new layout file, not a scene change (see `docs/features/garden.md`). Succulents share the rosette painter `plants/rosette.ts`. Single visitors (everything but the fireflies) are capped at 1 on screen (`MAX_VISITORS` in `gardenScene.ts`, a layout's `maxVisitors` overrides; seeds are not visitors). Scene `src/components/garden/gardenScene.ts` (engine only: pots, plants, creatures, water, tools), UI `GardenPanel.vue`, rules + localStorage `useGarden.ts`
- **Events**: Calendar markers (no notifications), optionally repeating via a friendly typed `RepeatRule` (rrule under the hood) with skippable dates, incl. a holiday-aware "last work day of the month"; the Events page pairs a calendar (with a picked-day/today card under it) with the list, selection linked both ways; Sprints (New Event ▾ → New sprints) are back-to-back series auto-named per sprint from a format like `Sprint {year} Q{quarter}.{inQuarter}` (see `docs/features/events.md`)

## Feature Documentation
Detailed docs for non-trivial features live in `docs/features/`. Read the relevant file before modifying a feature.
- `docs/features/categories.md` — Category grouping for projects, VCombobox grouping pattern, BulkLogForm category rules
- `docs/features/log-list-filters.md` — Home chart + logs card layout, LogList toolbar and filters (project/task/date/search), Insights toggle + width transition, Insights↔chart project sync, panel-expansion coordination
- `docs/features/notes.md` — Note data model + IndexedDB versioning, images (storage, compression, zoom, sweep), HTML sanitization rules, native drag & drop (reorder/trash) design, undo mechanism
- `docs/features/daily-target.md` — Daily target setting + `useDailyTarget()` consumers, Remaining chip rules, quick picks
- `docs/features/chat.md` — Chat tools (extractLogs, searchNotes, addNote, addEvent; which run in the browser), slash commands and how they narrow the model's tools, `/` mentions of projects/tasks/Jira tickets
- `docs/features/garden.md` — Garden folders and contracts (plants, pots, creatures, tools, layouts), layout slots and the `view` option, drifting seeds, layout setting, open items (single-pot look, desktop widget, sound)
- `docs/features/events.md` — Event/RepeatRule data model, sprint naming (`sprintNaming.ts`, `SprintForm`) (no migration), `eventRecurrence.ts` date logic, work-day rules (`WorkCalendar`), repeat form rules, Events page calendar selection, skip dates, timezone/UTC-midnight and day-of-month gotchas
- `docs/canvas-art-guide.md` — Reusable Canvas 2D art lessons from the garden (leaves, wood, light map, wall-scallop spotlights, shadows), with snippets; add to it when you learn a new drawing technique

## Branches, Deploys & Test Resources
Every pushed branch gets a Vercel preview build, and the Neon integration creates a Neon branch plus branch-scoped env vars for each preview (the free tier runs out fast).
- **One dev branch**: put all in-progress Claude work on a single `claude/dev` branch (reset from `master` when starting new work); don't push a new branch per fix
- **No previews for Claude branches**: `vercel.json` turns off deploys for `claude/*`; keep it that way
- **Push sparingly**: batch fixes, push only when there is something to review or merge
- **Test resources**: any Neon branch, DB connection or env key made for testing is prefixed `claude-test-`, kept minimal, and removed when done
- **DB migrations run on deploy**: `vercel.json` sets the build command to `yarn db:migrate && yarn build`, so a new `db/migrations/NNNN_name.sql` is applied (once, in order, own transaction, recorded in `schema_migrations`) by the next deploy to that environment; a failing migration fails the deploy. Write them re-runnable (`if not exists`). `yarn db:status` lists pending ones
- **Never touch prod** data, env vars or deployments; ask Nhan before deleting any Vercel/Neon resource or remote branch

## Important Notes
- **Type Safety**: Full TypeScript coverage required
- **Windows Focus**: PowerShell scripts preferred for automation
- **ESLint Compliance**: Fix all ESLint errors before completing tasks
- **Library Utilization**: Prioritize existing libraries over custom implementations
- **Clean Up**: Remove unused imports and variables after modifications

## Code Conventions
- Vue 3 Composition API with `<script setup>`
- TypeScript interfaces in `/interfaces`
- Composables for shared logic in `/composables`
- **PascalCase** for component files, camelCase for composables/utilities
- ESLint + Prettier for code quality

### Theming & Colors
- **Use semantic colors**: `primary`, `secondary`, `accent` instead of hardcoded colors like `green-darken-3`
- **Theme config**: Light/dark themes defined in `src/main.ts`
- **Theme toggle**: `useTheme()` from Vuetify + `useStorage()` for persistence in `App.vue` (button in the nav rail)
- **v-calendar**: Uses `is-dark` prop + custom CSS variables (`.vc-primary`) to sync with Vuetify theme
- **Chart.js**: Uses `useTheme()` + computed colors for grid, ticks, and legend

### List pages (Logs, Tasks, Events)
- One pattern, shared code: `ListPanel.vue` (toolbar: title + count, search, `filters` slot, `actions` slot; scrolling body) wrapping `GroupedTable.vue` (built from Vuetify: one `VExpansionPanel` per group with a `VDataTable` of its rows; adds sticky column titles, full-width group rows with totals under their column via `group.<key>` slots, hover-revealed row actions, `hideBelow` columns)
- Two tiers: glass card → toolbar + column titles + rows, all directly on the glass (no inner solid cards). Groups sharing a `block` sit together and blocks are separated by space + a hairline (Logs: one block per week; Tasks: one per category). Home's chart + legend sit directly on the glass too
- Lists span the card's full width (no centered `page-inner` container); wide screens get useful columns, not empty space
- Filters go in a `.list-filter-btn` popup; toolbar buttons are 32px, `rounded="lg"`, `list-icon-on-xs` to drop to the icon on phones. Don't restyle a list locally: change the shared component

### Reactive State & Watchers
- **Single Source of Truth**: Avoid multiple watchers competing over the same state
- **Prefer `computed` over `watch + ref`**: Use computed properties with getter/setter for prop synchronization
- **Use `defineModel()`**: Leverage Vue 3.4+ `defineModel()` for two-way binding
- **Controlled vs Uncontrolled**: Decide state ownership upfront - parent-controlled (props + events) or self-managed (internal state)

### Comments Guidelines
- Add comments for code blocks when necessary to explain functionality
- Template sections should have comments for layout blocks
- Focus on explaining the "why" not the "what"
- Avoid polluting code with unnecessary comments
