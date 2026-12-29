# timeline-tab-ui Specification

## Purpose

The Timeline tab of the Aurelia panel. It shows the app-wide event timeline recorded by the hook, with recording controls, layer and text filters, a detail view and links into the Components tab. It replaces the per-component timeline in the inspector.

## Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", titled "Start recording" or "Stop recording", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load…, then a `toolbar` "Types" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Row type words
Each row SHALL show its type in a "Type" column as DOM event, Message, Navigation, Error, Warning or Store, matching the chip names. A DOM event row whose handler threw SHALL read its name followed by ": handler threw", such as "click → fail(): handler threw".

#### Scenario: Message row [unit]
- **WHEN** an event-bus row is listed
- **THEN** its type reads "Message"

### Requirement: Timeline empty text
With no rows, the Timeline SHALL say "Press Record, use the app, then press Stop. DOM events, messages and navigations show up here." on Aurelia 1 and Aurelia 2.

#### Scenario: v2 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 2
- **THEN** the first sentence is shown

#### Scenario: v1 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 1
- **THEN** the same text is shown

### Requirement: Aurelia 1 Events chip
On Aurelia 1 the Types toolbar SHALL show the same chips as on Aurelia 2, DOM events included, and no version note.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture, which has a store
- **THEN** the Types toolbar has the chips DOM events, Messages, Navigation, Errors, Warnings and Store

### Requirement: Dropped events notice
The settings SHALL keep the limit (default 500, 50-5000, step 50) and the UI SHALL keep at most that many rows, dropping the oldest. Only while rows have been dropped, the end of the list SHALL show "Showing the last <B> events. Older ones were dropped." with a "Change limit" button that opens Settings with focus on that field. A dropped selected row SHALL show "This event was dropped from the buffer.".

#### Scenario: Notice after drops [unit]
- **GIVEN** the limit is 50
- **WHEN** 60 rows are pushed
- **THEN** 50 rows are shown and the notice reads "Showing the last 50 events. Older ones were dropped."

#### Scenario: No drops [unit]
- **WHEN** fewer rows than the limit were pushed
- **THEN** no notice is shown

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. The Store chip SHALL be kept by the panel and never sent. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Messages chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all shown chips are off (five, and Plugins and Store while they are shown)
- **THEN** the list shows "All types are off." with a "Show all" button that turns all of them back on

### Requirement: Text filter
The filter SHALL hide the rows whose shown name, title, component name, handler, target and channel do not contain the text (case-insensitive), after a 150 ms debounce. With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression instead. It SHALL NOT affect capture.

#### Scenario: Filter hides non-matching rows
- **GIVEN** rows titled `click` and `counter:changed`
- **WHEN** "chang" is typed and 150 ms pass
- **THEN** only the `counter:changed` row is visible, the count shows `1/<buffer>`, and no `configureTimeline` call is made

#### Scenario: Nothing matches
- **WHEN** the filter matches no row
- **THEN** the list shows `No events of the selected types match "<text>".` with a "Clear filter" button

#### Scenario: Handler [unit]
- **WHEN** the filter is "addfrom" and one click row has the handler `addFromCode()`
- **THEN** only that row is visible

### Requirement: Event detail
Selecting a row SHALL show the detail region "Details" with one action row (Select in Components, the docs link, Show in Messaging, Router and Profiler, Elements, Sources, Editor, each when it applies, then "More actions" with the Exclude actions), an Event facts list (see "Event facts without repeats") and a Payload section only when there is a payload. There SHALL be no Component section. New rows and filter changes SHALL keep the selection.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show "Target" `button.increment` without quotes and no Type, name or time row, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "This component is no longer on the page."

### Requirement: Component link and hover highlight
The component link (and Alt+Enter on a row) SHALL call the shell's `selectComponent(componentId)`, which switches to the Components tab and selects and focuses the component's tree row. Each row of the current page, not of a loaded file, that has a `componentId` SHALL use the shared `highlight-source` attribute, so all of them follow the one `HighlightService`. The tab SHALL NOT call `highlight` directly.

#### Scenario: Link selects in Components
- **WHEN** the `<counter>` link is activated in the detail
- **THEN** the Components tab has `aria-selected="true"`, and the `counter` treeitem with that `componentId` has `aria-selected="true"` and focus

#### Scenario: Hover highlights
- **GIVEN** a fake host behind the real `HighlightService` and fake `requestAnimationFrame`
- **WHEN** a row with `componentId: 'aui-3'` is hovered, a frame runs, the row is left and another frame runs
- **THEN** the host receives `highlight({ componentId: 'aui-3' })`, then `highlight({ componentId: null })`, and a row without `componentId` requests nothing

#### Scenario: Row of an old page [unit]
- **WHEN** a row from before the reload is hovered or gets the focus
- **THEN** the host receives no `highlight` with its id

### Requirement: Catch-up, loading and error states
When the tab is shown, the UI SHALL call `getTimeline(lastSeq)` and append the result. While that call is pending, the existing rows SHALL be dimmed and a progress bar shown. A `{ error }` result SHALL show an inline `role=alert` notice with Retry. On a failed `configureTimeline`, the Record toggle SHALL show the hook's real state.

#### Scenario: Configure fails
- **WHEN** Record is activated and `configureTimeline` returns `{ error: 'boom' }`
- **THEN** an alert "Could not start recording: boom" with a Retry button is shown, and Record keeps `aria-pressed="false"`

#### Scenario: Retry
- **WHEN** Retry is activated and the call now succeeds
- **THEN** the alert disappears and Record has `aria-pressed="true"`

### Requirement: Hook config synced on show
When the tab is first shown, the UI SHALL send `configureTimeline({ layers, bufferSize })` from the persisted settings, without `recording` and before `getTimeline`, so the hook (and the store log that reads its `bufferSize`) uses the persisted size before Record is pressed. Each time the tab is shown, the UI SHALL adopt `config.recording` and `config.layers` from the `getTimeline` snapshot.

#### Scenario: Persisted settings pushed on first show
- **GIVEN** settings hold `bufferSize` 1000 and the Messages layer off
- **WHEN** the Timeline tab is first shown
- **THEN** the host receives `configureTimeline({ layers: [events, navigation, errors], bufferSize: 1000 })` with no `recording` key, before `getTimeline`

#### Scenario: Reopen while recording
- **GIVEN** the hook is recording with layers events and navigation
- **WHEN** the panel is reopened and the Timeline tab is shown
- **THEN** `getTimeline` returns `config.recording: true`, Record has `aria-pressed="true"` and is named "Stop", and only the Events and Navigation chips are pressed

### Requirement: Empty states
The list SHALL show the text of "Timeline empty text" when it is empty and not recording, and "Recording. Interact with the page." when it is empty and recording. The detail SHALL show "Select an event to see its details." when no row is selected.

#### Scenario: First open
- **WHEN** the Timeline tab is first shown with no rows
- **THEN** the not-recording empty text is shown and Clear is disabled

### Requirement: Keyboard
While focus is inside the Timeline tab, these keys SHALL work:
- Ctrl/Cmd+E toggles recording, Ctrl/Cmd+Shift+E reloads and records, Ctrl/Cmd+L clears (outside text fields) and Ctrl/Cmd+F focuses the filter.
- Escape in the filter clears it.

#### Scenario: Shortcuts scoped to the tab
- **WHEN** Ctrl+E is pressed while focus is in the Components tab
- **THEN** no `configureTimeline` call is made

