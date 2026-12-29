# messaging-tab Specification

## Purpose

The Messaging tab of the Aurelia panel shows the messages published on the event aggregator while the panel is open, with their payloads and who received them, and who listens on the event aggregator and the binding signaler right now, so developers can follow what happens, find subscribers, spot subscriptions that are never disposed and trigger a signal.

## Requirements

### Requirement: Messages and Subscribers views
The Messaging tab SHALL have two sub-tabs, **Messages** (the default) and **Subscribers**, in a tab bar like the Router tab's Routes | History. Each view is a split pane: Messages has the message log on the left and the selected message on the right; Subscribers has a search row and one tree named "Channels and signals" with names and counts on the left and the selected name's header, action buttons and listener list on the right.

#### Scenario: Default view (unit)
- **WHEN** the Messaging tab is first shown
- **THEN** the Messages sub-tab is selected

#### Scenario: Default layout (panel e2e)
- **WHEN** the Subscribers sub-tab is shown on the fixture
- **THEN** the names tree has the groups Channels, Message types, Framework channels and Signals, and the detail shows "Select a channel or signal to see who is listening."

#### Scenario: Timeline link (CDP e2e)
- **WHEN** "Show in Messaging" is used on a Timeline Message row
- **THEN** the Messaging tab opens on Subscribers, filtered to that channel, with it selected

### Requirement: Message log
The Messages view SHALL list the messages published on the event aggregator, newest on top, one row per publish with the time, the channel or the class name, a one-line payload preview without the class name, and the number of subscribers under "Received by". A publish with no subscribers SHALL show `0` in the warning colour with the title "Published with no subscribers". A message class name of 2 characters or fewer SHALL have the title "Class names are minified in production builds".

#### Scenario: Newest first (unit)
- **GIVEN** the hook logged `user:saved` (2 subscribers) and then `counter:changed` (0 subscribers)
- **WHEN** Messages renders
- **THEN** `counter:changed` is first with `0` in the warning colour, `user:saved` second with `2`, and the count is "2 messages"

### Requirement: Message log toolbar and empty state
The Messages view toolbar SHALL show, in this order, Pause, Clear and Preserve log; a search row above the list SHALL hold "Filter messages" (matching channel and preview), with the "Framework" chip at its end (see "Aurelia's own messages checkbox"). The status bar SHALL show "N messages" (one item per non-empty group in Subscribers). With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"

### Requirement: Message recording
The tab SHALL turn the hook's message recording on when the panel opens, and SHALL read only messages newer than the last one it has when the hook notifies that messages were logged, when the tab is shown, after a page navigation and after Clear or Resume, while the Messages view is visible; it SHALL NOT read on a timer. It SHALL keep at most 500 messages. A full page load SHALL clear the list and read the new page from the start.

#### Scenario: Incremental reads (unit)
- **WHEN** a read follows one that ended at seq 1
- **THEN** it asks for messages after seq 1 and puts the new ones on top

#### Scenario: Snapshot reads do not stop the log (unit, fake timers)
- **WHEN** the Subscribers snapshot is refreshed while Messages is visible and a message-logged notice arrives
- **THEN** the message log is read once, and notices cause no read while the tab is hidden

#### Scenario: Overlapping reads (unit)
- **WHEN** two reads run at the same time
- **THEN** each message is added once

#### Scenario: Idle view makes no reads [unit]
- **WHEN** the Messages view is visible and nothing is published for 5 s
- **THEN** no message log read is made

#### Scenario: Notice during a read [unit]
- **WHEN** a message-logged notice arrives while a read is in flight
- **THEN** exactly one more read follows when it ends

#### Scenario: Read after a new page answers [unit, e2e]
- **WHEN** the read after a full page load finds no hook yet
- **THEN** the log is read again once the new page answers the messaging snapshot, and later publishes appear within a second

### Requirement: Pause and Clear the message log
Pause SHALL stop recording in the page (and stay paused when a read finds recording off); otherwise a read that finds recording off (a new page) SHALL turn it on again. Clear SHALL empty the log in the page and in the panel.

#### Scenario: Pause (unit, panel e2e)
- **WHEN** the user presses Pause and the page then publishes
- **THEN** recording is off in the page, Pause shows pressed, the live region says "Message recording paused", and no new row appears

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. "More actions" SHALL hold **Log to console** (Alt+L, title "Log the payload to console"), then **Copy as JSON**, which copies the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log to console logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

### Requirement: One top level per app
When the page has more than one Aurelia 2 app, the names tree SHALL show one top-level row per app (the name the app switcher shows, "App <n>" while it is not known) with the four groups below each; with one app there SHALL be no app level.

#### Scenario: Two apps (unit)
- **GIVEN** a snapshot with two apps
- **WHEN** the tab renders
- **THEN** the tree's top level has the two names of the app switcher, each with its own groups

