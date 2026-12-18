## Why

The user (2026-12-18): "Regroup tabs: Components, Services, Resources are a logical group; Profiler, Memory and Timeline another one. Prove by PO and UX expert."

Today the bar reads Overview, Components, Timeline, Profiler, Memory, Router, Services, Resources, Store, Messaging (Plugins last when a plugin adds a panel). Services and Resources describe what the app is made of, like Components, but sit seventh and eighth, behind the performance tabs and Router. At the default 554 px panel width they are the first tabs pushed into the "»" menu. The Project Owner and UX expert mapped the tabs and their links, compared three visual options with a throwaway mockup in the real panel (design.md), and recommend a reorder with thin group separators.

Feature id: user request 2026-12-18 (tab regroup). No earlier backlog row. Dependencies: `overview-tab` archived first (it modifies the same tab list requirement). Works with `di-first-class` (design.md "DI promotion").

## What Changes

- New tab order: Overview | Components, Services, Resources | Timeline, Profiler, Memory | Router, Store, Messaging | Plugins. Only Services and Resources move; every other tab keeps its order relative to the others.
- Each tab gets a group (Overview, Inspect, Performance, App state, Plugins). A 1 px vertical line in `--divider` marks where a new group starts among the tabs shown in the bar. The line is drawn inside the tab's own padding, so it takes no width and the "More tabs" overflow is computed as today. The "More tabs" menu shows the same group breaks as `role=separator` lines between its items (user decision 2026-12-18).
- Group names are not shown in the UI (no labels, no second tab row). They are used in the docs.
- Unchanged: tab labels and titles, Alt+[ / Alt+] and arrow keys (they follow the new order), the command palette "Go to" entries (they follow the new order), the remembered tab and the Components fallback, tab ids, the Elements and Sources panes.
- Docs: the tab lists in the guide and the Antora index, the Antora nav and the guide's section order, one sentence naming the groups, and refreshed screenshots (every panel shot shows the tab bar).

Aurelia 1 and 2: both, same order (the tab list is not filtered by version).

## Capabilities

### Modified Capabilities
- `devtools-panel`: tab order, group separators, keyboard navigation example and the Memory position scenario.

## Impact

- `src/panel/panel-app.ts` (`PANEL_TABS` order and a `group` per tab), `src/sidebar/components/tab-bar.ts|html` (`group` on `TabDefinition`, a `groupStarts` getter over the shown tabs, a `group-start` class), `src/panel/panel-app.css` (the line).
- Tests: `tests/panel-app.spec.ts`, `tests/tab-bar.spec.ts`, `e2e/tests/panel.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`; run unchanged `e2e/tests/panel-shortcuts-devtools.spec.ts`, `e2e/tests/plugins.spec.ts`, `e2e/tests/command-palette-devtools.spec.ts`, `tests/resources-tab.spec.ts`.
- Docs: `docs/user-guide.md`, `docs/antora/modules/ROOT/nav.adoc`, `docs/antora/modules/ROOT/pages/index.adoc`, the screenshot run `e2e/docs/screenshots.spec.ts` (Antora images and `docs/store/1-4`).
- No hook, `src/shared/types.ts`, dependency, permission, manifest or pre-hook change.
