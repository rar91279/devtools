## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenario, `v1Places`, and the leak check with a held old page.
- [x] 1.3 The filter and the lookup.
- [x] 1.4 A layout with `view-cache` in the Aurelia 1 fixture, with two routes.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the known limits, if they name it; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] Aurelia 1 fixture: the way of the e2e scenario, and Pick on an element of the page.

## Results

Verify first, with aurelia-templating and aurelia-templating-router of the fixture (a scratch test with a real `RouterView`, not kept):

1. True. The first change of the route makes a second layout, so the old page is there from the second change on, unbound. Each further visit adds one more. Not in the design: Aurelia also leaves the nodes of the old page in the slot, so its text stays on the screen, unbound, before the new page. It is still not listed, as the requirement says. New backlog row for picking such a node and for the outline of the page.
2. True. A view without `isBound` stays.
3. The router adds the new page to the layout and binds it before the layout reaches the `ViewSlot`, so no read misses it. The rule keeps the last page in any case, bound or not. This also keeps the page of a layout that a cached `if` hides.
4. Not true: going back makes a new view, so the same class can be there twice, but never the same view.

Other than the design: the rule stands in `v1Views`, not in `walkV1`. In `walkV1` alone, Resources, the owners of bindings and the unknown elements would still have read the old page. The leak check asks for the kept pages with `v1Views(controller, true)`, so it counts them as held; its test passes on the old code too and is a guard. `v1Places` takes the last child of the layout, which is always the page that is shown.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,945 | 257,985 (+40, planned +37) | 2,015 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- Fixture: `/cached-list?cached` and `/cached-detail` of the Aurelia 1 fixture, without a change of the lock file.
- The new e2e file `aurelia1-cached-layout-hook.spec.ts` is written, not run.
