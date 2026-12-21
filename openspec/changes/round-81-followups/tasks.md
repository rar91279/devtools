# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old word in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 `kindLabel` checks force and built-in names before `nodeType` (defect 1).
- [x] 2.2 D2 `segment-btn` on the creation kinds and in the EXCEPTIONS list (defect 2); `tests/nav-action-usage.spec.ts` passes.
- [x] 2.3 D3 Messaging Log label "Log to console: <name>"; e2e names that read it updated (written, not run).

## 3. QA

- [ ] 3.1 QA: unit (whole suite green), lint, build; e2e `force-branches-devtools` on Aurelia 2; tick 4.1 of `ux-keyboard-and-roles` and `ux-framework-words` when their suites pass, then archive both with this change.