#### Scenario: Record shortcut wins over the browser while the tab is shown
- **GIVEN** the Timeline tab is shown and focus is outside its root (tab bar or document body)
- **WHEN** Ctrl/Cmd+E or Ctrl+L is pressed
- **THEN** the tab handles it and calls `preventDefault()`, so Chrome does not focus the address bar

### Requirement: Keyboard in the event list
While focus is in the Timeline list or detail, these keys SHALL work:
- Up/Down, Home/End and PageUp/PageDown move the selection among the visible rows, with a roving tabindex.
- Enter moves focus to the detail, Alt+Enter goes to the component, and Escape returns from the detail to the row.
- Keys 1–5 toggle the layers while the list has focus.

#### Scenario: Arrow navigation
- **GIVEN** three visible rows with the first focused
- **WHEN** Down is pressed twice and then Home
- **THEN** the third row is selected after the two Down presses, Home selects the first, and exactly one option has `tabindex="0"`

### Requirement: Copy a row
Ctrl/Cmd+C on a focused row SHALL copy its time, layer, title and component as one tab-separated line and announce "Copied the row".

#### Scenario: Copy a row
- **WHEN** Ctrl+C is pressed on the focused `click` row of `counter`
- **THEN** the clipboard receives `12:01:03.120<TAB>Events<TAB>click<TAB>counter`

### Requirement: Stick to newest row
The newest row SHALL be on top. At the top, new rows SHALL keep the list there. Scrolled down, the rows in view SHALL stay put and a "Show N new" button at the top of the list SHALL jump back to the top, as Home does. Up/Down/Home/End SHALL follow the order on screen, and selection and focus SHALL stay on their row when newer rows arrive. Scrolling SHALL be instant when reduced motion is requested.

#### Scenario: Scrolled down
- **GIVEN** the user scrolled the list down
- **WHEN** 3 rows arrive
- **THEN** the rows in view stay in place and a "Show 3 new" button is shown at the top of the list

#### Scenario: Selection stays on its row [unit]
- **GIVEN** the second row is selected and focused
- **WHEN** 2 newer rows arrive
- **THEN** the same row is selected and focused, now fourth, and Up selects the row above it

### Requirement: Narrow layout
At a tab width below 720px, the list and detail SHALL stack vertically. At every width the Record toggle SHALL show "Record" or "Stop" and Clear SHALL show "Clear"; what does not fit follows "Timeline toolbar in a narrow pane". Below 425px of list width, the component column SHALL be hidden (it stays in the detail and the option name), and the time column SHALL show `ss.mmm` with the full time in `title`. There SHALL be no horizontal scroll.

#### Scenario: Stacked
- **WHEN** the panel viewport is resized to 600px wide
- **THEN** the detail region is below the list, and `scrollWidth <= clientWidth` on the tab

#### Scenario: Words when narrow [e2e]
- **WHEN** the panel viewport is resized to 400px wide
- **THEN** the toolbar shows the visible words "Record" and "Clear" and `scrollWidth <= clientWidth` on the tab

#### Scenario: Very narrow
- **WHEN** the panel viewport is resized to 380px wide
- **THEN** the component column is not visible, a row's time reads `03.120` with title `12:01:03.120`, the option name still ends with `counter`, and `scrollWidth <= clientWidth` on the tab

### Requirement: No timeline in the per-component inspector
The inspector, in both the Elements sidebar and the panel's Components tab, SHALL NOT render a Timeline section, and no timeline view-model state, handler or `.timeline-*` style SHALL remain in the sidebar. Timeline recording SHALL be available only in the Timeline tab. (`aurelia-panel-shell` removes the markup; this requirement guards against regressions.)

#### Scenario: Sidebar has no Timeline section
- **WHEN** `sidebar.html` renders a selected component
- **THEN** no section header named "Timeline" exists, and no Record button is present

#### Scenario: Panel inspector has no Timeline section
- **WHEN** the Components tab inspector renders a selected component
- **THEN** no section header named "Timeline" exists

### Requirement: Errors layer rows and detail
The Errors chip SHALL have the tag `ERR` and the title "Show or hide uncaught errors, failed lifecycle hooks and navigations". Error rows SHALL use the `--danger` token for their left border and title.

#### Scenario: Error row look
- **WHEN** the Errors layer is on and an uncaught error is recorded
- **THEN** its row has the `--danger` left border and title, and the chip reads `ERR`

### Requirement: Error row detail
Selecting an error row SHALL show, in the Details section, the message, source and code as properties, an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for the row's `site` that calls `openSourceSite(site)`, a docs link (new tab) when the row's `detail.docs` is set, after "Select in Components" in the action row and reading "<code> docs" ("AUR0507 docs") when the row has a code, else "Docs", and the stack as a list of frame links (see "Stack frames are links").

#### Scenario: Error row detail
- **GIVEN** an error row with a stack and a site in `broken-widget.ts` line 5
- **WHEN** it is selected and "Open broken-widget.ts:5 in Sources" is activated
- **THEN** `openSourceSite` is called with that site, and no Docs link is shown

#### Scenario: Docs link first [unit]
- **WHEN** an error row with code `AUR0507` and an Aurelia docs URL is selected
- **THEN** the first control of the action row is "Select in Components" when the row has a component, and the next one a link "AUR0507 docs"

### Requirement: Stack frames with Sources and Editor
The shared stack trace (Timeline detail, Store "Dispatched from", Messaging "Published from") SHALL render each frame with its function name (or "(anonymous)"). Frames from the extension (`chrome-extension://`, `/build/hook.js`) SHALL be left out. More than 50 frames SHALL end with "… <n> more frames". Framework frames fold as in "Framework frames folded".

#### Scenario: Extension frames hidden [unit]
- **WHEN** the stack contains a `chrome-extension://…/build/hook.js` frame
- **THEN** that frame is not listed

### Requirement: Stack frame links
A stack frame with a URL SHALL also have a link `<file>:<line>` (`aria-label` "Open <file> line <line> in Sources", title "Open in Sources") that opens Sources, original file first, and an icon-only `nav-action` Editor button (`aria-label` "Open <file> line <line> in editor", title "Open in your editor") that opens the editor.

#### Scenario: Editor button [unit]
- **WHEN** the user activates the Editor button on a frame
- **THEN** the editor opener is called with `{ kind: 'site', site }` for that frame and Sources is not called

#### Scenario: Frame opens the original [e2e]
- **WHEN** the broken widget error row is selected in the real DevTools panel and the user activates the `broken-widget.ts` frame link
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`

#### Scenario: Editor opens the original [e2e]
- **WHEN** a Custom URL editor is set and the user activates the Editor button on the broken widget's `binding` frame
- **THEN** the editor is asked to open `src/components/broken-widget.ts`

### Requirement: Reveal the event target in Elements
In the detail of an `events` row with a target, the Details section SHALL have a `nav-action` button "Elements" with `aria-label` "Reveal <target> in Elements", first in the open actions at the right end of the links line. It SHALL select the recorded target element in the Elements panel, on Aurelia 1 and Aurelia 2. When the element is gone it SHALL announce "This element is no longer on the page.". Rows without a target SHALL have no button.

#### Scenario: Click target revealed [e2e]
- **WHEN** the user records a click on a fixture button, selects that row and activates its Reveal button
- **THEN** the Elements panel's selected node is that button

#### Scenario: Aurelia 1 click target revealed [e2e]
- **WHEN** on the v1 fixture the user records a click on `button.scope-ping`, selects that row and activates "Elements"
- **THEN** the Elements panel's selected node is that button

#### Scenario: Element gone [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }`
- **THEN** "This element is no longer on the page." is announced

