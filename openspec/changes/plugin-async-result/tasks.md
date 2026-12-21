# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `hook.js` at most +120 bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome and `hook.js` size in the commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 thenable results become errors in `call`, `runAction` and `editValue`.
- [x] 2.2 Docs sentence in the plugin docs (Antora and user guide).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; record `hook.js` bytes; Plugins e2e.
