# timeline-tab-ui Specification

## Purpose

The Timeline tab of the Aurelia panel. It shows the app-wide event timeline recorded by the hook, with recording controls, layer and text filters, a detail view and links into the Components tab. It replaces the per-component timeline in the inspector.

## Requirements

### Requirement: Timeline controls
The Timeline tab SHALL have:
- a Record toggle (`button[aria-pressed]`, named "Start recording" or "Stop recording")
- a "Reload and record" button (title "Reload the page and record from the start (Ctrl+Shift+E)")
- a Clear button named "Clear timeline"
- a filter input labelled "Filter events" with placeholder "Filter events"
- a `shown/buffer` count
- a `toolbar` named "Layers" with five `aria-pressed` buttons: Events, Event bus, Lifecycle, Navigation and Errors. Each chip SHALL show the number of rows of its layer in the UI buffer when it is above 0 (for example `Events 42`).

#### Scenario: Controls present
- **WHEN** `panel.html` is opened with a debug host on a v2 page and the Timeline tab is selected
- **THEN** all controls are found by role and name, Record has `aria-pressed="false"`, all five chips have `aria-pressed="true"`, and the count reads `0/500`

#### Scenario: Record starts recording
- **WHEN** Record is activated
- **THEN** the host receives `configureTimeline({ recording: true, layers: [all four], bufferSize: 500 })`, Record has `aria-pressed="true"` and is named "Stop recording", the Timeline tab label shows the recording dot, and the live region announces "Recording started"

#### Scenario: Reload and record
- **WHEN** Reload and record is activated, or Ctrl/Cmd+Shift+E is pressed in the tab
- **THEN** the host receives `reloadAndRecord({ layers, bufferSize })` with the active layers, the list is emptied, Record is pressed, the tab label shows the recording dot and "Reloading the page and recording" is announced; Ctrl/Cmd+E without Shift still only toggles recording

#### Scenario: Reload and record fails
- **WHEN** the host cannot read the hook source
- **THEN** the error "Could not reload the page" shows with Retry and Record stays unpressed

#### Scenario: Ctrl+Shift+E is not taken by DevTools (CDP e2e)
- **WHEN** Ctrl+Shift+E is pressed in the Aurelia panel in real DevTools
- **THEN** the page reloads recording and DevTools stays on the Aurelia panel

#### Scenario: Record and Clear are independent
- **GIVEN** recording is on, rows are shown and the dropped banner shows 10 dropped events
- **WHEN** Clear is activated
- **THEN** `clearTimeline()` is called, the list and selection are emptied, the dropped counter is 0 and the banner is gone, Record stays pressed, and "Timeline cleared" is announced

#### Scenario: Chip counts
- **GIVEN** 42 events rows and no bus rows are in the UI buffer
- **THEN** the Events chip reads `Events 42` and the Event bus chip reads `Event bus`

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Event bus chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all four chips are off
- **THEN** the list shows "All layers are off." with a "Show all" button that turns all four back on

### Requirement: Text filter
The filter SHALL hide the rows whose title, component name, target and channel do not contain the text (case-insensitive), after a 150 ms debounce. With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression instead. It SHALL NOT affect capture.

#### Scenario: Filter hides non-matching rows
- **GIVEN** rows titled `click` and `counter:changed`
- **WHEN** "chang" is typed and 150 ms pass
- **THEN** only the `counter:changed` row is visible, the count shows `1/<buffer>`, and no `configureTimeline` call is made

#### Scenario: Nothing matches
- **WHEN** the filter matches no row
- **THEN** the list shows `No events match "<text>" in the selected layers.` with a "Clear filter" button

### Requirement: Event list
The list SHALL be a `listbox` named "Timeline events" with one `option` per visible row, oldest first. Each option's accessible name SHALL be `"<HH:MM:SS.mmm>, <Layer>, <title>, <component or ->"`. Each row SHALL show a text layer tag (EVT, BUS, LIFE or NAV). Lifecycle rows SHALL also show their duration, and a duration of 16 ms or more (one frame) SHALL get the warn style.