### Requirement: Name rows with counts
Each name row SHALL show the name in code font with a count badge whose spoken word is "N subscribers". A message type SHALL be labelled with its bare class name, under the group "Message types", with the title "Class name in this build (may be minified)", or "Class names are minified in production builds" when the name has 2 characters or fewer.

#### Scenario: Accessible name of a row (unit)
- **WHEN** the snapshot has `user:saved` with 2 subscribers
- **THEN** its row's accessible name is "user:saved, 2 subscribers"

### Requirement: Published badges on name rows
A channel or type published since the panel opened or the message log was last cleared SHALL add a badge "N published" (title with the last publish time); one published with 0 subscribers SHALL get a warning badge spoken "published with no subscribers" instead of the muted "disposed" style.

#### Scenario: Publish counts (unit)
- **GIVEN** `user:saved` with 2 subscribers published 14 times and `counter:changed` with 0 subscribers published 9 times
- **WHEN** the Subscribers view renders
- **THEN** the accessible names are "user:saved, 2 subscribers, 14 published" and "counter:changed, 0 subscribers, 9 published, published with no subscribers"

### Requirement: Disposed channels muted
A channel with 0 subscribers SHALL render as a muted row (label and count in `--text-muted`) whose count word is "0 subscribers, disposed".

#### Scenario: Empty channel (unit)
- **GIVEN** a snapshot with `wizard:step` at count 0
- **WHEN** the tab renders
- **THEN** the row has the muted class and the accessible name "wizard:step, 0 subscribers, disposed"

### Requirement: Growth badge
When a name's count is higher than in the previous snapshot of the same app in this panel session, the row SHALL show a neutral `+N` badge with the word "N more than the previous snapshot" and a title saying that growth on a first visit to a route is normal and only growth on every repeated visit suggests a leak.

#### Scenario: Count grows between snapshots (unit)
- **GIVEN** a first snapshot with `user:saved` at 1 and a second at 2
- **WHEN** the second snapshot renders
- **THEN** the row shows `+1` and its accessible name ends with "1 more than the previous snapshot"

#### Scenario: Count unchanged or lower (unit)
- **WHEN** the next snapshot has the same or a lower count
- **THEN** no growth badge is shown

### Requirement: Aurelia's own messages checkbox
The Messaging tab SHALL show one chip "Framework" (`layer-chip`, `aria-pressed`, title "Show Aurelia's own messages (router, i18n)"), the word Services and Resources use, in the search row of both views, with one shared state, not pressed by default and remembered, that shows or hides `au:` and `i18n:` messages and the framework channels group.

#### Scenario: Default hides framework messages [unit]
- **WHEN** the Subscribers view opens with default settings
- **THEN** no `au:router:*` row is in the tree, and pressing the chip brings the group back

#### Scenario: Rendered once [unit]
- **WHEN** one view of the Messaging tab is shown
- **THEN** exactly one visible element is named "Framework" and no checkbox has that name

### Requirement: Pause and Resume in words
The Messages view SHALL have a text toggle "Pause" / "Resume" (`aria-pressed`) and a "Clear" button named "Clear the message log".

#### Scenario: Pause [unit]
- **WHEN** the user activates "Pause"
- **THEN** the button reads "Resume", has `aria-pressed="true"` and "Message recording paused" is announced

### Requirement: Name filter
A filter box SHALL narrow the tree to names containing the text, case-insensitive, including names in the framework group; Escape SHALL clear it, a second Escape SHALL move focus to the tree, and no match SHALL show "No channels or signals match "<text>"." With the `.*` toggle on (see ui-theme "Filter regular expression toggle", shared with the Messages filter) names SHALL be matched by regular expression; an invalid pattern SHALL hide nothing and show no no-match line.

#### Scenario: Filter narrows (panel e2e)
- **WHEN** the user types `refresh` in the filter
- **THEN** only the `refresh` signal row and its ancestors remain visible

#### Scenario: No match (unit)
- **WHEN** the filter is `zzz`
- **THEN** the text "No channels or signals match "zzz"." is shown

### Requirement: Single click selects, subscribers load on demand
A single click or Enter on a name SHALL select it and load only that name's subscribers into the detail; it SHALL NOT dispatch, open or navigate. Enter SHALL then move the focus to the detail, and Esc there back to the name. The detail header SHALL show the name and a summary such as "signal · 3 subscribers".

#### Scenario: Select a channel (unit)
- **WHEN** the user clicks `user:saved`
- **THEN** exactly one listener request is made for `user:saved`, the list "Subscribers of user:saved" shows its rows, and no dispatch or source call happens

#### Scenario: No listener rows before selection (unit)
- **WHEN** the tab renders a snapshot
- **THEN** no listener request is made

