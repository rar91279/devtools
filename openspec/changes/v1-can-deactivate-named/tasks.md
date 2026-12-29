## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the cases above with the real router; the fake pipeline of `tests/hook-router.spec.ts` gets one.
- [x] 1.3 The pages that leave; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the Router page, the page of the agent tools and the known limits, which say that it is not named; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Aurelia 1 fixture: a page that refuses to leave: the Router tab and the agent's row name it. Aurelia 2: the words are unchanged.

## Results

Built on 2026-12-29.

- Verify 1: every case is in `tests/hook-v1-guard.spec.ts` with the real router: false, a promise, a rejection, an inherited hook, only the child, a change inside the child router, the same page with another parameter, a yes before a `canActivate` or a step that says no, a parent and a child that both ask, an error. The old case "names nobody for a canDeactivate" turned round.
- Verify 2: true. After a yes the router builds the pipeline of a redirect without the step; the hook then takes index 1 for the load step. Tested: the page is asked once and the `canActivate` is named.
- Verify 3: true, tested.
- Verify 4: a `canDeactivate` that redirects is named, as a `canActivate` is. The router asks the page again for the target; when it stops that one too, nobody is named until 102/7.
- Verify 5: true. The test empties the plan while the page has not answered.
- Verify 6: `cancel-text.ts` and the Timeline row are unchanged. The hook keeps only the text, no page.
- `canDeactivate` is looked up with `in`, as the router does, so no getter of the page runs.
- Bytes: `hook.js` 257,196 (+343, planned about +254 alone, 2,804 left); `hook-plugins.js` 19,659, `hook-agents.js` 29,634, `prehook.js` 3,658, all unchanged.
- The Aurelia 1 fixture has the new page `/draft?unsaved`, which refuses to leave while its box is ticked: rebuild it before the browser tests. The new test is in `aurelia1-devtools`. For Aurelia 2 the case `users/locked` of `router-tab` covers the unchanged words.
- The page of the agent tools and the one of the Aurelia 1 differences needed no change: both say only that the guard is named when one alone can have done it.
- The delta of this change now holds the text of 102/7, which built on it, so the order of archiving does not matter.
