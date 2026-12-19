# Tab review 2026-12-18 (UX and DevEx, read-only)

Numbers C1-C11, 1-15, 3.1-3.81, K1-K11 and Q1-Q6 are referenced from docs/team/backlog.md ("User request 2026-12-18: tab review").

UX + DevEx REVIEW OF ALL PANEL TABS (read only; no files changed)

Spot-check: I checked the high-priority findings against the code. All of them hold:
- The Overview errors link only calls showTab (panel-app.ts:298). It does not filter.
- "Clear counts" is the first control in the Components toolbar (components-tab.html:5-10).
- The Dependencies section is open by default (inspector-view.ts:140).
- A getter-only computed shows no value (inspector-view.html:387).
- Services builds its Registration rows through property-list, and they include lifetime and container (services-tab.ts:476-481). .services-spread uses --warn (services-tab.css:164).
- The Resources empty state has no framework button (resources-tab.ts:174-177).
- Timeline eventProperties always adds Type, name and time (timeline-tab.ts:426-440).
- Profiler wf-row has no duration text (profiler-waterfall.html:37).
- Store starts with originOpen = true and payloadOpen = false. The payload section comes after the state.
- The Messaging checkbox appears twice (messaging-tab.html:39, 107).
- Plugins cells go through formatValue, which quotes strings (plugin-content.ts:58).
- Router pushes one history row per channel (router-tab.ts:784-793).

Dropped or downgraded:
- Inspector "toggled-panel owner" stays marked as unverified.
- Timeline "Navigating to row removal" is downgraded to a question (Q4). The Timeline is a raw log, so merging rows there is a design choice. Merging Router history is safe.

[SB] = fits the already-decided footer status bar.

=== 1. CROSS-TAB CONSISTENCY (pick one pattern, change the rest) ===

C1. Empty states.
Standard: say why it is empty, plus a button that fixes it. Copy the Services example: "Found in X" links, "Clear filter", "Show framework services".
Must change:
- Resources: the framework-hidden match and the "Press Framework…" text need a button.
- Plugins: "Nothing to show."
- Overview: "No Aurelia app on this page".

C2. Totals and match counts. [SB]
Standard: all totals and "N of M" go into the footer. Before the first step it says "N matches", then "1 of N".
Must change:
- Components: the toolbar count, and "0 of 2".
- Services: the .services-header row.
- Memory: the creations totals sentence.
- Store: the state size line, above a threshold only.
- Resources and Timeline counts.

C3. Filter chips.
Standard: a layer-chip with aria-pressed and fill, and no ✓ glyph. Dim a chip whose count is 0. Hide a legend that has fewer than 2 chips.
Must change:
- Components: "Components only" is a checkbox.
- Timeline: chips use ✓.
- Profiler: the legend uses ✓ and shows even with a single chip.
- Services: App and Framework become one Framework chip, as in Resources.
- Messaging: "Include Aurelia's own" is a checkbox, rendered twice.

C4. Filter field.
Standard: the same field everywhere, with the regex toggle, an "N match" announcement, and Esc on an empty field moving focus to the list.
Must change:
- Resources: no regex, no announcement, no Esc.
- Profiler: the filter exists only in Ranked. Move it to the main toolbar.

C5. Detail facts.
Standard: fixed metadata is a plain dl facts list, like the Resources detail. property-list is only for live values. A row that would say "none" is hidden.
Must change:
- Services: Registration.
- Timeline: the Event section.
- Router: the Route, Params, Query and Data sections.
- Plugins: quoted table cells.
- Resources: the Aliases "none" row.

C6. Detail toolbar.
Standard: one row with the name and summary, then the in-panel actions, then open-actions (Sources, Editor) at the right end. Rare actions go into a "More actions" menu. One collapsible .section per block. The model is the Inspector header.
Must change:
- Messaging: has two toolbar rows and plain h3 sections.
- Timeline: has 3 action rows, plus a Component section that holds only one link.
- Store: five buttons, with Jump to state last.
- Leak check: Sources comes before "Log to console".

C7. Recording toolbars.
Standard order: Record, Reload and…, Clear | filter | Save, Load, Compare. Same shortcuts: Ctrl+E, Ctrl+Shift+E, Ctrl+L.
Must change:
- Profiler: Clear position, and no Ctrl+Shift+E.
- Memory: Record creations is last, there are no Ctrl+E or Ctrl+L, and Clear does not clear the creations.

