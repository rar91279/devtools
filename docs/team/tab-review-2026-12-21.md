# UX and DevEx re-review, 2026-12-21

Read-only re-run of tab-review-2026-12-18.md by five reviewers and a lead, against HEAD 5922c036.

UX + DevEx RE-REVIEW, 2026-12-21 (read-only; compares against tab-review-2026-12-18 and rounds 64-76)

SPOT-CHECKS (I read the code for the high-priority findings; all of them hold, none dropped)
- Inspector kindLabel (inspector-view.ts:679-681) returns only 'custom attribute' or 'custom element'. A template controller shows up as 'custom element'. CONFIRMED.
- Profiler rowName (shared/profile.ts:64-66) gives hook and router-hook rows `${label}()` with no component name. CONFIRMED.
- Router selectHistory (router-tab.ts:874-880) matches only active nodes, so a click on an older navigation does not change the detail, even though routeForPath (line 689) already exists. CONFIRMED.
- Services Used by (services-tab.html:110-125) has no count slot and always opens a body that says 'No component uses it.'. CONFIRMED.
- Agent tools timelineRows (agent-tools.ts:86) drops componentId and detail. The schema (:150) has only limit, but the function already takes a layer. CONFIRMED.
- Plugin call() (plugins.ts:104-114) passes a Promise straight to normalize, so an async panel() shows as empty with no error. CONFIRMED.
- Repeat context count: it is built from all overrideContext rows (inspector-view.ts:1158), while contextRows (1166) leaves out the flags. CONFIRMED.
- Overview pageStatus still adds 'N lifecycle errors' (overview-tab.ts:117) next to the error link on each app card. CONFIRMED.
- Components hint strings: line 1100 lists sort:updates, line 1104 does not, and there is no has:warnings. CONFIRMED.
Not checked by me: the Inspector framework-internals Properties finding, the Sources pane paused-`this` idea, and the agent-tools setup docs. I took those from the reviewers' screenshot reads.

DID THE EARLIER FIXES WORK? (per tab)
- Overview: yes, with one gap. 3.1 is only half done: the error count still shows twice (see 2.10).
- Components: yes. 'Components only' chip, '2 matches', word badges, Clear counts placement and 12 px indent are all in.
- Inspector / Elements pane: yes. DI 'none', getter values, repeat context layout, no empty 'Reacts here', '1 of 2 filled'.
- Services: yes, all of 3.24-3.27, S1/S2 and the round 69 blink fix.
- Resources: yes, all of 3.30-3.35 and R1.
- Timeline: yes. 3.37 folds by URL only, so bundled builds never fold.
- Profiler: yes, all of 3.41-3.48 and P1-P3.
- Memory: partly. 3.54 is half done (unchanged rows are not muted). Top 11 is half done (the NOT_ISOLATED paragraph still shows).
- Router, Store, Messaging, Plugins, i18n, Validation, Settings, palette, tab bar: yes.
- Sources pane: yes (3.23, E1).
- Docs: router-history.png, messaging-subscribers.png and messaging-child-aggregator.png are stale (they predate rounds 70 and 73). The claim that QA refreshed everything in round 76 is wrong for these three.

