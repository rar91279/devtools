## Context

Code read on HEAD `d22b03f7` (after the `plugin-tabs` archive).

- `src/panel/panel-app.ts:81` `@observable activeTab = readPref(PREF_PANEL_TAB, parseTab, 'components')`; `refreshOptionalTabs` (line 339) and `showAvailableTab` (line 344) fall back to `components` when a tab is left out.
- `src/panel/table-columns.ts` `TableColumns(table, main, columns)` reads the saved widths and hidden ids once in its constructor; `parseColumnPrefs` drops ids that are not in `columns`.
- `src/panel/tabs/i18n-tab.html` renders both tables as plain `<table class="plugin-table">`: Keys has Key, Namespace, `repeat.for="lng of snapshot.loaded"` and Untranslated in; Missing has Key, Namespace, Locale, Kind, Count.
- `src/panel/tabs/memory-tab.html` is the model for a real `<table>` with a handle: the width is `width: var(--col-<id>, auto)` on the header cell and the container binds `style.bind="tableColumns.style"` and `tableColumns.hiddenClass`.
- About 100 e2e specs open `panel.html`; many click a Components row right after `detect(page)` without choosing the tab.

## Verify first

1. Count the e2e specs and helpers that rely on Components being active on a fresh panel (grep for a Components row or the tree before any `tab('Components')` click). Record the number in Results; D2 decides from it.
2. Confirm that a CSS custom property named after a locale (`--col-de-DE`, `--col-zh-Hant`) is accepted by `style` in Chrome and happy-dom (locale codes are letters, digits and hyphens).

## Decisions

**D1 Default only.** Only the "nothing or an unknown value stored" case changes to Overview. When an open tab is left out, the panel keeps switching to Components with its announcement: the user was working, and Components is the working tab. `parseTab` is unchanged.

**D2 e2e start tab.** The specs that need Components on a fresh panel do not each get a click. `openPanel` in the shared e2e helpers and the real-DevTools `devtools-cdp.ts` panel opener seed `localStorage['au-devtools.panel.tab'] = 'components'` through `addInitScript` unless the caller passes `{ tab: null }`; one new spec opens a fresh panel with `{ tab: null }` and checks Overview is selected. If Verify first 1 finds fewer than five such specs, they click Components instead and the helpers stay as they are.

**D3 Missing columns.** A fixed `TableColumns('i18n-missing', 'key', [{key,'Key'},{ns,'Namespace'},{locale,'Locale'},{kind,'Kind'},{count,'Count'}])`. Header cells carry `column-handle` (Key `edge="end"`, the rest `edge="start"`), the Key header carries the `column-menu`, and the `<thead>` opens it on `contextmenu` as in Memory. Widths: `width: var(--col-<id>, auto)` in `i18n-tab.css`; hidden: `.col-hidden-<id> .i18n-<id>-cell { display: none; }` with a class on each cell.

**D4 Keys columns from the snapshot.** `keysColumns` is a `TableColumns('i18n-keys', 'key', [key, ns, ...loaded, untranslated])` built in the snapshot setter only when `snapshot.loaded.join()` changes, so a refresh with the same locales keeps the object and its bindings. Locale column ids are prefixed (`lng-<code>`) so a locale named `key` or `ns` cannot clash. Hiding a locale column cannot use a static CSS class, so the view-model exposes `shownLocales` (the loaded locales not in `keysColumns.hidden`) and both the header `repeat.for` and each row's cells use it; the getter reads `keysColumns.hidden` itself, so Aurelia tracks it. A saved width or hidden flag for a locale that is not loaded is dropped by `parseColumnPrefs` (accepted: the next save forgets it).

**D5 Narrow layout.** Nothing new: both tables already scroll in `.i18n-body`; handles take no width.

No `types.ts` change. Contracts (architecture.md section 4): none touched; panel only.

## Results

- Verify first 1: 102 e2e spec files open `panel.html` (7 by `goto`, the rest through `showPanel` in real DevTools or `openBridgedPanel`), far over five, so D2 applies. The seed lives in one place per path: `extension-fixture.ts` adds a context init script that sets `au-devtools.panel.tab` to `components` on `/panel.html` only when the key is empty (covers `goto` and `openBridgedPanel`; a spec that wants a fresh panel removes the key in its own init script), and `showPanel(port, …, '/panel.html', { tab })` seeds through the extension's devtools page (`seedPanelTab`, skipped for `{ tab: null }`). `editor-root-per-origin` opens panels with its own code and calls `seedPanelTab`. Unit tests in `panel-app.spec.ts` seed Components in the five setups that expect it.
- Verify first 2: not run in a browser by the Developer. `TableColumns.style` writes `--col-lng-<code>` the same way as `--col-key`, which the unit test reads back in happy-dom; locale codes are letters, digits and hyphens, all valid in a custom property name. Chrome is QA's e2e run.
- happy-dom does not parse a `<template repeat.for>` inside a `<tr>` in a component template (the whole view stays raw), so each locale cell carries `repeat.for` and `if.bind` on the `<td>` itself.
- Hook bytes: 0 (panel only).
