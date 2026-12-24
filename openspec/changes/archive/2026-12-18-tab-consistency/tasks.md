# Tasks

Rules for every task:
- TDD: write the failing test first.
- Developers run only the touched spec files and `bun run lint`. QA runs the full suite once.
- Never set `HEADED`. Never start, stop or reuse the user servers on 5173, 4180, 4181, 4190 and 4191.
- No dependency, permission, manifest, hook or pre-hook change. `build/hook.js` must stay at its HEAD size.
- Never edit, stage or commit `e2e/fixtures/aurelia-app/package.json`. No git worktrees.
- Commit each finished task with `git commit -- <paths>`.
- Before each item, do its design "Verify first" steps and record the results under "Verified" in design.md.

## 1. Status bar, Overview logo and counts (C2, C11, 3.1)

- [x] 1.1 Verify first, item 1 (design.md list).
- [x] 1.2 D1-D5 status bar:
  - First the failing `tests/panel-app.spec.ts` cases, from spec "Status bar", "Match counts in the status bar" (`aria-describedby`) and "Status bar at narrow width" (class and container rule present).
  - Then `compositions` and `statusSource` in `panel-app.ts`, and the `<footer>` in `panel-app.html`.
  - Styles go in `src/panel/panel-app.css`: tokens only, and a container query at 360 px.
  - `bun test tests/spacing.spec.ts` green.
- [x] 1.3 D7 logo tab:
  - Failing `tests/tab-bar.spec.ts` and `tests/panel-app.spec.ts` cases (spec "Aurelia logo is the Overview tab").
  - Then add `icon` to `TabDefinition` and `PANEL_TABS`, the `img` and `sr-only` label in `tab-bar.html`, and keep `.panel-logo` only when the bar has no Overview tab.
  - The More-tabs menu shows the word.
- [x] 1.4 D6 per tab, each with its failing unit test first. Add `statusItems` (and the match item) to every tab in the D6 table, and remove the toolbar counts it lists:
  - Components: `.tree-count`, and "N matches" before a step.
  - Services: the `.services-header` row.
  - Memory: `.memory-creations-totals`.
  - Messaging: the message count.
  - Router: `#route-search-count`, plus the step announcement and Refresh only on Routes (3.59).
  - Store: `.store-size` goes; "State <size>" shows from 100 KB.
  - Resources, Timeline and Profiler gain totals.
- [x] 1.5 Overview (3.1, 3.3, spec "Overview status bar" and "Page status in the overview"): no toolbar row, Refresh and "N apps" in the bar, "This page" with active states only or the quiet line.
- [x] 1.6 e2e, using the selectors from verify-first 2 to 4:
  - Update `panel-components*.spec.ts`, `aurelia1-devtools.spec.ts`, `services*.spec.ts`, `resources-devtools.spec.ts`, `memory-creations-devtools.spec.ts`, `store-devtools.spec.ts`, `overview-devtools.spec.ts` and `panel.spec.ts`. The 554 px More-tabs lists stay green.
  - Add one narrow-dock check (spec "Narrow dock").
  - Docs text: `docs/user-guide.md` and the Antora pages for the status bar, the logo tab and the moved counts. Screenshots wait for 3.8.

## 2. Chips, filter field, empty states and optional tabs (C1, C3, C4, C9, Q2)

- [x] 2.1 Verify first, item 2 (design.md list).
- [x] 2.2 D9 chips:
  - First the failing tests: no `.chip-check` in any tab, `chip-empty` at 0, and no legend below 2 chips.
  - Move `.layer-chip` to `panel-app.css`.
  - Change the chips in Timeline, Profiler legend, Memory creation-flame, Resources and Services.
  - Components "Components only" becomes a chip.
  - Messaging gets one "Aurelia's own" chip at the right of the sub-tab strip, and the two checkboxes go.
- [x] 2.3 D12 Services (spec "Category filters", "Keyboard and narrow layout"): failing tests for the `app: false` pref, no App chip and no "All categories" text; then change `parseFilters`, `chips` and the empty-state branch.
- [x] 2.4 D10 filter field:
  - Resources gets the regex toggle, the announcement and Esc to the list.
  - The Profiler filter moves to the main toolbar and applies to Waterfall (ancestor rule).
  - The other filter tabs get "N matches" through `announceThrottled` where it is missing.
- [x] 2.5 D11 empty states:
  - Resources: "Show framework resources".
  - Plugins: "<label> has nothing to show yet." with Refresh.
  - Overview: the empty text.
  - Messaging: "Show Aurelia's own".