#### Scenario: Pushed row appears
- **WHEN** the host delivers a `timeline` HookEvent with `{ layer: 'events', title: 'click', componentName: 'counter' }`
- **THEN** an option named like `"12:01:03.120, Events, click, counter"` with tag text `EVT` is appended

#### Scenario: Slow lifecycle
- **WHEN** lifecycle rows with `duration` 20, 16, 15.9 and 0.4 are shown
- **THEN** they read `20.0 ms`, `16.0 ms`, `15.9 ms` and `<1 ms`, and only the first two have the slow (warn) style class

### Requirement: Event detail
Selecting a row SHALL show the detail region "Event detail" with three sections:
- **Event**: layer, type/title, time and the row's `detail` fields
- **Payload**: the sanitized payload, read-only, with copy allowed. The section is hidden when there is no payload.
- **Component**: a link to the component

The selection SHALL be kept by row id across new rows and filter changes.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event section shows `type` `click` and `target` `button.increment`, the Payload section lists payload fields, and the Component section shows a `<counter>` link

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** the Component section shows `<counter> (detached)` as plain text, not a link

### Requirement: Component link and hover highlight
The component link (and Alt+Enter on a row) SHALL call the shell's `selectComponent(componentId)`, which switches to the Components tab and selects and focuses the component's tree row. Each row that has a `componentId` SHALL use the shared `highlight-source` attribute, so hover, focus, leave, blur, the highlight setting and frame coalescing follow the one `HighlightService`. The tab SHALL NOT call `highlight` directly.

#### Scenario: Link selects in Components
- **WHEN** the `<counter>` link is activated in the detail
- **THEN** the Components tab has `aria-selected="true"`, and the `counter` treeitem with that `componentId` has `aria-selected="true"` and focus

#### Scenario: Hover highlights
- **GIVEN** a fake host behind the real `HighlightService` and fake `requestAnimationFrame`
- **WHEN** a row with `componentId: 'aui-3'` is hovered, a frame runs, the row is left and another frame runs
- **THEN** the host receives `highlight({ componentId: 'aui-3' })`, then `highlight({ componentId: null })`, and a row without `componentId` requests nothing

### Requirement: Buffer setting and dropped banner
The settings SHALL have, in General, a "Keep the last [500] Timeline events" field (default 500, 50–5000, step 50). Changing it SHALL send `configureTimeline` with the new size. The UI SHALL keep at most `bufferSize` rows, dropping the oldest first.

#### Scenario: UI cap and banner
- **GIVEN** `bufferSize` is 50
- **WHEN** 60 rows are pushed
- **THEN** 50 options are shown, the first is the 11th row, the count reads `50/50`, the banner reads "10 older events dropped (buffer 50).", and "10 events dropped" is announced

### Requirement: Dropped banner
While rows have been dropped, the top of the list SHALL show "N older events dropped (buffer B)." with a "Change buffer size" button that opens the settings and focuses the buffer field. When the selected row is dropped, the detail SHALL show "This event was dropped from the buffer." until another row is selected.

#### Scenario: Change buffer size
- **WHEN** the banner's "Change buffer size" button is activated
- **THEN** the settings are open and the "Keep the last [500] Timeline events" field has focus

#### Scenario: Selected row dropped
- **GIVEN** the oldest row is selected and `bufferSize` is 50 with 50 rows shown
- **WHEN** one more row is pushed
- **THEN** the detail shows "This event was dropped from the buffer."

#### Scenario: Hook-side drops on catch-up
- **WHEN** `getTimeline` returns `dropped: 7`
- **THEN** the banner includes those 7 dropped events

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
- **GIVEN** settings hold `bufferSize` 1000 and the Event bus layer off
- **WHEN** the Timeline tab is first shown
- **THEN** the host receives `configureTimeline({ layers: [events, lifecycle, navigation], bufferSize: 1000 })` with no `recording` key, before `getTimeline`

#### Scenario: Reopen while recording
- **GIVEN** the hook is recording with layers events and navigation
- **WHEN** the panel is reopened and the Timeline tab is shown
- **THEN** `getTimeline` returns `config.recording: true`, Record has `aria-pressed="true"` and is named "Stop recording", and only the Events and Navigation chips are pressed

