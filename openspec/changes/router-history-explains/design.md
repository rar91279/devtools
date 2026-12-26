## Context
Checked at HEAD:
- `selectHistory` selects the active route with this path, else the one Check match finds. For `users/fail` that is the active `users/:id`, with the params of `users/1`.
- After an error the router cancels the same id once more; `addHistory` adds a second row, because the start's row is already replaced. The third row is the return to the old route.
- `history` is in start order; focus, `showHistoryItem` and the eviction use its index.
- The router's reason holds the target, `[VPI(c:'orders')]`, and the redirected navigation starts right after the cancel.

## Verify first
- The reason for a guard that returns a string with params, a component class, an instruction object and a child route; whether the next start is always the redirect. Take the source that is certain.
- Which navigation is the current one after a failure, a redirect and a back step, on both versions.
- What a History row from before a reload still knows.

## Decisions
- First line on the right, wrapping, never cut: `users/fail failed: User fail could not be loaded`. The same line for a cancelled and a redirected one. A successful navigation gets none.
- Final path, Params, Query params and Data only when the selected navigation is the current one. Component, Hooks, Sources and Editor stay. A route picked in the Routes tree shows everything as today.
- `redirected to orders by a guard`; when the target cannot be read, `redirected by a guard`.
- The cancel after an error of the same id changes nothing in the list. The return row stays: whether it can be recognised for certain is open.
- The result line of another navigation goes when a row is selected.
- Newest first, focus and "Show in Router" by key, not by index. New rows must not move the row that has focus.
- "Use in Navigate" selects the first `:param` in the field, without the colon being kept after typing. Tooltip: `Put this route in Navigate, then press Enter`.
- Agents: a cancelled navigation in `aurelia_timeline` carries the same words from `cancel-text.ts` instead of the router's raw text (backlog, round 96). Drop this first when hook-plugins.js gets under 300 free bytes.

## Risks
- Point 3 names a failed route whose pattern is not active: its params are then empty today, so nothing changes there.
