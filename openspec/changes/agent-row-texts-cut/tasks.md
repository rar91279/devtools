## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the scenarios of the delta; the cases of round 101 stay unchanged; the rows in the hook are not changed by an answer.
- [ ] 1.3 The shared limit; measure.
- [ ] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.5 Docs in sync: the page of the agent tools and the description of the tool, if it names the limit; one line in `CHANGELOG.md`.
- [ ] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] With the real client: 500 long warnings, `rows` answers with at most the limit and `truncated`.

## Results

Filled in by the build.
