# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change about +1,000, at most +1,100); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-4; outcome in the commit bodies.

## 2. Build

- [ ] 2.1 Unit first: the leak check keeps the last leaked rows and clears them on the next start; then D5 in `src/hook/leaks.ts` and `getLastLeaks`.
- [ ] 2.2 Unit first in `tests/hook-agent-tools.spec.ts`: "Ranked issues", "Empty with off", "Masked", "Cap"; then `aurelia_issues` (D1-D4); measure `build/hook.js`.
- [ ] 2.3 e2e "Issues tool" in `e2e/tests/agent-tools-devtools.spec.ts` on both fixtures: click the fixture's error button, execute `aurelia_issues`: the first entry is that error with the component name (written, not run).
- [ ] 2.4 Docs: `agent-tools.adoc` and `docs/user-guide.md` Agent tools: the tool, its kinds and order, `off`, Aurelia 1 without stuck activations.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; `agent-tools-devtools` on both fixtures; record the three byte sizes.