#### Scenario: Aurelia 1 row target kept [unit]
- **WHEN** an Aurelia 1 Listener (`click.trigger`) handles a click while the DOM events layer records
- **THEN** `getTimelineTarget(<that row id>)` returns the listener's element

### Requirement: Visible reveal failure
A failed Reveal of an event target SHALL show its text in the detail under the links until the selection changes, besides the announcement: "This element is no longer on the page." for a gone element, else "Could not reveal the element in Elements: <error>".

#### Scenario: Gone element shown [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }` after "Elements" is activated
- **THEN** the detail shows "This element is no longer on the page." and selecting another row removes it

### Requirement: Show a navigation row in the Router
The detail of a `navigation` row SHALL have a button "Show in Router". It SHALL open the Router tab with the same navigation selected in History when the row has a navigation id that History lists, else the route matching the row's path in Routes. The path comes from `detail.instructions`, else from `detail.to` (an Aurelia 1 URL, whose hash route counts when it starts with `#/`), without query, hash and leading slashes.

#### Scenario: Navigation selected in History [e2e]
- **WHEN** the user records a fixture navigation, selects its navigation row and activates "Show in Router"
- **THEN** the Router tab is active and the History item marked current has the row's navigation id

#### Scenario: Aurelia 1 navigation selected in History [e2e]
- **WHEN** the user records a navigation in the Aurelia 1 fixture, selects its "Navigated to /about" row and activates "Show in Router"
- **THEN** the Router tab is active and the History item marked current has the row's navigation id

#### Scenario: Aurelia 1 history row [unit]
- **WHEN** an Aurelia 1 row with `detail.to` `http://localhost:4175/#/users` is shown in the Router
- **THEN** `showNavigation` receives `{ path: 'users' }` without an id

### Requirement: Show a moment from another tab
The Timeline tab SHALL expose `showMoment(t)`: it SHALL select, scroll into view and focus the row with the smallest time distance to `t` within 1,000 ms, first clearing a text filter or turning on a layer that hides it. With no row within 1 s it SHALL announce "The Timeline has no events from this moment. Record in the Timeline, then dispatch again.".

#### Scenario: Nearest row [unit]
- **WHEN** rows exist at t = 1000, 1400 and 2600 and `showMoment(1500)` runs
- **THEN** the row at 1400 is selected

#### Scenario: Hidden by the filter [unit]
- **WHEN** the nearest row is hidden by the text filter
- **THEN** the filter is cleared and the row is selected

#### Scenario: Nothing near [unit]
- **WHEN** no row is within 1 s
- **THEN** the sentence is announced and the selection is unchanged

### Requirement: Show subscribers from a message row
The detail of a selected Message row SHALL show "Show in Messaging" (title "Show the subscribers of <channel> in Messaging") after "Select in Components" in the action row. It switches to the Messaging tab, filters by the exact channel (or the message class label), selects that name and focuses the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line. Other rows SHALL not show the button.

#### Scenario: Link opens Messaging [e2e]
- **WHEN** the user selects the `counter:changed` Message row and activates "Show in Messaging"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and that row is selected and focused

#### Scenario: Same style as the other links [unit]
- **WHEN** a Message row without a component is selected
- **THEN** the first button of the first links line has the class `text-btn` and the text "Show in Messaging", in the line that also holds "Show in Router" and "Show in Profiler" when they apply

### Requirement: Event section words
The Details section of the detail SHALL start with a "Type" row holding the row's type word (as in "Row type words") and, for Message rows, a "Subscribers" row with the subscriber count, "0" included. It SHALL not show the layer id or a `listeners` field.

#### Scenario: Message row [unit]
- **WHEN** a Message row with 2 subscribers is selected
- **THEN** the Details section shows "Type" "Message" and "Subscribers" "2", and no row named `layer` or `listeners`

### Requirement: Show new rows button words
While new rows arrived above the visible part of the list, the button SHALL read "Show <n> new" with `aria-label` "Show <n> new events".

#### Scenario: Three new rows [unit]
- **WHEN** three rows arrive while the list is scrolled down
- **THEN** the button reads "Show 3 new"

### Requirement: Timeline event list
The list SHALL be a `listbox` named "Timeline events" with one `option` per visible row, newest first. Each option's accessible name SHALL be `"<HH:MM:SS.mmm>, <chip name>, <title>, <component or ->[, <N.N> ms]"`. Each row SHALL show its type word (see "Row type words"). A row with a duration SHALL show it after its title (see "Row duration text").

#### Scenario: Pushed row appears
- **WHEN** the host delivers a `timeline` HookEvent with `{ layer: 'events', title: 'click', componentName: 'counter' }`
- **THEN** an option named like `"12:01:03.120, DOM events, click, counter"` with the type text `DOM event` is added at the top

### Requirement: Show in Profiler
A selected Timeline row whose time lies inside an activity of the profile shown in the Profiler SHALL offer a text button "Show in Profiler" (`aria-label` "Show in Profiler: <title>") that switches to the Profiler, selects that activity and the deepest row whose span contains the time (the navigation row for a navigation row). Other rows SHALL not render the button.

#### Scenario: Inside a profile [unit]
- **GIVEN** the Profiler shows an activity from 1,000 to 1,412 ms with a navigation row
- **WHEN** the Timeline's folded "Navigated to /users/1" row at 1,000 ms is selected
- **THEN** "Show in Profiler" is shown and selects that activity and its navigation row

#### Scenario: Outside [unit]
- **WHEN** a row at 5,000 ms, outside every activity, is selected
- **THEN** there is no "Show in Profiler" button

### Requirement: Stored Lifecycle layer dropped
Layer settings stored before this change that contain `lifecycle` SHALL load without an error, without that layer and with the other layers as stored.

#### Scenario: Old settings [unit]
- **GIVEN** stored layers `['events', 'lifecycle', 'errors']`
- **WHEN** the Timeline loads its settings
- **THEN** the Events and Errors chips are on and there is no Lifecycle chip

### Requirement: No duplicate rows after navigations
The Timeline SHALL show each hook row at most once per document. It SHALL lower its read position only when the hook's `timeOrigin` changed.

#### Scenario: Three router navigations [unit]
- **GIVEN** a recording with the rows of seq 1 to 3
- **WHEN** a snapshot with the same `timeOrigin` and rows 1 to 7 arrives after a same-document navigation
- **THEN** the list has 7 rows and the Navigation chip reads "Navigation 7"

#### Scenario: Real DevTools [e2e]
- **WHEN** the user records on `/old-users`, then clicks About, User 1 and Home
- **THEN** the list has one "Page loaded at /old-users → /users/1" row and three "Navigated to" rows and no "Navigating to" row

### Requirement: Navigation row words
Navigation rows SHALL read "Navigating to <path>…" while the navigation runs (see "One row per navigation"), then "Navigated to <path>", "Navigated to <path> (redirected from <from>)", "Navigation to <path> cancelled" or "Navigation to <path> failed: <error>". The Component column of a "Navigated to" row SHALL show the routed component as a link that selects it in Components.

#### Scenario: User page [e2e]
- **WHEN** the user clicks "User 1" while recording
- **THEN** a row reads "Navigated to /users/1" and its Component column shows `user-detail`

### Requirement: Aurelia 1 navigation rows read like Aurelia 2
On Aurelia 1 the Timeline SHALL show router navigations with the words of "Navigation row words" and the routed component in the Component column, and SHALL show no `pushState` row for a router link and no `popstate` row for Back.

