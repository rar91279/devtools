## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: two large messages, one hidden object across the cut, a small answer without `truncated`, `warnings`.
- [ ] 1.3 Hand the mask over and cut in `agentRows`.
- [ ] 1.4 If it does not fit, leave out `truncated` on the row, not the one of the answer.
- [ ] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.6 Docs in sync: the page of the agent tools; one line in `CHANGELOG.md`.
- [ ] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] an agent reads `rows` after a message of 1 MB, on both fixtures: the answer is below 60,000 characters.

## Results

To be filled in.
