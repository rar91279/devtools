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

Item 3 (i18n and Validation):

- Verify first 1, the i18n and Validation part: the e2e specs found rows by `tr` and `.i18n-key` / `.validation-name`, never by `link-btn` or `h3`. Both classes stay, now on the row's first cell, so those selectors hold. Updated (written, not run): the match text ("1 match"), the answered lines, the Keys headers without Namespace in `table-columns-devtools.spec.ts`, the Errors rows' fourth (reveal) cell, and the Rules rows, which are read after opening the closed Rules section (`plugins.spec.ts`, `aurelia1-devtools.spec.ts`). New e2e steps: Home on the Keys listbox, and Select forms-page in Components from the Validation detail.
- Verify first 2: an error carries only `property`; the Fields row with the same `property` and `n >= 0` gives the element, so Errors rows get Reveal in Elements through that field (`errorRows` getter). An error on a property with no field element has no reveal.
- Verify first 3: `MOVES` was a module constant used by one method, so it moved unchanged into `src/panel/listbox.ts` (`listboxMove`, `focusSelected`); Plugins, i18n and Validation use it.
- D4: the tables stay tables for their column headers, handles and menu, with `role="presentation"` on the table, `role="listbox"` on `tbody` and `role="option"` rows; the link buttons in the rows are gone. With no selection the i18n tab stop is the first row, and the keys move from there. Both tables fill the width.
- D5: the detail header's reveal is the first use's Reveal in Elements, shown once the uses are read; each use keeps its own reveal. The column list is built again when the namespace count crosses 2, so the Columns menu has no Namespace item with one namespace.
- D6: the button reads "Select <component> in Components" with `data-icon="select"`, like the Timeline's and Router's Select in Components, and calls the shell's `selectComponent`.
- D7: Errors is always the first section (open, "No errors." when empty), then Fields, Objects (only with objects) and Rules (closed). The section counts are the error, field (`fieldCount`), object and rule counts.

Item 4 (smaller items):

- Memory: the Page memory row is built only when a counted snapshot is isolated; otherwise one line under the table (`.memory-not-isolated`) gives the reason. The later requirement "Memory notes only where they apply" said the text was the row's title, which contradicted "Page memory row", so the change gained a `memory-tab` delta that modifies it.
- Store: Dispatched from moved after Action payload, before Find in state, as in Messaging. "Caused by" moved with it so it still follows Dispatched from. "Action payload under Changes" gained a MODIFIED delta, because its order put the state before Dispatched from.
- Plugins: the `sections` getter blanks a title equal to `result.label`.
- Profiler: below 480 px, `.profiler-main .split` caps the stacked start row at `min(var(--split-start), calc(var(--row) * 3))`. The separator can still make the list smaller, but not taller than 3 rows.
- Guide: the Refresh paragraph names i18n and Validation, and the toolbar order no longer lists the count (user-guide and `index.adoc`).