#### Scenario: Two links [e2e]
- **WHEN** the user records on the v1 fixture and clicks About, then User 1
- **THEN** the list has exactly two "Navigated to" rows, no "Navigating to" row, no `pushState` row, and "Navigated to /users/1" shows `user-detail` in the Component column; its `<user-detail>` link selects `user-detail` in Components

#### Scenario: Back [e2e]
- **WHEN** the user then goes back
- **THEN** a second "Navigated to /about" row is added and no `popstate` row

### Requirement: Navigation row detail
The Details section of a navigation row SHALL list "From" (the path of the finished navigation before it), "Path", "Trigger" ("back or forward" or "link or code"), "Components" (routed components from the root, joined by " > "), and "Redirected from" and "Error" when present. "From" SHALL be left out unless the recording holds that row, of the same page, and by the router's numbers no navigation between them is missing. Its Payload section SHALL start closed.

#### Scenario: Back button [unit]
- **WHEN** a navigation row with trigger `popstate` is selected
- **THEN** the Details section shows "Trigger" "back or forward"

#### Scenario: Page before [unit]
- **WHEN** a navigation to `/about` follows one to `/`
- **THEN** the first facts are "From" "/" and "Path" "/about", and Payload is closed

#### Scenario: First navigation [unit]
- **WHEN** no finished navigation stands before the row
- **THEN** there is no "From"

#### Scenario: A navigation was not recorded [unit]
- **WHEN** navigation 2 to `/` and navigation 4 to `/about` are in the list and 3 is not
- **THEN** the row to `/about` has no "From"

#### Scenario: Page load on Aurelia 1 [unit]
- **WHEN** Record was pressed after an Aurelia 1 page had loaded and the first navigation follows
- **THEN** it has no "From", because the count starts with our script

### Requirement: Warnings chip and detail
The Types toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for left border, type and title, as Error rows do with `--danger`, and a row with a count above 1 SHALL end with " (<n> times)", as every merged row does. Selecting one SHALL show "Open in Sources" for its first app frame and the stack list, without the repeats "Warning detail without repeats" removes.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2` and `detail.message` "[DEV:aurelia] Fixture warning: check"
- **WHEN** it is selected
- **THEN** the row title ends with " (2 times)", the Details have no Message fact and there is no "Printed" line

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2 times)"

### Requirement: New layers start on
The Timeline tab SHALL remember the layers the user turned off, not the layers that are on, so a layer added in a later version starts on. A layer list saved by an older version SHALL be read once: the layers it could have named and did not name are off, every other layer is on.

#### Scenario: Saved before Warnings existed [unit]
- **GIVEN** `au-devtools.timeline.layers` holds `["events","navigation","errors"]` and no off-list is stored
- **WHEN** the Timeline tab activates
- **THEN** DOM events, Navigation, Errors and Warnings are on, Event bus is off, and the stored off-list is `["event-bus"]`

#### Scenario: Warnings turned off stays off [unit]
- **GIVEN** the user turned Warnings off
- **WHEN** the Timeline tab activates again
- **THEN** Warnings is off and the other layers are unchanged

#### Scenario: Nothing saved [unit]
- **WHEN** no layer preference is stored
- **THEN** every layer is on

### Requirement: Hidden Timeline keeps rows without scrolling
While the Timeline is not the shown tab, or the panel is hidden, rows that arrive SHALL be kept in the buffer and the selection SHALL stay on its row, but the list SHALL NOT scroll and the "Show N new" count SHALL NOT change. When shown again, a list that was at the top SHALL show the newest row; a list that was scrolled down SHALL keep its place and show "Show N new" for the rows that arrived.

#### Scenario: Rows while hidden [unit]
- **GIVEN** the list is at the top and Components is shown
- **WHEN** 5 rows arrive and the user shows Timeline
- **THEN** the 5 rows are in the list, no scroll happened while hidden, and the newest row is on top

### Requirement: Long Timeline renders a window of rows
When the Timeline list has more than 300 visible rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over one `aria-hidden` spacer that keeps the full scroll height. With 300 visible rows or fewer it SHALL render every visible row.

#### Scenario: Many rows keep the DOM small [e2e]
- **WHEN** 3000 rows are recorded and the Timeline is shown
- **THEN** fewer than 100 `.timeline-row` elements are in the page

### Requirement: Off-screen Timeline rows are reachable
Keyboard moves, selection from another tab, the tab stop and "Show N new" SHALL scroll their row into view before focusing it. Each rendered option SHALL have `aria-setsize` (the visible row count) and `aria-posinset` (its position).

#### Scenario: Arrow past the window [unit]
- **GIVEN** 5000 rows with the last rendered row selected
- **WHEN** the user presses Down
- **THEN** the list scrolls, the next row is rendered, selected and focused

#### Scenario: Position for screen readers [unit]
- **WHEN** the list is scrolled to row 1200 of 5000
- **THEN** that option has `aria-posinset` 1200 and `aria-setsize` 5000

### Requirement: Rows lost in the stream are pulled
When a pushed batch reports dropped stream events, or its first new row's sequence number is more than one past the last row the tab has, the Timeline SHALL read the rows after its last row from the hook instead of appending past the gap, with one read in flight and one more read if another gap arrives during it.

#### Scenario: Dropped count [unit]
- **WHEN** a batch reports 3 dropped events while the tab has rows up to seq 10
- **THEN** the tab reads the timeline after seq 10 once and shows every returned row once

#### Scenario: Sequence gap [unit]
- **WHEN** the tab has rows up to seq 10 and a batch brings seq 14 and 15
- **THEN** the tab reads the timeline after seq 10 once instead of appending 14 and 15

#### Scenario: Burst ends complete [e2e]
- **WHEN** about 4000 rows are recorded in a tight click loop
- **THEN** the panel's row count equals the hook's buffered row count once the loop ends

### Requirement: Moved repeats keep the place
When a repeated warning moves to the top from a position above the first row in view, the Timeline SHALL keep the rows in view where they were, shifting only by the rows that are new above the view.

#### Scenario: Repeat from above the view [unit]
- **GIVEN** the list is scrolled down and a warning row sits above the view
- **WHEN** the warning repeats
- **THEN** `scrollTop` does not change and the first row in view is the same row

### Requirement: Change row words
A watched-change row SHALL show the type word "Change" and `<old> → <new>` as its summary, and its detail SHALL show the old and new value as property rows. The DOM events chip title SHALL say that it also shows watched property changes.

#### Scenario: Two clicks on a watched counter [e2e]
- **WHEN** Log changes is on for the counter's `value`, the Timeline records and + is clicked twice
- **THEN** two Change rows read `1 → 2` and `2 → 3`

### Requirement: Set from on a change
The details of a Change row SHALL show "Set from <file>:<line>" of the original source, with Open in Sources and Open in editor in the action row, when the line of app code that wrote the value is known, and nothing about it otherwise. Without a source map file and line are those of the built file. An original in Aurelia or `node_modules` counts as not known. In a loaded file it is "Recorded at <file>" without a line, because nothing can look it up.

#### Scenario: Known writer [e2e]
- **WHEN** the Timeline records, `value` is watched and `Counter.increment` sets it
- **THEN** the details of its Change row read "Set from" with the original file and line

#### Scenario: Unknown writer [unit]
- **WHEN** a Change row has no place
- **THEN** its details have no "Set from" and no Sources and Editor

#### Scenario: Aurelia inside the bundle [unit]
- **WHEN** the source map places the write in `node_modules/@aurelia/runtime`
- **THEN** the details have no "Set from"

#### Scenario: Loaded file [unit]
- **WHEN** a loaded file has a Change row whose place is line 3 of `app.ts`
- **THEN** its details read "Recorded at app.ts"

### Requirement: First rows after Reload and record
After Reload and record the Timeline SHALL show every row the reloaded page recorded from its start, the first page load navigation row included; when the panel's first read after the reload finds no hook or no rows, it SHALL read again until the hook answers or the navigation retry gives up.

#### Scenario: Empty first read [unit]
- **WHEN** the first buffer read after a reload answers with no rows and the next read answers with the `Page loaded at /` row
- **THEN** the Timeline list shows the `Page loaded at /` row

#### Scenario: Aurelia 1 initial route every time [e2e]
- **WHEN** the user presses Reload and record on the Aurelia 1 fixture, 25 times in a row
- **THEN** each time the Timeline shows "Navigation Page loaded at /"

### Requirement: Duration threshold in the filter
The Timeline filter SHALL read one duration token `>N`, `> N`, `>Nms` or `>=N` anywhere in its text and SHALL then show only rows whose duration is at least N milliseconds, hiding rows without a duration; the rest of the text SHALL filter as before, and a malformed token SHALL be plain text.

#### Scenario: Token forms [unit]
- **WHEN** the filter text is `click >5ms`, `>=2`, `> 5` or `>x`
- **THEN** the threshold is 5 with text `click`, 2, 5, and none with text `>x`

#### Scenario: Threshold hides short rows [unit]
- **WHEN** the rows last 2 ms, 8 ms and none, and the filter is `>5`
- **THEN** only the 8 ms row shows, also for rows that arrive while the filter is set

#### Scenario: Aurelia 2 threshold [e2e]
- **WHEN** on the v2 fixture the user records, clicks the slow button and the counter, and filters `>20`
- **THEN** only the slow button's row is listed

#### Scenario: Aurelia 1 threshold [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** only the slow button's row is listed

### Requirement: Row duration text
A Timeline row with a duration SHALL show it muted after its title as in the Profiler ("One notation" of `devtools-panel`), and its accessible name SHALL include it.

#### Scenario: Muted duration [unit]
- **WHEN** a click row has a duration of 12.43
- **THEN** the row shows "12 ms" after its title and its label ends with ", 12 ms"

### Requirement: Docs link only to Aurelia docs
An error row's Docs link SHALL be set only from an `https://` URL on an Aurelia docs host that Aurelia 1 or 2 error messages use; any other URL in the message SHALL give no Docs link.