======================================================================
1. CROSS-TAB CONSISTENCY (one pattern each, and the tabs that must change)
======================================================================
1.1 Empty sections. Standard: the Inspector DI pattern, where the header is closed with 'none' in the count slot and there is no body. Must change: Services Used by, Resources Used in (make it a shared .section with a count), Inspector Updates ('off' or a count), Inspector 'Goes to none' (hide it), Overview 'This page' / 'No router, no store' (hide them), Store Action payload when it holds only `type`.
1.2 Counts in words, no ×N, no '(N)' on rows. Standard: C10, as in '15 updates' and '(2 times)'. Must change: Profiler 'updates (2)' and '1×', Memory 'user-card ×3' and 'leaky-panel ×1', Inspector DI '×2' at narrow width, Store pinned 'count ×' chip text. Keep '(N)' only on group headings.
1.3 Section counts must match what is shown. Must change: Inspector/Elements Repeat context (8 against 3 rows), Components footer '27 attributes', Messaging Subscribers footer (counts channels only), Store footer with Preserve log.
1.4 Status bar items: one fact per item, with dividers. [STATUS BAR] Must change: Components (one item joined with '·'), Messaging Subscribers (one item per group), Resources (add 'N hidden' like Services), Store (add 'N before reload'), Router (drop the count from the 'History 3' sub-tab label).
1.5 Open-actions glyphs show on hover or focus only. Standard: Router hooks (3.57) and property-list rows. Must change: Inspector Internals rows (.open-actions), Timeline stack frames.
1.6 Sources and Editor come as a pair. Must change: Resources detail and Memory leak row (they have Sources only). If there is no class, disable the button and give the reason in its title (the Services noClassReason pattern). Must change: Resources.
1.7 List and detail keyboard: Enter moves into the detail, Esc moves back to the list. Standard: Services. Must change: Resources.
1.8 Selectable lists use listbox/option with aria-selected. Must change: Router History. Clickable expandable rows are <button aria-expanded>, as .flow-head is. Must change: Inspector binding and controller rows.
1.9 Toggle chips (aria-pressed) are for multi-select only. Single-select choices use the segmented group (Waterfall/Ranked). Must change: the Memory creation kind chips, and the Profiler 'Group by component' checkbox (make it a toggle in the toolbar).
1.10 Detail header: the title, then muted 'time · type', then one action row. Standard: Timeline. Must change: the Profiler detail ('Selected row' heading).
1.11 Action label is 'Select in Components', with the name in the title. Must change: Validation and Messaging 'Select <name> in Components'.
1.12 Save while there are no results: hidden (as in the Profiler). Must change: the Timeline (it is disabled there today).
1.13 Framework-accurate words. Must change: 'custom element' on a template controller, 'Lifetime' over alias, callback and instance, 'declared', 'Event' used for four things, Aurelia 1 'activate' spans, 'prop/attr/${}' labels, 'BUTTON.onclick'.

======================================================================
2. TOP 15 (value for a developer divided by effort; all effort S unless marked)
======================================================================
2.1 Profiler: hook and router-hook rows read 'loading() 15 ms' without saying whose hook it is. Fix: in rowName, prefix span.name ('user-detail loading()').
2.2 Inspector: a template controller (if, repeat, promise…) is called a 'custom element'. Fix: kindLabel returns 'template controller' when the node kind is template-controller. The kind is already in the snapshot.
2.3 Router: clicking an older History row leaves the detail on the old route. Fix: in selectHistory, fall back to the existing routeForPath(); the stale styling already exists.
2.4 Agent tools: Timeline rows have no componentId and no detail, so the agent cannot follow up on a row. Fix: add both to the picked keys. mask() already covers them.
2.5 Plugin API: an async panel() or onAction() fails silently, or reports success when it failed. Fix: if the result has a `then`, return an error saying to return content synchronously. Add one sentence to the docs.
2.6 Profiler: a 300 ms long frame hides behind a '0.5 ms' activity row. Fix: put the longest frame ('302 ms frame', warn colour) on the activity row and in its aria-label.
2.7 Inspector: for built-in template controllers, Properties is a wall of framework internals (_factory, preSettledTask…). Fix: when the resource is a framework one, put Properties inside Internals or start it closed (framework-names.ts already knows them).
2.8 Services: 'Used by' takes up a whole open section to say 'No component uses it.'. Fix: the Inspector DI pattern ('none' in the count slot, no body, otherwise the count). Also change the text to 'No component injects it.' with a title saying that service-to-service injection is not tracked.
2.9 Agent tools docs: there is no setup path, so with a default chrome-devtools-mcp the tools never appear. Fix: a short 'Set up' list (attach to your own Chrome with the extension loaded, open DevTools once) and one troubleshooting line.
2.10 Overview: the error count appears twice (app card and This page), both linking to the same place. Fix: drop the errors item from pageStatus. The spec lines change too.
2.11 Profiler: '0.0 ms' on half the rows, and +0.1 ms jitter is coloured red in Compare. Fix: formatMs prints '<0.1'; colour a change only when it is at least 1 ms and at least 10%.
2.12 Components: no has:warnings filter, and the three hint strings disagree. Fix: add the qualifier and build the hints from Object.keys(QUALIFIERS).
2.13 Inspector: Internals rows show the '()' and pencil glyphs all the time. Fix: copy the Router rule, opacity 0 until :hover or :focus-within. CSS only.
2.14 Memory: a 3-line NOT_ISOLATED paragraph explains a row that is hidden, and the 5-line CREATIONS_NOTE has no button. Fix: delete the paragraph (the title already carries it). Shorten the note to 2 lines and add a 'Record creations' button.
2.15 Router: four default Config rows (viewport 'default', caseSensitive false, nav true, transitionPlan) repeat on every route, quoted like live values. Fix: drop the values that equal the defaults, render the rest as a dl, and hide the section when nothing is left.

