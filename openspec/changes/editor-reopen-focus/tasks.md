# Tasks

TDD: the failing test first. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change. Commit each finished task.

## 1. Reproduce

- [ ] 1.1 Rendered unit tests in `tests/property-list.spec.ts` for design D1 (a) to (d): Escape then an immediate click on the same row and on another row; Enter save with a pending write, click while pending, write resolves, push arrives (text row and `date` row). Run them on today's code and record which fail.
- [ ] 1.2 E2e reopen scenarios (delta spec): `e2e/tests/editing-gaps-devtools.spec.ts` Escape then reopen Main Counter's `label`; a reopen-after-save case for `createdAt` in `e2e/tests/date-edit-devtools.spec.ts` with the `open()` retry bypassed; Aurelia 2 and Aurelia 1 fixtures. Record the failures and the cause in design Results.

## 2. Fix

- [ ] 2.1 Design D2 in `focusRowOf` (skip while an editor of this list is open; find the row by property at run time); grep every `focusRowOf` caller; 1.1 (a) and (d) pass.
- [ ] 2.2 Design D3 at the place 1.2 found (row key carry-over in the list, in-place update in the shell, or `applyEdit` leaving an editing row alone); 1.1 (b) and (c) pass; the existing "Pushes are held while editing", "Edits are shown as pending until confirmed" and date editing tests stay green.

## 3. Prove

- [ ] 3.1 Design D4: remove the QA retry from `open()` and the save loop in `e2e/tests/date-edit-devtools.spec.ts`; run that spec and the reopen scenarios 10 times headless on both fixtures, all green; record in Results.
- [ ] 3.2 Fill design Results; sync the delta spec into `openspec/specs`; `openspec validate editor-reopen-focus --strict`.
