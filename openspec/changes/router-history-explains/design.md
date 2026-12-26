## Context
Checked at HEAD:
- `selectHistory` selects the active route with this path, else the one Check match finds. For `users/fail` that is the active `users/:id`, with the params of `users/1`.
- After an error the router cancels the same id once more; `addHistory` adds a second row, because the start's row is already replaced. The third row is the return to the old route.
- `history` is in start order; focus, `showHistoryItem` and the eviction use its index.
- The router's reason holds the target, `[VPI(c:'orders')]`, and the redirected navigation starts right after the cancel.

## Verified
Read in `@aurelia/router` 2.0.0-rc.2 and in aurelia-router, not driven in a browser.
- **Redirect target.** The router turns what a guard returns into route instructions before it writes the reason. A string gives its segments as nested parts (`users/1` is `[VPI(c:'users',children:[VPI(c:'1')])]`); a component class and an instruction with params give the filled path (`c:'users/1'`) when a root route matches. So the text is the certain source for one route with its child routes. Query params are not in it. A view model, a promise, sibling viewports or a named viewport have no path to read there and say "redirected by a guard". The next start is not used: a subscriber of the cancel event may navigate first.
- **Current navigation.** The newest one that ended. A failure on Aurelia 2 ends with the return row, on Aurelia 1 and after a cancel the earlier end stays current; a back step has an end of its own. The page load row is current only when its path is the open route's, because the app may have navigated before DevTools listened.
- **A row from before a reload** keeps its path and Details. The reload adds a page load row, so an older row is never current.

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

## Built
- The line stands directly under the detail's toolbar, above the Route section.
- Picking a route in the tree, Check match, Find route and "Select the current route" end the History selection, so the detail never mixes the two.
- A row is updated in place, as the same object, so it keeps the focus when its navigation ends.
- A click in History removes every result line above the list, also the one of the same navigation: the detail says the same in full.
- With no matching route now, the detail keeps the route it had, as the main spec says; its values are hidden.
- The parameter is selected with its constraint and its optional mark, only for a route that is not open.

## Results
Bytes of the real build: hook.js 257,924, hook-agents.js 29,980 and prehook.js 3,714 are unchanged; hook-plugins.js 18,562 (was 17,807), because it now holds `cancel-text.ts`. E2e specs are written and not run: QA runs them.

## Risks
- Point 3 names a failed route whose pattern is not active: its params are then empty today, so nothing changes there.
