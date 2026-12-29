## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the scenarios of the delta; the existing cases of a removed iframe stay unchanged.
- [ ] 1.3 The question and the wait.
- [ ] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.5 Docs in sync: one line in `CHANGELOG.md`; the known limits, if they name the gap.
- [ ] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] On `frames.html`: reload the iframe ten times while the Components tab is open: "is gone" is never said. Remove the iframe: it is said at once.

## Results

Filled in by the build.