======================================================================
3. PER TAB: REMAINING FINDINGS (one line each)
======================================================================
Overview
3.1 Delete 'No router, no store' and render This page only when it has items (C5). Needs a spec edit.

Components
3.2 Hide the Expand/Collapse toggle while sort:updates is on; the list is flat then and the toggle pushes Clear counts to a second row.
3.3 '27 attributes' counts template controllers. Count only custom-attribute, or drop the number. [STATUS BAR]
3.4 Drop the last breadcrumb crumb; the header right below already shows the name.
3.5 Alias badge: write 'as role-chip', not '(role-chip)'.
3.6 Return the footer counts as two items, not one item joined with '·'. [STATUS BAR]

Inspector / Elements pane
3.7 An event binding says 'event' twice. Show no mode label on listeners.
3.8 Binding and controller rows: use <button aria-expanded>. In the detail, drop the repeated Type and Mode, and show Bound only when it is 'no'.
3.9 if/else/case/switch rows show only 'if active'. Fill the expression from the value binding and reuse it as a muted tree badge. Effort M; check the hook byte bar first.
3.10 Labels 'prop', 'attr', '${}', 'fn' and '×2' become 'property', 'attribute', 'text', 'method' and 'in 2 containers'.
3.11 The Repeat context count should be contextRows.length, or the position '1 of 2'.
3.12 Updates header: put 'off' or the recent count in the count slot.
3.13 Hide 'Goes to' when it is empty.
3.14 The container hierarchy falls back to the word 'current'. Use the component name instead.
3.15 The star title should say what it does: 'Star every user-card on this site'.

Services
3.16 Used by for a widely injected service: group by component name and cap the list like Resources ('counter (12) · field ea', 'and N more').
3.17 'declared' becomes 'in inject'.
3.18 Column 'Lifetime' becomes 'Registration'. Update the docs line too.

Resources
3.19 Used in: make it a shared collapsible .section with a count, and 'none' when empty.
3.20 The On page column repeats 'rendered' and 'not rendered' on every row. Show the number only, muted or blank for 0, with the unit in the column title.
3.21 Add an Editor action next to Sources, reusing the existing component target. Effort M.
3.22 Keyboard: Enter moves into the detail and Esc moves back, as in Services.
3.23 Add 'N hidden' to the footer while Framework is off. [STATUS BAR]
3.24 Header summary for converters and behaviors: 'value converter · used 1 time'.
3.25 No class: disable Sources with a reason and hide the 'Class (unknown)' row.
3.26 Add aria-controls on the filter.
3.27 Move the 'local' and 'tc' badges to the name side so they leave the count column.

Timeline
3.28 'Event' means four things. Use 'Details' for the detail section, 'DOM event(s)' for the tag and chip, and name the @watch changes in the chip title.
3.29 'Source lifecycle' becomes readable text: 'Raised in: lifecycle hook', 'unhandled promise rejection', 'uncaught error'.
3.30 Warning and error detail: drop a Message equal to the title once '[DEV:aurelia]' is stripped, drop the Code repeated in the title, and drop 'Printed N times'.
3.31 Stack frames: editor glyph on hover only. Optionally fold Aurelia runtime frames by function name, for bundled builds.
3.32 'page load /' becomes 'Page loaded at /'.
3.33 Hide Save while there are no rows.

