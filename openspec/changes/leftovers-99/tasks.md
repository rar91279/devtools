## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: a frozen, a sealed and a read-only value; the menu and the keys; the window of a long Store log after the change.
- [x] 1.3 The frozen value.
- [x] 1.4 The three looks and the scrollers.
- [x] 1.5 The flaky test.
- [x] 1.6 Close both rows in the backlog.
- [x] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.8 Docs in sync: `components.adoc` if it says what can be edited; one line in `CHANGELOG.md`.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: `limits.maxQuantity` of `/order` has no `Edit value`; heights and sides measured; the scrollbar starts below the search row in Components, Router and Store; `messaging-panel.spec.ts` 20 times on a slow container.

## Results

- Bytes: `hook.js` 259,987 to 259,995 (5 left), `hook-plugins.js` 19,967, `hook-agents.js` 29,987, `prehook.js` 3,714.
- Verify 1: only fields of components and services and nested rows of plain objects get `watchReason`; items of an array and Map entries do not. So an item of a frozen array still offers "Edit value" and "Delete", and a frozen object "Add property"; both go to the backlog.
- Verify 2: an older panel shows the sentence of `fixed` for every reason that is not `getter`. This panel with an older hook works as before.
- Verify 3: the rows of the Columns menu took the line height of the column header, 18 px, and 8 px of padding; other menus have 1.35 of 12 px, 16.2 px.
- Verify 4: Components scrolled in the pane of the split, Router too, because its pane was at least, not exactly, as high; in the Store the start pane scrolled. Now `.tree-scroller`, `#panel-routes`, the list of History and `.store-log` scroll. The header of columns in History and Store keeps room for a scrollbar.
- With an open Dispatch form in a low pane the log keeps two rows, or its only one, and only then the pane scrolls too.
- Flaky test, proven from the log of the run on GitHub (52313194895): the locator was resolved once, and the same button was then "not visible" 60 times. Playwright keeps a found element for as long as it is in the page. Both views of Messaging have a button `Framework`, and a role locator finds only one that is shown. So it had found the button of Messages, which was then hidden. Aurelia yields to a timer after 8 ms of updates, so the view can change after the answer to the line of the test that sets `subTab`.
- A guess: that this yield, on a slow computer, was the reason for the delay. The trace of the failed run was not kept, only the one of the retry.
- No fault of the panel. The helper of the spec now waits until Messages is hidden and Subscribers is shown; no timeout was raised.
- Not run: the browser tests. Heights, sides and scrollbars were not seen in a browser.
