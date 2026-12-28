## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: where a merged part has no test yet, one that passes before and after.
- [x] 1.3 Merge, measure, commit, one by one.
- [x] 1.4 Write the table of bytes into Results.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `architecture.md` if a module moves; one line in `CHANGELOG.md` only if a user can see a difference.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] the whole suite on both fixtures; a page with the hook of rc.4 and the new panel, and the other way round.

## Results

| Merge | `hook.js` | Back |
|---|---|---|
| before | 259,995 | |
| one helper, `closedRoot`, for the shadow hosts of the picker and the update boxes | 259,908 | 87 |
| `guarded` moves to `error-text.ts` and wraps six reads of `services.ts` | 259,775 | 133 |
| together | 259,775, 225 left | 220 |

- `hook-plugins.js` 19,967, `hook-agents.js` 29,987 and `prehook.js` 3,714 did not change.
- The goal of 200 is reached, so the merging stops here.
- Dropped: one helper for `JSON.parse` with `Invalid JSON`. Its answer has to be checked at each of the three places, so the hook grew by 7 bytes.
- Left, each measured alone in a build that was thrown away: `guarded` for two reads of `resources.ts` gives 42, two calls of `message-log.ts` 51, three of `timeline.ts` 66. Not measured: the same in `router.ts`, `messaging.ts` and `leaks.ts`, the cause wrappers of `timeline.ts`, the router patches of both versions.
- Nothing moves into `updateTarget` or `handleEvent`. When the hook loads, it makes six small functions more for the wrapped reads.
- "Same calls" is checked by `tests/hook-api-names.spec.ts`, "Bars" by the build.
- 1.5: no e2e spec changed, because no user sees a difference; for the same reason the CHANGELOG has no line. `architecture.md` names none of the moved parts.
- Not run: the browser tests.
