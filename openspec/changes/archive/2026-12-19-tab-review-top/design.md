## Context

Checked against HEAD `808a06be` during round 66 planning:

- `overview-tab.html:35`: the errors button calls `showTab('components')` only. `overview-tab.html:10` always shows `card.version`; `:12` "Show root"; `:38` Plugins is plain text.
- `components-tab.html:5-10`: "Clear counts" is the first toolbar control, always rendered, `aria-disabled` while tracking is off. Expand all and Collapse all are two buttons (`component-tree-ui` "Expand all and Collapse all").
- `inspector-view.html:29`: "In the Console: $auN" header line on every surface.
- `components-tab.ts:1018`: the no-match text is `No components match "<filter>".` without the syntax; `unknownFilterText` (`:1013`) already lists it.
- `tree-view.html:22`: `padding-left: ${row.level * 14 - 8}px`, shared by every tree.
- `component-extras.ts:111`: `if (!desc.set) return { name, hasGetter: true, hasSetter: false }`: a getter-only accessor never sends a value and never `pending`, so `inspector-view.html:387` shows the bare name.
- `inspector-view.html:450-451` and `inspector-view.ts:342`: "Reacts here" with "none", and "reacts: none" on hops.
- `inspector-view.html:330`: the Internals subtitle; `:313`: plugin sections show "plugin" in the count slot.
- `inspector-view.html:381`: `watched-short` reads "N watch".
- `sources-app.html:16`: the full read-only sentence as text.
- `store-tab.html`: Changes, then the state `property-list`, then Action payload (`payloadOpen = false`, `store-tab.ts:160`), then Dispatched from. `store-tab.ts:385`: "N changes"; `store-tab.html:131`: the "current" label on the current row whenever there is one.

Hook: `build/hook.js` about 249,144 of 249,800 bytes (about 650 left). Only D5 touches the hook.

## Decisions

### D1 Overview (1, 3.2, 3.4, 3.5)

- The errors link calls a shell method that opens Components with the search text `has:errors` (verify first 1 for the entry point; the search box shows the text, so the user sees why the tree is filtered and can clear it).
- `card.version` renders only when the cards' versions differ or the card's app is in an iframe (verify first 2: the iframe flag in `getApps()`).
- "Show root" goes; the Components fact's counts text becomes the button (same style and title "Select this app's root component in Components").
- Plugins: each name a `text-btn` `data-icon="go-to"` that opens the Plugins tab (title "Show <name> in the Plugins tab"). When `plugin-tabs` (round 67) gives i18n and Validation their own tabs, those links follow then; not now.

### D2 Components toolbar (4)

- "Clear counts" renders only while tracking is on (`if.bind`), after the expand toggle. With tracking off, the Settings hint of "Track updates" and the tree's own empty states are enough; the button no longer explains a setting from a disabled state.
- One toggle button: "Expand all" while any row with children is collapsed, otherwise "Collapse all"; same titles, announcements and Collapse-all selection rule. `aria-pressed` is not used (the label changes; a pressed state would say the opposite).

### D3 Components rest (3.9, 3.10, 3.13)

- The panel inspector drops the header Console line (`consoleRef` gated by a surface flag the inspector already has; verify first 3). The Elements and Sources panes keep it: they have no tree row that shows the slot.
- No-match text: `No components match "<filter>". Try is:starred, is:activating, is:cached, has:errors, is:updated or -word.` with Clear search as today.
- `tree-view.html`: `row.level * 12 - 8`. It applies to every tree (Components, Resources, Services containers, Router, Messaging); all of them gain the same density.

### D4 Inspector (3.14-3.23)

