## Context

Code read on HEAD `3aed3495`; every review row was checked there.

- Timeline: `timeline-tab.ts:139` `ownFields` drops detail values equal to `row.title`; `timeline-tab.html:132` has no header; `timeline-tab.ts:194` appends ` (${count}×)` to any merged row.
- Overview: `overview-tab.ts:98` gives the errors item `tab: 'components'` and `overview-tab.html:50` calls `showTab(item.tab)`; the per-app count (`:34`) already calls `showErrors()`. `overview-tab.html:38` sends every plugin to `showTab('plugins')`.
- Router: `router-tab.ts:377` keeps `path` even when it equals `selectedLabel`.
- Announcer: `panel-app.ts:575` skips text containing " of "; `i18n-tab.ts:154` returns "N of M keys match"; the shared `matchesText` is in `src/panel/status.ts:14`.
- i18n: rows are `<tr click>` (`i18n-tab.html:53`); "Untranslated only" is a checkbox (`:35`); Namespace column always shown (`:47`); the detail repeats Key and Namespace (`:67`) and uses `<h3>` (`:71`); footer always adds "N untranslated in <locale>" (`i18n-tab.ts:145`).
- Validation: rows are `<tr click>` (`validation-tab.html:29`); the detail head has Validate and Reset only; sections are `<h3>` (`:50, 71, 81, 96`); the row has `componentId`.
- Memory: `memory-tab.ts:327` adds a "Page memory" row on every page, against the existing `memory-tab` requirement "Page memory row".
- Store: the origin section (`store-tab.html:250`) comes after "Find in state" (`:239`) and the state tree.
- Plugins: `plugin-content.html:9` shows every section title, also one equal to the panel label.
- Shared patterns: Plugins list (`plugins-tab.html:6-19`, `onListKeydown`), `.section` with `section-header` and a count slot (Services detail), `layer-chip`.

## Verify first

1. List every e2e and unit spec that finds i18n or Validation rows by `tr`, `link-btn` or `h3`, and every assertion on "(2×)" or "×)"; update them with the change (written, not run).
2. Check whether the Validation snapshot's errors carry enough to find the field element (same property as a Fields row with an element). If not, Errors rows get no reveal and Results say so.
3. Check that the Plugins list keyboard (`onListKeydown`) can be reused as a function or a small shared helper without copying; if it is a method on the Plugins tab, move it next to `status.ts` helpers only if both new lists use it unchanged.

## Decisions

**D1 Timeline header (item 2).** First line of the detail: the full `row.title` as a wrapping heading (`detail-title`), then a muted line "<time> · <type word>". `ownFields` keeps dropping values equal to the title. Merged rows: " (<n> times)". Warnings detail keeps "Printed <n> times".

**D2 Overview links (item 2).** Page status item for errors gets `errors: true`; the template calls `showErrors()` for it. Plugin names map `i18n` → `i18n`, `Validation` → `validation` when that tab is in `barTabs`, else `plugins`; title "Show <name> in the <Tab> tab". A getter builds `{ label, tab, title }` per plugin, so the template has no expression logic.

**D3 Router (item 2).** `path` is left out when it equals `selectedLabel`.

**D4 Listboxes (item 3).** i18n Keys and Validation controllers lists use the Plugins pattern: `role="listbox"`, rows `role="option"` with `aria-selected`, roving tabindex, arrows/Home/End, Enter selects; the table keeps its column headers (as Services does) and `width: 100%`. The i18n Missing table stays a plain table (no selection).

**D5 i18n wording (item 3).** Status: `matchesText(n)` while filtering; "N untranslated in <locale>" only above 0. Namespace column only when there are 2+ namespaces (a getter, like the picker). Detail header: the key, then its reveal action; facts drop Key and Namespace; answered line "<active> has its own text", "<active> falls back to <locale>" or "<active> shows the key". "Untranslated only" is a `layer-chip` with `aria-pressed`. Locale select title "Switch the app to this locale" (N1, same file, no extra cost).

**D6 Validation way back (item 3).** "Select <component> in Components" (`text-btn`, `data-icon="go-to"`) first in the detail head, through the shell's existing select-in-Components call; Errors rows get Reveal in Elements when Verify first 2 allows.

**D7 Sections (item 3).** i18n "Used on page" and Validation Fields, Objects, Rules, Errors use `.section` headers with a disclosure and count slot ("Errors 1"); open by default except Rules; Errors first when it has rows.

**D8 Smaller items (item 4).** Memory: build the "Page memory" row only when isolated (the spec's note stays). Store: move the origin block above "Find in state". Plugins: skip a section title equal to the panel label (a getter on `plugin-content`). Profiler: below 480 px container width the Activities list gets `max-height` of 3 rows (rows' height from an existing token, no raw px). Guide: the Refresh paragraph (`user-guide.md` near 168-176).

No hook bytes. No new component; no new `types.ts`.

## Results

Item 2 (Timeline, Overview, Router):

- Verify first 1, the "(2×)" part: the assertions were in `tests/timeline-tab.spec.ts`, `e2e/tests/timeline.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts` and `e2e/docs/screenshots.spec.ts`; all now expect "(2 times)" (e2e written, not run). No e2e reads the detail's first child or an `h3` in the Timeline.
- D1: the header is an `h3.timeline-detail-title` with `selected.title` (the list title, so merged and change rows read as in the list) and `p.timeline-detail-meta` "<time> · <tag>"; it sits above the action row.
- D2: the panel shell's `barTabs` decides "when shown"; `pluginLinks` is a getter keyed by plugin name. The page status item carries `errors: true` and the template calls `openPageItem(item)`.
- D3: with `path` left out when it equals the header, `users/:id` now shows finalPath, component and title only; the e2e "Params of the selected route" still finds `users/2` through finalPath.
- Verify first 2 and 3 belong to item 3.