C8. "Where did this come from" sections (Store "Dispatched from", Messaging "Published from").
Standard: when there is no stack, show one line, "Origin not recorded · Record origins", and keep the section closed. Fix it once for both tabs.

C9. Optional-feature tabs.
Standard: apply the Plugins rule (hide the tab when the feature is absent) to Store, and to Router when there is no router. See Q1.

C10. Wording.
- Capitalise DevTools panel names: "Open in Sources".
- Use no glyph or short forms in counts: "15 updates", not "×15" or "!3". Write "Aurelia", not "fw". Write "attribute", not "el" or "attr".
- Use one way to write "no value": a blank cell in text tables, "–" in number tables. That applies to Timeline "-" and Memory "same".
- Palette toggles say a verb: "Turn on Track updates".

C11. Refresh.
Standard: show Refresh only where it applies.
- Overview: drop the toolbar row and put Refresh in the footer. [SB]
- Router: show Refresh only in the Routes sub-tab.

=== 2. TOP 15 CHANGES (value / effort) ===

1. Overview: the "N errors" link opens the full tree, so the developer still has to hunt for the failing component. Fix: open Components with the search set to has:errors. Effort S.
2. Inspector: when a component injects nothing, the Dependencies section is a large block that says nothing. Fix: show the header only, with the count slot "none", closed. Render Container hierarchy only when there are services. Effort S.
3. Store: the payload is collapsed below a long state tree, and "Dispatched from" takes 3 rows to say "not recorded". Fix: move Action payload under Changes and open it by default. Show a one-line origin when there is no stack, in Messaging too (C8). Effort S.
4. Components: a disabled "Clear counts" takes the first toolbar slot. Fix: render it only while tracking is on, after Expand and Collapse. Merge Expand all and Collapse all into one button so the toolbar fits one row. Effort S.
5. Timeline: half of the Event section repeats the row (Type, name, time, channel = name, error = name). Fix: drop the keys the row already shows and values equal to row.title. Sentence-case the extension's own labels. Effort S.
6. Services: Registration repeats the header and tree (lifetime, container), uses quoted values, and shows the "in 2 containers" fact in amber three times. Fix: show only origin, key kind and alias/count as a dl. Make .services-spread muted. Hide the notice when every name it lists is already in the list. Effort S.
7. Profiler: you have to click each row to see which step is slow, and "rendered" does not say which component. Fix: add a muted duration at the end of each waterfall name. Use rowName() with the component for compile and render rows. Effort S.
8. Router: Params, Query and Data each show "0" plus an empty line, and the Route section repeats the tree and header. Fix: hide empty sections. Show finalPath only when it differs, and drop title when it equals the header. Effort S.
9. Resources: searching "repeat" with Framework off says it does not exist. Fix: add a "Show framework resources" button in the empty state, the same as Services. Effort S.
10. Plugins: table cells show JSON quotes and '""'. Fix: render strings unquoted and show empty strings as a blank cell. Effort S.
11. Memory: two explanation paragraphs show on every visit, and the creations totals repeat the chips. Fix: show CREATIONS_NOTE only as the creations empty state, and NOT_ISOLATED as a title. Delete the totals sentence. [SB] Effort S.
12. Messaging: the same "Include Aurelia's own messages" checkbox adds a toolbar row in both sub-tabs. Fix: render it once at the right of the sub-tab strip as "Aurelia's own", with the full sentence in the title. Effort S.
13. Timeline: the Component section holds only one link, and actions are spread over 3 rows. Fix: delete the section and add "Select in Components" to the action row. Move both Exclude buttons into a More actions menu. Effort S.
14. Inspector: a getter-only computed (the most common kind) shows no value. Fix: show the value when Aurelia already runs the getter, otherwise show the "(…)" Read button, the same as getter+setter rows. Effort M.
15. Router: history shows start and end as separate rows paired by Id, and the trigger shows as a bare "api". Fix: one row per navigation id, for example "Navigated to users/1 · 8 ms · redirected from old-users · by api". While it runs, show "Navigating…". Drop the Kind and Id columns. Effort M.

