# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [ ] 2.1 D1 a 0 ms duration reads "<0.1 ms" (unit: `formatMs(0)`, a Waterfall row of 0 ms and its accessible name).
- [ ] 2.2 D2 the ruler's first tick stays "0 ms" (unit); D3 for any other zero found.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; Profiler e2e on both fixtures; profiler.png shows no "0 ms" row.