### Requirement: Open moves into the detail
Double click or Alt+Enter on a name row SHALL select it and move focus to the first listener row; on a group row it SHALL do nothing.

#### Scenario: Alt+Enter on a name (unit)
- **WHEN** `refresh` is focused and the user presses Alt+Enter
- **THEN** the first listener row of `refresh` is focused

### Requirement: Opaque router channels
For a channel the snapshot marks opaque, the detail SHALL show no listener rows and no action buttons, and SHALL show "N subscribers through the router's event wrapper. They cannot be named, and Open in Sources would show router code."

#### Scenario: Router channel selected (unit)
- **WHEN** `au:router:navigation-end` with 6 subscribers is selected
- **THEN** the explanation with 6 is shown and no Open in Sources button exists

### Requirement: Listener actions
The detail SHALL offer, for the selected listener row, Open in Sources (channel or type subscriber), Select in Components (signal listener with an owner) and, in "More actions", Log to console, for a selected signal, Dispatch, and for a selected channel, Publish…. Buttons without a valid target SHALL be disabled with the reason as title.

#### Scenario: No row selected (unit)
- **WHEN** a channel is selected but no subscriber row
- **THEN** Open in Sources and Log to console are disabled with title "Select a subscriber"

#### Scenario: Subscriber without a source (unit, panel e2e)
- **WHEN** the selected subscriber is a subscribeOnce made before recording started, or a bound function without a subscribe site
- **THEN** Open in Sources is disabled with the hook's reason as title, for example "Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start."

#### Scenario: Listener row text (unit)
- **WHEN** a subscriber `onStep` made with subscribeOnce at `wizard.ts:12` is listed
- **THEN** its row reads "onStep once wizard.ts:12"

#### Scenario: Flush row (unit)
- **WHEN** a `flush` listener row is selected
- **THEN** Select in Components is disabled and the row has no `aria-keyshortcuts`

### Requirement: Listener primary action
Double click or Alt+Enter on a listener row SHALL run its primary action: Open in Sources for a channel or type subscriber, Select in Components for an owned signal listener, nothing for a flush row.

#### Scenario: Double click a signal listener (unit)
- **WHEN** the user double-clicks an owned `refresh` listener
- **THEN** Select in Components is called with the owner's id and Open in Sources is not

#### Scenario: Open in Sources outside DevTools (panel e2e)
- **WHEN** Open in Sources runs in the panel bridge
- **THEN** the live region says "Open in Sources needs DevTools"

### Requirement: Select in Components
Select in Components SHALL switch to the Components tab, select the owner and focus its tree row; for a detached owner it SHALL announce "This component is no longer on the page." and stay.

#### Scenario: Keyboard path to the owner (panel e2e)
- **WHEN** the user focuses the selected tab, goes to Messaging with End (or ArrowLeft from Components), presses Ctrl+F, types `refresh`, presses Escape twice, ArrowDown to `refresh`, Enter, Escape, Alt+Enter and Alt+C
- **THEN** the Components tab is active and the owning component's row is focused

### Requirement: Dispatch a signal from the UI
A Dispatch button (no shortcut, no confirmation) SHALL dispatch the selected signal in the page and announce "Dispatched <name>".

#### Scenario: Dispatch updates the page (panel e2e)
- **WHEN** `refresh` is selected and the user activates Dispatch
- **THEN** the live region says "Dispatched refresh" and the signalled text in the page changes (polled)

### Requirement: Publish a message from the UI
A selected channel's detail (not an opaque router channel, not a message type, not a signal) SHALL offer a "Publish…" button (`aria-label` "Publish a message on <channel>"). It SHALL open an inline editor: a textarea labelled "Payload (JSON)" prefilled with `{}` and focused, and the buttons "Publish" and "Cancel". Message types SHALL have no Publish button, because constructing an app class cannot be guessed.

#### Scenario: Publish on counter:changed (panel e2e, Aurelia 2 and Aurelia 1)
- **GIVEN** About is shown, so `counter:changed` has 1 subscriber
- **WHEN** the user publishes `{"value": 42}` on `counter:changed`
- **THEN** Messages shows a `counter:changed` row with the preview `value: 42` and 1 delivery

### Requirement: Publish editor actions
In the Publish editor, Publish or Ctrl/Cmd+Enter in the textarea SHALL parse the text; invalid JSON SHALL show "Invalid JSON: <parser message>" under the field, set `aria-invalid` and send nothing. A valid payload SHALL be published in the page, the editor SHALL close and the live region SHALL say "Published on <channel>". Escape or Cancel SHALL close the editor; selecting another name SHALL close it.

#### Scenario: Invalid JSON (unit)
- **WHEN** the field holds `{value` and the user activates Publish
- **THEN** "Invalid JSON: …" is shown and nothing is sent

