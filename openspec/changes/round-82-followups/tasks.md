# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape (not one example word) in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D2 home route from History and from the Timeline fallback (defect 2), unit for the "/" row.
- [x] 2.2 D1 path button keeps its width (defect 1); e2e width assertion written, not run.
- [x] 2.3 D3 script file in the interaction's Sources title (review 4).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; Router and Profiler e2e on both fixtures; tick 4.1 of `router-history-and-header` when its suite passes.
