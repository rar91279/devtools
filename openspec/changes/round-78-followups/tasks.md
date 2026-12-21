# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change at most +60); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; the two unit tests fail at HEAD; outcome in the commit bodies.

## 2. Build

- [x] 2.1 D1: the sources-sidebar sentence (this delta); no code change; `tests/sources-app.spec.ts` Titles unchanged and passing.
- [x] 2.2 Unit first in `tests/hook-agent-tools.spec.ts` "DevTools closed and reopened"; then D2; measure `build/hook.js`.
- [x] 2.3 Unit first in `tests/timeline-tab.spec.ts` "Agent stop while shown" and "No re-read while hidden" (fake timers); then D3.
- [x] 2.4 D4 comment on `hideText`.
- [x] 2.5 e2e "Agent stop in Chrome" in `e2e/tests/agent-tools-devtools.spec.ts` on both fixtures (written, not run).
- [x] 2.6 Docs: `agent-tools.adoc` line "The Timeline tab shows the recording (Record pressed) once its rows come in or when you open the tab." and the matching `docs/user-guide.md` Timeline text (around "agent can start and stop a recording") also say a stop shows within about two seconds.

## 3. QA

- [x] 3.1 QA: unit, lint, build; `agent-tools-devtools` and `sources-pane-devtools` on both fixtures; record the three byte sizes.
