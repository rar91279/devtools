## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the list of hook calls (`tests/hook-api-names.spec.ts`) passes before and after; a merged part without a test gets one first.
- [x] 1.3 Add the names and replace the calls, one name at a time; measure; commit in small groups.
- [x] 1.4 `guarded` for the reads above, each measured alone.
- [x] 1.5 Write the table of bytes into Results.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: `architecture.md` only if a module moves; no line in `CHANGELOG.md`, because no user sees a difference.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] the whole suite on both fixtures; a page with the hook of rc.4 and the new panel, and the other way round.

## Results

Bytes, each step on top of the one before:

| Step | `hook.js` | `hook-plugins.js` | `hook-agents.js` |
|---|---|---|---|
| Start | 259,924 | 19,995 | 29,987 |
| `keysOf` | 259,597 | 19,943 | 29,984 |
| `valuesOf`, `entriesOf`, `fromEntries` | 259,195 | 19,938 | not used |
| `defineProp` | 259,011 | not used | not used |
| `assign` | 258,863 | 19,922 | not used |
| `hasOwn` | 258,623 | 19,859 | not used |
| `toText` | 258,545 | 19,791 | 29,953 |
| `maxOf`, `minOf` | 258,437 | not used, +6 | not used, +6 |
| `listFrom` | 258,411 | not used | not used |
| `timeNow` | 258,363 | not used | not used, +6 |
| `ownDescs` | 258,309 | not used | not used |
| `fromText` | 258,299 | not used | not used, +6 |
| `ownNames` | 258,233 | not used | not used |
| `round` | 258,207 | not used | not used |
| Three names that a file had itself resolved | 258,263 | 19,791 | 29,953 |
| `isCustomElement` for 26 comparisons of `vmKind` | 257,733 | 19,791 | 29,953 |
| `guarded`: `finish` -15, `part` -45, `readMessagingListeners` -22, `publishMessage` -34 | 257,617 | 19,791 | 29,953 |
| **Won** | **2,307** | **204** | **34** |

- The numbers of the first steps are from builds before the type check; the row "resolved" is the first build that is type-checked and tested.
- `store.ts` keeps `JSON.stringify` and `JSON.parse`: three tests in `hook-store.spec.ts` count these calls with `spyOn(JSON)`. The names in `natives.ts` would hide the calls from them.
- `Date.now` stays fake with fake timers, held by a test in `hook-natives.spec.ts`.
- `isCustomElement` was not in the design. It gave more than all the small sites together, so `Symbol.for`, `Object.is` and the other sites with `errorOf` were not touched: the goal is reached.
- New tests for the reads that throw: the list of listeners, publish, and the report of the leak check, which also ends the check. They passed before the change too.
- `prehook.ts` is unchanged. `prehook.js` has 3,702 bytes, 12 less, because it shares a module of the hook that uses a new name.
- 1.6: no e2e spec is new, because nothing is visible. No docs changed, because no module moved.
- The 91 `hook-*` unit files pass (1,979), lint and build are green.

QA: the suite passes on Windows and Linux. With the hook of rc.4 under the new panel, and the new hook under the panel of rc.4, eleven tabs open on both fixtures without an error; checked in the Linux container.
