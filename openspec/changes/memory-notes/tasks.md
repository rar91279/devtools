# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 no isolation paragraph (2.14 first half).
- [x] 2.2 D2 two-sentence creations note (2.14 second half).
- [x] 2.3 e2e texts updated (written, not run); `docs/user-guide.md` and the Antora Memory page.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; Memory e2e on both fixtures; Memory screenshots in the one docs run.
