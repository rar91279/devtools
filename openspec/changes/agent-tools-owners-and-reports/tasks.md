# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +300 bytes, numbers in the commit body. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 owners in `aurelia_component_state` (unit: root first; `aurelia_set_property` does not walk the tree).
- [x] 2.2 D2 Profiler stop `cause`, `components`, `bindings`, interaction `componentId` (unit: masked; top 5 and top 3).
- [x] 2.3 D3 descriptions at most 200 characters (existing unit check); e2e update in `agent-tools-devtools.spec.ts`; docs (Agent tools in the user guide, `agent-tools.adoc`).

## 3. QA

- [x] 3.1 QA: unit, lint, build; agent tools e2e on both fixtures; bytes. Round 85 QA 2026-12-22: passed; agent-tools e2e on both fixtures.
