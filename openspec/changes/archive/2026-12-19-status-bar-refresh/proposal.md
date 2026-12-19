## Why

The user answered U1 YES (2026-12-19): Refresh lives in the status bar (bottom right) on every tab, as Overview has it, instead of in each tab's toolbar; one Refresh per tab, no duplicate in the toolbar; keep its accessible name, the busy state and the Components-header button style. Today Overview alone has it there; eight tabs end their toolbar with it (backlog "Round 72").

Feature id: `status-bar-refresh` (round 72 item 1, answer U1). Dependencies: `tab-consistency` (status bar, archived), `overview-first-and-i18n-columns` (archived). 0 hook bytes.

Aurelia 1: works as before (panel code only; every tab behaves the same on both versions).

## What Changes

- The panel status bar ends with the active tab's Refresh on every tab that reads data from the page: Overview (as today), Components, Services, Resources, Messaging (Subscribers view), Router (Routes view), Store, i18n, Validation and Plugins.
- Those tabs' toolbars lose their Refresh; the Validation toolbar, which held only Refresh, goes.
- The Plugins tab gets a status bar ("N panels").
- Timeline, Profiler and Memory keep no Refresh (they record; nothing to re-read).
- Unchanged: the shared `refresh-button` (name "Refresh <things>", tooltip "Read <things> again from the page", visible word "Refresh", Components-header look), the tabs' own busy indicators, the in-content Retry and empty-state Refresh buttons, the Elements and Sources panes' own Refresh.

## Capabilities

### Modified Capabilities
- `devtools-panel`: status bar holds the active tab's Refresh; Plugins has a bar; narrow width.
- `ui-states`: toolbar order without Refresh; one Refresh button in the status bar.
- `panel-router-tab`: Refresh routes in the status bar on Routes only.
- `store-tab`: Refresh store state in the status bar.
- `plugin-ui`: Plugins tab Refresh in the status bar.
- `i18n-tab`: toolbar without Refresh.

## Impact

- `src/panel/status.ts`, `src/panel/panel-app.html`, the nine tab view-models and the eight tab templates that hold `<refresh-button>`.
- Unit: `tests/panel-app.spec.ts`, `tests/refresh-button.spec.ts` and the tab specs that click the toolbar Refresh.
- e2e (written, QA runs): `toolbar-consistency-devtools`, `store-devtools`, `services`, `plugins`, `plugins-devtools`, `messaging-panel`, `panel-components`, `aurelia1-devtools` where they find Refresh in a tab toolbar.
- Docs: `docs/user-guide.md` (toolbar order, status bar, Router, Store, Services, Plugins), Antora `index`, `router`, `store`, `services`, `plugins` pages. Screenshots: QA's run.
