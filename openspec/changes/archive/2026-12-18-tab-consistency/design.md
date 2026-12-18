## Context

Inputs:
- `docs/team/tab-review-2026-12-18.md`: patterns C1-C11, findings 3.x and the questions Q1-Q7.
- `docs/team/backlog.md`: the sections "footer status bar and Overview logo" and "tab review", with the user decisions Q1 yes, Q2 yes, Q3 yes, Q4 fold (round 66) and Q6 no.

The Project Owner, the Architect and the UX expert checked the planned claims against HEAD `0cbcd1d4`. Every claim held:

- `panel-app.html:5`: `.panel-logo` is a separate `<img>` left of `<tab-bar>`.
- `components-tab.html:21`: the count reads "0 of 2" before the first step.
- `services-tab.html:46`: `.services-header` holds `headerSummary`, which reads "<container> · N services shown, M hidden by the filters".
- `memory-tab.html:52`: the `creationsTotals` sentence.
- `store-tab.html:235`: `.store-size` is shown for every state.
- `messaging-tab.html:42`: `messageCountText` sits in the toolbar.
- `router-tab.html:78`: the route search count.
- Resources and Timeline show no total.
- `chip-check` "✓" appears in `components-tab.html:39`, `services-tab.html:28`, `resources-tab.html:19`, `timeline-tab.html:61`, `profiler-waterfall.html:9` and `creation-flame.html:11`.
- The "Components only" checkbox is at `components-tab.html:27`.
- The Messaging "Include Aurelia's own messages" checkbox appears twice (Messages toolbar and Subscribers toolbar).
- `resources-tab.ts:224`: Esc only clears the field. There is no regex toggle and no announcement. Services is the model (`services-tab.ts:732-746`).
- The Profiler "Filter components" field is only in Ranked (`profiler-tab.html:175`).
- Profiler toolbar order: Record, Reload and profile, Load, Compare…, Save, Close profile, Clear. Its Clear shortcut is only in the title, and there is no Ctrl+Shift+E (only the Timeline has it, `timeline-tab.html:21`).
- Memory toolbar order: Take snapshot, Collect garbage, Clear, Check for leaks, Record creations. It has no shortcuts.
- `store-tab.html:45`: "Keep on reload", pref `au-devtools.store-keep-on-reload`.
- On reload, Messaging empties the log (`messaging-tab.ts:299-306`).
- The Store state pane has five buttons: Export, Copy as test, Import…, Show in Timeline, Jump to state.
- The Messaging detail uses `pane-toolbar messaging-detail-toolbar` and plain `<h3 class="messaging-section-title">` headings.
- The Timeline detail has three action rows and a Component section.
- `services-tab.ts:40`: the origin badge reads "fw".
- `getApps()` already returns `router` and `stores` per app (`install.ts:558`), so hiding Store and Router costs 0 hook bytes.
- The "More actions" menu exists only inside `inspector-view.html:36-60`.
- `au-compose` in the installed `aurelia` rc.2 exposes `composition` (from view), so the shell can reach the active tab's view model.

Hook: `build/hook.js` is about 249,138 bytes against the 249,800 limit. This change adds 0 hook bytes.

## Goals / Non-Goals

Goals:
- One status bar.
- The logo as the Overview tab.
- One pattern each for counts, chips, filter fields, empty states, detail facts, detail toolbars, recording toolbars, origin lines and wording.
- The Store and Router tabs hidden when the page cannot use them.
- Preserve log in Store and Messaging.

Non-Goals:
- The per-tab findings and the top-15 beyond these patterns (round 66).
- `di-single-row` (round 66).
- `plugin-tabs` and the Messaging move (round 67).
- Anything that needs hook bytes.

## Decisions

### D1 One status bar in the panel shell, fed by the active tab

The bar is one `<footer class="status-bar">` in `panel-app.html`, after `.panel-content`. It is not one bar per tab.

Why:
- In Chrome each panel has one status bar, and here the tabs share one panel.
- One element is one template, one CSS rule and one container query. A footer per tab would mean 11 templates, and the bar would sit under split panes that each lay out differently.
- The bar keeps its place while the user switches tabs.

Mechanism:
- `<au-compose … composition.bind="compositions[tab.id]">` stores each mounted tab's composition.
- `get statusSource()` returns `this.compositions[this.activeTab]?.controller.viewModel`.
- A tab takes part by exposing `get statusItems(): string[]`. It may also expose `statusMatch?: string` (shown first, with id `status-match`) and `statusRefresh?: () => Promise<void>` (only the Overview does).
- Fallback, if the composition binding does not update in a test: each tab's `activate(shell)` sets `shell.statusSources['<id>'] = this` (one line per tab).

