# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task. Measure `build/hook.js` after each hook item.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in Results.

## 2. Error causes (D1)

- [x] 2.1 Unit first ("Error value keeps its cause", "Entry causes"), then `sanitize.ts`, `errors.ts`, `ErrorEntry.causes`; bytes in Results.
- [x] 2.2 Unit first ("Causes in the Errors section", "Causes in the error row detail"), then the inspector Errors section and the Timeline error detail.

## 3. Name filter (D2)

- [x] 3.1 Unit first ("Find by name"), then `aurelia_component_tree`; bytes in Results.

## 4. Element and component (D3)

- [x] 4.1 Unit first ("Host element"), then `host` in `aurelia_component_state`; bytes in Results.
- [x] 4.2 If Verify first 1 allows: unit first ("Component for an element"), then `aurelia_component_for_element`; else record it as dropped in Results and the backlog. Dropped: element input not verified (Results).

## 5. Read tool (D4)

- [x] 5.1 Unit first (the "Read tool" scenarios), then `aurelia_read` and its deps in `install.ts`; bytes in Results.
- [x] 5.2 E2E "Read tool in Chrome" on both fixtures (written, not run).

## 6. Profiler tool (D5)

- [x] 6.1 Only if the budget allows: unit first (the "Profiler tool" scenarios), then `aurelia_profiler`; bytes in Results. Else record it in the backlog with its measured or estimated cost. Dropped: 777 bytes measured, over budget (backlog).

## 7. Docs and check

- [x] 7.1 `docs/user-guide.md` "Agent tools (experimental)" (tools, flag `--categoryExperimentalThirdParty=true`, chrome-devtools-mcp 0.25.0 or later and checked with 1.17.0, tools exist only after DevTools opened the tab, the profiler ownership rule) and the Errors text for causes; Antora `agent-tools.adoc`, `components.adoc`, `timeline.adoc`.
- [x] 7.2 `bun run lint`, `bun x openspec validate agent-tools-more --strict`, `bun run build`; final hook bytes in Results and the roadmap.
- [x] 7.3 QA: e2e on both fixtures; the user's manual check with chrome-devtools-mcp (round 58's open check). **Closed 2026-12-24.** Done by later QA: the full browser suite ran on both fixtures in the rounds since, last in round 94. The manual part: Not checked by hand. Browser tests call the tools directly, never through chrome-devtools-mcp; moved to the manual checks in docs/team/roadmap.md.