=== 3. PER TAB: THE REST (one line each) ===

Overview
3.1 [SB] List only active states in "This page" (errors, recording, iframe apps). Otherwise show one muted line. This also removes the duplicate errors row.
3.2 Show the version on an app header only when the apps differ or the app is in an iframe.
3.3 [SB] Remove the Refresh-only toolbar row.
3.4 Make the components count the link that selects the root, and remove "Show root".
3.5 Link plugin names to the Plugins tab.
3.6 Empty state: "No Aurelia app has started yet. Apps appear here when they start."

Components
3.7 [SB] "0 of 2" becomes "2 matches" until the user steps through matches.
3.8 Make "Components only" a layer-chip.
3.9 Hide the "In the Console: $auN" header line in the panel, where the tree row already shows it.
3.10 Add the filter syntax to the no-match empty state.
3.11 Tree badges: "15 updates" and "3 errors", not "×15" and "!3".
3.12 Elements-pane search tags: drop "el", use "attribute".
3.13 Indent the tree 12 px per level, not 14.

Inspector
3.14 Drop empty "Reacts here: none" groups and the "reacts: none" note.
3.15 Repeat context: show the item, $index and $length, then one muted flags row.
3.16 Omit the hop's mode when it equals the row's mode.
3.17 Check the owner of a cached view in Container hierarchy (unverified, see the cached-component.png "team-chip").
3.18 Write "Open in Sources" with a capital S.
3.19 Shorten or drop the Internals subtitle.
3.20 Section count slot: remove the word "plugin". Explain Slots "1/2" ("1 of 2 slots filled").
3.21 "3 watch" becomes "3 watched".
3.22 Hide the default toView label on bindables and keep it in the title.
3.23 Sources pane: show "Read only" and put the rest of the sentence in the title.

Services
3.24 [SB] Move "N shown, M hidden" to the footer and delete the header row.
3.25 Replace the App and Framework chips with one Framework chip.
3.26 Origin "fw" becomes "Aurelia"; app rows stay blank.
3.27 Created column: show a muted "no" for singletons that are not created yet.
3.28 Show "singleton · created" as muted text with no border, at every width.
3.29 Add "Injected by" only if the hook already has the data. Effort L, low priority. Closed by round 68: Services "Used by" (`services-used-by`).

Resources
3.30 Move the permanent "Counts cover…" footnote into titles.
3.31 Used in: "app · 2 rendered" instead of "app · 2".
3.32 Hide Aliases when there are none.
3.33 Make the container name the link and drop the separate "Show in Services" button.
3.34 Row badge "local to X" becomes "local"; the full text goes in the title.
3.35 Filter: add the regex toggle, the announcement and Esc (C4).

Timeline
3.36 Empty Component cell is blank, not "-".
3.37 Collapse framework stack frames ("7 framework frames"), reusing the creation-flame test.
3.38 Put the AUR code docs link first: "AUR0507 docs".
3.39 Chips: no ✓, and dim chips with a 0 count.
3.40 Use the shared recording toolbar order (C7).

Profiler
3.41 Use split-pane for the activity list.
3.42 Move the filter to the main toolbar and apply it to both views.
3.43 Hide the legend when it has fewer than 2 chips, and drop the ✓.
3.44 Compare: fold rows that did not change into "n unchanged", drop the Slow interactions row, and strip the component name from Step.
3.45 Detail prose in the UI font, not monospace.
3.46 Add Ctrl+Shift+E.
3.47 Interaction row label: type and target only.
3.48 Make the router-hook colour clearly different from navigation, in dark theme too.

Memory
3.49 Clear also clears the creations.
3.50 Put Record creations first, and add Ctrl+E and Ctrl+L.
3.51 Hide the toolbar while the leak check is open.
3.52 Leak line: "leaky-panel ×1" only; drop "removed 0 s ago".
3.53 Leak check: Sources goes after "Log to console", inside open-actions.
3.54 Change column: "same" becomes "–", and unchanged rows are muted.
3.55 Flame: hide the creator when it is the selected frame, and do not label cells that are too narrow.
3.56 Row names without "on the page" or "in the app".

Router
3.57 Hooks count in muted text. Show the compact Sources glyph only on hover or focus.
3.58 "Could not test" becomes "Could not check".
3.59 Refresh only in the Routes sub-tab.