### Requirement: Empty states
The list SHALL show "Press Record (Ctrl+E) to capture events, event bus messages, lifecycle and navigation." when it is empty and not recording, and "Recording. Interact with the page." when it is empty and recording. The detail SHALL show "Select an event to see its details." when no row is selected.

#### Scenario: First open
- **WHEN** the Timeline tab is first shown with no rows
- **THEN** the not-recording empty text is shown and Clear is disabled

### Requirement: Aurelia 1 partial support
On a v1 page, the Events and Lifecycle chips SHALL be `aria-disabled="true"`, stay focusable and have the title "Not supported in Aurelia 1". The text "Aurelia 1: only Event bus, Navigation and Errors are recorded." SHALL be shown.

#### Scenario: v1 chips
- **WHEN** the Timeline tab opens with a debug host reporting version 1
- **THEN** the Events and Lifecycle chips are `aria-disabled="true"` with that title, and the Event bus, Navigation and Errors chips are enabled

### Requirement: Keyboard
While focus is inside the Timeline tab, these keys SHALL work:
- Ctrl/Cmd+E toggles recording, Ctrl/Cmd+Shift+E reloads and records, Ctrl/Cmd+L clears (outside text fields) and Ctrl/Cmd+F focuses the filter.
- Up/Down, Home/End and PageUp/PageDown move the selection among the visible rows, with a roving tabindex.
- Enter moves focus to the detail, Alt+Enter goes to the component, and Escape returns from the detail to the row.
- Keys 1–5 toggle the layers while the list has focus.
- Escape in the filter clears it.

#### Scenario: Arrow navigation
- **GIVEN** three visible rows with the first focused
- **WHEN** Down is pressed twice and then Home
- **THEN** the third row is selected after the two Down presses, Home selects the first, and exactly one option has `tabindex="0"`

#### Scenario: Shortcuts scoped to the tab
- **WHEN** Ctrl+E is pressed while focus is in the Components tab
- **THEN** no `configureTimeline` call is made

#### Scenario: Record shortcut wins over the browser while the tab is shown
- **GIVEN** the Timeline tab is shown and focus is outside its root (tab bar or document body)
- **WHEN** Ctrl/Cmd+E or Ctrl+L is pressed
- **THEN** the tab handles it and calls `preventDefault()`, so Chrome does not focus the address bar

### Requirement: Copy a row
Ctrl/Cmd+C on a focused row SHALL copy its time, layer, title and component as one tab-separated line.

#### Scenario: Copy a row
- **WHEN** Ctrl+C is pressed on the focused `click` row of `counter`
- **THEN** the clipboard receives `12:01:03.120<TAB>Events<TAB>click<TAB>counter`

### Requirement: Stick to newest row
When the list is scrolled to the bottom, new rows SHALL keep it scrolled to the bottom. When the user has scrolled up, the list SHALL stay where it is and show an "N new" button that jumps to the bottom. Scrolling SHALL be instant when reduced motion is requested.

#### Scenario: Scrolled up
- **GIVEN** the user scrolled the list up
- **WHEN** 3 rows arrive
- **THEN** `scrollTop` is unchanged and a "3 new" button is shown

### Requirement: Narrow layout
At a tab width below 720px, the list and detail SHALL stack vertically. Below 480px, the Record and Clear buttons SHALL be icon-only and keep their accessible names. Below 400px, the component column SHALL be hidden (it stays in the detail and the option name), and the time column SHALL show `ss.mmm` with the full time in `title`. There SHALL be no horizontal scroll.

#### Scenario: Stacked
- **WHEN** the panel viewport is resized to 600px wide
- **THEN** the detail region is below the list, and `scrollWidth <= clientWidth` on the tab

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

### Requirement: Show listeners from a BUS row
The Event section of a selected Event bus row SHALL show a "Show listeners" link next to the subscriber count. Activating it SHALL switch to the Messaging tab, set its filter to the exact channel (or the message class label), select that name and focus the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line.

