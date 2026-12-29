## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the table with the real packages; planted leaks beside each case; the existing leak tests stay unchanged.
- [x] 1.3 The walk in `reachable()`; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the Memory page and the known limits; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Aurelia 1 fixture with `?cached`: the leak check over `/cached-list` and `/cached-detail` finds no leak. The planted leak of the fixture is still found.

## Results

Built on 2026-12-29.

- Verify 1: `tests/hook-v1-view-cache.spec.ts` runs the real packages with the real router, `repeat`, `if` and `compose`. Layout, rows and default content were reported before the fix. It is skipped without the packages of the fixture, as the guard tests are.
- Verify 2: true for the first time the slot is made. After a hidden `if` around it shows again, Aurelia does show that content. The tree is unchanged; new row in the backlog.
- Verify 3: `repeat`, `compose`, `if` and `router-view` all return a view through `ViewFactory.returnViewToCache`.
- Verify 4, 5: with `view-cache="1"` the second row is reported; a listener left behind is reported with its reason.
- Verify 6: removed rows in a global array without `view-cache` are reported with the path. The earlier component of a view that the cache gave to a new one is reported too, because only the views in the list are walked, not the view a component remembers.
- Verify 7: the walk reads fields of Aurelia's controllers, views and factories only.
- Changed against the design: the walk does not start from the tracked records and a bound `repeat`. The check wraps `returnViewToCache` and remembers the factories weakly. So the rows are kept also when the page with the `repeat` is gone, which the prototype would still have reported.
- Added: a hidden `if` inside a hidden `if` or a cached row was the same false leak, so an `if` no longer has to be bound itself.
- "These are expected: cached if views …" was wrong for rows and layouts; it says "cached views" now.
- Bytes: `hook.js` 256,765 (+362, planned +251; 3,235 left), `hook-agents.js` 29,634 (-3), `hook-plugins.js` 19,659 and `prehook.js` 3,658 unchanged.