#### Scenario: Aurelia docs URL [unit]
- **WHEN** an error message holds an AUR code and an Aurelia docs URL
- **THEN** the row's `detail.docs` is that URL

#### Scenario: Other URL [unit]
- **WHEN** an error message holds `https://evil.example/x`
- **THEN** the row has no `detail.docs` and the Details section shows no Docs link

### Requirement: Plugins chip
The Types toolbar SHALL show a sixth chip "Plugins" (hint "Rows added by Aurelia plugins", key 6) only when a registered plugin has `timeline` (`getPlugins()` lists `hasTimeline`) or the page lists the built-in i18n or Validation plugin. It SHALL be on by default and persist like the other chips; while it is shown, "All types are off." needs it off too and Show all turns it on. Plugin rows SHALL show the plugin label as their tag.

#### Scenario: No timeline plugin [unit]
- **WHEN** no plugin has `timeline` and the page has neither the built-in i18n nor the Validation plugin
- **THEN** the toolbar has the five chips Events, Messages, Navigation, Errors and Warnings

#### Scenario: Built-in plugins [unit]
- **WHEN** `getPlugins()` lists only `au:i18n` with `hasTimeline` false
- **THEN** the toolbar shows the Plugins chip

#### Scenario: Plugin rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records and presses Add item in the Plugins tab
- **THEN** the Timeline shows the Plugins chip and a row "Item added" tagged "V1 Cart"

#### Scenario: Plugin rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records, presses Add item, then turns the Plugins chip off and presses Add item again
- **THEN** one row "Item added" tagged "Cart" is shown and the second press adds none

### Requirement: Duration column header
The Timeline list header SHALL label the duration column "Duration"; the column SHALL have a fixed width so the header lines up with the duration cells.

#### Scenario: Header [unit]
- **WHEN** the Timeline tab renders rows
- **THEN** the list header contains "Duration"

### Requirement: Chip counts follow the text filter
Each layer chip SHALL show its count in parentheses behind its name, and nothing at 0. While a text filter is set, the count SHALL count only the rows that pass the text filter, and its title SHALL say "N shown with the current filter".

#### Scenario: Filtered counts [unit]
- **GIVEN** 12 event rows of which 2 match `click`
- **WHEN** the filter is `click`
- **THEN** the Events chip reads "Events (2)", a chip that is off counts its matching rows the same way, and the list shows the matching rows of the chips that are on

#### Scenario: Filtered counts on the fixture [e2e]
- **WHEN** three counter clicks are recorded on the v2 fixture and the filter is `click`
- **THEN** the Events chip reads "Events (3)", its title ends with "3 shown with the current filter", and the Messages chip shows no count

### Requirement: One value pair in a change detail
The detail of a watched-change row SHALL show the typed payload values and SHALL NOT repeat them as `from` and `to` strings; a change whose payload has no `oldValue` and `newValue` SHALL keep `from` and `to`.

#### Scenario: Number change [unit]
- **WHEN** a watched change from 7 to 8 is selected
- **THEN** the detail shows `oldValue: 7` and `newValue: 8` as numbers and no `from` or `to` row

### Requirement: Caused by in Event detail
When the selected Timeline row has a cause, Details SHALL show one line "Caused by <cause>" (with " ← <parent>" if any). While the causing row is in the buffer, the cause SHALL have the words of Messaging ("click → counter.increment()"), the element in its title, and link to that row; else the line SHALL read "Caused by <label> (no longer in the Timeline)" without a link. No cause key in the property list or Copy. Aurelia 1 and Aurelia 2.

#### Scenario: Link selects the causing row [unit]
- **WHEN** the selected publish row's cause is the click row `tl-4`, which is in the buffer, and the user activates "Caused by click → counter.save()"
- **THEN** row `tl-4` becomes the selected row

#### Scenario: Without a handler [unit]
- **WHEN** the causing row is a publish, a navigation or an event without a readable handler
- **THEN** the line has its label, "Caused by publish a", as a link

#### Scenario: Dropped cause [unit]
- **WHEN** the selected row's cause row is no longer in the buffer
- **THEN** the line reads "Caused by click button.save (no longer in the Timeline)" and is not a link

#### Scenario: No raw key [unit]
- **WHEN** a row with a cause is selected and the user copies it
- **THEN** neither the property list nor the copied text holds a `cause` or `causedBy` key

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the user records, clicks a publishing button and selects the publish row, on both fixtures
- **THEN** "Caused by click → counter.increment()" shows and activating it selects the click row

### Requirement: Save the Timeline
The Timeline toolbar SHALL offer "Save", which writes the panel's Timeline rows to a JSON file with the format tag `aurelia-devtools-timeline`, version 1, the save time, the page URL and Aurelia version, the dropped count and the rows with their causes. Values under keys that match the hide-secrets setting SHALL be written as `[hidden]`. Save SHALL be hidden while there are no rows; Load stays. Aurelia 1 and Aurelia 2.

#### Scenario: File content [unit]
- **WHEN** the rows hold an event-bus row whose payload has a `password` field and a row with a cause, and the user saves
- **THEN** the file has the format tag and version 1, the `password` value is `[hidden]`, and the row's `cause` is kept

