## Context

Contracts: architecture section 4; all panel-side. `split-pane` stores a ratio under `storage-key` once the user drags. The inspector already knows the selected component's property names. No new `types.ts` additions.

## Decisions

**D1 Router starts.** In `addHistory`, after reading `startedAt` for an `end` or `error` event, `this.starts.delete(id)`. `clear()` on navigation stays.

**D2 Fit the container tree.** `split-pane` gets an optional `fit-start` bindable: while no ratio is stored, the start part's size is `min(start content height, default ratio)`, measured once after the rows render and again when the container count changes (no `ResizeObserver` on every row). Dragging stores a ratio and turns fitting off for that key, as today. Only Services uses it.

**D3 Evaluate hint.** When the error matches `^(\w+) is not defined$` and the selected component has a property of that name, `expressionError` becomes "<name> is not defined. Did you mean this.<name>?". The history is cleared in the existing page-origin change path (the shell's navigation handler, the same place Router clears per-app state).

## Risks

- D2: a container tree that grows later (a new child container) gets more room only up to the cap; the user can drag as before.

## Results

- D1: the start time is released on end, cancel and error (cancel never had a duration either), so the map holds only running navigations.
- D2: stacked, `split-pane` uses its stacked share (40 %), not `default-ratio` (that is the side-by-side share), so the cap is 40 %, and the spec says so. The natural height is read once per change of the bound value (Services binds the container count) and when the pane first gets a size (a tab mounted hidden), by setting the start part to 0 px and reading the content's `scrollHeight`; no observer on the rows. Side by side nothing changes. Double-click reset stores the default ratio as before, so it also ends fitting.
- D3: the origin comes from the shell's `starsOrigin` (the read that keeps the last origin while a reloading page does not answer), bound to `inspector-view` as `origin` on all three surfaces; the history empties only when a known origin changes. The hint also matches bindables. The e2e uses `value + 1` on `counter` (the fixture counter has `value`, not `count`) and runs on both fixtures.
