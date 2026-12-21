# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change at most +700); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task. Build after `agent-issues`, `agent-route-and-owners` and `agent-timeline-recording`.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit bodies.

## 2. Build

- [x] 2.1 Unit first in `tests/hook-agent-tools.spec.ts`: "Descriptions guide" (each tool description at most 200 characters; the group names `aurelia_issues`; `aurelia_read` names the id areas); then D1; measure `build/hook.js`.
- [x] 2.2 Docs: `agent-tools.adoc` Set up, Tools do not show, Recipes (D2, D3), the reload sentence per Verify first 1; `docs/user-guide.md` Agent tools the same, shorter.

## 3. QA

- [x] 3.1 QA: unit, lint, build; `agent-tools-devtools` on both fixtures; read the setup steps against chrome-devtools-mcp 1.17.0; record the three byte sizes.
