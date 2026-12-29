## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios, for the panel and the agent tool.
- [x] 1.3 The dialogs in `reachable`.
- [x] 1.4 The one more collection.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the Memory page and Troubleshooting stay true; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a planted leak is found after a recording; without one, ten checks right after a recording in the Linux container, before and after; write both numbers down.

## Results

Verify first:

1. True. The unit test reported `cached-panel` of an open Aurelia 2 dialog as leaked. Fixed; it is a leak again once the dialog is closed.
2. No holder found that lasts, by reading `profiler.ts`, `requests.ts`, `interactions.ts`, `vm-hooks.ts` and the timing in `updates.ts`. `stop` empties the activities, spans and binding maps; what is left is in `WeakMap`s. One thing is held for up to 100 ms: the quiet timer of an activity still names its spans. It ends between the rounds of the check, so nothing was built for it.
3. True; the full collection has an eval of its own and the round after it another.
4. True. The report is the third eval after the fifth round.
5. Not measured: it needs a browser, so it is part of QA. The cost comes only when something is left after five rounds: one `queryObjects` and one round of allocation.

Built:

- `withDialogs` in `tree.ts` gives a root and its open dialogs; `v1Roots` and the leak check share it.
- `finishLeaks` in `leak-evals.ts` has the one more collection, so the panel and the agent tool get it together. The code of *Collect garbage* moved there from the host.

Bytes: `hook.js` 259,720 (+24, planned +29; 280 left), `hook-plugins.js` 19,994, `hook-agents.js` 29,953, `prehook.js` 3,702.

E2E, written and not run: "finds the leaky panel right after a Profiler recording" for both fixtures. The specs still press *Start again* once when a check names something that nothing holds, so a green run does not show a false report. Each time they now leave the annotation "confirmed once" with the names; count those for task 2.1, in "waits at Check for a Profiler recording that began during the check".