### Requirement: Publish note on Aurelia channels
Channels starting with `au:` SHALL show the note "This channel belongs to Aurelia. Publishing can change app state." in the Publish editor.

#### Scenario: Aurelia channel
- **WHEN** the user opens Publish… on `au:router:navigation-end`
- **THEN** the note "This channel belongs to Aurelia. Publishing can change app state." is shown

### Requirement: Tab-scoped keyboard shortcuts
While the Messaging tab is visible, with focus anywhere in the panel, Ctrl/Cmd+F SHALL focus the filter of the shown sub-tab. In Subscribers, Alt+O and Alt+C SHALL press Open in Sources and Select in Components of the selected listener, and Alt+L SHALL log it; in Messages, Alt+L SHALL log the selected message's payload. When the tab is hidden or the action is not shown, the key SHALL do nothing and not be prevented.

#### Scenario: Alt+C with focus on the tab bar (panel e2e)
- **GIVEN** an owned `refresh` listener is selected and focus is on the tab bar
- **WHEN** the user presses Alt+C
- **THEN** the Components tab shows the owner selected

#### Scenario: Hidden tab ignores keys (unit)
- **GIVEN** the Messaging tab is hidden
- **WHEN** Alt+O is pressed
- **THEN** no source call is made and the event is not prevented

### Requirement: Snapshot freshness
The tab SHALL read a snapshot on first show, on Refresh, after an inspected-page navigation, and, while the tab is visible, after a router `navigation-end` or the `page-load` of a started app (coalesced to one read per 250 ms); it SHALL NOT poll or read while hidden. The selection SHALL be kept by name across snapshots and the selected name's listeners reloaded.

#### Scenario: Navigation-end refresh (unit, fake timers)
- **GIVEN** the tab is visible
- **WHEN** three `navigation-end` events arrive within 100 ms
- **THEN** one snapshot read happens 250 ms after the first

#### Scenario: Hidden tab does not read (unit)
- **WHEN** a `navigation-end` event arrives while the tab is hidden
- **THEN** no snapshot read happens

#### Scenario: Selected name gone (unit)
- **WHEN** the selected `refresh` is missing from the next snapshot
- **THEN** the detail shows "refresh is no longer subscribed."

#### Scenario: Answer before the app has started (unit, fake timers)
- **WHEN** the first answer after a page navigation lists the app without its subscriptions, and `page-load` arrives then
- **THEN** one more snapshot read shows them

### Requirement: Snapshot retries after navigation
After an inspected-page navigation, a read that fails or finds no app SHALL be retried every 500 ms, up to 20 times, keeping the previous snapshot and showing no error until the page answers or the retries run out.

#### Scenario: Reload while the page is still loading (unit, fake timers)
- **GIVEN** the tab is visible
- **WHEN** the page navigates and the first read fails with "Operation failed: Inspected target navigated or closed" and the second finds no app
- **THEN** no error notice is shown and the third read, 1 s later, shows the new snapshot

#### Scenario: Full page reload in real DevTools (e2e)
- **GIVEN** the tab shows `counter:changed, 1 subscriber` on /about
- **WHEN** the page is reloaded at / and then at /about
- **THEN** the count follows each page without Refresh and no error notice stays

### Requirement: Empty, loading and error states
Each group without rows SHALL show its own line ("No channels yet. They appear when the app subscribes to a message.", "No signals yet. They appear after the first binding that uses & signal.", "No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator."). An unavailable part SHALL show "Not available in this Aurelia version.". Snapshot and listener errors SHALL each show their own error notice with Retry.

#### Scenario: No signaler is not an error (unit)
- **GIVEN** a snapshot whose signals are `null`
- **WHEN** the tab renders
- **THEN** the Signals group shows "No signals yet. They appear after the first binding that uses & signal." and no error notice

#### Scenario: Listener error keeps the tree (unit)
- **WHEN** the listener request for `refresh` fails
- **THEN** the detail shows an error notice with Retry and the names tree stays as it was

### Requirement: Aurelia 1
On an Aurelia 1 page the tab SHALL work as on Aurelia 2, with no version notice.

#### Scenario: v1 app (unit)
- **WHEN** the tab is shown for an Aurelia 1 app
- **THEN** no notice is shown and the snapshot is read

#### Scenario: v1 fixture (e2e)
- **WHEN** + is clicked on the Aurelia 1 fixture with Messages shown
- **THEN** a `counter:changed` row appears, delivered to the named subscriber `onCounterChanged`

### Requirement: Narrow layout
Below 720px the panes SHALL stack; below 400px tab width (container query) the toolbars SHALL wrap, the detail summary and the message time SHALL be hidden, and the action buttons SHALL wrap. There SHALL be no horizontal scroll and no "More actions" menu.

