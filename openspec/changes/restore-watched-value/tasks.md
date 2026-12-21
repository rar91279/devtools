# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the commit body.

## 2. Build

- [ ] 2.1 Unit first in `tests/timeline-tab.spec.ts`: "Restore a number", "Not for objects", "Not for loaded files"; then D1, D4, D5 (eligibility getter read by the template, menu item, write, announce).
- [ ] 2.2 e2e "Restore in Chrome" on both fixtures (written, not run).
- [ ] 2.3 Docs: `docs/user-guide.md` (Log changes and pause on change; Timeline tab Event detail) and `timeline.adoc`: what it restores, what not, and that it is one property, not a rewind.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the Timeline Log changes e2e on both fixtures.