Rejected: a footer inside each tab. It costs 11 layouts and puts the bar under only one split pane.

### D2 A tab without stats has no bar

Not rendered:
- the Plugins tab (no stats);
- Settings open;
- no tab bar (not detected).

Rendered:
- A tab with stats always renders its bar, even at zero ("0 events"), so the panel does not jump while a list fills.
- File-only Profiler shows the profile's totals.

### D3 Look

The bar follows the Chrome Network summary bar:
- Height: one row of the `--space` scale.
- A top border in `--divider`.
- Text in `--text-muted` at the toolbar font size.
- Items separated by a 1 px `--divider` line (not a "|" glyph).
- No icons. Only Overview places a Refresh button, at the right end, as the shared `refresh-button`.
- An item that does not fit ellipsizes, and its full text is in its title.

The status bar uses spacing tokens only, so `tests/spacing.spec.ts` stays green.

### D4 Screen readers: not a live region

The bar is a `contentinfo` landmark (`<footer aria-label="Status">`). It is not `aria-live`, because the Timeline would announce every new row.

Match counts reach screen readers two ways:
1. Each search or filter input gets `aria-describedby="status-match"`, so the count is read when the field gets focus.
2. The tab announces through `IAnnouncer.announceThrottled`: "N matches" when a filter settles (the Services model), and "Match k of N: <name>" on each step (as Components does today; the Router gains it).

### D5 Narrow dock

`.panel-content` and the bar share the panel container (`container-type: inline-size` on the panel root).

Below 360 px (container query, never a media query):
- only the first item shows (the match count while filtering, otherwise the main total);
- the rest stay in the bar's title;
- Refresh stays.

### D6 What each tab shows (C2)

The match item is first while a filter has text.

| Tab | Totals (always) | Match item | Removed from the tab |
|---|---|---|---|
| Overview | "N apps" (+ "N in iframes" when any; "N in other frames" while an iframe is selected) | none | toolbar row (Refresh moves to the bar) |
| Components | `componentCountText` ("N components") | "N matches", then "k of N" after a step | `.tree-count` spans |
| Services | "N services" of the selected container; "M hidden" while Framework is off and some are hidden | "N matches" | `.services-header` row |
| Resources | "N resources" | "N matches" | none |
| Timeline | "N events" kept, "N shown" while chips or the filter hide rows | "N matches" | none |
| Profiler | "N activities"; while recording, the live text stays in the toolbar | "N matches" (component filter) | none |
| Memory | "N snapshots"; the creations totals while creations are shown | none | `.memory-creations-totals` |
| Router | "N routes" (Routes) or "N navigations" (History) | "N matches", then "k of N" | `#route-search-count` |
| Store | "N actions"; "State <size>" from 100 KB, with "Largest: …" in the title | "N matches" (action filter); Find in state keeps its own note | `.store-size` line |
| Messaging | "N messages" (Messages) or "N channels" (Subscribers) | "N matches" | `.messaging-message-count` |
| Plugins | no bar | none | none |

The 100 KB threshold for the store size: below it, Save, Export and time travel are instant and the number says nothing. Above it, the size explains slow rows.

### D7 The logo is the Overview tab

`TabDefinition` gains `icon?: string`. `tab-bar.html` renders `<img class="tab-icon" src.bind="tab.icon" alt="" width="16" height="16">` and wraps the label in `<span class="sr-only">` when `icon` is set.

What stays the same:
- `textContent` still contains "Overview", so `getByRole('tab', { name: 'Overview' })` and the text-based tests keep working.
- The title stays "Overview: …".
- The "More tabs" menu shows the plain label.

The separate `.panel-logo` stays only where there is no Overview tab in the bar (not detected, Settings open, file-only Profiler). There it is decorative (`alt=""`), so the header keeps its brand.

Selected state: the usual tab underline. The image is 16 px with `srcset` 48 px, as today.

### D8 Store and Router tabs (C9, Q1)

`refreshPluginPanels` becomes `refreshOptionalTabs`. It reads `getApps()` with `getPlugins()` and sets `hasStore` and `hasRouter` to true when any app of the inspected frame has a router or a store. It runs where the plugin read runs today (detection, reload, stale list), and also when `selectedFrame` changes.

