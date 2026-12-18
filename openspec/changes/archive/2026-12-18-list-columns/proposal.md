## Why

User decision on round 57 ASK USER 2 (2026-12-17, verbatim "2 - yes add column header"): the Store log, Messaging and Resources lists get header rows so the round 57 `table-columns` resizing and show/hide apply to them; Router too where its rows are tabular. Roadmap "Next: round 58" item 2; backlog "## Round 58" item 2.

Today these lists have no header: their rows hold several fields in fixed flex widths (Store: index, action, pinned, changes, current, time; Messaging messages: time, message, preview, delivered; Messaging subscribers: subscriber, bound/kind, owner chips; Router history: time, id, kind, path, details; Resources: a `tree-view` with name and badges).

## What Changes

- Store log, Messaging messages, Messaging subscribers and Router history get a header row with one label per column, resize handles (`column-handle`) and a Columns menu (`column-menu`), saved per table through `TableColumns` (`readPref`/`writePref`), exactly as Timeline and Services.
- Main columns (not hideable): Store "Action", Messaging "Message", "Subscriber", Router "Path".
- Resources: a header row with "Name" (resizable) over the tree, and the count badge shown as an "On page" column that can be hidden, only if the shared `tree-view` can take it without any change visible in the Components tree (verify first, design D1). Otherwise Resources keeps its list and the finding goes to the backlog for the user.
- Router: only the history list is tabular; the route tree and detail sections stay as they are.

Aurelia 1: panel UI only; Store (aurelia-store), Messaging and Router (Aurelia 1 router) show for Aurelia 1 apps and work the same.

## Capabilities

### Modified Capabilities
- `table-columns`: adds the Store log, Messaging messages, Messaging subscribers, Router history and (after D1) Resources tables.

## Impact

- Headers and CSS of `store-tab`, `messaging-tab`, `router-tab` and (after D1) `resources-tab`; `TableColumns` instances per table; no change to `column-handle`, `column-menu` or `table-columns.ts` beyond what a new table needs.
- Unit tests per table (header labels, main column, hide, saved value); real-DevTools e2e on both fixtures; guide and Antora text for each tab; docs screenshots for Store, Messaging and Router.
- No hook or pre-hook change, no new dependency, permission or manifest change.