- [x] 2.6 D8 optional tabs:
  - First the failing `tests/panel-app.spec.ts` cases (spec "Tabs the page can use": no router, one app enough; spec "Fallback when a tab is left out": Store remembered).
  - Then `refreshOptionalTabs` with `getApps()`, `barTabs`, the frame-change re-read, and the generalised announcement.
- [x] 2.7 e2e:
  - Update `tree-settings-devtools.spec.ts`, `aurelia1-devtools.spec.ts`, `messaging-panel.spec.ts`, `services.spec.ts`, `timeline.spec.ts`, `plugins-devtools.spec.ts`, the profiler specs, and the router `?noRouter` spec (no Router tab).
  - Add one `?noRouter` tab-list check to `panel.spec.ts`. (Done in `router-tab.spec.ts` test 5, which already opens `?noRouter`; no second copy.)
  - Docs text for chips, filters, empty states and hidden tabs.

## 3. Detail facts, toolbars, origin line, Preserve log, wording, docs and screenshots (C5-C8, C10, Q3)

- [x] 3.1 Verify first, item 3 (design.md list).
- [x] 3.2 D13 facts:
  - Add the `.facts` style. Resources and Overview move to it.
  - Services Registration becomes a `dl` with "Aurelia" as origin.
  - Timeline Event becomes a `dl`.
  - Router Route becomes a `dl`, and empty Params, Query and Data are hidden.
  - Resources Aliases shows only with aliases.
  - Plugins cells are unquoted.
  - Each change gets its failing unit test first.
- [x] 3.3 D14 `more-menu`:
  - Add the shared element (registered in `src/panel/main.ts`) with its unit test (keyboard: open, arrows, Esc returns focus, focus-out closes).
  - Messaging: one detail toolbar and `.section` blocks.
  - Timeline: one action row, Select in Components, Exclude in More actions, and no Component section.
  - Store: Jump to state, Show in Timeline, More actions (Export, Import…, Copy as test).
  - Leak check: Log to console before Open in Sources.
- [x] 3.4 D15 recording toolbars:
  - Profiler: the new order, Ctrl+Shift+E, and Clear with `aria-keyshortcuts`.
  - Memory: the new order, Ctrl+E and Ctrl+L, and Clear also clears creations ("Snapshots and creations cleared").
  - Timeline: check the order.
  - Update `src/shared/shortcuts.ts`.
- [x] 3.5 D16 origin line: change the `origin-note.ts` helper. Store and Messaging sections stay collapsed with one header line and Record origins.
- [x] 3.6 D17 Preserve log:
  - Store: the label only.
  - Messaging: the pref, the earlier pages and the divider, rows keyed `<page>-<seq>`, and the cap.
  - Failing unit tests first. Then update e2e `store-keep-devtools.spec.ts`.
- [x] 3.7 D18 wording: "Open in Sources" (`nav-action.ts`, inspector menu, announcements), tree badges "N updates" and "N errors", the Services origin "Aurelia", the Elements search tags, the Timeline blank cell, Memory "–", and palette "Turn on/off …". Update unit and e2e strings in the files verify-first 1 found.
- [x] 3.8 Docs and screenshots:
  - Update `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/*.adoc` for items 1-3.
  - Run `bun run build`, then `bun x playwright test --config=e2e/docs/playwright.config.ts` to refresh every panel shot and `docs/store/1-components.png` to `4-memory.png`.
  - Look at the status bar, the logo tab and the chips in light and dark, and at the tree badges in a narrow shot.
  - Do not commit `docs/antora/modules/ROOT/_AureliaDevTools.pdf`.

## 4. Check and archive

- [x] 4.1 `bun run lint`, `bun x openspec validate tab-consistency --strict`, the touched unit and e2e specs, `bun run build`, and `build/hook.js` at its HEAD size.
- [x] 4.2 Manual checklist for the user in real Chrome (roadmap "Next: round 65"). **Closed 2026-12-24.** Overruled: the checklist of round 65 is gone, and rounds 66 to 94 changed the same toolbars and lists.
- [x] 4.3 At archive (round 66; the deltas of `panel-router-tab` "No-router empty state", `services-tab` "Text filter", `store-tab` "Store tab placement" and `timeline-tab-ui` "Timeline toolbar" were synced then, the rest was already in the main specs; "Keep on reload" was already gone, and the `!N` error badges became "N errors" in the same sweep):
  - Sync the deltas.
  - Mechanically bring quoted strings in `openspec/specs/` in line with `devtools-panel` "Wording rules": "Open in sources" becomes "Open in Sources"; "×N" tree badges become "N updates" (`component-tree-ui` "Count badge names the last update"; `component-update-highlighting` "Tree update count badge", "Tree update count badge is quiet", "Tree count refresh", "Clear counts in place"); "Keep on reload" becomes "Preserve log".
  - Use one commit for this sweep.
