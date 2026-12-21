# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D2 muted unchanged rows (unit).
- [x] 2.2 D1 linked names in the summary, `summaryText` unchanged (unit for both summary forms and the search call).
- [x] 2.3 D3 reason title on the disabled Check for leaks (unit).
- [x] 2.4 D4 growth lines without the ones a reason explains (unit per reason kind).
- [x] 2.5 Memory and leak-check e2e expectations; `docs/user-guide.md`, `memory.adoc` lines.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; Memory and leak-check e2e on both fixtures; memory.png and memory-dark.png regenerated.
