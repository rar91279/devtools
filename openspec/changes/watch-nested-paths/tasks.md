# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes). New v1 logic in `src/hook/v1.ts` (R16-5). Page-facing code inside `try`, the page's error rethrown unchanged.

## 1. Baseline

- [x] 1.1 Recording cost on the starting commit with one top-level watch on (500 counter clicks, median of 7, two runs, v2 and Aurelia 1). Pin today's watched count and Change row title with tests if none exist. Record here.

## 2. Hook

- [x] 2.1 Failing unit first (D1/D2): `setPropertyWatch(id, ['selectedUser', 'name'], { log: true })` subscribes to the user object's observer once; a nested key without an observer answers not observed and creates nothing; a string `prop` still works; a change logs once with `toggled-panel.selectedUser.name:`.
- [x] 2.2 Failing unit first (D3): replacing `selectedUser` stops the watch, unsubscribes both listeners and calls `onStop` with the reason; no strong reference stays after `dropComponent`.
- [x] 2.3 Failing unit first (D4): a nested row whose holder has the observer is `watchable`; one without is not and has the reason; a Computed getter with an observer is watchable on both versions.
- [x] 2.4 Implement D1-D4 (`property-watch.ts`, `v1.ts`, `debug-values.ts`, `install.ts`, `types.ts`).

## 3. Panel

- [x] 3.1 Failing unit first: W/B on a watchable nested row and on a watchable Computed row call `setPropertyWatch` with the path; the "N watched" count includes nested watches; the stop message is announced once.
- [x] 3.2 Implement (`property-list.ts`, `inspector-view.ts|html`); Change row title with the path (`timeline.ts`).

## 4. E2E

- [x] 4.1 Both fixtures, `toggled-panel`: Log changes on `selectedUser.name`, change the name from the page (fixture button if none): one console line with the path and, while recording, one Timeline Change row titled `toggled-panel.selectedUser.name`; replacing `selectedUser` shows the stop message. Aurelia 1 three times.

## 5. Close

- [x] 5.1 After: repeat 1.1 with one nested watch on; numbers here next to the before ones.
- [x] 5.2 User guide and Antora `components.adoc`: nested and getter watches, the stop message.
- [x] 5.3 Sync specs `property-watch-and-break`, `timeline-recording`; `openspec validate watch-nested-paths --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. (Approved, no actionable finding.)
- [x] 5.5 `bun run build` so `dist/` is current.
