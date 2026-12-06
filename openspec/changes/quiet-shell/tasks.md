# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Tab list

- [x] 1.1 `panel-app` unit: v1 has no Profiler tab; Plugins appears with the first plugin panel and goes with the last, falling back to Components with the announcement; remembered unavailable tab falls back to Components.
- [x] 1.2 `tab-bar` unit (stubbed widths): overflowing tabs move into "»"; the active tab stays visible; menu selects a tab; arrow keys reach "»"; the below-400 px dropdown is gone.

## 2. Toolbars

- [x] 2.1 Panel toolbar: no Highlight on hover toggle; gear icon; Alt+H still toggles and announces.
- [x] 2.2 Pane toolbar: no follow toggle; strip "Not following the Elements selection." + "Follow again" only while off.

## 3. Settings

- [x] 3.1 `settings-page` unit: heading focused without ring class; buffer field in General with the new label; no Timeline fieldset; placeholder hint only for Custom URL; no Link handling sentence; "Keyboard shortcuts" link opens the shortcuts view; `?` opens it; Back returns.
- [x] 3.2 Shortcuts sync test points at the shortcuts view.
- [x] 3.3 CSS: Settings and shortcuts view wrap at 200 px.

## 4. E2E, docs, build

- [x] 4.1 E2E: tab bar at 360, 554 and 1200 px (every tab reachable); v1 tab list; `?plugins` fixture shows Plugins; Settings at 200 px has `scrollWidth <= clientWidth`; Elements pane strip.
- [x] 4.2 Move the plugin register example into the user guide's Plugin API section; user guide Panel and Settings; Antora pages and tab-bar screenshots.
- [x] 4.3 Sync `openspec/specs` (`devtools-panel`, `elements-sidebar`, `plugin-ui`, `devtools-settings`, `component-highlight-ui` toolbar mentions).
- [x] 4.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
