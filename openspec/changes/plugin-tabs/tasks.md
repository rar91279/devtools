# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, pre-hook or `chrome.debugger` change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Archive `panel-tab-groups` and `overview-tab` before this change. Commit each finished task.

## 1. Verify first

- [ ] 1.1 Fixtures: add one key present in `en` and absent in `de` (v2 `src/plugins.ts` `forms.subtitle`, shown on `/forms`; v1 `main.js` resources and `plugin-demo.html`). Then run design.md V1-V7 with a throwaway spec (not committed) on the production-built fixtures and record each answer in design.md "Verify first"; stop and ask if V2, V3 or V5 fails.
- [ ] 1.2 Re-measure the tab bar at 554 px with the new order (with and without `?plugins`) and update the "No width cost" and menu scenarios in the delta if the split differs.

## 2. Tab order and visibility

- [ ] 2.1 D1, D2: failing unit tests in `tests/panel-app.spec.ts` (order, groups, Messaging after Timeline, i18n and Validation only with `au:i18n`/`au:validation`, fallback and announcements); change `PANEL_TABS`, `barTabs`; update the label arrays in `e2e/tests/panel.spec.ts` and `e2e/tests/aurelia1-devtools.spec.ts`.

## 3. On-demand page script

- [ ] 3.1 `vite.config.mjs` mode `hook-plugins` (IIFE `build/hook-plugins.js`, size bar 16,000, same build stamp); `src/hook-plugins/index.ts` installs onto the hook object once per stamp and restores `tr` on `devtools-closed`. Unit test: second evaluation is a no-op.
- [ ] 3.2 `src/hook-plugins/i18n.ts`: `i18nSnapshot`, `i18nUses`, `i18nRecord`, `i18nMissing`, `i18nRetranslate`, `i18nSetLocale`, `i18nElement`, moving the watch from `src/hook/plugins/i18n.ts` (keep its caps and restore rules). Unit tests on v1 and v2 shapes: catalog diff, fallback answer, v2 literal key from a `TranslationBinding`-shaped binding, v1 `t` attribute, fallback and missing recording, restore.
- [ ] 3.3 `src/hook-plugins/validation.ts`: `validationSnapshot`, `validationRun`, `validationElement`. Unit tests: v2 controller with connector subscribers and a renderer, rules from `Symbol.metadata`, orphan `& validate` binding; v1 controller with `__rules__`, behavior names and `validateTrigger`. Measure the snapshot time on `?plugins` and on a 5,000-key catalog stub (bar 50 ms).
- [ ] 3.4 `src/hook/plugins/i18n.ts` becomes detection only; remove `restoreI18nWatch` from `install.ts`. Record the real `build/hook.js` size (design.md V7).
- [ ] 3.5 `sidebar-debug-host.ts`: `loadPluginScript(frame)` (fetch and `evalCode`, once per document and frame) and typed calls; `src/shared/types.ts` snapshot types.

## 4. Tabs

- [ ] 4.1 `src/panel/tabs/i18n-tab.ts|html|css`: Keys, Missing, Config, Locale picker, detail with Reveal in Elements, footer status bar, empty states, container query below 520 px. Unit tests per spec scenario (`tests/i18n-tab.spec.ts`).
- [ ] 4.2 `src/panel/tabs/validation-tab.ts|html|css`: list, detail tables, Validate, Reset, Reveal, notice, footer, empty state. Unit tests (`tests/validation-tab.spec.ts`).
- [ ] 4.3 Register both in `src/panel/main.ts`; lint clean.

## 5. e2e, docs and shots

- [ ] 5.1 e2e on both fixtures for every `[e2e]` scenario in `i18n-tab`, `validation-tab`, `devtools-panel` and `plugin-ui`; update the plugins e2e that used the i18n panel and the missing-keys watch.
- [ ] 5.2 Docs: `docs/user-guide.md`, new `docs/antora/modules/ROOT/pages/i18n.adoc` and `validation.adoc`, `plugins.adoc` (i18n moved), nav in tab order, the Messaging move in the tab-groups sentence. Screenshot run: `i18n.png`, `validation.png`, refreshed `plugins*.png` and tab-bar shots; look at them in light and dark at 1280 and 420 px.
- [ ] 5.3 Manual checklist for the user in real DevTools: both tabs on both fixtures, light and dark, docked narrow; Record, Re-translate page and Stop leave the page translating normally; Reveal in Elements; the tabs vanish after reloading without `?plugins`.
