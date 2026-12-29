## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: two large messages, one hidden object across the cut, a small answer without `truncated`, `warnings`.
- [x] 1.3 Hand the mask over and cut in `agentRows`.
- [x] 1.4 If it does not fit, leave out `truncated` on the row, not the one of the answer.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: the page of the agent tools; one line in `CHANGELOG.md`.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] an agent reads `rows` after a message of 1 MB, on both fixtures: the answer is below 60,000 characters.

## Results

Verify first:

1. True: a message of 1 MB gave an answer of 1,000,096 characters.
2. True: `mask` ran after `agentRows`, so the mask is handed over. A test moves the cut over every place of a hidden object.
3. Partly wrong: titles are bounded, but the texts in `detail` are not (the text of a warning, the message of an error, a text of a plugin). Rows of the layer `warnings` have no payload, so the area `warnings` goes through the same limit but gains nothing today. New row in the backlog.
4. True: the cut stands in `agentRows`.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,617 | 257,631 (+14) | 2,369 |
| `hook-plugins.js` | 19,791 | 19,994 (+203) | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- `truncated` stands on the row too; it fitted. A row whose payload is left out has it without a `payload`.
- An older `hook.js` hands no mask over; then nothing is cut, as before.

QA: `rows` after a message of 1.2 MB has 20,364 characters on Aurelia 2 and 20,361 on Aurelia 1, and says `truncated`.
