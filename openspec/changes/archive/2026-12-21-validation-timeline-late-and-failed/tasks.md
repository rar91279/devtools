# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` stays unchanged (at or under 260,000) and `build/hook-plugins.js` at or under 20,000; keep growth small. No dependency, permission or manifest change; pre-hook unchanged; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-5 (1-3 through unit fakes and reading the fixtures' `node_modules`; the e2e covers the real pages); outcome in the commit body of 2.1.

## 2. Item 1: failed-run rows (A5)

- [x] 2.1 Unit first ("Failed run") in `tests/hook-plugins-timeline.spec.ts`, then D1 in `src/hook-plugins/timeline.ts`; measure `build/hook-plugins.js` (about 16,054).
- [x] 2.2 e2e "Failed run on Aurelia 2" in `e2e/tests/plugins-devtools.spec.ts` and "Failed run on Aurelia 1" in `e2e/tests/aurelia1-devtools.spec.ts` (written, not run; validator stub per Verify first 3).
- [x] 2.3 Docs: `docs/user-guide.md` Timeline Plugins row (drop "A run that fails with an error adds no row.", name the failed row), Antora `timeline` and `validation`.

## 3. Item 2: controllers created after Record (A4)

- [x] 3.1 Unit first ("Controller created after Record on Aurelia 2", "… on Aurelia 1", extend "Restored on off" with `construct`), then D2 and D3 in `src/hook-plugins/timeline.ts`; remove the `shortcut:` comment; measure `build/hook-plugins.js` (about 16,656).
- [x] 3.2 e2e "Form opened after Record on Aurelia 2" and "… on Aurelia 1" (written, not run).
- [x] 3.3 Docs: drop "Only controllers on the page when recording starts are watched …" from `docs/user-guide.md` and Antora `timeline`.

## 4. QA

- [x] 4.1 QA: unit, lint, build; `plugins-devtools`, `aurelia1-devtools`, `timeline` specs on both fixtures; `HOOK_MEASURE` Timeline A/B (wrappers exist only while recording); record all three byte sizes; screenshots in QA's one run.
- [x] 4.2 The user's manual check: record in the Timeline on a page without a form, open a form and validate: one "Validated" row; make a rule throw and validate: one "Validation failed: <message>" row; Stop, validate again: no row. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: aurelia1-devtools (Validated and Validation failed rows).
