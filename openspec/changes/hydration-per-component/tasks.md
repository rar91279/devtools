# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change about +60, at most +100); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the commit body.

## 2. Build

- [ ] 2.1 Unit first: "Adopted child", "Client element", "Not hydrated" (hook answer); then D2 in the definition read; measure `build/hook.js`.
- [ ] 2.2 Unit first in `tests/inspector-view.spec.ts`: the row and its absence; then the row (D1).
- [ ] 2.3 e2e "Hydrated child in Chrome" in `hydrated-app-devtools.spec.ts` (written, not run).
- [ ] 2.4 Docs: Definition section row and "hydration errors are in the Errors list (AUR0822-0824)" in `docs/user-guide.md`, `components.adoc` and `overview.adoc`.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; `hydrated-app-devtools`; record the three byte sizes.
