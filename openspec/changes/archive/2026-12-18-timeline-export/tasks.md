# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no hook or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Builds after `update-causes` and `table-columns`. Commit each finished task.

## 1. File

- [x] 1.1 Failing unit tests for `saveTimelineFile` (format, mask of a `password` key in `payload` and `detail`, `cause` kept, file name) and `parseTimelineFile` (valid, bad JSON, profile file, newer version, over 20 MB, bad row dropped or refused).
- [x] 1.2 Design D1 and D2 in `src/panel/timeline-file.ts` and `SavedTimeline` in `types.ts`, exporting the shared helpers from `profile-file.ts`; 1.1 passes.

## 2. Timeline tab

- [x] 2.1 Failing unit tests: Save disabled with no rows; Save calls `downloadJson` with the masked text; Load shows the loaded rows and line; no Record, Clear or Save while loaded; Back to live shows live rows that arrived meanwhile; a bad file shows its message and keeps the live rows.
- [x] 2.2 Design D3 and D4; 2.1 passes.

## 3. E2e

- [x] 3.1 Real-DevTools e2e on both fixtures: record clicks, Save (catch the download), Load the file, rows match, "Caused by" selects a loaded row, Back to live.

## 4. Docs and check

- [x] 4.1 User guide and Antora Timeline page: Save, Load, the mask, Back to live.
- [x] 4.2 Design Results: file size and save time of a full buffer; `bun x openspec validate timeline-export --strict`.
