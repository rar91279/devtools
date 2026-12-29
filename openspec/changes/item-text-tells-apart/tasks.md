## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the four scenarios, and keys of a repeat that are all the same.
- [x] 1.3 Collect for each repeat and compare.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the Components page where it explains the text behind a row; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: the texts of the user cards are still there.

## Results

Verify first:

1. True: the texts are compared after the cut, so two that differ only later count as the same.
2. True: two different labels in one view stay. No bytes spent on it. Added: one item with two components that both have its key stays a single item, so the hook counts items, not components.
3. True: an item without a text, also one that Hide values leaves out, does not count.
4. True: `readItemTexts` in `components-tab.ts` replaces all texts with each read of the tree, so no old text stays.

The fault was reproduced on both versions: every row read "Type:".

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 257,681 | 257,788 (+107) | 2,212 |
| `hook-plugins.js` | 19,994 | 19,994 | 6 |
| `hook-agents.js` | 29,953 | 29,953 | 47 |
| `prehook.js` | 3,702 | 3,702 | 394 |

- The new e2e test in `tree-settings-devtools.spec.ts` gives the user cards the same names, then different ones, then one card. It is written, not run.
