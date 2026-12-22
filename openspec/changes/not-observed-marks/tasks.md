# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +400 bytes, numbers in the commit body. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 `observe` on rows, v1 and v2, without creating an observer (unit: `$observers`, `__observers__`, `tracked` unchanged; a v1 getter without `@computedFrom` reads `'dirty'`; a v2 non-configurable getter reads `'dirty'`).
- [x] 2.2 D2-D3 mark and titles in `property-list` (unit on the rendered row: class and title; accessible description).
- [x] 2.3 D4 Reactivity rows.
- [x] 2.4 Fixture: one non-configurable getter in a v2 component read by its template; v1 `user-card` already has getters without `@computedFrom` (check which one a binding reads). e2e spec on both fixtures. Docs: user guide (Inspector, Reactivity, Troubleshooting "My view does not update"), Antora `components.adoc`.

## 3. QA

- [x] 3.1 QA: unit, lint, build; e2e on both fixtures; HOOK_MEASURE A/B (selection cost); bytes; screenshot `computed.png` and `reactivity.png` if they change. Round 85 QA 2026-12-22: passed; not-observed-marks e2e on both fixtures after rebuilding them; HOOK_MEASURE A/B within noise; computed.png, date-editing.png, sources-pane.png, cached-component.png and aurelia1-components.png regenerated (fea98e39).