#### Scenario: 380px panel (panel e2e)
- **WHEN** the panel is 380px wide and `refresh` is selected in Subscribers
- **THEN** Dispatch and Select in Components are visible, there is no "More actions" button, the page has no horizontal scrollbar, and the "Framework" chip is visible

### Requirement: Accessible actions
Every action button SHALL have an `aria-label` naming its target (for example "Dispatch signal refresh") and `aria-keyshortcuts` where a shortcut exists; listener rows with a primary action SHALL carry `aria-keyshortcuts="Alt+Enter"`.

#### Scenario: Labels (unit)
- **WHEN** `onUserSaved` is selected on `user:saved`
- **THEN** the Open button's `aria-label` is "Open onUserSaved in Sources" and its `aria-keyshortcuts` is "Alt+O"

### Requirement: Manual checks
Visual contrast of muted rows in light and dark themes and the real Sources-panel landing for an `anonymous` arrow subscriber SHALL be checked by hand in Chrome before archive.

#### Scenario: Manual pass
- **WHEN** the change is ready to archive
- **THEN** the tester confirms in real Chrome that muted rows and the `0⚠` and `⚠` warnings are readable in both themes and that Open in Sources on an arrow subscriber lands on the arrow function

### Requirement: Plain Messaging empty states
The Messaging tab SHALL use: "No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator."; "No channels yet. They appear when the app subscribes to a message."; "No message types yet. They appear when the app subscribes with a message class."; "No signals yet. They appear after the first binding that uses & signal.".

#### Scenario: Empty app [unit]
- **WHEN** an app has no event aggregator and no signaler
- **THEN** the first and last texts are shown

### Requirement: Event aggregator on Aurelia 1
On Aurelia 1 the "No event aggregator yet." text SHALL name `EventAggregator`. When the app registered the event aggregator more than once, the hook SHALL use the first entry, as the container does, and SHALL NOT create it when the app has not asked for it.

#### Scenario: Registered twice [unit]
- **WHEN** the resolver of the event aggregator is a list whose first entry holds an instance
- **THEN** that instance is used, and with a first entry that holds only the class nothing is found and nothing is created

#### Scenario: Aurelia 1 text [unit]
- **WHEN** an Aurelia 1 app has no event aggregator
- **THEN** the text ends in "the first time the app injects EventAggregator."

### Requirement: Published from
The message detail SHALL show a section "Published from" after "Payload", listing the stack's frames (none with an event and no app frame), each with a Sources link and an Editor icon (`nav-action`), first app frame first. Without a stack and a cause the section SHALL stay collapsed with one header line, as in the Store: "Published from the Messaging tab", "Published from an AI agent", "Origin not recorded" while the setting is on, or only "Record where they come from" while it is off.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section header reads "Published from the Messaging tab"

#### Scenario: Not recorded [unit]
- **WHEN** a message without a stack is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from"

### Requirement: Subscribers in every label
Messaging SHALL call receivers "subscribers" in every visible label, empty text and accessible name: "No subscribers.", "Received by", "No subscribers received it.", "Loading subscribers…", "<n> subscribers". The words "listener" and "Delivered to" SHALL not appear.

#### Scenario: Message detail [unit]
- **WHEN** a message delivered to two subscribers is selected
- **THEN** the detail has a section "Received by" with two rows

#### Scenario: Nobody subscribed [unit]
- **WHEN** a message with no subscribers is selected
- **THEN** the detail says "No subscribers received it."

### Requirement: Record origins from Messaging
"Record where they come from" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on like the Store's button, and the section SHALL then read "Origin not recorded · Publish again to record it"; the section SHALL NOT link to Settings.

#### Scenario: Record origins [unit]
- **WHEN** a message without a stack is selected while the setting is off and the user presses "Record where they come from"
- **THEN** the debug host calls `setOriginCapture(true)` and the section says "Origin not recorded · Publish again to record it"

### Requirement: No stale version notice
The Messaging tab SHALL NOT say that it supports only Aurelia 2 and SHALL NOT show "Not supported in this version". Any error answer of the hook's messaging snapshot, `{ error: 'unsupported' }` included, SHALL show the tab's existing error state with Retry.

#### Scenario: Unsupported answer [unit]
- **WHEN** the hook answers the messaging snapshot with `{ error: 'unsupported' }`
- **THEN** the tab shows its error state with Retry and no text contains "Not supported in this version" or "supports Aurelia 2"

### Requirement: Live subscriber counts
While the Subscribers view is visible and recording is on, the tab SHALL read the message log on each message-logged notice (one read in flight) and, when a read returns new messages, read the messaging snapshot once, so published counts and last times follow publishes without Refresh. While hidden or paused it SHALL NOT read the log.

