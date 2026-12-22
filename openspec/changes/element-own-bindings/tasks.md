# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +450 bytes, numbers in the commit body. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 `bindingsOn` on v2 and v1 fakes (property, attribute, event, text interpolation, attribute interpolation, custom attribute, a binding inside an `if` view; host element returns null).
- [x] 2.2 D2 note sentence (unit: three and "and 1 more"; none).
- [x] 2.3 D3 Template marks and order in the pane and in the panel after an Elements selection (unit).
- [x] 2.4 e2e on both fixtures (select a plain element with an event and a text binding inside `user-card` or `counter`); docs (Elements pane in the user guide, `elements-pane.adoc`).

## 3. QA

- [x] 3.1 QA: unit, lint, build; Elements pane e2e on both fixtures; HOOK_MEASURE A/B for the selection read; bytes; `elements-pane.png` if the shot shows a plain element. Round 85 QA 2026-12-22: passed; detection-states e2e on both fixtures; elements-pane.png unchanged (the shot shows a component); HOOK_MEASURE has no selection-read step, install and tree read within noise.
