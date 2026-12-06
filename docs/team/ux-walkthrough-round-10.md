# First-use walkthrough, round 10

Round 10 goal: "more user friendly, don't make me think, no curiosity". A developer who opens the panel for the first time should know what they see, what they can do and what a click does, without docs, tooltips or trying things out.

**Method.** Done on 2026-12-06 on `feat/aurelia-panel` with a fresh `bun run build`. Real Chrome with real DevTools (`e2e/helpers/devtools-cdp.ts`), headless, docked right at the default width (the Aurelia panel is 554 px wide), plus a narrow DevTools (360 px window, about 250 px for the pane) and a DevTools docked at the bottom (1580 px wide). Both fixtures (v2 `e2e/fixtures/aurelia-app`, v1 `e2e/fixtures/aurelia1-app`), light and dark DevTools theme. Every panel tab was opened without any interaction first (the real first-use state), then with a selected component, a Timeline recording, Settings, the Elements pane on a component and on `<body>`, and after navigating to a page without Aurelia. No product code was changed.

Screenshots are in [`round-10-shots/`](round-10-shots/) (25 files, 0.8 MB). File names are `<fixture>-<theme>-<screen>.png`.

Findings are ranked by how much thinking they cost: first the screens that leave the user guessing what is going on, then hidden or ambiguous actions, then noise. Each has a concrete fix and the exact copy. Most fixes remove or rename things.

---

## 1. Blank panel and blank pane after navigating to a page without Aurelia (bug)

Shots: `v2-light-not-detected.png`, `v2-light-elements-no-aurelia.png`.

**What the user sees.** After the inspected tab navigates to a page without Aurelia, the panel shows only the logo and three toolbar icons on an empty white area. The Elements pane shows a single gear icon. Nothing says whether the tool is loading, broken or has nothing to show. It stays like this (checked after 8 s). Going back to an Aurelia page brings everything back.

**Cause (checked).** `DetectionStatus` goes back to `state: 'checking'` on navigation, but `checkingDelayElapsed` is only set by `start()`, which runs once at attach. After the first detection it is `false` forever, so `notice` returns `null` in the `checking` state. Also, on a page that never runs Aurelia, detection never moves from `checking` to `not-found` after a navigation.

**Fix.**
- Restart the 300 ms "checking" delay on every navigation (reset `checkingDelayElapsed` when the state goes back to `checking`).
- After a page load with no Aurelia within the usual detection window, switch to `not-found`.
- Hide the Pick and Highlight toolbar buttons while nothing is detected; they act on nothing.

**Copy.**
- Checking: "Looking for Aurelia on this page…"
- Not found: heading "No Aurelia app on this page", text "Open a page that runs Aurelia 1 or 2. If the app starts later, it shows up here by itself."

## 2. The Elements pane keeps showing the last component when the selected element is not one

Shot: `v2-light-elements-body.png` (`<body>` is selected in Elements, the pane still shows `user-card`).

**What the user sees.** The pane says "Follow Elements selection" is on, but after selecting `<body>` it still shows `user-card` with its bindables. The user has to work out that this is a leftover, not the component of `<body>`. (Observed once through `Revealer.reveal`; worth a quick manual check.)

**Fix.** When the selected node has no component and no component ancestor, clear the inspector and say so. When it has a component ancestor, show that component with a one-line note.

**Copy.**
- No component: "&lt;body&gt; is not inside an Aurelia component. Select an element inside the app, or pick one on the page."
- Ancestor: "Showing user-card, the component that contains &lt;div.card&gt;."

## 3. Store "Reset" is a one-click, unconfirmed, ambiguous destructive action

Shot: `v2-light-tab-store-first.png`.

**What the user sees.** "Dispatch…" and "Reset" sit side by side. "Reset" could mean the filter, the log or the app. Its tooltip says "Reset the page to the initial state (Shift+R)": one click, or a single key without modifier, throws away the app's store state.

**Fix.** Remove the Reset button and the Shift+R shortcut. Going back to the initial state is already possible by selecting the `@init` row and jumping to it (Enter). If the button stays, rename it and confirm.

**Copy (if kept).** Button "Back to initial state…", confirm "Replace the store state with the initial state? The action log is kept." with "Replace" / "Cancel".

