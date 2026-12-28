## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: order with late arrival; no gap search; bounded buffer; chip off and on after the answer of the hook; exclude an action; hidden payload and filter; save and load; nothing without a recording; cause of a click row and of none.
- [x] 1.3 Rows from `onStoreActions`, only while recording and without a loaded file.
- [x] 1.4 Chip, type word, details with "Show in Store".
- [x] 1.5 Exclude rules and the file.
- [x] 1.6 Replace the earlier refusals in the backlog and the word table ("Store" as a type word).
- [x] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.8 Docs in sync: `timeline.adoc`, `store.adoc`; one line in `CHANGELOG.md`.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: record, click a button that dispatches: the click, then the Store row with that cause; an action from a timer has a row; `hook.js` has the same size as before the item.

## Results

Built. Points of `design.md`:

1. **Store tab never opened:** true, the actions arrive. All tabs of the panel are mounted, so the Store tab connects when the panel opens. Pause of the Store stops the actions in the page, so there are no rows either; the tooltip of the chip says so.
2. **What the panel misses:** after a reload the first actions run before the events reach the panel. `getStoreSnapshot` has them with time and cause, so the panel reads the log of each store once, also after Reload and record, and skips what it has. Actions lost in a burst (more than 500 in 100 ms) are not read again: the Store log says "not recorded" there.
3. **Exclude rules:** true. The panel has `parsePanelExcludeRules` beside `parseExcludeRules`; the hook does not import it and goes on dropping the rule.
4. **Own entries:** `@init`, `@attached`, `@import` and `@edit` never arrive live, only in the log; they are left out when the log is read. An action of the app whose name begins with `@` keeps its row.

Decided while building:

- An action belongs to the recording it ran in: the time of its event is compared with the time the recording turned, so one that arrives after Stop still counts.
- The clock of the page can lag behind the one of the panel. The panel takes the time a recording turned from the event of the hook; after a reload every action of the new page counts.
- An app that starts again without a reload counts its actions from 1 again. The id of a row therefore holds the time too, "Show in Store" selects only the action of that time, and a loaded file does not begin a new page there.
- While a file is open, the rows go to the live list like all others ("Back to live" in `timeline-tab-ui`), not to the file. Task 1.3 said "without a loaded file"; Close would then show a gap.
- A row with a hidden value is masked when it is made. A change of Hide values applies to later rows.
- "Show in Timeline" of the Store selects the row of the action; without one, the nearest row as before.
- Rows of the page before a reload have no "Show in Store".
- Agents do not get these rows: that needs hook bytes.

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.

