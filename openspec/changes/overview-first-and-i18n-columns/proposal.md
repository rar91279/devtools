## Why

Two small panel-only leftovers, built together as round 68 item 1 (0 hook bytes):

- The user decided on 2026-12-19 (backlog "User decisions 2026-12-19") that a panel with no remembered tab opens on Overview, not Components. Overview is the first tab and says what the page runs; Components stays one click or Alt+] away.
- Round 67 left the i18n Keys and Missing tables without the column handles and the Columns menu every other panel table has (backlog "plugin tabs" row 5, design R2). The Keys table has one column per loaded locale, so its column list must come from the snapshot.

Feature ids: `open-on-overview` (user decision 2026-12-19), `i18n-columns` (plugin tabs row 5). Dependencies: `plugin-tabs` (archived 2026-12-19), `table-columns` and `list-columns` (archived).

## What Changes

- `readPref(PREF_PANEL_TAB, …)` falls back to `overview` instead of `components` when nothing or an unknown value is stored. A tab that is left out (no router, store, plugin panel, i18n or validation) still falls back to Components, as today.
- The i18n Missing table gets a header with `column-handle`s and a `column-menu` (`TableColumns('i18n-missing', 'key', [key, ns, locale, kind, count])`).
- The i18n Keys table gets the same, with a `TableColumns('i18n-keys', 'key', …)` built from Key, Namespace, one column per loaded locale (`snapshot.loaded`) and Untranslated in; it is built again when the loaded locale list changes. A hidden locale column leaves the header and every row.

Aurelia 1: the same (both are panel-only; the i18n tab already works on `aurelia-i18n`).

## Capabilities

### Modified Capabilities
- `devtools-panel`: the remembered-tab fallback is Overview.
- `table-columns`: the i18n Keys and Missing tables join the column requirements.

## Impact

- `src/panel/panel-app.ts` (one default), `src/panel/tabs/i18n-tab.ts|html|css`.
- Tests: `tests/panel-app*.spec.ts` (default tab), `tests/i18n-tab*.spec.ts` (columns); e2e `panel.spec.ts` "falls back to Components when the stored tab is invalid" becomes Overview, and e2e helpers that expect Components on a fresh panel seed the pref (design D2).
- Docs: `docs/user-guide.md` (starting tab, i18n columns), Antora `index.adoc`, `overview.adoc`, `i18n.adoc`.
- Hook bytes: 0. No new dependency, permission, manifest or pre-hook change.
