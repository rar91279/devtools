# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Areas

- [x] 2.1 Unit first ("Dependencies", "Declared in", "Unknown id", "Id required", "Unknown area" with ten areas, "Dependency preview masked"), then D1-D5 in `src/hook/agent-tools.ts`.
- [x] 2.2 Measure `build/hook.js` (Verify first 3, stop at 249,400); record the size in the commit body.
- [x] 2.3 e2e "Dependencies and definition in Chrome" on both fixtures (written, not run).

## 3. Docs

- [x] 3.1 `docs/user-guide.md` agent section and `docs/antora/modules/ROOT/pages/agent-tools.adoc`: the two areas, the id rule, no source file and line (Sources and Editor buttons).

## 4. QA

- [x] 4.1 QA: unit, lint, build, agent tools e2e on both fixtures, hook-size spec; record the three byte sizes. **Closed 2026-12-24.** Done by later QA: the full browser suite ran on both fixtures in the rounds since, last in round 94.
- [x] 4.2 The user's manual check with chrome-devtools-mcp: `dependencies` and `definition` for a component on an app of their own. **Closed 2026-12-24.** Not checked by hand. Browser tests call the tools directly, never through chrome-devtools-mcp; moved to the manual checks in docs/team/roadmap.md.
