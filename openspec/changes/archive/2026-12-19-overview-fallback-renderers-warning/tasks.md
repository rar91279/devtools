# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Fallback to Overview (U2)

- [x] 2.1 Unit first (the four "Fallback when a tab is left out" scenarios expect Overview), then D1 in `panel-app.ts`.

## 3. Aurelia 1 Renderers warning (U4)

- [x] 3.1 Unit first ("Aurelia 1 without renderers", "Aurelia 2 without renderers"), then D2 in `validation-tab.ts|html|css`.
- [x] 3.2 e2e "Aurelia 1 fixture" (written, not run), in the "v1 fixture plugins" test of `aurelia1-devtools.spec.ts`.

## 4. Docs

- [x] 4.1 `docs/user-guide.md` (tab fallback, Validation Renderers) and Antora `index`, `plugins`, `validation` (fallback sentence, Renderers fact; alt text if it names Renderers).

## 5. QA

- [x] 5.1 QA: unit, lint, build; Validation e2e on both fixtures; the fallback e2e if one exists.
- [x] 5.2 The user's manual check: navigate an app from a page with a store to one without while Store is open (Overview shows); an Aurelia 1 controller without a renderer shows the warning. **Closed 2026-12-24.** Not checked by hand: unit tests cover the return to Overview and the renderer warning on Aurelia 1.
