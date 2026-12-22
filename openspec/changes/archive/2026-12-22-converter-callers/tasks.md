# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +1,300 bytes, numbers in the commit body; stop and report if it passes +1,800. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1-D2 v2 patch and record (unit: calls counted per binding with target and mode; recording off calls the original with the same `this`, arguments and result, allocates nothing; caps).
- [x] 2.2 D1-D2 v1 patch and record (unit: component and expression; repeat item resolves the component; no target).
- [x] 2.3 D3 `getConverterCalls` (unit: JSON-safe, sorted, `recording` flag).
- [x] 2.4 D4 Resources section (unit: hidden when empty; rows; v1 title).
- [x] 2.5 D5 Sources pane "Called by" (unit on the pane's read and note).
- [x] 2.6 e2e on both fixtures (record, use the page, open the converter in Resources; pause in `toView` with the Sources pane); docs (Resources, Sources pane, Timeline in the user guide; `resources.adoc`, `sources-pane.adoc`).

## 3. QA

- [x] 3.1 QA: unit, lint, build; e2e on both fixtures; HOOK_MEASURE A/B recording on and off, repeat x3 and soak (hook patches change); bytes; `resources.png` if the shot changes. Round 85 QA 2026-12-22: FAILED on Aurelia 2: a converter call in a routed component has no component (Resources row without a link, the Sources pane falls back to the last selection), because the timeline owner walk stops at au-viewport; Aurelia 1 e2e passes after e064ebde. Round 86 QA 2026-12-22: D1 fixed by round-85-followups; resources-devtools:163 and sources-pane-devtools:181 pass on both fixtures.
