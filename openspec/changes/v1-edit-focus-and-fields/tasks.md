# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs after `round-51-defects`. Commit each finished task.

## 1. Focus after a keyboard edit (UX 8)

- [x] 1.1 E2e on the v1 fixture (and the same on v2): keyboard edit of a number property; record `activeElement`, row identity and tree refreshes (design D1); it fails today on v1.
- [x] 1.2 Rendered unit test in `tests/property-list.spec.ts`: commit with Enter while the parent replaces the properties array with equal names; the edited row has focus.
- [x] 1.3 Fix the failing step in `property-list` (D1); 1.1 and 1.2 pass; the `editor-reopen-focus` tests stay green.

## 2. No announcement for an own edit (UX 8)

- [x] 2.1 Failing unit test in `tests/components-tab.spec.ts`: a write then a count change within 1 s announces nothing; a count change 1.5 s later announces "Tree updated, N components.".
- [x] 2.2 Design D2; 2.1 passes.

## 3. Aurelia 1 `bindings` field (UX 21)

- [x] 3.1 Measure on the v1 fixture (design D3); write the result in design Results.
- [x] 3.2 If framework-owned: failing unit test in the v1 hook spec (a view-model whose `bindings` is the controller's `view.bindings` lists no `bindings`; one with its own array keeps it), then the identity skip in the v1 property reader; e2e on the v1 fixture: `user-card` Properties has no `bindings` row. If not framework-owned: record why and remove the requirement "Aurelia 1 framework bindings are not properties" from this change's delta spec.

## 4. Check

- [x] 4.1 Results filled; `openspec validate v1-edit-focus-and-fields --strict`.
