## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios, and the copy of a Map with a hidden key.
- [x] 1.3 Pass the pattern in both places.
- [x] 1.4 Correct the comment in `hide-secrets.ts`.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the Messaging page and the page on Hide values if they name the limit; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: copy a payload over 1 MB with an object under `token`; the clipboard has `[hidden]`.

## Results

Verify first:

1. True for both: above 1 MB a Map, an object and a number under a matching key stood in the text of `getMessageJson` and of `copyValueForId`.
2. True: the hook starts with the default pattern, and the DevTools page sends the stored one after each hook install and on each change, whether agents may change the app or not. Between a reload and that call the hook hides with the default pattern; the panel then still applies its own.
3. `copyValueForId` has one caller, the copy button of a property row. No search uses it.
4. True: the page does not know that a channel is hidden, so `hideInMessage` in the panel stays.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,631 | 257,681 (+50) | 2,319 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- The Messaging page names no limit, so only the page on Hide values changed.