#### Scenario: Nothing to save [unit]
- **WHEN** the Timeline has no rows
- **THEN** "More actions" has Load… and no Save

### Requirement: Hidden values beside a name in a saved Timeline
A saved Timeline SHALL also hold `[hidden]` in place of the old and new value of a watched property whose name matches the hide-secrets setting, of a message payload without keys of its own whose channel matches, and of a matching query parameter in any text of the file. Aurelia 1 and Aurelia 2.

#### Scenario: Watched property and channel [unit]
- **WHEN** the rows hold a change of `search.apiToken` and a text sent on `token:changed`, and the user saves
- **THEN** the file holds neither value

#### Scenario: Address [unit]
- **WHEN** a navigation row's path is `/a?token=d1&tab=b` and the user saves
- **THEN** the file holds `/a?token=[hidden]&tab=b`

### Requirement: Typed secrets are not recorded
For an event from a password field, or from a field whose name, id or autocomplete matches the hide-secrets setting, the Timeline SHALL record `[hidden]` in place of the key, the code and the field's value. For a password field this SHALL hold with an empty setting too. Aurelia 1 and Aurelia 2.

#### Scenario: Password field [unit]
- **WHEN** a recorded `keyup` handler gets an event from an `<input type="password">`
- **THEN** the row's `key`, `code` and `target.value` are `[hidden]`

#### Scenario: Password field in Chrome [e2e]
- **WHEN** the user records an event from a password field and saves, on both fixtures
- **THEN** neither the recorded rows nor the file hold the typed text

### Requirement: Load a saved Timeline
The Timeline toolbar SHALL offer "Load…", which opens a saved Timeline file into a read-only view with the usual filters, layers and Details. While a file is loaded, recording, Reload and record, Clear and Save SHALL NOT be offered, and a line SHALL say "Loaded from <file>, saved <date> from <url>" with a "Close" button (title "Close the file and show the live Timeline"). A file that is not a Timeline file, is newer or is larger than 20 MB SHALL show a message and leave the view as it was.

#### Scenario: Loaded view [unit]
- **WHEN** the user loads a valid Timeline file with 3 rows
- **THEN** the list shows those 3 rows, the loaded line and "Close", and no Record, Clear or Save button

#### Scenario: Back to live [unit]
- **WHEN** live rows arrived while a file was loaded and the user activates "Close"
- **THEN** the list shows the live rows, including the ones that arrived meanwhile

#### Scenario: Not a Timeline file [unit]
- **WHEN** the user loads a profile file
- **THEN** the message "This file is not an Aurelia DevTools Timeline." shows and the live rows stay

#### Scenario: Save and load in Chrome [e2e]
- **WHEN** the user records clicks on the fixture, saves the Timeline and loads the file in the panel, on both fixtures
- **THEN** the loaded rows match the saved ones, "Caused by" selects a loaded row, and "Close" returns to the live Timeline

### Requirement: Exclude from Event detail
The Details section SHALL offer "Exclude this event" (title "Stop recording <title> (<type>)"), which adds an event rule for the row's layer and title, and, when the row names a component, "Exclude <name>", which adds a component rule. Each SHALL announce "<name> rows will not be recorded". The rules SHALL be saved and apply to new rows at once, with or without the panel open, and after a reload. A loaded Timeline file SHALL NOT be filtered.

#### Scenario: Exclude an event [unit]
- **WHEN** the user selects an `input` row and clicks "Exclude this event"
- **THEN** the rule `{ on: 'event', layer: 'events', title: 'input' }` is saved and the announcement reads "input rows will not be recorded"

#### Scenario: New rows excluded [e2e]
- **WHEN** the user excludes the `click` event on the Aurelia 2 and the Aurelia 1 fixture and clicks the counter again
- **THEN** no new `click` row appears and the rows from before stay

#### Scenario: Title of the button [unit]
- **WHEN** a `click` row of the DOM events is selected
- **THEN** the title of "Exclude this event" is "Stop recording click (DOM event)"

### Requirement: Exclude rule chips
While Timeline rules exist, a list labelled "Not recorded" under the toolbar SHALL show one chip per Timeline rule, with a × button labelled "Record <name> again" that removes the rule and announces "<name> rows recorded again". The list SHALL be hidden when there is no Timeline rule.

#### Scenario: Remove a rule [unit]
- **WHEN** the `input` rule exists and the user clicks its × button
- **THEN** the rule is removed from the saved rules and the chip list is hidden

### Requirement: Timeline counts in the status bar
The status bar SHALL show "N events" for the kept rows and, while chips or the filter hide rows, "N shown"; the filter's count SHALL stand in its search row.

#### Scenario: Filtered [unit]
- **WHEN** 40 events are kept and the filter `click` matches 6
- **THEN** the count in the search row reads "6 matches" and the status bar "40 events" and "6 shown"

### Requirement: Blank component cell
A row without a component SHALL leave the Component cell blank, not "-".

#### Scenario: Message row [unit]
- **WHEN** an event bus row has no component
- **THEN** its Component cell's text is empty

### Requirement: Event facts without repeats
The Event facts SHALL leave out every fact whose value the row already shows (type tag, title, time, component) and every `detail` value equal to the title. Labels of the extension's own keys SHALL be sentence case; app keys and values stay as they are, Subscribers 0 included.

#### Scenario: Message row without repeats [unit]
- **WHEN** an event-bus row titled `counter:changed` with `detail` `{ channel: 'counter:changed', subscribers: 0 }` is selected
- **THEN** the Event facts have "Subscribers" 0 and no Channel, Type, name or time row

### Requirement: Framework frames folded
In the shared stack trace a run of two or more consecutive frames whose URL is a framework file (`FRAMEWORK_URL` in `src/shared/stack.ts`) SHALL fold into one collapsed row "<n> framework frames", a button with `aria-expanded` that lists them when expanded. Above the first app frame a single one SHALL fold too ("1 framework frame"); elsewhere it SHALL stay a plain frame. A frame without a place that follows a framework frame SHALL join the fold.

#### Scenario: Framework frames folded [unit]
- **WHEN** a stack has an app frame, then 7 frames from `/node_modules/.vite/deps/aurelia.js`, then an app frame
- **THEN** it shows the app frame, a collapsed "7 framework frames" button and the app frame, and expanding it lists the 7 frames

#### Scenario: One frame above yours [unit]
- **WHEN** a stack starts with one framework frame, a native frame and then `store-panel.ts`
- **THEN** the first line is a collapsed "2 framework frames" and the next `store-panel.ts`

### Requirement: Folded navigation keeps its causes
A cause that names the end row of a folded navigation SHALL resolve to the folded row, so "Caused by" links still select it.

#### Scenario: Cause names the end row [unit]
- **WHEN** a navigation folded from start row `r1` and end row `r2`, and an update row whose cause names `r2`, are in the list
- **THEN** the update row's "Caused by" link selects the folded row `r1`

### Requirement: One row per navigation
The Timeline tab SHALL fold a navigation's start row into its end, cancel or error row with the same `detail.id`, for pushed, pulled and loaded rows. The start row SHALL keep its id, time and place and take the end row's title, `detail`, payload and duration; the end row SHALL not be added. Until its end arrives the start row SHALL read "Navigating to <path>…". An end row without its start SHALL be added as it is. `getTimeline()` keeps both rows.

#### Scenario: Fold [unit]
- **WHEN** a "Navigating to /users/1" row with `detail.id` 3 at 1,000 ms and then a "Navigated to /users/1" row with `detail.id` 3 and duration 8 arrive
- **THEN** the list has one row at 1,000 ms titled "Navigated to /users/1" with 8.0 ms, the Navigation chip reads "Navigation 1"

