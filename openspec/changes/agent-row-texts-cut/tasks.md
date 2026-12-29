## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios of the delta; the cases of round 101 stay unchanged; the rows in the hook are not changed by an answer.
- [x] 1.3 The shared limit; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the page of the agent tools and the description of the tool, if it names the limit; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] With the real client: 200 long warnings (the hook keeps no more), `rows` answers with at most the limit and `truncated`.

## Results

Built on 2026-12-29, in `src/hook-plugins/agent.ts` alone.

- Verify 1: true, reproduced with 50 warnings in unit tests before the fix. The hook keeps at most 200 warnings of 2,000 characters, not 500.
- Verify 2: long are `message` (warnings), `error` (errors, failed navigations) and any key of a plugin. An error has no limit in the hook. Titles of warnings and plugins have at most 200 characters; titles of errors and failed navigations repeat the whole error. So every `detail` text over 200 characters counts, whatever its key.
- Verify 3: true. `hide` is given the whole row and returns a copy, so nothing is written into the log; tested.
- Verify 4: built like this.
- Verify 5: a title does not count. Over 200 characters it is cut with "…", as a warning's title already is, because `detail` holds the text. The cases of round 101 pass unchanged.
- Verify 6: `aurelia_read` `warnings` uses the same function. The `stop` of a recording gives no rows, so nothing there.
- Verify 7: a value is hidden before the cut, tested at each place around both cuts. A cut leaves no half of a two-part character, in payloads too.
- A text up to 200 characters is neither counted nor cut, so `target`, `path` and `channel` stay in every row.
- Not limited: the `stack` of a watched change. New row in the backlog.
- The description of the tool does not name the limit, so it stays.
- E2E: a new test in `agent-tools-devtools`, for both versions; not run.
- Bytes: `hook-plugins.js` 19,876 (+217, planned 116 to 122, 124 left). The title, the copy and the two-part character cost the rest. `hook.js` 257,318, `hook-agents.js` 29,634, `prehook.js` 3,658 unchanged.
