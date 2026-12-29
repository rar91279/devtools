## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 One test after the other: cause, unit test for a product fault, fix.
- [ ] 1.3 Write for each of the six the cause, or what was ruled out, into Results.
- [ ] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.5 Docs in sync: one line in `CHANGELOG.md` for each fault of the product, none for a test.
- [ ] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Each of the six ten times, alone and beside the other files of its shard, also with `SLOW=4`; on Linux in the container for the five seen there.
- [ ] 2.2 [e2e] The whole suite once without a retry that passes.

## Results

Filled in by the build.
