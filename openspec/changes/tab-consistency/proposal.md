## Why

The user asked on 2026-12-18 to move the tab stats into a footer status bar like the Chrome Network panel, to show the Aurelia logo instead of the "Overview" tab label, and then to build the whole tab review (`docs/team/tab-review-2026-12-18.md`). This change is the shared base of that review. It covers the eleven consistency patterns C1-C11 and the user answers Q1, Q2 and Q3. Today every tab solves the same problems in its own way:

- Counts sit in five different places: a toolbar span in Components, a header row in Services, a sentence in Memory, a line in Store, and nothing in Resources or Timeline.
- Chips come as checkboxes in two tabs, carry a "✓" glyph in five, and the Profiler legend shows even when it has one chip.
- Resources has no regex toggle, no match announcement and no Esc.
- Fixed facts are quoted `property-list` rows that include "none" rows.
- Detail toolbars take one to three rows.
- Recording toolbars use different orders and different shortcuts.
- The Store and Router tabs show for pages that have no store or router.

Feature id: user requests 2026-12-18 ("footer status bar and Overview logo", "tab review", `docs/team/backlog.md`). Dependencies: `overview-at-a-glance` and `panel-tab-groups` are archived (`0cbcd1d4`). `di-first-class` stays open (D4 waits on the user) and does not overlap.

## What Changes

Build item 1: status bar, logo and counts (C2, C11, 3.1)
- A one-line status bar at the bottom of the panel. It shows the active tab's totals and its match counts. A filter shows "N matches". A step-through search (Components, Router) shows "N matches" until the user steps, then "k of N". The previous and next arrows stay by the search box. Per-item summaries in detail toolbars stay where they are.
- The totals that move into the bar: the Components toolbar count, the Services header row (deleted), the Memory creations totals sentence (deleted), the Messaging message count and the Router route search count. The Store state size shows only from 100 KB. Resources, Timeline, Router, Store and Profiler gain a total.
- Overview: the toolbar row with only Refresh goes, and Refresh moves into the status bar. "This page" lists only active states (errors, recording, iframe apps). Otherwise it shows one muted line.
- The `.panel-logo` image becomes the Overview tab: the 16 px Aurelia logo with "Overview" as screen-reader-only text (tests still find the tab by its text) and the Overview title.

Build item 2: chips, filter field, empty states and optional tabs (C1, C3, C4, C9, Q2)
- One chip style everywhere: `layer-chip` with `aria-pressed` and a fill, no "✓". A chip whose count is 0 is dimmed. A legend with fewer than 2 chips is hidden.
  - Components: "Components only" becomes a chip.
  - Messaging: "Include Aurelia's own messages" becomes a single "Aurelia's own" chip at the right of the sub-tab strip. Today it renders twice.
  - Services keeps only the Framework chip. App services always show (Q2), and a saved `app: false` is ignored.
- One filter field: the regex toggle, a throttled "N matches" announcement, and Esc that clears the field, or moves focus to the list when the field is already empty. Resources gets all three. The Profiler filter moves to the main toolbar and filters the Waterfall too.
- Empty states say why and offer the fix: Resources gets "Show framework resources", Plugins gets an empty-result line with Refresh, and Overview gets "No Aurelia app has started yet. Apps appear here when they start."
- The Store and Router tabs hide when no app on the inspected frame has a store or a router (Q1), the same way as the Plugins tab. The data comes from the existing `getApps()`. When the active tab disappears, the panel falls back to Components and announces it.

Build item 3: detail facts, toolbars, origin line, Preserve log, wording, docs and screenshots (C5-C8, C10, Q3)
- Fixed facts become a plain `dl` with no quotes and no "none" rows: Services Registration, Timeline Event, Router Route, Params, Query and Data (empty sections hidden), Plugins table cells, and the Resources Aliases row.
- Detail toolbars follow the Inspector header model: one row, in-panel actions, then open-actions at the right end, and rare actions in a shared "More actions" menu.
  - Messaging: one toolbar and shared `.section` blocks.
  - Timeline: one action row. "Select in Components" replaces the Component section, and both Exclude buttons move into More actions.
  - Store: Jump to state comes first. Export, Import… and Copy as test move into More actions.
  - Leak check: Log to console comes before Open in Sources.
