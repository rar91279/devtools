# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 (a): edit `step` on both fixtures' `profile-card`; record the pushes and the snapshot in design Results.
- [x] 1.2 Design D1 (b): the v1 `getApi` row as the hook builds it and as the eval delivers it; record.
- [x] 1.3 Design D1 (c): `getComponentHost` for a containerless component on both fixtures (`nodeType`, what `$0` and the pane show after `inspect()`); record, and decide whether D5 needs the element-only check.

## 2. Side effects after an edit (A)

- [x] 2.1 Failing unit tests for "Changed handler side effect" and "Failed write".
- [x] 2.2 Design D2 (`onValueWritten` in `sidebar-debug-host.ts`, `DevtoolsShell.onValueWritten` calls `refreshSelectedValues`); 2.1 passes; the existing shell and property-list tests stay green.
- [x] 2.3 E2e "Profile card on both fixtures" (panel and Elements pane) in `inspector-devtools.spec.ts`; drop the select-away-and-back step the round 54 `@observable` test needed.

## 3. Function values (B)

- [x] 3.1 Failing unit test "Named and anonymous functions" (the debug-values or component-info tests); grep `type: 'function'` and `'function'` in `tests` for assertions that move.
- [x] 3.2 Design D3 in `src/hook/debug-values.ts`; 3.1 passes.
- [x] 3.3 E2e "Aurelia 1 lazy resolver" in the v1 loop of `inspector-devtools.spec.ts`.

## 4. Registered resources (C)

- [x] 4.1 Unit "Row label" in `tests/inspector-view.spec.ts`; design D4; move the label in `tests/inspector-view.spec.ts`, `tests/state-notice.spec.ts`, `e2e/tests/inspector-devtools.spec.ts`, `e2e/tests/require-as-devtools.spec.ts` (grep `Dependencies` there first).

## 5. Pane links select in Elements (D)

- [ ] 5.1 Failing unit tests "Owner link from the pane", "Containerless target", "Follow off", "Sources pane".
- [ ] 5.2 Design D5 in `src/sidebar/sidebar-app.ts` (and the element-only reveal if 1.3 needs it); 5.1 passes.
- [ ] 5.3 E2e "Owner link in Chrome" in `pane-links-devtools.spec.ts`, follow on and off, both fixtures.

## 6. Docs and check

- [ ] 6.1 User guide and Antora: Definition row "Registered resources" (the guide's Internals › Definition row, `components.adoc`); Elements pane links select in Elements while following, in the pane otherwise and for containerless components; values refresh after an edit; functions read `function <name>`.
- [ ] 6.2 Design Results (`build/hook.js` size before and after; pre-hook unchanged); manual checklist lines in `docs/team/backlog.md` round 55; `bun x openspec validate inspector-walkthrough-fixes --strict`.
