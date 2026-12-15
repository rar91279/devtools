## Why

Two Aurelia 1 bugs from the user's manual check in branded Chrome (round 51, items 5 and 7). Roadmap: "Next: round 51", order 1. Depends on nothing; builds first because the user reported both on Aurelia 1, which needs full parity.

- Item 5: in the Services tab on Aurelia 1, after a State value is edited, the next value clicked opens a field that is dead at once, and the row's More actions menu closes as soon as an item is picked. Components works. Likely cause: `src/panel/tabs/services-tab.ts:449-467` (`loadRegistrations` then `loadState`) puts a fresh `Property[]` in `stateProperties` on every 2 s poll (`:470-474`, `POLL_MS` at `:26`), after each write (`editState`, `:476-483`) and after each tree change (`scheduleTreeRefresh`, `:205-210`). `property-list` keeps a row only while it has the same `Property` object (`src/sidebar/components/property-list.ts:172-181`), so every read builds every row again: the open field and the open menu go with the old row. The Components inspector keeps its objects and applies pushes into them (`applyPushedValue`), which is why it works. The shared Escape fix of round 50 does not touch this path. Aurelia 1 sees it more because the v1 fixture's Services pages change the tree and the registrations more often; the cause is the same on Aurelia 2, so both get the fix and the tests.
- Item 7: on Aurelia 1, the Timeline event detail's "Elements" button (Type "Event", name "click", target `button.scope-ping.au-target`, handler `ping()`) does nothing; Aurelia 2 works. The path is shared: `timeline-tab.ts:421-428` `revealTarget` calls `revealTimelineTarget` (`sidebar-debug-host.ts:1184`), which evaluates `getTimelineTarget` (`src/hook/timeline.ts:562-565`, map filled at `:235` in `recordEvent`). On a miss the tab tells only the screen-reader live region (`announcer`, rendered `sr-only` in `panel-app.html:2`), so any failure looks like "nothing happens". The step that fails on Aurelia 1 is not known yet; suspects in order: the v1 Listener row id or target missing from `targets` (v1 rows come through `v1-timeline.ts:103-108` `ctx.eventWrapper`), the hook answering `gone` for a connected element, and the eval going to the wrong frame (`navigate` uses `selectedFrame`). The first task measures each step on the v1 fixture before any fix.

## What Changes

- Services keeps the `Property` objects of the State list across reads: same names in the same order update the existing objects in place (value, type, expanded children through the existing `applyPushedValue` / `applyExpandedValue` helpers); only a changed name list replaces the array. An open field and an open More actions menu survive the poll, the write and a tree change. Aurelia 1 and 2.
- Timeline "Elements" reveals the target on Aurelia 1 like on Aurelia 2 (fix at the step the measurement names, in shared hook code). A failed reveal also shows a visible line in the detail ("This element is no longer on the page." or the error), not only the live region.

## Capabilities

### Modified Capabilities
- `services-tab`: State list stays put across reads.
- `timeline-tab-ui`: Elements reveal on Aurelia 1; visible failure text.

## Impact

- `src/panel/tabs/services-tab.ts`, maybe a small exported merge helper next to `applyPushedValue` in `src/sidebar/components/property-list.ts`.
- `src/panel/tabs/timeline-tab.ts|html`, `src/hook/timeline.ts` or `src/hook/v1-timeline.ts` (whichever step fails).
- No `types.ts` change expected; no new dependency, permission or pre-hook byte. v1 behaviour: fixed to match v2.
