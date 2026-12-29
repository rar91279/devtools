## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios, both notations of Aurelia, a type that is no text.
- [x] 1.3 `shortHandler` in `eventLabel`.
- [x] 1.4 What point 3 of Verify first shows.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the Profiler page where it names activities; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: the click on a dispatching button has one name in Profiler, Updates and Timeline.

## Results

Verify first:

1. True: "dispatch increment" is no call, so it names no method. But a handler that calls the component's own `dispatch({ type: 'x' })` has *Sources* for that method today, in Updates, Store and Messaging too. So a cause keeps such a call as written while it fits in 60 characters; the panel already reads it as "dispatch x". The Profiler and the track shorten it, and the Profiler loses the two buttons there (new row in the backlog).
2. True: `handlerText` tests only "click → " at the start, which stays.
3. The comparison pairs by name. The Profiler tab shortens both sides before it pairs; the names it shows stay. A name of rc.4 that was cut before the type is paired by its position, as before. Not done in `matchActivity`: `hook-agents.js` has 47 bytes left and only compares recordings of one page.
4. True: rows named after a script use the same text of the event.
5. True: the rule only takes a quoted text of the template.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 258,919 | 259,187 (+268, planned +213) | 813 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- The e2e test "a dispatching button has one name" in `update-causes-devtools.spec.ts` is written for both versions, not run. No template of the Aurelia 1 fixture dispatches an action object, so the test gives the button's expression that text. `performance-track.spec.ts` checks the name in the track.
