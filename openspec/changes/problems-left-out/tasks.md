## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: All with one error and no recording; recording on; a listed warning; the Errors view; filter text.
- [x] 1.3 The condition and the place below the list.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: `problems.adoc` (the sentence "nothing has to record"); one line in `CHANGELOG.md`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: an error on the page, All shows the line, its button leads to the Timeline; after Record it is gone.

## Results

- "No warning is listed" means the warnings of the chip: a mixed version and an unregistered element have the severity "warning" too, so the line in All stays away while one of them is listed. Both views use the same line in the template, with its button to the Timeline.
- The spec now also names the filter text, which only `design.md` did.
- After Clear, when nothing records, the line stands below "No problems. ...", because the empty list leaves out the same.
- Changed: `showWarningsNote` in `problems-tab.ts`; the template stayed as it was, its line already stands below the list.
- Bytes unchanged: hook.js 259,882; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
