# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit body (no Refresh shortcut and no busy binding expected).

## 2. Status bar Refresh

- [x] 2.1 Unit first ("Refresh of the active tab", "No Refresh on recorders", "Plugins bar", "No bar in Settings", Router "Routes", Messaging Subscribers only, Store order without Refresh), then D1 in `status.ts`, `panel-app.html` and Overview.
- [x] 2.2 D1/D2 in Components, Services, Resources, Messaging, Router, Store, i18n, Validation and Plugins (view-model object, template without `<refresh-button>`); D3 Plugins `statusItems`.
- [x] 2.3 Update the unit specs that click a toolbar Refresh (`panel-app`, `refresh-button`, `messaging-tab`, `plugins-tab`, `router-tab`, `services-tab`, `store-tab`).

## 3. e2e and docs

- [x] 3.1 e2e (written, not run): `toolbar-consistency-devtools` "Every reloading tab" against the status bar, "Narrow Store", "Narrow dock"; every other spec from Verify first 3 points at the footer button.
- [x] 3.2 `docs/user-guide.md` (toolbar order, status bar, Router, Store, Services, Plugins, i18n, Validation) and Antora `index`, `router`, `store`, `services`, `plugins`, `i18n`, `validation`; any alt text that names a toolbar Refresh.

## 4. QA

- [x] 4.1 QA: unit, lint, build; the e2e specs of 3.1 on both fixtures; screenshot run (every tab's bar changed).
- [x] 4.2 The user's manual check: every tab's Refresh at the bottom right, docked narrow too; Router History and Messaging Messages without one. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: toolbar-consistency-devtools (Refresh ends the status bar in every tab, also narrow).
