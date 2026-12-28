## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: two pages with the same ids; a cause link into the old and the new page; joined rows; save and load.
- [x] 1.3 Ids in Timeline and, if proven, Router History.
- [x] 1.4 Style of `.wf-name` and forced colours.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: none expected.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: record, reload, record; one row is selected.
- [x] 2.2 Screenshots: selected and hovered row of a scrolled Waterfall in light, dark and forced colours.

## Results

- Verified 1: the events of the router count again from 1 on each page while History keeps its rows, so two rows had one key; proven with a test. History now numbers its own rows. The ids of navigations repeat too: the end of a navigation on the new page no longer finishes a row of the old one, and Show in Router finds the navigation of its own page.
- Verified 2: rows and their causes keep the ids of the hook, so saved files are unchanged. The list has a key of page number and id. Store, Messaging and Profiler say how many reloads ago their record was made; Recent updates and Problems only hold the current page. "Set from" uses the place in code, not a row id. Joined rows are kept across a reload.
- A saved file can hold two pages. They are told apart when it is loaded: where a number comes again or goes back.
- Elements on a row from before the reload asked the new page for its row of that number and could reveal another element. It now says that the element is gone.
- Order at a reload: a read can find the new page before Chrome reports the navigation. Its rows get the number of the new page and are read once more afterwards, without the double rows this gave before, also when nothing was recorded before. Events that the new page sends before that report wait in the debug host: it knows them by the document of their sender, asks the page for its time origin and tells the tabs of the page change first. So Timeline, Router, Store and Messaging all see the page change before the events of the new page. If the page does not answer that question, the events are passed on as before.
- High contrast: the frame lies inside the name, where the edges of the list and of the next row do not cut it.
- Select in Components and Restore old value used the component id of a row from before the reload, which the new page gives out again. The first is now disabled for such a row and the second is not offered.
- Not solved: pointing at such a row can still highlight another component of the new page (backlog).
- The e2e specs were changed and not run.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,998, prehook.js 3,714 (all unchanged).
