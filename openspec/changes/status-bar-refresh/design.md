## Context

Code read on HEAD `a9591a10`.

- `src/panel/status.ts` `StatusSource.statusRefresh?: () => Promise<void>`; only `overview-tab.ts:129` sets it. `panel-app.html:120` renders `<refresh-button if.bind="statusSource.statusRefresh" things="apps" ...>` after `.status-spacer`, so `things` is hard-coded.
- `statusSource` (`panel-app.ts:276`) is the active tab's view-model when it has `statusItems`; Plugins has none, so the bar is not rendered there.
- The `.status-bar` CSS and the 360 px container rule are generic (`panel-app.css:344`), not Overview-only.

Refresh per tab today and where it goes:

| Tab | Today | Things | Calls | Status bar |
|---|---|---|---|---|
| Overview | status bar | apps | `refresh` | stays |
| Components | toolbar (`components-tab.html:41`) | components | `loadComponentTree()` | always |
| Services | toolbar (`services-tab.html:26`) | services | `refresh()` | always |
| Resources | toolbar (`resources-tab.html:25`) | resources | `refresh()` | always |
| Messaging | Subscribers toolbar (`messaging-tab.html:118`) | channels and signals | `refresh()` | Subscribers view only |
| Router | view row, Routes only (`router-tab.html:65`) | routes | `refreshRoutes()` | Routes view only |
| Store | toolbar (`store-tab.html:66`) | store state | `refresh()` | always |
| i18n | toolbar (`i18n-tab.html:12`) | i18n data | `refresh` | always |
| Validation | toolbar alone (`validation-tab.html:5`) | validation data | `refresh` | always; the toolbar goes |
| Plugins | detail toolbar (`plugins-tab.html:25`) | plugin data | `refresh` | always (it reloads every panel); the tab gains `statusItems` |
| Timeline, Profiler, Memory | none | | | none (recorders) |

Not moved: in-content Retry buttons and the empty-state "Refresh" next to "No components found in this app." (the "Empty states" rule puts the fix next to the reason), `plugin-content`'s "has nothing to show yet. Refresh", and the Elements and Sources panes' Refresh (no status bar there).

## Verify first

1. Keyboard shortcut and busy state: on HEAD `refresh-button` has no `aria-keyshortcuts`, no `disabled` binding from any tab and no busy look, and `src/shared/shortcuts.ts` lists no Refresh shortcut. So there is nothing to carry over on the button; the tabs' own busy indicators (Components tree busy, Store dimmed content with progress bar, Messaging progress line) are in content and stay. Nothing is added (recorded as ASK USER U5 in the backlog). Confirm by grep before building; if a shortcut or busy binding exists, it moves with the button.
2. The footer re-renders when a getter-based `statusRefresh` changes (Router Routes/History, Messaging Messages/Subscribers): a unit test switches the sub tab and checks the button appears and goes. If it does not update, add `statusSource.statusRefresh` to a `@computed` deps list like `statusEntries`.
3. List every e2e and docs selector that finds Refresh inside a tab (`#panel-<tab> refresh-button`, "the last toolbar button") before editing; the footer is outside `#panel-<tab>`.

## Decisions

**D1 One field per tab.** `StatusSource.statusRefresh` becomes `{ things: string; run: () => unknown } | null | undefined`. Each tab holds one readonly object (stable identity, no re-render); Router and Messaging expose a getter that returns it only on Routes / Subscribers. The footer binds `things.bind="statusSource.statusRefresh.things" refresh.bind="statusSource.statusRefresh.run"`. No new component, no new CSS: the button keeps the shared `refresh-button` look, name and tooltip.

**D2 Toolbars.** Remove each tab's `<refresh-button>` and any `toolbar-spacer` that only pushed it right. Validation's toolbar div held only spacer and Refresh, so it goes. Router History still ends with Clear history.

**D3 Plugins bar.** `PluginsTab.statusItems` = `count(panels, 'panel')`; with it the "No bar without stats" scenario becomes "no bar while Settings is open".

**D4 Narrow.** The 360 px rule already keeps the first item and the bar's Refresh; the spec text drops "Overview".

## Byte budget

0 hook bytes; panel code only.

## Risks

- e2e specs that click `#panel-store refresh-button button` miss the footer button: task 3.2 rewrites them to `footer[aria-label="Status"] refresh-button button` or the aria-label.
- A tab whose view-model is not yet composed has no bar; the same as today for Overview.