- Recording toolbars use one order: Record, Reload and…, Clear | filter | Save, Load, Compare. The shortcuts are Ctrl+E, Ctrl+Shift+E and Ctrl+L. The Profiler gains Ctrl+Shift+E and moves Clear. Memory: Record creations comes first, gains Ctrl+E and Ctrl+L, and Clear also clears the creations.
- Origin sections without a stack get one closed line, "Origin not recorded · Record origins". This applies to Store "Dispatched from" and Messaging "Published from".
- Store "Keep on reload" becomes "Preserve log", with the same pref. Messaging gets "Preserve log" too: earlier messages stay under a "Page reloaded at HH:MM:SS" divider.
- Wording:
  - "Open in Sources" with a capital S.
  - "15 updates" and "3 errors" on tree badges.
  - "Aurelia", not "fw".
  - "attribute", not "el" or "attr".
  - A blank cell for no value in text tables (Timeline Component), and "–" in number tables (Memory Change, not "same").
  - Palette toggles start with a verb ("Turn on Track updates").
- Docs and screenshots last.

Aurelia 1 and 2: every item applies to both. The fixtures cover Store and Router hiding: `?noRouter` on v2; v1 has a store and a router.

Not changed (round 66 or later): the top-15 and per-tab findings beyond what the patterns need, for example Clear counts placement, getter values, the Store payload order, dropping duplicate facts from the Registration and Event lists, the Router history fold, Timeline Q4, and `di-single-row`. Also not changed: `plugin-tabs` and the Messaging tab move (round 67), D4 "Used by", and opening on Overview by default.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: status bar, logo as the Overview tab, Store and Router tabs hidden like Plugins, and the cross-tab rules for chips, filter fields, empty states, detail facts, detail toolbars, recording toolbars and wording.
- `overview-tab`: "This page" shows active states only, and Refresh is in the status bar.
- `component-tree-ui`: match and total counts are in the status bar, "Components only" is a chip, and tree badges say "15 updates".
- `services-tab`: only the Framework chip, counts in the status bar, the Registration `dl`, and the origin "Aurelia".
- `resources-tab`: the shared filter field, the empty-state button, the total in the status bar, and no Aliases "none" row.
- `timeline-tab-ui`: chips without "✓", dimmed at 0, the total in the status bar, an Event `dl`, one action row with More actions, and a blank Component cell.
- `profiler-tab-ui`: toolbar order, Ctrl+Shift+E, the filter in the main toolbar for both views, and a legend without "✓" that is hidden below 2 chips.
- `memory-tab`: toolbar order and shortcuts, Clear also clears creations, totals in the status bar, and "–" instead of "same".
- `panel-router-tab`: the tab is hidden without a router, the search count is in the status bar, and the detail is a `dl` without empty sections.
- `store-tab`: the tab is hidden without a store, Preserve log, the toolbar model, the one-line origin, and the state size in the status bar from 100 KB.
- `messaging-tab`: the "Aurelia's own" chip shown once, Preserve log, one detail toolbar, the one-line origin, and the count in the status bar.
- `plugin-ui`: unquoted cells and the empty result with Refresh.
- `leak-check`: Log to console comes before Open in Sources.

## Impact

- Panel: `src/panel/panel-app.ts|html|css` (status bar, logo tab, optional tabs), `src/sidebar/components/tab-bar.ts|html` (`icon` on `TabDefinition`), and every tab under `src/panel/tabs/` (status items, chips, filters, detail facts, toolbars). There is one new shared element, `more-menu`, registered in `src/panel/main.ts`. The tab chip CSS moves from `timeline-tab.css` to a panel stylesheet, and no shared component gains its own CSS.
- Sidebar: `inspector-view.html|ts` and `nav-action.ts` for "Open in Sources". The Elements pane search tags (3.12).
- Tests: most `tests/*-tab.spec.ts`, `tests/panel-app.spec.ts`, `tests/tab-bar.spec.ts` and `tests/nav-action*.spec.ts`. In e2e: `panel*`, `services*`, `store-keep-devtools`, `messaging-panel`, `timeline`, `profiler*`, `memory-creations-devtools`, `router-devtools` (`?noRouter`), `aurelia1-devtools` and `tree-settings-devtools`. The design lists them per item.
- Docs: `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/*.adoc`, and every panel screenshot, refreshed once at the end of item 3.
- `build/hook.js`: 0 bytes. No dependency, permission, manifest, pre-hook or `types.ts` hook-contract change.
