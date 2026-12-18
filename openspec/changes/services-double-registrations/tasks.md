# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Commit each finished task. Hook budget 90 bytes (D4); the tab name stays Services.

## 1. Hook

- [x] 1.1 Record `build/hook.js` bytes on HEAD. D4: failing unit tests (own singleton never created with a created root instance; own created keeps today's answer; resolver keys unchanged; no `get`); change `answerDependency`; bytes in design.md. If `di-first-class` task 1.1 is still open, mark it settled by this change's design ("Fit with other changes").
- [x] 1.2 Verify first (D7): on both fixtures list the framework names that are in more than one listed container of the same app; record in design.md which are per-component providers (the panel constant) and confirm `IEventAggregator` / `EventAggregator` is the only other one. No code yet.

## 2. Services tab

- [x] 2.1 D1: failing unit tests (same-app duplicate marked, other app root not counted, framework not marked while Framework is off, `#n` suffix ignored); the marker, title and accessible name; style in `services-tab.css` with `--warn`.
- [x] 2.2 D2: failing unit tests (notice text, 3 names then "+N more", link selects the first container and row, turns App on, clears a hiding filter, no notice without duplicates).
- [x] 2.3 D3: failing unit tests (rows per container, the two sentences, nothing for transients); the "Registered in" group, read only for a marked row.
- [x] 2.4 D7: failing unit tests (framework duplicate marked only with Framework on, per-component providers never marked, "Framework:" notice line with Framework on and none with it off, its link turns Framework on); then the code, reusing the D1 and D2 computation with the origin as a parameter.
- [x] 2.5 D5: failing unit test; "Found in …" links in the empty message.
- [x] 2.6 e2e: v2 marker, notice and "Registered in" (`e2e/tests/services.spec.ts`), v2 inspector "from Root" for `service-scope`, v1 marker, sentence and "Found in" (`e2e/tests/aurelia1-devtools.spec.ts`), the v2 "Framework:" line for `IEventAggregator` after pressing Framework; light and dark shots at 1280 and 640 px checked by eye.

## 3. Docs

- [ ] 3.1 User guide Services section: the marker, notice, "Registered in" and a three-line "Is a service created twice?" how-to; Antora `services.adoc` and a refreshed `services.png`; backlog row closed.
