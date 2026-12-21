# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Build

- [x] 2.1 Unit first in `tests/source-locator.spec.ts` ("Index file in a component folder"), then the one-line change in `sourcesMatching` (D1).
- [x] 2.2 Docs: the `file:` sentence in `docs/user-guide.md` and `components.adoc` names the `index` case; the write-time sentence in `docs/user-guide.md` (Track updates) and `settings.adoc` says it includes the work a write starts, such as a child's own writes (D2).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the Components search e2e ("File word in Chrome") on both fixtures.
