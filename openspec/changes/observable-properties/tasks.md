# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed. Builds after `v1-autoinject` (same v1 fixture file). Commit each finished task.

## 1. Fixtures and measurement

- [ ] 1.1 Design D4 in both `profile-card`s; rebuild both fixtures; measure D1 (a) to (c) on spare ports and record them in design Results.
- [ ] 1.2 Run `profiler-devtools` and `profiler-own-update-time` on both fixtures; both stay green.

## 2. Properties instead of Computed

- [ ] 2.1 Failing unit tests (delta scenarios "Aurelia 1 observable", "Aurelia 1 observable after a binding observed it", "Computed getter with a setter stays computed", "Aurelia 2 field form listed once", and the turned-around "Aurelia 2 class-level observable" in `tests/hook-computed-setters.spec.ts`); grep `observable` in `tests` and `e2e/tests` for other assertions that move.
- [ ] 2.2 Design D2 (`observableNames` in `src/hook/v1.ts`, shortcut comment) and D3 (`component-info.ts` v1 and v2 lists, `computedAccessors` skip and comment); 2.1 passes; the existing Computed and component-info unit tests stay green.
- [ ] 2.3 E2e "Profile card on both fixtures": `aurelia1-devtools.spec.ts` and the v2 spec that holds the Computed or property-edit checks.

## 3. Docs and check

- [ ] 3.1 User guide (Internals › Computed row and the Properties row) and `docs/antora/modules/ROOT/pages/components.adoc`: an `@observable` is listed under Properties and edited there (the setter runs, so its `Changed` handler runs), Aurelia 1 and 2; Computed no longer lists the Aurelia 2 class-level `@observable`.
- [ ] 3.2 Fill design Results (`build/hook.js` size before and after); manual checklist lines for the user; `bun x openspec validate observable-properties --strict`.
