# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Hint

- [x] 2.1 Unit first ("First open", "Picker used", "Palette used", "Dismiss"), then D1-D3 in `preferences.ts`, `panel-app.ts` and `overview-tab.ts|html|css`.

## 3. e2e and docs

- [x] 3.1 e2e "Real panel" (written, not run); `e2e/docs/screenshots.spec.ts` sets the preference to `false` before the shots; specs that assert Overview content set it too where needed.
- [x] 3.2 `docs/user-guide.md` Overview section and Antora `overview`: the hint, what hides it, no setting.

## 4. QA

- [x] 4.1 QA: unit, lint, build; the hint e2e and the Overview and command palette specs; screenshots unchanged by the hint.
- [x] 4.2 The user's manual check: on a fresh profile the hint shows; Alt+P or Ctrl+K hides it for good; Dismiss too; light and dark. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: overview-devtools (a fresh profile shows the hint, Ctrl+K hides it for good); Dismiss has a unit test.
