# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `hook.js` at most +200 bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews the changed rows before the commit. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome, Aurelia 1 result and `hook.js` size in the commit body.

## 2. Build (unit first, then code)

- [ ] 2.1 D1 condition expression on `if`, `switch`, `case` (and `else` when it fits).
- [ ] 2.2 e2e text for the fixture's `if` row (written, not run); docs line.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; record `hook.js` bytes; inspector e2e on Aurelia 2.
