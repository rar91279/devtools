# Design

## Context

HEAD `10409a92` (names binding).

Store: the panel mounts a tab on first visit and keeps it mounted and hidden (`panel-app.html:60-67`, `mountedTabs`). On a panel show the Store tab's `setVisible(true)` (`store-tab.ts:642-645`) calls `refresh()` with `announce` true, and `refresh` (:545) announces `${n} actions` when the snapshot is `ok` (:591). The panel tells the Timeline tab whether it is selected through `onTabActive(active)` (`panel-app.ts:66`, `syncTabActivity` called from `activeTabChanged` :233-236); the Store tab gets no such call. Contracts: `docs/team/architecture.md` section 4, the shell's single live region (`ui-states` "Single polite live region").

Expand: `PropertyList.toggleExpand` (`property-list.ts:564-587`) asks `debugHost.getExpandedValue(property.debugId)` (`sidebar-debug-host.ts:622`) and returns on an empty answer (:582). Under 4x CPU throttling an inspector refresh can replace the debug values between the render and the click; the old id then answers nothing (round 33 `round-32-leftovers` design, Results).

## Decisions

**D1 Store announcement (a).** The Store tab gets `onTabActive(active)` from `syncTabActivity` like the Timeline tab and keeps `active` in a field. `refresh` announces only when `announce && this.active`. `setVisible(true)` keeps its one snapshot request ("No work while hidden") and does not announce when the tab is not selected. Selecting the Store tab does not announce by itself; the next load does. No new type in `types.ts`.

**D2 Expand after a refresh (b).** When the answer arrives, `toggleExpand` looks up the row now at the property's path in the list (`this.rows` by name and path, Map and Set entries by entry index); when its `debugId` differs, it asks once with that id and opens that row. An empty answer otherwise announces "Couldn't open <name>: it changed while loading. Click again." No retry loop, no timer. Measured under `LEAK_THROTTLE=4`: the answer was not empty; a repeated pick of the same component had replaced the whole row (new `Property`, new debug id) while it loaded, so the value opened on a row no longer shown. The lookup therefore runs on every answer, not only on an empty one.

**D3 Watches (c).** No code. The watches run in the round 34 full suite; a failure there is a round 35 item 0 fix.

## Risks / Trade-offs

- [A refresh removes the row entirely] Then D2 finds no row at the path and says so; the user clicks the new row.
- [A screen reader user selects the Store tab and hears nothing] The tab label is read by the tab bar on selection; the counts come with the next load as before.