#### Scenario: New message updates the counts [unit]
- **GIVEN** Subscribers is visible and recording
- **WHEN** a read returns one new `counter:changed` entry
- **THEN** exactly one snapshot read follows

#### Scenario: No new messages [unit]
- **WHEN** a read returns no new entry
- **THEN** no snapshot read follows

#### Scenario: Paused or hidden [unit]
- **WHEN** recording is paused or the tab is hidden
- **THEN** no message log read runs

#### Scenario: Counts follow clicks [e2e]
- **WHEN** Subscribers is shown on the v2 fixture and + is clicked three times
- **THEN** the `counter:changed` row's published count reaches 3 without Refresh

### Requirement: Long message log renders the rows in view
When the Messages log has more than 300 rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over an `aria-hidden` spacer that keeps the full scroll height. With 300 rows or fewer it SHALL render every row. Keyboard moves (arrows, Home, End) and selecting a message by its sequence number SHALL reach rows outside the rendered window by scrolling them into it first; messages arriving above the view SHALL keep the rows in view in place.

#### Scenario: 500 messages [unit]
- **WHEN** the log holds 500 messages in a 400 px viewport
- **THEN** at most `400 / row + 40` option rows are rendered

#### Scenario: Select an unrendered message [unit]
- **WHEN** a message outside the rendered window is selected by its sequence number
- **THEN** its row is rendered, selected and focused

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 500 messages are published on the v2 fixture and End, Home and the filter are used
- **THEN** the newest and oldest rows are reached and the filter shows its matches

### Requirement: Child aggregator groups in Subscribers
Subscribers SHALL show, under each app's root aggregator, one group per listed child aggregator labelled "<owner> event aggregator" with its channels and message types; its listener rows SHALL offer the same actions as the root's. A Messages row from a child aggregator SHALL read "<channel> on <owner>".

#### Scenario: Service scope in Chrome [e2e]
- **WHEN** on each fixture the user opens Messaging › Subscribers and presses "Ping scope" on the page
- **THEN** "service-scope event aggregator" › `scope:ping` lists 1 listener whose Log to console and Open in Sources work, Messages shows "scope:ping on service-scope" received by 1, and the app aggregator's `counter:changed` rows are unchanged

### Requirement: Publish on a chosen aggregator
When the app has listed child aggregators, the Publish editor SHALL show a select "Publish on" with the app's root aggregator first and preselected, then each child aggregator by "<owner> event aggregator", and SHALL publish through the chosen one; without child aggregators it SHALL show no select.

#### Scenario: Select order [unit]
- **WHEN** the Publish editor opens for an app with one child aggregator
- **THEN** the select lists the root aggregator first and selected, then "service-scope event aggregator"

#### Scenario: Publish on the child in Chrome [e2e]
- **WHEN** on each fixture the user publishes `{}` on `scope:ping` with "service-scope event aggregator" chosen
- **THEN** the page's ping count rises, the root channel's published count does not, and the log row reads "on service-scope"

### Requirement: Publish statistics are bounded and cleared
The message log SHALL keep publish statistics for at most 1000 names per page, dropping the least recently published name first, and Clear SHALL empty them together with the log.

#### Scenario: Cap [unit]
- **WHEN** 1001 different channel names are published
- **THEN** the statistics hold 1000 names and the first name published is not among them

#### Scenario: Clear [unit]
- **WHEN** `user:saved` was published 3 times and the log is cleared
- **THEN** `statsFor` has no entry for `user:saved`

### Requirement: Empty log text without a filter
When the log holds only Aurelia's own messages, they are hidden and the message filter is empty, the log SHALL say "Only framework messages so far." with a button "Show framework messages" that presses the chip. With a filter it SHALL say `No messages match "<filter>".`

#### Scenario: Only framework messages [unit]
- **WHEN** the log holds one `au:router:navigation-end` message, framework messages are hidden and the filter is empty
- **THEN** the log shows "Only framework messages so far." and "Show framework messages"; with the filter `user` it shows `No messages match "user".`

### Requirement: Exclude messages
The message detail SHALL offer "Exclude this message" in "More actions", which adds a message rule for the message's name and announces "<name> rows will not be recorded". The hook SHALL NOT log, hold or count a message whose channel or type name matches a message rule, on Aurelia 1 and Aurelia 2. While message rules exist, a "Not recorded" chip list under the Messages toolbar SHALL show them, each with a × button labelled "Record <name> again".

#### Scenario: Excluded channel [unit]
- **WHEN** the rules hold `{ on: 'message', name: 'tick' }` and the page publishes `tick` and `user:saved`
- **THEN** `getMessageLog(0)` holds `user:saved` only and the `tick` publish count is unchanged