Profiler
3.34 On Aurelia 1, name the bind-to-attached spans 'attach' and 'detach', so they are not confused with the router activate().
3.35 Detail: drop the 'Selected row' heading and use the first line as the heading. Leave out 'started N requests' when 'waits for' already names the request.
3.36 Narrow dock: show Zoom out and Fit only while zoomed.
3.37 Counts in words, as in 1.2.
3.38 One 'Longest script' format. Show the Aurelia trigger ('click → slowClick()') rather than 'BUTTON.onclick'.
3.39 Compare: leave the Component cell blank, not '–'.
3.40 'Group by component' becomes a toggle in the toolbar, and the row that holds it goes away.

Memory
3.41 Make the component names in the summary links to Components search.
3.42 Mute the rows whose change is '–' (finishes 3.54).
3.43 Replace '×N' with words, and show only the name when the count is 1.
3.44 Creation kind chips: make them a single-select segmented group.
3.45 Disabled 'Check for leaks': add the title 'Stop recording creations first'.
3.46 Leak check: hide the growth lines that repeat a leak reason already shown.
3.47 Leak row: add Editor next to Sources.

Router
3.48 History: use role=listbox/option with aria-selected.
3.49 Merge the Path/Title header into the Navigate row, and drop the quotes around the title.
3.50 Sub-tab label 'History', with the count only in the status bar. [STATUS BAR]

Store
3.51 Action payload: drop `type` when it equals the label, and hide the section when nothing is left.
3.52 Pinned value column: give it a header named after the path and plain muted text, not a pink chip.
3.53 With Preserve log on, the footer should say '1 action · 2 before reload'. [STATUS BAR]

Messaging
3.54 Received by rows look like Subscribers rows (handler, then an <owner> link). Move the bundle site into the Sources title.
3.55 Subscribers footer: one item per group present. [STATUS BAR]

Plugins
3.56 Dialogs: drop the Order column, write 'modal' or 'locked' as words, and show the picker only when 2 or more dialogs are open.
3.57 Empty dialogs: return a summary sentence instead of a row with an empty string.
3.58 Link rows say 'own tab', not 'built-in', and are left out of the 'N panels' count. [STATUS BAR]

i18n
3.59 Show 'has its own text' only in the fallback case. Remove the header Reveal glyph.

Validation
3.60 Use the label 'Select in Components'.

Command palette
3.61 Duplicate 'user-card' rows: set detail to the parent and the position ('in repeat · 2 of 2').
3.62 'Settings' and 'Keyboard shortcuts' become 'Open Settings' and 'Show keyboard shortcuts'.

Settings
3.63 Move Track updates (and its Outline setting) to the Components group.
3.64 'From your dev server.' becomes 'Detected from your dev server.' Give the buffer setting a hint about memory use.

Sources pane
3.65 At a pause, show the component that `this` belongs to in the paused frame, and fall back to the last selection. Add a muted line, 'Paused in user-card' or 'Last selected'. Effort M, high value; needs a design check.
3.66 Docs: add the Sources pane to index.adoc and nav. Move its section to a 'Side panes' page.
3.67 Fix the alt text: Elements and Editor are in More at that width.

Elements pane
3.68 A search with no match shows nothing. Show 'No component matches "x"' and announce it.
3.69 Iframe notice: 'Select an element inside it in Elements.'
3.70 Add a narrow dark screenshot (about 260 px).

Agent tools
3.71 Add the slowest span per activity to the profiler stop result.
3.72 Docs: the tools stay while DevTools is open, also across reloads.
3.73 Expose the `layer` parameter in the aurelia_timeline_rows schema; the code already filters by it.
3.74 aurelia_read description: say which areas need an id.

