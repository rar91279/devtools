## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the chains with the real router.
- [x] 1.3 The result of each pipeline; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the Router page and the known limits, which say that nobody is named after a second redirect; one line in `CHANGELOG.md`, together with item 6 if both are built.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Aurelia 1 fixture: a redirect route to the page with the guard: the row of History names the guard.

## Results

Built on 2026-12-29.

- Verify 1: true, all chains run in `tests/hook-v1-guard.spec.ts` with the real router.
- Verify 2: true, with and without a `postRender` step. With one, nobody was named before.
- Verify 3: only the app router runs pipelines, also for a page of a child router. A chain inside a child router is tested.
- Verify 4: the router makes an error of it, which has no guard. The hook listens beside the router and gives it the promise as it is, so also a step that answers with no result ends with the same error text as without DevTools.
- Verify 5: both files with a fake pipeline (`hook-router`, `hook-timeline`) now use `v1Pipeline` of `tests/helpers.ts`, which has `run`.
- Verify 6: true, no text of the panel changed.
- Different from the prototype, two cases it got wrong:
  - A guard redirects to a page that opens another one itself in `activate`: the guard did not lead there, so nobody is named. The hook keeps the guard of a redirect only for the next pipeline.
  - A redirect that leads nowhere ends as cancelled with the redirect's own result: its guard stays named, as before.
- In an endless chain, which the router stops itself, the guard of its last redirect is named.
- Bytes: `hook.js` 257,322 (+126, with item 6 +469, planned +463; 2,678 left); `hook-plugins.js` 19,659, `hook-agents.js` 29,634, `prehook.js` 3,658, all unchanged.
- The Aurelia 1 fixture has `?chain`, which adds the redirect route `/old-locked` to `users/locked`: rebuild it before the browser tests. The new test is in `aurelia1-devtools`.
- The delta of 102/6 modifies the same requirement and now holds the same text, so the order of archiving does not matter.
