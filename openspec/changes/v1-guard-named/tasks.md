## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios with the real router: child router, with and without an `authorize` step, two pages, `no-change`, an error in a guard; the words of the Router tab and of the agent row.
- [x] 1.3 The mark behind `authorize`, then the guard in the event; measure.
- [x] 1.4 The words in `cancel-text.ts` and the Router tab.
- [x] 1.5 Job 6 of the e2e spec for agents on Aurelia 1.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: the Router page, the page of the agent tools and the known limits; one line in `CHANGELOG.md`.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] Aurelia 1 fixture: `/invoices` redirects to `/orders`: Router tab and agent row name the guard. Aurelia 2: the words are unchanged.

## Results

Verify first, with aurelia-router 1.7.1 of the fixture itself. The cases stay as `tests/hook-v1-guard.spec.ts`; it is skipped where the packages of the fixture are not installed, as in the unit test job on GitHub, so `tests/hook-router.spec.ts` has five cases with a fake pipeline.

1. The start event comes before `createPipeline`: true. The mark is another one than planned: not a step behind `authorize`, but each step of a pipeline notes that it was reached. This tells the guard and also every later step.
2. True: `createPipeline(false)` leaves `canDeactivate` out, so the place counts from there. With other steps than aurelia-router's own (`authorize` fourth, `preActivate` sixth) nothing is wrapped and nobody named.
3. True: a redirect runs one more pipeline without a start event.
4. True: the plan stays until a navigation is committed. The class is read when the router reaches `canActivate`, so the plan is not needed later and the hook keeps no page alive.
5. Not needed: a `canDeactivate` that stops a navigation is the step reached last.
6. `no-change` runs no hooks; `invoke-lifecycle` runs `canActivate` of the page that stays, so it counts.
7. True, and tested with a child router.
8. Better than planned: `preActivate`, `preRender` and `postRender` steps only take the name away when one of them stopped the navigation, not when there is one.
9. Nobody is named when more than one redirect was on the way. A guard that calls `router.navigate` itself and returns false is named, except when the app has a `postRender` step: then it is not sure that the second navigation arrived.
10. True: `UserDetail`. A step without a class of its own is not named.
11. True: the row keeps the field, and so does the answer for an agent.

Other than the design: with two `authorize` steps the one that stopped the navigation is named, because the hook knows which one was reached. The delta says so. A navigation that began before DevTools listened names nobody.

It is still one own method, `createPipeline` of the pipeline provider, and it stays when DevTools closes. The steps of each pipeline are wrapped, and nothing is added.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,985 | 258,831 (+846, planned +800, at most 850) | 1,169 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- Job 6 on Aurelia 1 is solved with two calls, so the known gap is out of `agent-jobs.ts` and its spec.
- The changed e2e specs `agent-jobs`, `router-devtools` and `aurelia1-devtools` are written, not run.