`barTabs` hides Store and Router on the same rule as Plugins: a tab is kept while its flag is unknown and the tab is active.

When a flag turns false while its tab is active:
- the panel selects Components;
- the panel announces "Store tab closed: no store on this page" or "Router tab closed: no router on this page" (the existing Plugins wording, generalised).

A link into a hidden tab cannot happen: every link to Store or Router exists only when the page has one. The verify-first list checks this.

### D9 Chips (C3)

There is one `.layer-chip` rule set. It moves from `timeline-tab.css` to `src/panel/panel-app.css`, which loads for the whole panel, and the layer colour lines stay in the Timeline. The rules:
- `aria-pressed`, with a fill when pressed;
- no "✓" span;
- `.chip-empty` (dimmed text, `--text-faint`) when the chip shows a count and the count is 0;
- a toolbar with fewer than 2 chips is not rendered.

A chip with a 0 count stays clickable, so the user can turn a layer on before rows come.

Changes per tab:
- Components "Components only": a chip with `aria-pressed`, the same title and the same `au-devtools.tree.hide` behaviour.
- Messaging: one "Aurelia's own" chip at the right end of the sub-tab strip, with the full sentence "Include Aurelia's own messages" as its accessible name and title.
- Services: only the Framework chip (Q2).
- Memory: the creation-flame kind chips.
- Profiler: the legend.
- Timeline: the layers.

### D10 One filter field (C4)

The standard is Services:
- `filter-field` with the `.*` regex toggle (`ui-theme` "Filter regular expression toggle");
- a 150 ms debounce;
- `announceThrottled("N matches")` once the filter settles;
- Esc on text clears it, and Esc on an empty field moves focus to the list's tab stop;
- Ctrl/Cmd+F focuses the field.

Resources gains the missing parts.

The Profiler field moves into the main toolbar after Clear and applies to both views:
- Ranked narrows as today.
- Waterfall keeps rows whose name matches, plus their ancestors. This reuses the rule that already lifts children of a hidden row type under the nearest shown ancestor.

No new shared component: the remaining Esc and announcement code per tab is about 10 lines and differs in what "the list" is.

### D11 Empty states (C1)

- Resources: when the filter matches only hidden framework resources: `No app resources match "<text>". Aurelia has <n>.` with the button "Show framework resources". The old "Press Framework…" sentence becomes the same button.
- Plugins: a result without content: "<label> has nothing to show yet." with Refresh (re-pull), instead of "Nothing to show."
- Overview: "No Aurelia app has started yet. Apps appear here when they start." Refresh is in the bar.

### D12 Services App chip (Q2)

`DEFAULT_FILTERS` becomes `{ app: true, framework: false }` as today, but `parseFilters` always returns `app: true`. The pref key and its shape stay. A saved `{ app: false, … }` then shows app services, and nothing is rewritten until the user presses Framework. The "All categories are filtered out" state goes, because it can no longer happen.

### D13 Detail facts (C5)

There is one `.facts` `dl` style in `panel-app.css`, built from `.resources-facts`. Resources and Overview move to it.

Rules: values as plain text, no quotes, and a row whose value would be "none", empty or "0" is not rendered. A section without rows is not rendered.

Where it applies:
- Services Registration: the same facts as today, minus empty ones. Round 66 drops lifetime and container (finding 6).
- Timeline Event: the same keys, minus empty ones. Round 66 drops the repeats (finding 5).
- Router Route: the same keys. Params, Query and Data are hidden when empty (finding 8 first half).
- Resources: the Aliases row only with aliases.
- Plugins table cells: strings unquoted, and `""` as a blank cell.

Live values (Store state, Services State, Payload) stay `property-list`.

### D14 Detail toolbars and More actions (C6)

New shared element `more-menu`:
- in `src/sidebar/components/more-menu.ts|html`, registered in `src/panel/main.ts`;
- the "…" icon button with `aria-haspopup="menu"` and a `role=menu` of `au-slot` items;
- keyboard and focus-out handling copied from `inspector-view.ts`;
- its CSS stays in `src/sidebar/styles/` (shared components never pair their own CSS).

The Inspector keeps its own menu this round, so its tests do not move.

