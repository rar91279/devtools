# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in Results.

## 2. Timeline, Overview and Router (build item 2)

- [x] 2.1 Unit first ("Event detail header", "Row and detail"), then D1.
- [x] 2.2 Unit first ("Page status errors link", "Plugin links to their tabs"), then D2.
- [x] 2.3 Unit first ("No repeated route facts"), then D3.
- [x] 2.4 Update e2e assertions on "(2×)" (written, not run); guide and Antora (Timeline detail, Overview links, Router facts).

## 3. i18n and Validation (build item 3)

- [x] 3.1 Unit first ("i18n list keyboard", "Validation list keyboard"), then D4; update the e2e row selectors (written, not run).
- [x] 3.2 Unit first (the i18n scenarios), then D5.
- [x] 3.3 Unit first ("Way back to the component"), then D6.
- [x] 3.4 Unit first ("i18n detail sections", "Validation detail sections"), then D7.
- [x] 3.5 Guide and Antora (`i18n.adoc`, `validation.adoc` or the pages that hold them).

## 4. Smaller items and the guide (build item 4)

- [x] 4.1 Unit first ("Not isolated" already exists; make it pass), then the Memory row.
- [x] 4.2 Unit first ("Origin before the state tree"), then the Store move.
- [x] 4.3 Unit first ("No repeated plugin title"), then the Plugins title.
- [x] 4.4 Profiler narrow list height; e2e "Narrow list height" (written, not run).
- [x] 4.5 Guide Refresh paragraph and the matching Antora text.

## 5. Check

- [x] 5.1 `bun run lint`, `bun x openspec validate tab-review-round-69 --strict`, `bun run build`.
- [x] 5.2 QA: e2e on both fixtures and the screenshots (Timeline detail, i18n, Validation, Store, Profiler narrow). **Closed 2026-12-24.** Done by later QA: the full browser suite ran on both fixtures in the rounds since, last in round 94.
