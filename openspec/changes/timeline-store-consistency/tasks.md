# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Commit each finished task.

## 1. Timeline

- [x] 1.1 Failing unit tests in `tests/timeline-tab.spec.ts`: the header has "Duration"; with the filter `click`, Events counts only matching rows; a watched change detail has no `from`/`to` rows and shows `oldValue: 7` as a number.
- [x] 1.2 Design D1, D2, D4; 1.1 passes.
- [x] 1.3 E2e on the v2 fixture: filter the Timeline, read the Events chip count against the shown rows.

## 2. Store

- [x] 2.1 Failing unit test: a record at 23:59:52.734 shows `23:59:52.734`.
- [x] 2.2 Design D3; 2.1 passes; Store e2e time expectations on both fixtures updated.

## 3. Profiler

- [x] 3.1 Measure (design D5) on the v2 fixture; write the result in design Results.
- [x] 3.2 Failing unit test for the found case; fix; the list cell and Selected row show the same text for the same quantity.

## 4. Check

- [x] 4.1 Results filled; `openspec validate timeline-store-consistency --strict`.