#### Scenario: Link opens Messaging (real DevTools over CDP)
- **GIVEN** DevTools is open on the fixture, recording, and the counter's `+` published `counter:changed`
- **WHEN** the user selects that BUS row and activates "Show listeners"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and the `counter:changed` row is selected and focused

#### Scenario: Link on a non-bus row (unit)
- **WHEN** a click row (layer Events) is selected
- **THEN** no "Show listeners" link is shown

#### Scenario: Channel not in the snapshot (unit)
- **WHEN** "Show listeners" is activated for a channel that the Messaging snapshot does not contain
- **THEN** the Messaging filter is set to that channel and the no-match line is shown

### Requirement: Errors layer rows and detail
The Errors chip SHALL have the tag `ERR` and the title "Show or hide uncaught errors, failed lifecycle hooks and navigations". Error rows SHALL use the `--danger` token for their left border and title. Selecting one SHALL show, in the Event section, the message, source and code as properties, an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for the row's `site` that calls `openSourceSite(site)`, a "Docs" link opening in a new tab only when the row's `detail.docs` is set, and the stack as a list of frame links (see "Stack frames are links").

#### Scenario: Error row detail
- **GIVEN** an error row with a stack and a site in `broken-widget.ts` line 5
- **WHEN** it is selected and "Open broken-widget.ts:5 in Sources" is activated
- **THEN** `openSourceSite` is called with that site, and no Docs link is shown

### Requirement: Stack frames are links
The event detail SHALL render a row's stack as an ordered list labelled "Stack trace". Each frame SHALL show its function name (or "(anonymous)"); a frame with a URL SHALL also have a button `<file>:<line>` with `aria-label` "Open <file> line <line> in Sources" and title "Open in Sources (Shift+click: open in your editor)". Click or Enter SHALL open the frame in Sources (original file first); Shift+click or Shift+Enter SHALL open it in the editor. Frames from the extension (`chrome-extension://`, `/build/hook.js`) SHALL be left out. More than 50 frames SHALL end with "… <n> more frames".

#### Scenario: Frame opens the original [e2e]
- **WHEN** the broken widget error row is selected in the real DevTools panel and the user activates the `broken-widget.ts` frame link
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`

#### Scenario: Shift opens the editor [unit]
- **WHEN** the user presses Shift+Enter on a frame link
- **THEN** the editor opener is called with `{ kind: 'site', site }` for that frame and Sources is not called

#### Scenario: Extension frames hidden [unit]
- **WHEN** the stack contains a `chrome-extension://…/build/hook.js` frame
- **THEN** that frame is not listed

### Requirement: Reveal the event target in Elements
In the detail of an `events` row with a target, the Event section SHALL have a button "Reveal in Elements" with `aria-label` "Reveal <target> in Elements". It SHALL select the recorded target element in the Elements panel. When the element is gone it SHALL announce "This element is no longer on the page.". Rows without a target SHALL have no button.

#### Scenario: Click target revealed [e2e]
- **WHEN** the user records a click on a fixture button, selects that row and activates its Reveal button
- **THEN** the Elements panel's selected node is that button

#### Scenario: Element gone [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }`
- **THEN** "This element is no longer on the page." is announced

### Requirement: Show a navigation row in the Router
The detail of a `navigation` row SHALL have a button "Show in Router". It SHALL open the Router tab with the same navigation selected in History when the row has a navigation id that History lists, else the route matching the row's path in Routes. The path comes from `detail.instructions`, else from `detail.to` (an Aurelia 1 URL, whose hash route counts when it starts with `#/`), without query, hash and leading slashes.

#### Scenario: Navigation selected in History [e2e]
- **WHEN** the user records a fixture navigation, selects its navigation row and activates "Show in Router"
- **THEN** the Router tab is active and the History item marked current has the row's navigation id

#### Scenario: Aurelia 1 navigation opens its route [e2e]
- **WHEN** the user records a navigation in the Aurelia 1 fixture, selects its `pushState` row and activates "Show in Router"
- **THEN** the Router tab is active with the `about` route selected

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
