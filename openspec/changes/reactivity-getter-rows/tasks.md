# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +350 bytes, numbers in the commit body. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape ("property" next to a getter name, e.g. "doubled property") in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1-D2 getter chains on v2 and v1 (unit: v2 `doubled` reads `value`; v1 `@computedFrom('name')` getter reads `name`; no getter runs; `$observers` unchanged).
- [x] 2.2 D3 getter row word and "reads" hops (unit on the rendered section).
- [x] 2.3 D4 Reacts here links to the row, Sources fallback (unit).
- [x] 2.4 e2e on both fixtures; docs (Reactivity in the user guide and `components.adoc`).

## 3. QA

- [x] 3.1 QA: unit, lint, build; Reactivity e2e on both fixtures; bytes; `reactivity.png` regenerated. Round 85 QA 2026-12-22: passed; Reactivity e2e on both fixtures; reactivity.png regenerated (fea98e39).