#### Scenario: Running [unit]
- **WHEN** only the start row has arrived
- **THEN** the row reads "Navigating to /users/1…"

#### Scenario: Start missing [unit]
- **WHEN** a "Navigated to /about" row arrives whose start row is not in the list
- **THEN** it is added as its own row

#### Scenario: Real DevTools [e2e]
- **WHEN** the user records on either fixture and clicks About
- **THEN** the list has one "Navigated to /about" row and no "Navigating to /about" row

### Requirement: Causes in the error row detail
An error row whose error has `causes` SHALL show one "Cause: <message>" line per cause, in order, after the message in the Details section.

#### Scenario: Causes in the error row detail [unit]
- **WHEN** an error row with `causes: ['network down', 'socket closed']` is selected
- **THEN** the detail shows "Cause: network down" and then "Cause: socket closed"

### Requirement: Event detail header
The event detail SHALL start with the shared head (see `devtools-panel` "One detail head"): the selected row's full title, wrapping, with the actions beside it, then a muted line "<time> · <type word>", before the Details section, so a title cut in the row can be read in full.

#### Scenario: Event detail header [unit]
- **WHEN** an error row titled "AUR0000: fixture failure with a long message that the Name column cuts" is selected
- **THEN** the detail's head has that full title and the line below it holds its time and "Error"

### Requirement: Shown Timeline follows a stop it did not make
While the Timeline tab is shown and recording, the panel SHALL re-read the hook's recording state about 2 s after the last row batch and every 2 s while no rows come, and SHALL show Record released when the hook no longer records (an agent's `aurelia_timeline stop`). The re-read SHALL run only while the tab is shown and recording.

#### Scenario: Agent stop while shown [unit]
- **WHEN** the Timeline tab is shown and recording, the hook's recording stops without the panel, and 2 s pass with no rows
- **THEN** the tab shows Record released and the shell's Timeline recording state is off

#### Scenario: No re-read while hidden [unit]
- **WHEN** the Timeline tab is hidden while recording and 10 s pass
- **THEN** no recording-state read is made

#### Scenario: Agent stop in Chrome [e2e]
- **WHEN** on both fixtures the Timeline tab is shown, an agent executes `aurelia_timeline` `start`, the user clicks the counter and the agent executes `stop`
- **THEN** within 5 s the tab's Record button is released without switching tabs

### Requirement: Restore old value
The Details section of a watched-change row SHALL offer "Restore old value" in its more menu when the row is from the live page, names a component still on the page and a plain top-level property, and its old value is a number, boolean, `null` or a recorded string. It SHALL count only when it previews to the recorded `from` text. It SHALL write that value through the property write the inspector uses and announce "Restored <prop>". Otherwise the item SHALL NOT be shown. Aurelia 1 and 2.

#### Scenario: Restore a number [unit]
- **WHEN** a watched change of `app.count` from 7 to 8 is selected and the user picks "Restore old value"
- **THEN** `setPropertyById(<app id>, 'count', 7)` is called and "Restored count" is announced

#### Scenario: Not for objects [unit]
- **WHEN** a watched change whose old value is an object, or a Date shown unquoted, is selected
- **THEN** the more menu has no "Restore old value"

#### Scenario: Not for loaded files [unit]
- **WHEN** a watched change from a loaded Timeline file is selected
- **THEN** the more menu has no "Restore old value"

#### Scenario: Restore in Chrome [e2e]
- **WHEN** on both fixtures the user logs changes of the root's count, records, clicks increment, selects the change row and picks "Restore old value"
- **THEN** the page shows the old count and a new change row appears

### Requirement: Failed restore says why
When the restore write fails (for example a getter without a setter, which the panel cannot tell apart), the Details section SHALL show "Could not restore <prop>: <reason>" and announce it.

#### Scenario: Failed write [unit]
- **WHEN** the write returns `{ error }`
- **THEN** the Details section shows "Could not restore <prop>: <error>"

### Requirement: Warning detail without repeats
A warning's Details SHALL NOT show a Message equal to the title once "[DEV:aurelia] " is stripped, SHALL NOT show a Code the title already contains, and SHALL NOT say how often it was printed (the title's "(<n> times)" says it).

#### Scenario: Code in the title [unit]
- **WHEN** a warning titled "AUR0001: ..." with `detail.code` "AUR0001" is selected
- **THEN** the Details show no Code fact

### Requirement: Error origin in words
An error row's Details SHALL name its origin as "Raised in" with "lifecycle hook", "navigation", "unhandled promise rejection" or "uncaught error", not as "Source" with the recorded value.

#### Scenario: Lifecycle error [unit]
- **WHEN** an error row with `detail.source` "lifecycle" is selected
- **THEN** the Details show "Raised in" "lifecycle hook" and no "Source" fact

### Requirement: Recording state follows a change at once
The hook SHALL emit `timeline-config` with the recording flag whenever recording turns on or off, also when an agent's tool or the page turns it. The Timeline tab SHALL show the new state when the event arrives, without waiting for the quiet window. Aurelia 1 and Aurelia 2.

#### Scenario: Agent stops recording [unit]
- **GIVEN** the panel shows Record pressed
- **WHEN** an agent's `aurelia_timeline` stop turns recording off
- **THEN** the hook emits `timeline-config` with `recording: false`, and the Record button's `aria-pressed` is "false" on the next event batch

### Requirement: Save and Load icons as in Chrome
Where the Timeline or the Profiler shows Load… as a button, because a file is open, the button SHALL show an arrow up out of a tray, as Chrome's Performance and Network panels do. The label SHALL stay. The entries of "More actions" have no icons.

#### Scenario: Directions [manual]
- **WHEN** QA compares the Load… button of an opened file with Chrome's Network and Performance panels
- **THEN** the arrow points the same way

### Requirement: Timeline toolbar in a narrow pane
At every width Save and Load… SHALL stand in the "More actions" menu after Clear. Each SHALL be reachable by keyboard and SHALL exist once in the tab order. No control SHALL overlap another: the toolbar, the layers and the exclude chips SHALL NOT be squeezed below their own height.

#### Scenario: At 280 px [e2e]
- **WHEN** the Timeline is 280 px wide and has rows
- **THEN** Record, Reload and Clear show, "More actions" holds Save and Load…, and no two controls overlap
- **AND** the reload button keeps the name "Reload and record"

#### Scenario: Loaded file [unit]
- **WHEN** a saved Timeline is loaded
- **THEN** Load… stays a button and there is no menu

#### Scenario: Wide [e2e]
- **WHEN** the Timeline is 1,000 px wide
- **THEN** "More actions" holds Save and Load…, and neither is a button in the toolbar

### Requirement: Duration leaves before the name is cut
Where, with the default column widths, the Name column would fall below 12 characters, the Timeline SHALL hide the Duration column first. The width that counts SHALL be the list's own, not the tab's. Where the user has hidden the Component column, its room SHALL count for Name, so that Duration stays at every width at which Component would otherwise show.

#### Scenario: Widths [e2e]
- **WHEN** the Timeline is 280, 360, 480 and 600 px wide
- **THEN** Duration shows at 360 and 600 px only, and Name has room for 12 characters at each width

#### Scenario: Component is hidden [e2e]
- **WHEN** the Timeline is 480 px wide and the user hides Component in the Columns menu
- **THEN** Duration shows, Name keeps room for 12 characters, and the menu entry Duration hides and shows the column

