# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Build

- [x] 2.1 Unit first in `tests/source-locator.spec.ts`: `sourcesMatching(text)` returns component names from the cached maps (D1, D2); then the method.
- [x] 2.2 Unit first in the Components search spec: "Folder", "Pascal file name", "No maps", "Read once"; then the qualifier, busy state and hints (D3, D4).
- [x] 2.3 e2e "File word in Chrome" on both fixtures (written, not run).
- [x] 2.4 Docs: `docs/user-guide.md` Components search words, `components.adoc` (and `shortcuts.adoc` if it lists the words), with the by-name limit.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the Components search e2e on both fixtures.
