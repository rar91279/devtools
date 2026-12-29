## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios; unbind while it runs; the same binding twice; a throw.
- [x] 1.3 Aurelia 1, then measure.
- [x] 1.4 Aurelia 2, then measure.
- [x] 1.5 The error log reads the map.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: the Problems page and the known limits, which name the gap today; one line in `CHANGELOG.md`.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: an async button that fails after 50 ms; Problems and Timeline name its component; the page logs its own error as without DevTools.

## Results

Verify first, with the real `ListenerBinding` (rc.2) and the real `Listener` of `aurelia-binding`, in `tests/hook-rejected-handler.spec.ts`:

1. True, and better than planned: Aurelia reads `func` before `args`, so a getter in `func` puts `ast` back before the handler starts. The handler, a click inside it and a pause in the debugger see the real expression. The compat fixture (2.1.0-dev) evaluates in the same order; only read.
2. True for a behavior, which looks itself up by the expression. Every plain call is wrapped, `/^Call/`: `CallScope`, `CallMember`, and a call of a call.
3. True: unbind while it runs, the same binding inside itself, a throw, and a handler that `self` never starts. The `finally` puts `ast` back only for the last one.
4. True. `& debounce` runs the handler from a timer, outside the event, so it names none. `& throttle` on Aurelia 1 runs it at once and names it; only read.
5. True, read in the HTML standard and used so in the tests with an event of our own; the real event is in the e2e test.
6. True: without following events the wrapper returns at once.
7. 10,000 clicks: Aurelia 2 11 ms, 9 to 11 without the change; Aurelia 1 9 to 12 ms in both.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 259,187 | 259,696 (+509, planned +408) | 304 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- When a second hook wraps the same page, it reads the swapped expression for its label, which puts the real one back early: the handler runs as always and names no component.
- The first build cost 671. Two equal texts went to win room: the `passive` option of the two error listeners, which never call `preventDefault`.
- The e2e test "an async click handler that fails later" in `problems-devtools.spec.ts` is written for both versions, not run. It replaces `throwError` of the page's view-model, so no fixture changed.
