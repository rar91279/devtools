## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Matching and stepping as a pure module with its tests first: names, bindings, order, refresh, match gone, limits 20 and 300, hidden values.
- [x] 1.3 The row, its keys and Escape.
- [x] 1.4 Marks after each draw, never dimmed, forced colours.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `components.adoc` (graph), `shortcuts.adoc`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] Ctrl+F, Enter and Escape in real DevTools on both fixtures.
- [ ] 2.2 Screenshots of `order-form` with matches: both themes, full and docked below, forced colours.

## Results

Verified first:

- Ctrl+F in the dialog did go to the tab behind it: `search-row` falls back to `data-find="tab"`. A test showed it. With nothing focused it would still have, so the search of a dialog now comes before that of the tab.
- A redraw overwrites `class`, but every draw ends in `highlight()`, which now sets the marks too.
- Escape: the field (text, then back to the graph), a button of the row (the same), the graph and its details (close). The graph has no editor.
- **The background of `mark` is a tint of the accent** (`--bg-selected`), which the requirement forbids. The boxes have their own colour, `--graph-match`, yellow as in the search of Chrome DevTools. The colours of values and reasons are too weak on it, so a marked box has plain text.
- The chain that `go()` opened could have cut the match away, when one property reaches more than 300 boxes. `cutChain` now keeps the match and what leads to it, and `chainWith` takes the nearest property.

Decided while building:

- "Above 20 boxes" counts what is searched, so the row also shows by itself above 300 boxes, where nothing is drawn.
- Above 300 boxes the steps go on through all matches, from chain to chain. Otherwise "5 matches" would turn into "1 of 1" after the first Enter. Once the user picks a chain, only that is searched.
- A step moves the graph as an opened detail does: the whole chain into view when it fits, else the box.
- The row stays while it is in use, also when a refresh leaves 20 boxes or fewer.
- The current match is also said in a status line for screen readers inside the dialog.
- "Find in graph" is in the lists of two more requirements: "One Find shortcut" and "Filter field text".

Bytes, all unchanged: `hook.js` 258,935, `hook-plugins.js` 19,858, `hook-agents.js` 29,972, `prehook.js` 3,714.