- 3.14: a "Reacts here" group with no entries is not rendered; a hop's `reacts` note is left out when the list is empty.
- 3.15: the Repeat context (the repeat controller detail, verify first 4 for the exact block) shows the item value, `$index` and `$length` first, then one muted row with the flags that are true (`$first`, `$last`, `$even`/`$odd`, `$middle`).
- 3.16: a hop's mode label is left out when it equals the row's own mode; its title keeps the mode text.
- 3.17: verify first 5. Only if the cached-view owner is wrong, fix the owner read; otherwise record "correct" and build nothing.
- 3.19: the Internals header keeps "Internals"; the subtitle sentence moves to the header's `title`.
- 3.20: plugin sections leave the count slot empty; Slots shows "1 of 2 filled" (title "1 of 2 slots have projected content").
- 3.21: "N watched" at every width; below 240 px the header text ellipsizes instead of switching to "N watch".
- 3.22: a bindable bound in its default mode (`toView` for most bindables; the bindable's declared mode when it has one) hides the mode label; the title keeps "toView: parent → component".
- 3.23: Sources pane note "Read only" with the title "Read only. Edit values in the Aurelia panel or the Elements pane.".

### D5 Getter-only Computed values (14)

`extractComputedProperties` applies the eager rule to every accessor: `eager ? readAccessor(…) : { name, hasGetter: true, hasSetter: !!desc.set, pending: true }`. A getter-only eager row has `value` and `type` but no `row`; `inspector-view.html` renders `computed.value` with the type class when `value` is present and there is no `row`. A non-eager getter-only row shows the "(…)" Read button, which already calls `readComputedProperty` (it works for getter-only accessors). Measure the hook bytes before and after; budget +60 bytes.

### D6 Store (3, 3.60)

- Order in the state pane: Changes, Action payload (open by default, remembered per session like Changes), the state, Dispatched from.
- The Changes column shows the bare count; the title keeps "N state paths changed"; the accessible name keeps "N changes".
- The "current" label shows only when the current row is not the newest row (after a jump); `aria-current` and the accessible name "current state" stay on the current row at all times.

## Verify first (before the first test of each decision)

1. D1: how another tab opens Components with a search (`shell.showTab`, `selectComponent`, the palette's "Find component"), and whether the Components tab applies `has:errors` when the tab is created by the switch.
2. D1: what `getApps()` and the Overview card know about iframes and versions on the two-app fixture and the iframe fixture.
3. D3: which flag tells the inspector it is in the panel (`readonly` is the Sources pane; find the panel flag), and every test that reads "In the Console" in the panel.
4. D4 3.15: where `$index`, `$length` and the flags are shown today (the repeat controller detail at `inspector-view.html:600-612` or the Scope chain frame), on Aurelia 1 and 2.
5. D4 3.17: select the cached `toggled-panel` child (`team-chip` in `docs/antora/modules/ROOT/images/cached-component.png`) on the v2 fixture with the panel hidden, and compare its Container hierarchy owner with its tree parent.
6. D5: `build/hook.js` bytes on HEAD; which fixture components have getter-only computeds Aurelia runs (v2 observed accessor, v1 `@computedFrom`).
7. `grep -rn "Show root\|clear-counts\|Expand all\|Collapse all\|In the Console\|reacts: none\|watched-short\|Read only. Edit\|store-changes\|store-marker" tests e2e` for every selector this change moves.

## Verified

1. No tab opened Components with a search: `selectComponent` clears the search, the palette selects a row. New shell entry point `searchComponents(text)` shows Components and calls `ComponentsTab.setSearch`, or keeps the text in `pendingSearch` until the lazily mounted tab activates. `setSearch` applies the filter at once (no typing debounce).
2. `getApps()` knows the version per app but nothing about iframes; the Overview reads the selected frame only, so "in an iframe" is `shell.selectedFrame !== null`. `appCards(…, inFrame)` shows the version when the apps differ or `inFrame`.
3. The inspector already has `surface` ('panel' | 'elements' | 'sources'); the Console line is a `consoleLine` getter that is null on the panel. Tests reading the line: `inspector-view.spec` (now on the elements surface), e2e `console-references-devtools`, `panel-components` (two places, now expect no line), `aurelia1-devtools` (Elements pane, unchanged).
4. The Repeat context section renders `component.overrideContext` (hook `scope-chain.valuesOf`): the item from the binding context, then `$index`, `$length` (Aurelia 2 only) and the flags in object order; Aurelia 1 sets `$first`…`$odd` as own fields, Aurelia 2 reads them as getters. The order and the flag line are built panel-side (`contextRows`, `contextFlags`), no hook bytes.
5. 3.17: wrong, fixed. Aurelia 2 `Controller.unbind()` sets `parent = null`, so a cached component's `containerOwners` walk stopped at itself and gave the root container its own id (the Root link selected the component itself), and `getContainerOwnerName` named an unowned container after the first element it registers locally (`team-chip` on the app container). The root owner is now set only when the top controller's container is a child of the root, and the local-element fallback is gone. Not run against the fixture (no e2e by the testing rule); unit test in `hook-di.spec`.
6. `build/hook.js` on HEAD: 249,144 bytes. After D5 and the 3.17 fix: 248,904 (-240): D5 removes the getter-only early return, 3.17 removes `getContainerOwnerName`.
7. Selectors moved: "Show root" (`overview-devtools`), `clear-counts` (`aurelia1-devtools`, `update-highlighting`), Expand all / Collapse all (`tree-settings-devtools`), "In the Console" (see 3), `watched-short` (`property-watch`), "Read only. Edit" (`sources-pane-devtools`), `store-changes` and `store-marker` (`store.spec`). No e2e measures the tree indent.

Departure: 3.22 hides the label for `toView` only. The hook does not report a bindable's declared mode, and spending hook bytes on it was not worth it; a bindable declared with another default keeps its label (code comment `shortcut:`).

## Risks / Trade-offs

- [3.13 changes every tree's indent] → one value in one template; the trees share `tree-view`, which is the point; e2e that measure indent (`inspector-layout-devtools`, tree indent checks) are updated from verify first 7.
- [The panel loses the Console line] → the tree row shows "$auN" for the selected row (console-references "Console line"); the Elements pane keeps the line.
- [Clear counts hidden while tracking is off] → nothing to clear then; the Settings toggle is one click away and the palette has "Turn on Track updates".
- [D5 runs more getters on section load] → only getters Aurelia already runs (the same rule as setter rows); no app code that Aurelia would not run.
