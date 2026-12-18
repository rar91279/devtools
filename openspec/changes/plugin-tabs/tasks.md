# Tasks

TDD: the failing test first. Developers run only the touched unit spec files, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright, e2e or the docs screenshot run (user rule 2026-12-18). QA runs e2e and the screenshots once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, `web_accessible_resources`, pre-hook or `chrome.debugger` change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Commit each finished task. Built in round 67 as four items, in this order (design.md "Round 67 re-check").

## 1. Messaging move, the i18n and Validation slots, Plugins links (0 hook bytes)

- [ ] 1.1 D1: failing unit tests in `tests/panel-app.spec.ts` (order, groups, Messaging between Timeline and Profiler without a group line, menu separators); move the Messaging entry in `PANEL_TABS`; update the label arrays and the 554 px split in `e2e/tests/panel.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts` and any spec that slices the tab list (grep `Messaging`).
- [ ] 1.2 D2: `OPTIONAL_TABS` entries `i18n` and `validation` (`whileUnknown: false`) with flags from `getPlugins()` in `refreshOptionalTabs`; Plugins shown with a panel, `au:i18n` or `au:validation`. The two `PANEL_TABS` entries render skeleton tabs (`src/panel/tabs/i18n-tab.*`, `validation-tab.*`: `pane-toolbar` with Refresh, a loading `state-notice`), registered in `src/panel/main.ts`. Unit tests: "Only i18n", "i18n and Validation stay unknown", "i18n goes", "Remembered plugin tab", "Last plugin goes".
- [ ] 1.3 D4: Plugins tab rows "i18n" and "Validation" from `getPlugins()` with "<label> has its own tab." and "Open <label> tab" (`text-btn`, `data-icon="go-to"`); `tests/plugins-tab.spec.ts` "Link to the i18n tab" and "Only i18n". Update `e2e/tests/plugins*.spec.ts` listbox expectations.

## 2. On-demand `build/hook-plugins.js` and the Missing view with Re-translate page

- [ ] 2.1 Verify first without Playwright (design.md R7): read V2, V4, V5 from the fixtures' built framework files and record file:line in design.md "Verify first"; stop and ask the lead if a field is mangled.
- [ ] 2.2 R3: `vite.config.mjs` mode `hook-plugins` (IIFE `dist/build/hook-plugins.js`, `wrapHook`, size bar 16,000), `hookBuildStamp()` also hashes `src/hook-plugins`; `package.json` `build` and `start` scripts. R4: `pluginKit()` on the hook; `src/hook-plugins/index.ts` installs once per stamp and restores `tr` on `devtools-closed`. Unit tests: second evaluation is a no-op, ids from `pluginKit()` match the tree.
- [ ] 2.3 R5: `sidebar-debug-host.ts` `ensurePluginScript()` (cached fetch, presence check per frame and document) and typed `i18n*` calls; `src/shared/types.ts` snapshot types. Unit tests with the `chrome.*` mock: one fetch per panel, one evaluation per document.
- [ ] 2.4 `src/hook-plugins/i18n.ts`: `i18nRecord`, `i18nMissing`, `i18nRetranslate`, `i18nSetLocale`, moving the watch from `src/hook/plugins/i18n.ts` (keep its caps and restore rules) and adding the "fell back to <locale>" kind. `src/hook/plugins/i18n.ts` becomes detection only; drop `restoreI18nWatch` from `install.ts`. Unit tests on v1 and v2 shapes; move or replace the watch tests in `tests/hook-plugin-builtins.spec.ts` and `tests/hook-plugins.spec.ts`.
- [ ] 2.5 i18n tab, first view: Missing with Record, Stop, "Re-translate page", Clear, the table, "and N more", empty states, the toolbar Locale picker, footer status. `tests/i18n-tab.spec.ts`. Record the `build/hook.js` and `build/hook-plugins.js` bytes (V7) in design.md; extend `e2e/tests/hook-size.spec.ts` with the script's bar, its no-global check and its bytes under `HOOK_MEASURE`.

## 3. i18n Keys and Config

- [ ] 3.1 Fixtures: one key present in `en` and absent in `de` (v2 `src/plugins.ts` `forms.subtitle`, shown on `/forms`; v1 `main.js` resources and `plugin-demo.html`). The fixture builds are not committed; QA rebuilds them before e2e (Playwright may reuse running fixture servers).
- [ ] 3.2 `src/hook-plugins/i18n.ts`: `i18nSnapshot` (catalog capped at 5,000 keys with the count past the cap, values cut at 120 characters, sanitized), `i18nUses`, `i18nElement`. Unit tests: catalog diff, fallback answer, v2 literal key and `[title]` prefix from a `TranslationBinding`-shaped binding, v1 `t` attribute; time a 5,000-key stub (bar 50 ms) and record it in design.md.
- [ ] 3.3 i18n tab: Keys view (columns per locale, untranslated and missing cells, filter, Namespace, "Untranslated only", "and N more", container query below about 520 px), key detail with "Used on page" and Reveal in Elements, Config view (facts list). Unit tests per `i18n-tab` scenario. e2e specs for the `[e2e]` scenarios on both fixtures (written, not run).

## 4. Validation tab, Show in Validation, docs

- [ ] 4.1 `src/hook-plugins/validation.ts`: `validationSnapshot` (200 controllers, 500 fields), `validationRun`, `validationElement`. Unit tests: v2 controller with connector subscribers and a renderer, rules from `Symbol.metadata`, orphan `& validate` binding; v1 controller with `__rules__`, behavior names and `validateTrigger`.
- [ ] 4.2 Validation tab: list, detail (trigger, renderers, Fields, Objects, Rules, Errors), Validate, Reset, Reveal, the "no controller" notice, footer status, empty state. `tests/validation-tab.spec.ts`. e2e specs for the `[e2e]` scenarios on both fixtures (written, not run).
- [ ] 4.3 D5: "Show in Validation" in the inspector's Validation section, panel only (`showValidation` bindable from `components-tab.html`); unit tests "From the forms page" and "Not in the Elements pane"; e2e "Both fixtures" written.
- [ ] 4.4 Docs text last: `docs/user-guide.md`, new `docs/antora/modules/ROOT/pages/i18n.adoc` and `validation.adoc`, `plugins.adoc` (i18n moved, the two link rows), `index.adoc` tab-groups sentence (Messaging in Performance; i18n and Validation in App state), nav in tab order, `docs/team/architecture.md` row for `build/hook-plugins.js`. Image references for `i18n.png` and `validation.png` and the shot entries in `e2e/docs/screenshots.spec.ts`; QA generates the images.

## 5. QA and the user

- [ ] 5.1 QA: full e2e on both fixtures, the 554 px split (correct the `devtools-panel` scenario if it differs), the real-browser checks of V1-V6 (CSP, iframe, production build), the screenshot run, both byte sizes in the round status.
- [ ] 5.2 Manual checklist for the user in real DevTools: both tabs on both fixtures, light and dark, docked narrow; Record, Re-translate page and Stop leave the page translating normally; Reveal in Elements; Open i18n tab from Plugins; Show in Validation from the inspector; the tabs vanish after reloading without `?plugins`.