Plugin API
3.75 Log a console.warn when a registration is ignored (missing api: 2, id or label).
3.76 Paste the TypeScript interfaces into plugins.adoc.
3.77 Docs: registering an id again replaces it, and the code is safe to ship.
3.78 Delete the stale 'plugin badge' sentence.
3.79 Move the fixture paragraphs out of the user guide.

Onboarding
3.80 'Aurelia not detected' popup: add the two checks the panel already has.
3.81 Use one name: 'Aurelia DevTools' in the manifest name and the action title.
3.82 index.adoc: replace about 45 lines of panel reference with a 4-line 'First minute' list. Effort M.
3.83 index.adoc says 720 px, the code uses 900 px. Fix it.
3.84 Popups: add lang, a color-scheme meta, and the macOS key.
3.85 The Elements-pane picker should also dismiss the first-run hint.

Docs
3.86 Re-shoot router-history, messaging-subscribers and messaging-child-aggregator in the next QA pass.

======================================================================
4. THINGS TO KEEP (copy these)
======================================================================
4.1 Every link's title names the tab it opens (Overview).
4.2 A notice says why and gives a way out: 'Hidden by a tree setting. Show it', the cached-row banner, 'Track updates is off. Turn on', 'All layers are off. Show all'.
4.3 Badges answer the question in the row: 'repeat 2 items', 'promise pending', '15 updates', 'framework only'.
4.4 A pane never shows a button that points at itself. Each section has its own error and Retry.
4.5 Reactivity 'Comes from / Goes to' uses Aurelia's own words (twoWay, '@watch', 'get doubled').
4.6 Services: the plain sentence under Registered in, the full keyboard model, buttons disabled with a reason, and 'Found in <container>' links in the empty state.
4.7 Resources: the facts layout (one header row, a short dl, Used in capped at 200 with 'and N more').
4.8 Timeline: the detail header and action row, 'Caused by', live layer-chip counts that dim at 0, 'Show N new'.
4.9 Profiler: plain lines such as 'waits for GET /users/1.json (14 ms)' and 'own 0.5 ms · waiting 14 ms', and the Compare table that folds unchanged rows.
4.10 Memory: the one-line 'Since snapshot 1: …' answer, and leak reasons that name the resource and the hook.
4.11 The status bar holds totals and match counts (i18n, Validation). The Store and Messaging toolbars use the same order. Router 'Check match' is a dry run.
4.12 Agent tools: every error names the next call. Plugin API: errors with Retry, 'Took n ms', and a plugin can never break the Timeline.
4.13 Elements pane: 'Not following the Elements selection. Follow again'.

======================================================================
5. QUESTIONS ONLY YOU CAN DECIDE
======================================================================
5.1 Should aurelia_timeline_rows get `record: true`, so the agent can start the Timeline the same way it starts the Profiler (with the same guard: it stops only its own recording)? Default: no change.
5.2 Sources pane (3.65): should it follow the paused frame's `this` instead of the last selection? It is a behaviour change and effort M.
5.3 Template controller expressions in the tree (3.9): is a hook byte cost worth it? Current bar 260,000.
5.4 Built-in template controllers (2.7): put their Properties inside Internals, or keep them and only start them closed?
5.5 Components footer (3.3): fix the attribute count, or drop it and show only 'N components'?
5.6 Overview (2.10 and 3.1): OK to change the overview-tab spec lines 55 and 66 to remove the duplicate errors item and the 'none' lines?
5.7 Product name (3.81): should the manifest name change? The Web Store listing would show the new name.
5.8 Rename 'Lifetime' to 'Registration' (3.18) and the Timeline 'Event' to 'DOM event' (3.28)? Both touch docs and e2e selectors.

Not checked: the Sources-pane `this` approach, the dark and narrow look of Services and Resources (there are no screenshots of them), and whether the Plugins empty-dialog row really renders '""' (the reviewer did not see it in a screenshot). Risk: removing the empty-state paragraphs (2.8, 3.19) needs e2e selector and docs updates in the same change.
