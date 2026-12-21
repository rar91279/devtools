# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task. No UI text, selector, setting or hook API change.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Build

- [x] 2.1 Guard first: `tests/lean-source.spec.ts` (D3); it fails at HEAD and names the eight members.
- [x] 2.2 Delete the eight members and their own unit cases (D1); the guard passes. Delete `.preview-val`.
- [x] 2.3 `InspectorView` load starter (D2); `tests/inspector-view.spec.ts` stays green.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the full Playwright suite (nothing visible changes); the ponytail review of the round's commits.