#### Scenario: Exclude from the detail [e2e]
- **WHEN** the user excludes a channel from its message detail on the Aurelia 2 and the Aurelia 1 fixture and the page publishes it again
- **THEN** no new message of that channel appears and its chip shows

### Requirement: Message causes
A log entry SHALL carry the cause held then, with `rowId` only when the Timeline recorded it, never its own publish. "Published from" SHALL end with "<event> → <component>.<method>()", or "<event> → dispatch <action> in <component>" for a dispatch in a template, else with "Caused by <label>"; then " ← <parent label>", if any. The event or label SHALL link to its Timeline row, if any. With no cause the line SHALL be absent.

#### Scenario: Publish keeps the click [unit]
- **WHEN** a recorded click on `button.save` publishes `users:added`
- **THEN** the log entry's cause has the click row's id, the label 'click button.save', the event with its handler and the component

#### Scenario: A message before it is no cause [unit]
- **WHEN** a timer publishes `a` and then `b`
- **THEN** `b` has no cause; a message published by a subscriber of `a` has "publish a"

#### Scenario: Two messages after an await in a handler [unit]
- **WHEN** a click handler goes on in the same task after an `await` and publishes `a` and then `b`
- **THEN** both have the click as cause

#### Scenario: Component of an iframe [unit]
- **WHEN** the panel reads an iframe and the user activates the component's name or a subscriber's
- **THEN** the component of that iframe is selected, not one of the top page with the same id

#### Scenario: Publish without a recording [unit]
- **WHEN** nothing records and a click runs `increment()` of `counter`, which publishes
- **THEN** the section ends with "click → counter.increment()", with `counter` as a link, Sources and Editor

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected message has the cause `{ rowId: 'tl-4', label: 'click button.save' }` and the user activates "Caused by click button.save"
- **THEN** the shell's `showTimelineRow` is called with `'tl-4'` and the message's time

#### Scenario: No cause [unit]
- **WHEN** the selected message has no cause
- **THEN** the detail has no "Caused by" line

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks a publishing button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the message in Messaging
- **THEN** the line names the click with its component, and its first link shows the Timeline tab with the click row selected

### Requirement: Messaging detail toolbar
The message and subscriber details SHALL each start with the shared head (see `devtools-panel` "One detail head") and show Payload, Published from and Received by as collapsible `.section` blocks like the Inspector's, without `h3` titles in them.

#### Scenario: Sections [unit]
- **WHEN** a message with a payload is selected
- **THEN** the detail has one shared head and a `.section` whose header reads "Payload"

### Requirement: Preserve log in Messaging
The Messages toolbar SHALL offer a "Preserve log" checkbox after Clear, off by default and remembered (pref `au-devtools.messaging.preserve-log`). When it is on, a reload or navigation SHALL keep the shown messages under a divider row "Page reloaded at HH:MM:SS", with rows keyed by page and sequence number and one cap for all rows; when it is off, a reload SHALL empty the log as before.

#### Scenario: Kept under a divider [unit]
- **WHEN** the option is on, the log has two messages and the page navigates and publishes once
- **THEN** the rows are the new message, a divider "Page reloaded at …", then the two earlier messages, and each row has its own id

#### Scenario: Option off [unit]
- **WHEN** the option is off and the page navigates
- **THEN** the log is emptied

### Requirement: Subscribers view defaults
The Subscribers view SHALL hide the Kind column when no row has a kind or is bound, select the first subscriber when a name's subscribers load and none is selected, and label the channel groups "Channels in Root container" (title "Root container only") and "Channels in <owner>" for a child event aggregator. Message class rows SHALL show the bare class name (no "(class)"); the "Message types" group SHALL carry the title "Messages published and subscribed by class".

#### Scenario: First show [unit]
- **WHEN** a channel with two subscribers and no kinds is selected
- **THEN** the first row is selected and the Kind column is hidden

#### Scenario: Group labels [unit]
- **WHEN** the Subscribers tree renders an app with a `service-scope` event aggregator
- **THEN** the groups read "Channels in Root container", "Message types", "Channels in service-scope" and "Signals"

### Requirement: Received by owner
Each Received by row with an owner SHALL link it (title "Select <owner> in Components. Subscribed while <owner>'s lifecycle ran."); on a message from before a reload the owner SHALL be plain text. A row with a subscribe site SHALL offer Open in Sources for it. A detached owner SHALL get the Components tab's own notice for a component that is gone ("This component is no longer on the page."). Aurelia 1 and Aurelia 2.

#### Scenario: Owner link [unit]
- **WHEN** a selected message's Received by row has `ownerId` `aui-7` and `ownerName` `counter`
- **THEN** the row shows the link "counter" with "Select counter in Components" in its title, and activating it selects `aui-7` in Components

#### Scenario: Open the subscribe site [unit]
- **WHEN** the user activates Open in Sources on a row with `src` `{ url, line: 39, column: 5 }`
- **THEN** `openSourceSite` is called with that site

