# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change about +600); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit bodies.

## 2. Build

- [x] 2.1 Unit first: "Agent Timeline start and stop", "Panel Timeline left alone", "Panel stop ends the claim"; then D1-D2 (and the tab's adopt if Verify first 1 needs it, with its unit).
- [x] 2.2 Unit first: rows carry `componentId` and `detail`, `layer` in the schema filters; then D3.
- [x] 2.3 Unit first: the Profiler stop answer has `slowest` per activity and `interactions` when there are any; then D4; measure `build/hook.js`.
- [x] 2.4 e2e in `e2e/tests/agent-tools-devtools.spec.ts` on both fixtures: `aurelia_timeline start`, click increment, `aurelia_timeline_rows` holds an event row with `componentId`, `stop`; the panel's Timeline shows no recording after (written, not run).
- [x] 2.5 Docs: `agent-tools.adoc` and `docs/user-guide.md` (Agent tools, Timeline): the new tool, own-recording rule, row fields, layer, slowest span.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; `agent-tools-devtools` and the Timeline record specs on both fixtures; record the three byte sizes.
