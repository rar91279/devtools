# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1, D2 Timeline error and warning detail (unit), `timeline.spec.ts` expectation, docs.
- [x] 2.2 D3 Store pinned column (unit), Store e2e and docs.
- [x] 2.3 D4 i18n key detail (unit), i18n e2e and docs.

## 3. QA

- [x] 3.1 QA: unit, lint, build; Timeline, Store and i18n e2e on both fixtures; timeline, store and i18n images regenerated where they changed.
