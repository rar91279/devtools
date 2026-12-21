# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000; `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 2-4 (1 is checked by QA through the e2e of 2.2); outcome in the commit bodies.

## 2. D1 Sources pane toolbar

- [x] 2.1 Unit first in `tests/sources-app.spec.ts`: the toolbar notes are only `['Last selected']` / `['Paused in app']`, no `.toolbar-version`, the titles end with the read-only sentence; then `sources-app.html|ts`.
- [x] 2.2 e2e in `e2e/tests/sources-pane-devtools.spec.ts`: update `PANE_NOTES` expectations; add "Note not cut": at 280 px and 200 px pane width the note's `scrollWidth <= clientWidth` for "Paused in <root>" on both fixtures (written, not run).
- [x] 2.3 Docs: `docs/user-guide.md` Sources panel, Antora `components.adoc` text and the `sources-pane.png` alt text (QA regenerates the image).

## 3. Review findings

- [ ] 3.1 Unit first: "Snapshot read overtaken" expects one more read and the second answer (fails at HEAD); then D2.
- [ ] 3.2 D3: `selectComponentByKey` without the map copy and the public `retried`; the existing "Selection read overtaken" and "Other component" units stay green.
- [ ] 3.3 Unit first: `componentIdOf` on Aurelia 2 does not read the tree on a miss; then D4; measure `build/hook.js`.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; `sources-pane-devtools` on both fixtures (Aurelia 1 three times), the panel and Elements pane live-value specs; record the three byte sizes; regenerate `sources-pane.png` in QA's one run.
