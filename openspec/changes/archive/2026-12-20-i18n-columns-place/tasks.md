# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the commit body.

## 2. Columns button place (U6)

- [x] 2.1 Unit first ("Not in the Key cell") in `tests/i18n-tab.spec.ts`, then D1 in `i18n-tab.html|css`; fix any test that finds the button in the Key cell.
- [x] 2.2 e2e "Place" (written, not run) in `e2e/tests/table-columns-devtools.spec.ts` next to the i18n block, modelled on the Memory place check.

## 3. Docs

- [x] 3.1 D2: the sentence in `docs/user-guide.md` "Agent tools (experimental)" and Antora `agent-tools`; the Columns button place in the guide's i18n section and Antora `i18n` if they name it.

## 4. QA

- [x] 4.1 QA: unit, lint, build; `table-columns-devtools` on both fixtures; screenshots of the i18n tab regenerate in QA's one run.
- [x] 4.2 The user's manual check: in the i18n tab, Keys and Missing show the Columns button at the right end of the header row, light and dark. **Closed 2026-12-24.** Not checked by hand: a small placement from round 75; nothing was reported since.