### Requirement: Names of DOM event rows
A DOM event row SHALL read "<event> → <handler>" with a named handler, else "<event> <target>", else the event type, in the list, the accessible name and the detail header. A handler that dispatches an action object with a text `type` SHALL read "dispatch <type>", with the full text as title. The stored title SHALL stay the event type, which exclude rules, saved files and copied rows use. The details SHALL have no Handler line.

#### Scenario: Named handler [unit]
- **WHEN** a row has the title `click` and the handler `addFromCode()`
- **THEN** it reads "click → addFromCode()" and its details have no Handler line

#### Scenario: No named handler [unit]
- **WHEN** a row has the title `click`, no handler and the target `button.store-code-btn`
- **THEN** it reads "click button.store-code-btn"

#### Scenario: Exclude rule [unit]
- **WHEN** the user stops recording `click` from the details of such a row
- **THEN** the rule holds the stored title `click`

#### Scenario: Dispatch from a template [unit]
- **WHEN** a row has the title `click` and the handler `dispatch({ type: 'increment' })` or the action object alone
- **THEN** it reads "click → dispatch increment" and its title holds the full text

### Requirement: From an event to its handler
The detail of an event SHALL offer Sources and Editor (Alt+O, Alt+Shift+O) when its handler is a plain call and its component has that method, with the title "Open <call> of <component> in Sources (Alt+O)", as in the Profiler. Otherwise it SHALL have neither, also without a known component, once the component is gone, on a row from before a reload and in a loaded file. Aurelia 1 and Aurelia 2.

#### Scenario: Plain call [unit]
- **WHEN** a click ran `increment()` of `counter`
- **THEN** Sources has the title "Open increment() of counter in Sources (Alt+O)"

#### Scenario: No method [unit]
- **WHEN** the handler is `count = count + 1`, or the component has no such method, or the file was loaded
- **THEN** there is no Sources and no Editor button

#### Scenario: Projected content [unit]
- **WHEN** the button stands in content projected into a component that has a method of the same name
- **THEN** the row never names that component, so the method of the wrong component is not offered

#### Scenario: Method in Chrome [e2e]
- **WHEN** the user records a click on + and presses Sources in its detail, on both fixtures
- **THEN** Sources shows the file with `increment`

### Requirement: Rows of two pages stay apart
Rows of the page before a reload and rows of the new page SHALL never share an id in the panel: exactly one row SHALL be selected, and a link to a row SHALL find the row of its own page. Router History SHALL behave alike.

#### Scenario: Same number twice [unit]
- **WHEN** the row 4 of the old page is selected and the new page sends its row 4
- **THEN** one option has `aria-selected="true"`

#### Scenario: Cause link [unit]
- **WHEN** an action of the new page names the row 4 as its cause and the link is pressed
- **THEN** the row 4 of the new page is selected

#### Scenario: Link from a kept record [unit]
- **WHEN** "Caused by" is pressed on a Store action, message or activity from before the reload
- **THEN** the row of that earlier page is selected

#### Scenario: Saved file [unit]
- **WHEN** a Timeline with rows of two pages is saved and loaded
- **THEN** the file has the ids of the page script, and one row is selected

#### Scenario: Element of an old row [unit]
- **WHEN** Elements is pressed on a row from before the reload
- **THEN** the note says "This element is no longer on the page." and no other element is revealed

#### Scenario: Component of an old row [unit]
- **WHEN** a Change row from before the reload is selected
- **THEN** "Restore old value" is not offered and "Select in Components" is disabled

#### Scenario: Events before the reported navigation [unit]
- **WHEN** the new page sends events before Chrome reports the navigation
- **THEN** they count as events of the new page, and a navigation has one row

#### Scenario: Reload in Chrome [e2e]
- **WHEN** the user records, selects a row, reloads and records again on both fixtures
- **THEN** one row is selected

### Requirement: A warning points at your code
The place of a warning in Problems and Timeline, and its Sources and Editor, SHALL be the first frame whose original file is not framework code. Until it is known the row SHALL show no place, and a shown place SHALL NOT change. Without such a frame the place SHALL be empty and the buttons hidden. Aurelia 1 and Aurelia 2.

#### Scenario: One bundle [unit]
- **WHEN** a warning of `app-bundle.js` maps to `aurelia-logging-console.js`, then `app.js:143`
- **THEN** the row shows no place first and then `app.js:143`, and Sources opens that line

#### Scenario: Framework only [unit]
- **WHEN** every frame is framework code
- **THEN** the place is empty and there is no Sources or Editor

#### Scenario: Warning in Chrome [e2e]
- **WHEN** the v1 fixture warns while the Timeline records
- **THEN** the row in Problems names a file of the fixture

### Requirement: Store actions as rows
While the Timeline records, each action of a store SHALL be a row of the type "Store", titled as in the Store log, at its time, with its cause when that has a row. The start entries of a store and the entries of the extension SHALL be no rows. Without a recording there SHALL be none. After a reload the first actions SHALL be read from the store log. Values SHALL follow Hide values, also in the filter. Aurelia 1 and Aurelia 2.

#### Scenario: Action of a click [unit]
- **WHEN** a recorded click dispatches `addItem`
- **THEN** a Store row "addItem" stands after the click and names it as cause

#### Scenario: Action of a timer [unit]
- **WHEN** a timer dispatches `tick` while recording
- **THEN** a Store row "tick" without a cause is there

#### Scenario: Not recording [unit]
- **WHEN** an action arrives while the Timeline does not record
- **THEN** no row is added

#### Scenario: After Stop [unit]
- **WHEN** an action that ran before Stop arrives after it, and then one that ran after Stop
- **THEN** only the first one is a row

#### Scenario: Clock of the page lags [unit]
- **WHEN** the clock of the page is a minute behind the one of the panel, and an action runs after Record and another one after Stop
- **THEN** only the first one is a row

#### Scenario: App starts again without a reload [unit]
- **WHEN** the store counts its actions from 1 again and the row of the first `add` is still listed
- **THEN** the new `add` is a row of its own, and "Show in Timeline" selects that one

#### Scenario: First actions of a reloaded page [unit]
- **WHEN** the page reloads while the Timeline records and the store log already holds `@init` and `start`
- **THEN** `start` is one row and `@init` is none

#### Scenario: Hidden value [unit]
- **WHEN** the payload holds `token: "abc"` and the filter is `abc`
- **THEN** the row shows `[hidden]` and is not found

#### Scenario: In Chrome [e2e]
- **WHEN** the user records and clicks a dispatching button, on both fixtures
- **THEN** the click and the Store row are listed

### Requirement: Store rows are rows like others
Store rows SHALL count towards the buffer, be filtered, excluded, saved and loaded like other rows, and SHALL NOT start a search for lost rows. The chip "Store" SHALL stand last, only while the page has a store or such rows, and SHALL NOT change the keys 1 to 6. The layers sent to the hook SHALL NOT hold it.

#### Scenario: Exclude an action [unit]
- **WHEN** the user presses "Exclude this event" on the action `tick`
- **THEN** later `tick` actions are no rows, and the rule stays when the hook reads the rules without it

#### Scenario: Buffer [unit]
- **WHEN** the buffer holds 500 rows and 600 actions arrive
- **THEN** 500 rows are kept

#### Scenario: Chip off [unit]
- **WHEN** the user turns "Store" off and the hook answers with its layers
- **THEN** the rows stay hidden and `configureTimeline` never names a store layer

#### Scenario: Saved file [unit]
- **WHEN** a Timeline with a Store row is saved and loaded
- **THEN** the row and its cause are there
