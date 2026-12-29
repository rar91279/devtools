## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the list of hook calls (`tests/hook-api-names.spec.ts`) passes before and after; a merged part without a test gets one first.
- [ ] 1.3 Add the names and replace the calls, one name at a time; measure; commit in small groups.
- [ ] 1.4 `guarded` for the reads above, each measured alone.
- [ ] 1.5 Write the table of bytes into Results.
- [ ] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.7 Docs in sync: `architecture.md` only if a module moves; no line in `CHANGELOG.md`, because no user sees a difference.
- [ ] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [ ] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] the whole suite on both fixtures; a page with the hook of rc.4 and the new panel, and the other way round.

## Results

To be filled in.