## 4. Tabs are cut off at the default width, and dead-end tabs are shown

Shots: `v2-light-tab-components-first.png` (tab bar ends in "Messagin", Plugins is not visible), `v1-light-tab-profiler-first.png`, `v2-light-tab-plugins-first.png`.

**What the user sees.** At the default DevTools width (554 px) the tab bar clips "Messaging" and hides "Plugins" with no overflow button. Below 400 px it becomes a dropdown, which works; between 400 and about 650 px it does not. On v1, the Profiler tab only says "The Profiler needs Aurelia 2". The Plugins tab on an app without plugins shows a code sample for plugin authors.

**Fix.** Show fewer tabs instead of explaining empty ones:
- Hide Profiler on Aurelia 1.
- Hide Plugins until a plugin registers a panel (the tab appears when one does). Move the code sample to the plugin docs.
- Keep the overflow: when tabs do not fit, collapse the ones that do not fit into a "»" menu, like DevTools' own tab bar.

**Copy.** Overflow button: aria-label and title "More tabs".

## 5. Recording buttons do not say they are recording

Shots: `v2-light-timeline-recorded.png`, `v2-dark-timeline-recorded.png`, `v2-light-tab-profiler-first.png`.

**What the user sees.** While the Timeline records, the button still reads "Record" (only its dot turns red, and a red dot appears on the tab). To stop, the user has to guess that pressing "Record" again stops. The Profiler's empty text says "then press Stop", but there is no button called Stop until recording starts, and the Timeline has none at all.

**Fix.** Same button, label follows the state, in both tabs.

**Copy.** Idle: "Record". Recording: "Stop". Timeline empty state: "Press Record, use the app, then press Stop. Events, event bus messages, lifecycle hooks and navigations show up here." (drop "(Ctrl+E)" from the sentence; it is in the tooltip).

## 6. Icon-only buttons with no visible meaning

Shots: `v2-light-tab-components-first.png`, `v2-light-components-selected.png`, `v2-light-elements-component.png`, `v2-light-narrow-timeline.png`, `v2-light-tab-messaging-first.png`, `v2-light-tab-router-first.png`.

**What the user sees.**
- Panel toolbar: an arrow, a dashed square and a settings icon that looks like a sun (small circle with rays). Only the arrow is guessable.
- Elements pane: an arrow, a chain-link toggle (Follow Elements selection), and the same sun.
- Component header at default width: `<>`, `{}`, a pencil, `>_`, a square and `…`. The text labels (Elements, Sources, Editor) only appear when the panel is wider than about 1000 px (`v2-light-wide-components.png`). The `…` menu repeats all of them.
- Messaging: `⏸` and `⊘`. Store: `⊘`. Timeline at narrow width: `●`, `↻`, `⊘`.
- Router detail: a `{}` icon between two text buttons.