Store
3.60 Changes column: bare numbers. Show the "current" chip only after time travel.
3.61 [SB] Show the state size line only above a threshold.
3.62 Jump to state goes first; Export, Import and Copy as test go into a More menu.
3.63 "Keep on reload" becomes "Preserve log", and Messaging gets the same option (see Q3).

Messaging
3.64 One detail toolbar and shared .section headers.
3.65 Received by: show the owner component and open Sources.
3.66 Column "Delivered" becomes "Received by"; show "0" in warn colour with no ⚠.
3.67 Preview drops the class name, and the row drops "(class)".
3.68 Hide the empty Kind column, and select the first subscriber automatically.
3.69 Group label "Channels in <service-scope>".

Plugins
3.70 Replace the near-empty list pane with a sub-tab strip, and drop "built-in".
3.71 "Stop watching" becomes "Stop watching missing keys". Put actions next to their rows or sections.
3.72 Better empty-state text.

Settings
3.73 Regroup into Components, Recording, Privacy and Editor, with no new settings.
3.74 The palette uses the setting names.
3.75 "Show hidden (cached) components" moves out of the list of Hide options.
3.76 Move the Keyboard shortcuts link to the top, and hide the picker while Settings is open.

Tab bar, palette
3.77 Drop the "(Alt+[ / Alt+]…)" suffix from the 11 tab titles, and add "Commands: Ctrl+K" to the tablist hint.
3.78 Timeline tooltip: "messages", not "event bus messages".
3.79 Palette toggles start with a verb (C10).
3.80 Show shortcuts in the palette's detail slot.
3.81 Let tabs add their Clear and Record actions to the palette. Effort M, low priority.

=== 4. KEEP (copy these into the other tabs) ===

K1. Empty states that say why and give a one-click way out: Services "Found in…", the Inspector "Track updates is off. Turn on", and the Components "hidden by a tree setting. Show it".
K2. Cross-tab links whose title names the target tab (Overview), and the "Caused by <link>" line (Timeline, Store, Messaging).
K3. The Inspector header model: the More actions menu with shortcuts, no button that points at the surface you are already on, and errors with Retry in each section.
K4. Plain-language answers: Services "Not created yet…" and "2 instances exist, one per container"; Leak check reasons that name the hook and the resource; Profiler "waits for GET …"; the Memory "Since snapshot 1: +1 user-card" summary.
K5. The Store diff ("+ items[0]", "~ count 1 → 2") and the "State after #2 addItem" title.
K6. Router rows that answer in the row: the active-chain dots and the "lazy" and "→ users/1" badges. Also the "Check match" action, which tests a path without navigating.
K7. Framework-accurate words: toView and twoWay, "(router)" and "async" on hooks, and a computed getter that never runs app code unless you ask.
K8. The Services keyboard model (chips toolbar, type-ahead, Enter and Esc between the list and the detail), and the tree's ARIA and virtualisation.
K9. Timeline: live chip counts, the ">20" duration filter, split-pane, and the column menu.
K10. Exclude and "Not recorded" chips that can be undone (Messaging).
K11. Settings hints that state both the effect and the cost.

=== 5. QUESTIONS ONLY YOU CAN DECIDE ===

Q1. Should the Store and Router tabs be hidden when the page has no store or router, like Plugins? It is cleaner, but a developer may look for a tab and not find it.
Q2. Should Services drop the App chip, so app services are always shown?
Q3. Should "Keep on reload" be renamed "Preserve log" (the Chrome word), and should Messaging get it too?
Q4. Should the Timeline also fold "Navigating to" into "Navigated to", or stay a raw log while only the Router history is merged?
Q5. Should Inspector Dependencies stay open by default when there are services, or be closed always?
Q6. Should the Plugins list pane become a sub-tab strip? Effort M, and it changes the layout.
Q7. Should the palette get tab actions (3.81), or stay tabs and toggles only?

Not checked: I did not open the PNGs myself. The screenshot-only claims come from the reviewers: the toolbar wrap widths, the dark-theme teal colours, the truncated sources-pane text, and the cached owner (3.17, still unverified). Risk: items 2, 8 and 3.32 hide sections. Check that the tests and the e2e selectors do not expect those sections to always be there.