#### Scenario: Received by owner in Chrome [e2e]
- **WHEN** `counter:changed` is published and selected on the v2 fixture at `/about` (subscribed in `about-page` `attached`) and on the v1 fixture (subscribed in `message-log` `attached`)
- **THEN** its Received by row links that component in Components (or, if Verify first 1 found the routed activation async, the row the design Results name) and Open in Sources opens the subscribe line

#### Scenario: Owner of an old message [unit]
- **WHEN** the page or the selected frame reloads while that message is kept and selected
- **THEN** the row names "counter" as text, without a link

### Requirement: Subscriber owner column header
The Subscribers list's third column SHALL show the owner component as `<name>` when the subscription has one, else its subscribe site. Its header and its Columns menu item SHALL read "Owner" when at least one shown subscriber has an owner, and "Subscribed at" when none has. The column id SHALL stay `owner`, so saved widths and hidden state carry over. Aurelia 1 and Aurelia 2.

#### Scenario: No owner known [unit]
- **WHEN** the subscribers of a name load with sites and no owner
- **THEN** the column header and the Columns menu item read "Subscribed at" and the cells show the sites

#### Scenario: Owner known [unit]
- **WHEN** one subscriber has the owner `user-list` and another only a site
- **THEN** the header reads "Owner", the first cell reads `<user-list>` and the second the site

### Requirement: Action names contain the visible words
Every Messaging action button's accessible name SHALL start with its visible text: Log reads "Log to console: <name>" with a row selected, else "Log to console".

#### Scenario: Log name [unit]
- **WHEN** the subscriber row `counter` is selected
- **THEN** the Log button's accessible name is "Log to console: counter" and its visible text is "Log to console"

### Requirement: Received by rows
A Received by row SHALL read like a Subscribers row: the subscriber name, `subscribeOnce` or `bound`, then its owner as a link titled "Select <owner> in Components", and a compact Sources button whose title names the subscribe site ("Open onUserSaved in Sources (app.ts:39)"), then a compact Editor button for the same site, both at the right end of the row. Without a Sources target the site SHALL show as muted text.

#### Scenario: Site in the title [unit]
- **WHEN** a delivered subscriber has site `app.ts:39` and a Sources target
- **THEN** its row shows no site text and the Sources title ends with "(app.ts:39)"

### Requirement: Kinds of signal subscribers in words
The Kind column SHALL say "binding" for the hook's kinds `text` and `interp` and "value converter" for `vc`, and SHALL stay empty for `flush`, whose label says it (user, 2026-12-25).

#### Scenario: Value converter [unit]
- **WHEN** `msg | probeLocale` listens to the signal `locale`
- **THEN** its Kind reads "value converter"

### Requirement: Detail actions on the right
The buttons in the head of the Messaging and Router details SHALL stand at the right edge while they fit beside the name and summary.

#### Scenario: Message type selected [e2e]
- **WHEN** a message type is selected in a wide panel
- **THEN** its buttons end at the right edge of the header

### Requirement: Message names get the room first
In the Messages view the name column SHALL be as wide as the longest listed name while there is room, the preview SHALL take the rest and at least 7 characters, and all rows and the header SHALL share these widths. A preview width the user set SHALL win. A name SHALL have its full text as title.

#### Scenario: Room for the name [e2e]
- **WHEN** `counter:changed` is listed in a panel 1200 px wide
- **THEN** the name is not cut

#### Scenario: Narrow [e2e]
- **WHEN** the name does not fit
- **THEN** it is cut, its title holds all of it, and the preview still shows its start

### Requirement: Messaging lists start wide
The split of Messaging SHALL start with 0.6 of the width for the list, as in Timeline and Problems, and Enter on the separator SHALL return to it. A width the user dragged SHALL stay.

#### Scenario: First use [unit]
- **WHEN** no width is stored
- **THEN** the separator is at 60

#### Scenario: Dragged before [unit]
- **WHEN** 0.45 is stored
- **THEN** the separator is at 45

### Requirement: Message JSON hides before the cut
*Copy as JSON* of a message SHALL hide every value under a key that Hide values matches, also objects, lists and numbers, when the payload is larger than the 1 MB the page gives. Aurelia 1 and Aurelia 2.

#### Scenario: Object under a hidden key [unit]
- **WHEN** a payload of more than 1 MB holds `session: { id: 7 }` and is copied
- **THEN** the text has `"session": "[hidden]"` and no `id`

#### Scenario: Hiding off [unit]
- **WHEN** the pattern is empty
- **THEN** the text holds every value

#### Scenario: Hook of rc.4 [unit]
- **WHEN** the hook gives JSON without hiding
- **THEN** the panel hides it as before