Order everywhere: name and summary, in-panel actions, then open-actions (Sources, Editor) at the right end, then More actions.
- Messaging: one `pane-toolbar` row, and Payload, Published from and Received by become `.section` blocks like the Inspector's.
- Timeline: one row (Show subscribers, Show in Router, Show in Profiler, Select in Components), then More actions (Exclude this event, Exclude <component>). The Component section goes.
- Store state pane: Jump to state, Show in Timeline, then More actions (Export, Import…, Copy as test).
- Leak check row: Log to console, then Open in Sources.

### D15 Recording toolbars (C7)

The order is Record, Reload and…, Clear | filter | Save, Load, Compare. Close profile stays last while a file is open.

| Tab | Record | Reload and… | Clear |
|---|---|---|---|
| Timeline | Ctrl+E | Ctrl+Shift+E | Ctrl+L |
| Profiler | Ctrl+E | Ctrl+Shift+E (new) | Ctrl+L (now with `aria-keyshortcuts`) |
| Memory | Record creations, Ctrl+E (new) | none (no reload variant) | Ctrl+L (new), and it clears the creations as well as the snapshots |

The Memory order is Record creations, Clear | Take snapshot, Collect garbage, Check for leaks. `src/shared/shortcuts.ts` lists the new keys. The shortcuts are inactive while their tab is hidden, as today.

### D16 Origin line (C8)

Store "Dispatched from" and Messaging "Published from" without a stack:
- The section header stays collapsed and reads "Origin not recorded", with an inline "Record origins" button while the setting is off.
- "No stack trace: recorded before the setting was on" applies while the setting is on.
- "Dispatched from the Store tab." and "Published from the Messaging tab." stay for the tabs' own actions.
- One shared helper in `src/panel/tabs/origin-note.ts` (it exists) builds the text for both.

### D17 Preserve log (Q3)

- Store: the label changes only. The checkbox stays a checkbox, as in Chrome, and the pref key `au-devtools.store-keep-on-reload` stays, so users keep their choice.
- Messaging: a "Preserve log" checkbox after Clear (pref `au-devtools.messaging.preserve-log`, off by default). When it is on, `onPageNavigated` moves `messages` into `earlier` pages under a divider row "Page reloaded at HH:MM:SS", as the Store does.
- Row keys become `<page>-<seq>`, because seq restarts on the new page.
- Payload actions on earlier rows answer with the existing "This message is no longer kept in the page".
- The cap (`MESSAGE_CAP`) covers earlier and current rows together.

### D18 Wording (C10)

- "Open in Sources" and "Open template in Sources" everywhere: `nav-action.ts` labels, the Inspector menu, the Messaging, Leak check and Router texts, and the announcements "Could not open … in Sources".
- Tree badges: "15 updates" and "3 errors" (not "×15" and "!3"), with the same title. At 320 px the badge may ellipsize. Check this in the narrow screenshot.
- Services origin badge: "Aurelia". App rows stay blank.
- Elements pane search tags: no "el"; "attribute" for "attr".
- No value: the Timeline Component cell is blank, not "-", and the Memory Change column shows "–" for equal values, not "same".
- Palette toggles: "Turn on Hover highlight", "Turn off Hover highlight", "Turn on Track updates" and "Turn off Track updates".

Specs quote "Open in sources" in about 61 requirements. The delta adds the wording rule once (`devtools-panel` "Wording rules"). At archive, a mechanical replace in `openspec/specs/` brings the quoted strings in line (task 4.3), instead of copying 61 requirements into this delta.

## Verify first (each item, before its first test)

Record what you found in this file under "Verified", with file:line.

Item 1:
1. `composition.bind="compositions[tab.id]"` on `au-compose` inside `repeat.for` updates `compositions` (unit test with `createFixture`). Otherwise use the D1 fallback.
2. Every count the D6 table removes: its tests (`tests/components-tab*.spec.ts` "0 of", `tests/services-tab.spec.ts` `headerSummary`, `tests/memory-tab.spec.ts` totals, `tests/store-tab.spec.ts` size, `tests/messaging-tab.spec.ts` count). In e2e: `panel-components*.spec.ts` and `aurelia1-devtools.spec.ts` `.tree-count`; `services*.spec.ts`, `resources-devtools.spec.ts` and `services-first-visit-devtools.spec.ts` `.services-header`; `memory-creations-devtools.spec.ts`; `store-devtools.spec.ts` `.store-size`.
3. Overview: which tests read the toolbar Refresh and the "This page" quiet texts (`tests/overview-tab.spec.ts`, `overview-devtools.spec.ts`).
4. `tests/panel-app.spec.ts` and `tests/tab-bar.spec.ts` uses of `.panel-logo` and of tab text. The overflow width with an icon tab at 554 px (the More-tabs e2e lists).

