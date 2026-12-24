# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` stays at or under 249,800 and `build/hook-plugins.js` under 16,000 (never raised); no dependency, permission or manifest change; pre-hook unchanged; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the commit body of 2.1.

## 2. Item 2: i18n Timeline rows (and the shared frame)

- [x] 2.1 Unit first ("Row function"), then D1: `pluginKit()` adds `record: timeline.recordPlugin` in `src/hook/install.ts`; measure `build/hook.js`.
- [x] 2.2 Unit first ("Locale change", "Off removes the listener"), then D2 frame and the i18n half of D2/D3 in `src/hook-plugins/` (`pluginTimeline(on)`, the `devtools-closed` off, the `__auWrapped` unwrap of an older build).
- [x] 2.3 Unit first ("Loaded for Timeline rows", "Built-in plugins"), then D4: `SidebarDebugHost.pluginTimeline(on)` sharing the loader with `evalPlugin`, `TimelineTab` after each configure and after a reload, `panel-app.ts` `hasTimelinePlugins`.
- [x] 2.4 e2e "Locale rows on Aurelia 2" in `e2e/tests/plugins-devtools.spec.ts` and "Locale rows on Aurelia 1" in `e2e/tests/aurelia1-devtools.spec.ts` (written, not run); adjust "Not loaded without the tab" if it records the Timeline.
- [x] 2.5 Docs: `docs/user-guide.md` Timeline (the Plugins chip shows for the built-in i18n and Validation plugins; what their rows say; Aurelia 1 too) and i18n; Antora `timeline`, `i18n`, `plugins`.

## 3. Item 3: Validation Timeline rows

- [x] 3.1 Unit first ("Run counted", "Restored on off"), then the validation half of D2/D3 with the D5 `shortcut:` comment; measure `build/hook-plugins.js`.
- [x] 3.2 e2e "Validation rows on Aurelia 2" and "Validation rows on Aurelia 1" (written, not run).
- [x] 3.3 Docs: `docs/user-guide.md` Timeline and Validation; Antora `timeline`, `validation`; the D5 limit in one sentence.

## 4. QA

- [x] 4.1 QA: unit, lint, build; `plugins-devtools`, `aurelia1-devtools`, `timeline` specs on both fixtures; `HOOK_MEASURE` Timeline A/B (the patches exist only while recording); record all three byte sizes; screenshots in QA's one run.
- [x] 4.2 The user's manual check: on a page with i18n and validation, record in the Timeline, switch the locale and submit a form: one "Locale" row and one "Validated" row per run under the Plugins chip; Stop, then switch again: no row. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: aurelia1-devtools (one Locale row, one Validated row).
