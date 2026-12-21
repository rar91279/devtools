# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change about +300); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit bodies.

## 2. Build

- [x] 2.1 Unit first: "Route match" (area `route` answers `testRoute`'s result, masked), "Route needs a path", "Eleven areas"; then D1.
- [x] 2.2 Unit first: "Owners and class name" (a nested component lists its parents root first and its class name; a root has no owners); then D2-D3; measure `build/hook.js`.
- [x] 2.3 e2e in `e2e/tests/agent-tools-devtools.spec.ts` on both fixtures: `route` with a fixture route path answers that route without navigating (the URL stays); `definition` of a nested component lists the root in `owners` (written, not run).
- [x] 2.4 Docs: `agent-tools.adoc` and `docs/user-guide.md` Agent tools: the route area, owners, class name, why no file and line.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; `agent-tools-devtools` on both fixtures; record the three byte sizes.