Item 2:
1. `getApps()` on the selected frame: `router` and `stores` match what the Router and Store tabs show on both fixtures, and on `?noRouter` and `?twoApps` (where the second app has neither, and the tabs must stay because the first app has them).
2. Every link that opens Store or Router: Overview, Timeline "Show in Router", Inspector "Show the component's route", palette "Go to". Each exists only when the page has the feature.
3. `e2e/tests/router*.spec.ts` with `?noRouter` (it expects "No router registered"): rewrite it to expect no Router tab.
4. Each chip and filter listed in D9 and D10: their unit and e2e selectors for "✓", `chip-check`, `getByRole('checkbox', { name: 'Components only' })` and "Include Aurelia's own messages".
5. Services tests that press App or expect "All categories are filtered out".

Item 3:
1. Every requirement and test that quotes a changed string: "Open in sources", "×N", "Keep on reload", "same", "fw", "Dispatched from", "Published from".
2. Tests that expect the Timeline Component section, the Store Export, Import and Copy as test buttons as toolbar buttons, the Messaging `h3` titles, and the Router "No params", "No query params" and "No data".
3. Messaging rows keyed by `seq` (`domId`, `selectedSeq`, `messageTabStop`) before keying them by page.

## Verified

Item 1 (developer, round 65):
1. `composition.bind="compositions[tab.id]"` on `au-compose` inside `repeat.for` fills the map (`tests/panel-app.spec.ts` "PanelApp status bar and logo tab (rendered)"), so the D1 fallback is not needed. `aurelia` exports no `ICompositionController` type, so `panel-app.ts` types the entry as `{ controller: { viewModel } }`. `statusSource` and `statusEntries` are `@computed` with expression deps (`compositions[activeTab].controller.viewModel`, `statusSource.statusItems`), so the shell never walks a tab's lists through the observation proxy.
2. Removed counts and their tests: `components-tab.html:21,40` (`searchCountMain/Rest/Title`, tests in `tests/components-tab.spec.ts`), `services-tab.html:46` (`headerSummary`, `tests/services-tab.spec.ts` three cases, two rendered cases that used `.services-header` as anchor now use `.services-list-pane` first child), `memory-tab.html:52` (`tests/memory-tab.spec.ts`), `store-tab.html:235` (`sizeText`, now `stateSize: { bytes, text }` from `store-format.ts` `stateSize`), `messaging-tab.html:42` (`messageCountText`), `router-tab.html:78` (`searchCount*`). E2E: `panel-components*.spec.ts`, `aurelia1-devtools.spec.ts:147`, `services.spec.ts:277,307`, `services-edit-devtools.spec.ts:91`, `services-first-visit-devtools.spec.ts:44,76` (now reads the selected container row's label), `resources-devtools.spec.ts:145`, `memory-creations-devtools.spec.ts:9`, `store-devtools.spec.ts:174`, `router-tab.spec.ts:264,289,442`. Dead CSS removed: `.tree-count` (base.css), `.count-rest` (component-tree.css, router-tab.css), `.services-header`, `.messaging-message-count`.
3. Overview: `tests/overview-tab.spec.ts` (`pageStatus` and the rendered page list) and `overview-devtools.spec.ts:42,54` read the old "This page" lines; no test pressed the toolbar Refresh.
4. `tests/panel-app.spec.ts:740` read `.panel-bar img.panel-logo`; tab text tests use `textContent`, which still holds "Overview". With the logo tab the 554 px bar fits seven tabs (Overview to Memory) and the More tabs menu holds Router, Store, Messaging (`e2e/tests/panel.spec.ts:162`).

Item 2 (developer, round 65):
1. `getApps()` (`src/hook/install.ts:558`) reads `router` with the Router tab's `router.findRouter` and `stores` with the Store tab's `appStores` (`src/hook/store.ts:122`), on the selected frame, so the flags match the tabs. `?noRouter` keeps Store (`e2e/tests/router-tab.spec.ts` test 5). Router and Store stay listed while unknown (only Plugins hides while unknown), so a normal page never sees them appear late; a failed `getApps()` keeps the last flags.
2. Links: Overview `showTab('router'|'store')` only for `card.router` / `card.stores` (`overview-tab.html:19,25,30`); Timeline Show in Router only on navigation rows; Inspector "Show the component's route" only for routed components; the palette lists `barTabs`. Gap left: an Overview card of an app in another frame can link to a tab the selected frame leaves out.
3. `router-tab.spec.ts` test 5 now expects no Router tab; the unsupported state moved to 5b on the plain fixture.
4. Chips: `.chip-check` in components, creation-flame, profiler-waterfall, resources, services, timeline templates; unit strings in `tests/timeline-tab.spec.ts`, `profiler-tab.spec.ts`, `creation-flame.spec.ts`, `services-tab.spec.ts`, `messaging-tab.spec.ts`; e2e in `timeline.spec.ts`, `services.spec.ts`, `messaging-panel.spec.ts`, `tree-settings-devtools.spec.ts`, `aurelia1-devtools.spec.ts` (also its single-type Profiler legend).
5. Services: App chip and "All categories" in `tests/services-tab.spec.ts` (four cases) and `e2e/tests/services.spec.ts:227,255,314`.
Choice: the "N matches" announcement is made once by the panel shell (`PanelApp.onFilterInput`, 300 ms after the last input in a field described by `status-match`), not per tab; Services lost its own call. Step positions ("k of N") are left to the tabs.

Item 3 (developer, round 65):
1. Changed strings: "Open in sources" in about 70 files (src, docs, tests, e2e); `tests/open-in-sources-wording.spec.ts` guarded the old lowercase rule and now guards "in Sources". "×N" and "!N" in `components-tab.ts:89,111` and `tests/components-tab-*.spec.ts`, `tests/tree-view.spec.ts`, `e2e/tests/update-highlighting.spec.ts:206`. "Keep on reload" in `store-tab.html:45`, `tests/store-tab.spec.ts`, `e2e/tests/store-keep-devtools.spec.ts`, `e2e/docs/screenshots.spec.ts:647`. "same" in `memory-tab.ts:97` and three `tests/memory-tab.spec.ts` rows. "fw" in `services-tab.ts:41` and `tests/services-tab.spec.ts:151`. The origin texts in `tests/store-tab.spec.ts` and `tests/messaging-tab.spec.ts` "Dispatched from" / "Published from" blocks and `e2e/tests/store-devtools.spec.ts:102`.
2. Timeline Component section: `tests/timeline-tab.spec.ts` detail tests and `e2e/tests/timeline.spec.ts:178`, `aurelia1-devtools.spec.ts:579`; Store Export, Import… and Copy as test: `tests/store-tab.spec.ts` "Dropped state", `e2e/tests/store.spec.ts`, `store-devtools.spec.ts:153`, `store-copy-test-devtools.spec.ts:21` (Store property rows have their own "More actions for <key>" buttons, so e2e names the menu with `exact: true`); Messaging `h3` titles: `tests/messaging-tab.spec.ts` Published from and `e2e/tests/messaging-panel.spec.ts:196`; "No params": `e2e/tests/aurelia1-devtools.spec.ts:794`.
3. Messaging rows were keyed by `seq` in `messageRows`, `selectedSeq`, `messageTabStop`, `keepMessagePlace`, `focusMessage` and the template; all now use `key` (`<page>-<seq>`) and `selectedMessageKey`. Payload actions on an earlier row answer locally, because the hook's seq now names a message of the new page.
Choices: the shared `facts()` helper (`src/panel/facts.ts`) drops undefined, null, "", "none" and 0. The Elements pane search shows "attribute" as a tag after the name (the fixed-width `.result-kind` column is shared with the Evaluate completions), and nothing for elements. Memory Clear clears creations only when a finished recording is shown. The origin header for "turned on here" reads "Origin not recorded · Dispatch again to record it". The Messaging subscriber detail moved its actions into the toolbar row too.

## Risks / Trade-offs

- Many e2e selectors move (counts, chips, buttons into menus). The verify-first lists bound them, and QA runs the full suite once.
- Hidden Store and Router tabs: a developer may look for a tab that is not there. The user accepted this (Q1). The Overview still says "No router, no store".
- "15 updates" is wider than "×15" in the tree. Check it at 320 px in the narrow shot.
- An empty bar would move the layout when the Plugins tab opens. Accepted, because Chrome panels differ too.

## Migration Plan

- The Services filter pref is read with `app` forced to true (D12).
- The Store pref key is kept.
- The Messaging pref is new and off by default.
- No data migration.