**Fix.** Fewer buttons, and the ones that stay say what they do.
- Use the DevTools gear for Settings (same shape as DevTools' own Settings button).
- Remove the "Highlight on hover" toolbar toggle; it stays in Settings (it is on by default and rarely changed). Remove the chain-link toggle from the Elements pane for the same reason (it is "Follow Elements selection" in Settings).
- Component header: keep two text buttons that always show, "Elements" and "Sources"; put Editor, Log to console, Show in Services, Scroll into view and Copy as JSON only in the "…" menu. At narrow widths the two text buttons go into "…" too.
- Pause and Clear: text buttons "Pause" / "Resume" and "Clear", as the Timeline already does at normal width.
- Router detail: use the same "Components", "Sources", "Editor" text buttons as the component header.

**Copy.** "Elements", "Sources", "More actions" (…), "Pause" / "Resume", "Clear".

## 7. Timeline filters: on or off, and names that do not match the rows

Shots: `v2-light-tab-timeline-first.png`, `v2-light-timeline-recorded.png`, `v1-light-tab-timeline-first.png`.

**What the user sees.**
- "Events", "Event bus", "Lifecycle", "Navigation", "Errors" are grey chips with a coloured underline. Nothing shows whether a chip is on or off.
- The rows use different words for the same thing: EVT, BUS, LIFE, NAV, ERR in a "Layer" column.
- On Aurelia 1 a note says "only Event bus, Navigation and Errors are recorded", but all five chips are still shown and the empty text still promises lifecycle events.
- ".*" and "0/500" in the toolbar need a hover.
- Rows like "! click" in red: the "!" is not explained.

**Fix.**
- Chips are checkboxes with a visible check: "✓ Events". Off chips are outlined and the count is dimmed.
- The Layer column uses the chip words: "Event", "Bus", "Lifecycle", "Navigation", "Error". Rename the column "Type".
- On v1, hide the Events and Lifecycle chips and remove the note.
- Remove "0/500". When the buffer is full, show one line above the list instead.
- Replace "!" with a suffix.

**Copy.**
- Buffer full: "Showing the last 500 events. Older ones were dropped. Change the limit in Settings."
- Event whose handler threw: "click: handler threw".
- v1 empty state: "Press Record, use the app, then press Stop. Event bus messages, navigations and errors show up here."

## 8. Components tree: unexplained badges, toggle and number

Shots: `v2-light-tab-components-first.png`, `v1-light-tab-components-first.png`.

**What the user sees.** Right-aligned grey words "template", "×2", "containerless", "attribute", "shadow", "pending". A "Pending only" button and a bare "32" next to the search box. On v1, "app == $au0" is shown before anything is selected.

**Fix.**
- Drop the "template" badge: the row already says `if` or `repeat`. Show the repeat count as "2 items".
- "containerless" → "no host element"; "attribute" → "attribute" can stay (it is the word Aurelia uses); "shadow" → "shadow DOM".
- Show "Pending only" only when something is pending, with the count in the label.
- Label the number.
- Show `== $au0` only on the selected row, and only after the user selected it.

**Copy.** "2 items", "no host element", "shadow DOM", toggle "Show 2 waiting", count "32 components".

## 9. The inspector shows too many sections with unclear names

Shots: `v2-light-components-selected.png`, `v1-light-tab-components-first.png`, `v2-dark-components-selected.png`.

**What the user sees.** Bindables, Properties, Recent updates, Controller (24), Lifecycle hooks (0/11), Computed, Reactivity, Dependency injection, Definition, Template (5), Custom attributes and Evaluate. "Controller 24" and "Lifecycle hooks 0/11" are hard to read: 24 what, 0 of 11 what? `$au0` is shown three times (tree row, header line, pane).

**Fix.**
- Keep Bindables, Properties, Custom attributes and Recent updates at the top.
- Put Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition and Template under one collapsed group, and keep Evaluate last.
- Lifecycle hooks: list only the hooks the component has. If it has none, show one line.
- Show `$au0` once, in the header line.

**Copy.** Group heading "Internals". Hooks: "0 of 11 lifecycle hooks implemented" in the heading, "This component implements no lifecycle hooks." as the body. Header: "In the Console as $au0".

## 10. Services list has no column headers and repeats itself

Shots: `v2-light-tab-services-first.png`, `v1-light-tab-services-first.png`.

**What the user sees.**
- Rows of name, lifetime, an "app" chip in a box that looks like an input, and on some rows a "●" or "○".
- With the "App" filter on, every row says "app".
- The container tree shows "11", "1", "1" with no unit.
- "App / Framework / Resources" look like tabs, but they are filters.
- "11 of 185" makes the user work out what the other 174 are.
- The first v2 row is "bl (minified)".

**Fix.**
- Add a header row.
- Show the origin column only when more than one origin is shown.
- Replace the dots with words.
- Add a unit to the counts.
- Say what the hidden ones are.

**Copy.**
- Headers: "Service", "Lifetime", "Created".
- Created cell: "yes", or empty.
- Tree counts: "11 services".
- Summary: "Root container: 11 app services (174 from Aurelia hidden)".

## 11. Store toolbar and empty state contradict each other

Shot: `v2-light-tab-store-first.png`.

**What the user sees.**
- "No actions yet" right under an `@init` row.
- "* 00:59:22.9": the asterisk is unexplained.
- "Hide matching" is a second button that inverts the filter.
- "Show in Timeline" is disabled for `@init` with a tooltip as the only explanation.
- "Store: default" reads like a setting.

**Fix.**
- Replace the asterisk with a word.
- Remove "Hide matching"; a filter that shows matches is enough.
- Hide "Show in Timeline" on `@init` instead of disabling it.
- Show the store name only when there is more than one store, as a select.

**Copy.** Empty state: "Only the initial state so far. Actions the app dispatches appear here." Current marker: "current".

## 12. Router: "Test", internal ids and mixed buttons

Shots: `v2-light-tab-router-first.png`, `v1-light-tab-router-first.png`.

**What the user sees.**
- "Navigate [path] Go Test": "Test" could mean anything.
- `component: "home-page (aui-32)"` shows an internal id.
- The detail header mixes "⌖ Select in Components", a `{}` icon and "Open in editor".
- On v1 the root says "(not loaded)".

**Fix.**
- Rename Test.
- Drop the `aui-N` id from values.
- Use the component header's buttons (see 6).
- On v1, leave the root's right column empty.

**Copy.** Test button "Check match", its result line "Matches: about → about-page" or "No route matches /foo".

## 13. Profiler shows controls before there is anything to control

Shot: `v2-light-tab-profiler-first.png`.

**What the user sees.**
- "Clear" is enabled with nothing recorded, while the Timeline's Clear is disabled in the same state.
- "Flame graph / Ranked" are shown before any data.

**Fix.**
- Show Clear and the view switch only after a recording.
- Same rule in Timeline, Store and Messaging: hide what cannot act rather than disable it with a tooltip.

## 14. Settings page is long, repeats toolbar toggles and breaks at narrow width

Shots: `v2-light-settings.png`, `v2-dark-narrow-settings.png`.

**What the user sees.**
- The "Settings" heading has a magenta focus box, so it looks like a tab or button next to "Back".
- "Highlight on hover" and "Follow Elements selection" duplicate toolbar icons.
- "Timeline buffer size 500" has no unit.
- The Editor section shows URL placeholders (`{path}`, `{relativePath}`…) even for the JetBrains preset, where the user does not type a URL.
- The shortcut table has about 35 rows under 20 scope headings such as "Panel, pane" and "Inspector (panel)".
- At about 250 px the page scrolls sideways, clips its text and pushes the Settings button out of view.

**Fix.**
- No focus outline on the heading: move focus to the first control, or to the heading with `outline: none` and `tabindex=-1`.
- Remove the toolbar duplicates (see 6), so Settings is their only home.
- Show the placeholder line only for "Custom URL".
- Cut the shortcut table to the 8 global ones (tab switch, ?, Alt+P, Alt+U, Alt+E, Alt+O, Ctrl+F, Ctrl+E); "All shortcuts and docs" links the rest.
- Wrap text at narrow widths; no horizontal scroll.

**Copy.** "Keep the last [500] Timeline events".

## 15. "1 event happened before DevTools opened" in the Elements pane

Shot: `v2-light-elements-component.png`.

**What the user sees.** A grey line above the inspector about an unnamed event, with a link to the Timeline. It is not about the selected element, and it does not say what the event was.

**Fix.** Remove it from the Elements pane. In the Timeline, mark early events in the list itself (they already start with "page load").

## 16. Messaging "Framework" toggle

Shot: `v2-light-tab-messaging-first.png`.

**What the user sees.** A grey "Framework" chip next to the filter; nothing shows whether framework messages are shown or hidden.

**Fix.** A checkbox, off by default.

**Copy.** "Include Aurelia's own messages".

## 17. v1: disabled buttons that can never work

Shots: `v1-light-tab-components-first.png`, `v1-dark-elements-component.png`.

**What the user sees.** In the component header the `{}` (Sources) and pencil (Editor) icons are dimmed; only the tooltip says "Not supported in Aurelia 1".

**Fix.** Hide actions the detected version does not support (same rule as 4 and 13).

---

## What works

- The Components first screen ("Select a component in the tree or pick one on the page.") and the Timeline and Messaging empty states say what to do next.
- Light and dark look consistent; no contrast problems were found in dark.
- Below 400 px the tab bar becomes a dropdown with the current tab name.

## Not covered

- Elements pane behaviour on a real mouse selection (2 was seen through `Revealer.reveal` only).
- Store and Messaging with real traffic; the Plugins tab with plugins (`?plugins` fixture).
- The popup (`src/popups`).
