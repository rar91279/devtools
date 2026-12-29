## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios, and one test for each caller named above.
- [x] 1.3 Add the content views to `v1Views`.
- [x] 1.4 A route or an element with default content in the Aurelia 1 fixture. Do not touch the lock file.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the Components page or the known limits, if they name it; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] Aurelia 1 fixture: tree, Memory and picking an element inside the default content.

## Results

Verify first, with aurelia-templating 1.11.1 of the fixture itself (a scratch test, not kept) and then with fakes of the same shape:

1. True. Before, no default content was listed; now the tree has the same `help-text` elements as the page: default, filled, shadow DOM, in an `if`, nested, passed on with `slot="main"`, and gone after an `if` in the slot showed its content.
2. `walkV1` and `memory.ts` were right at once. `walkV1Owned` and `v1-bindings.ts` were not, which the review found: the view of a routed or composed component also comes with the views of the `router-view`, `compose` or layout that shows it, so its default content got that one as owner, and `v1-bindings.ts` listed its bindings twice. `v1WithSlots` now gives such a view without its slots; the component lists them itself. The tests with a layout and a page in a `router-view` cover it, and every caller has the right owner and counts once. `leaks.ts` and the cached view of `walkV1` read a hidden `if` themselves, so they needed the same step (`v1WithSlots`); without it the leak check would report the default content in a cached `if`. `overlay.ts` takes the first and the last view, so it would have cut the outline of an `if` that goes on after the slot; it now reads the views of the `ViewSlot` itself.
3. True: the bindings belong to the component with the slot.
4. True, and built.
5. True, and built.

Not in the design: a `<slot>` that stands as content in another component (`destinationSlots`) also makes its default content, but Aurelia puts it into nodes that never reach the page. It is left out.

`getCustomElementInfo` and `bindingsOn` answer the same as before; the test for it passes on the old code too. Data flow, the Template section and "Its bindings" still leave out the bindings inside default content: a new row in the backlog.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,788 | 257,945 (+157, planned +69) | 2,055 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- Fixture: `/panels?slots` of the Aurelia 1 fixture, without a change of the lock file.
- The new e2e file `aurelia1-slots-hook.spec.ts` is written, not run.

QA: `/panels?slots` did not open, because its two components were not in the bundle of the fixture; fixed there. Tree, Memory, picking, selecting and the outline are right.
