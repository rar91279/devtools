## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the table with the real packages; planted leaks beside each case; the existing leak tests stay unchanged.
- [ ] 1.3 The walk in `reachable()`; measure.
- [ ] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.5 Docs in sync: the Memory page and the known limits; one line in `CHANGELOG.md`.
- [ ] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Aurelia 1 fixture with `?cached`: the leak check over `/cached-list` and `/cached-detail` finds no leak. The planted leak of the fixture is still found.

## Results

Filled in by the build.
