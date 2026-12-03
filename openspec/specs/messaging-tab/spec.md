# messaging-tab Specification

## Purpose

The Messaging tab of the Aurelia panel shows who listens on the event aggregator and the binding signaler right now, so developers can find subscribers, spot subscriptions that are never disposed and trigger a signal.

## Requirements

### Requirement: Split layout with names and detail
The Messaging tab SHALL render a split pane: the start pane holds a toolbar, a filter and one tree named "Channels and signals" with names and counts only; the end pane holds the selected name's header, action buttons and a flat listener list.

#### Scenario: Default layout (panel e2e)
- **WHEN** the Messaging tab is shown on the fixture
- **THEN** the names tree has the groups Channels, Message types, Framework channels and Signals, and the detail shows "Select a channel or signal to see who is listening."

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

### Requirement: One top level per app
When the page has more than one Aurelia 2 app, the names tree SHALL show one top-level row per app ("App 1", "App 2") with the four groups below each; with one app there SHALL be no app level.

#### Scenario: Two apps (unit)
- **GIVEN** a snapshot with two apps
- **WHEN** the tab renders
- **THEN** the tree's top level is "App 1" and "App 2", each with its own groups

### Requirement: Name rows with counts
Each name row SHALL show the name in code font with a count badge whose spoken word is "N subscribers" (channels, types) or "N listeners" (signals). A message type SHALL be labelled `class <name>` with the title "Class name in this build (may be minified)".

#### Scenario: Accessible name of a row (unit)
- **WHEN** the snapshot has `user:saved` with 2 subscribers
- **THEN** its row's accessible name is "user:saved, 2 subscribers"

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

### Requirement: Framework channels chip
A "Show framework channels" chip (`aria-pressed`, pressed by default, remembered across sessions) SHALL show or remove the Framework channels group.

#### Scenario: Chip off hides router channels (panel e2e)
- **WHEN** the user unpresses the chip
- **THEN** no `au:router:*` row is in the tree, and pressing it again brings the group back

### Requirement: Name filter
A filter box SHALL narrow the tree to names containing the text, case-insensitive, including names in the framework group; Escape SHALL clear it, a second Escape SHALL move focus to the tree, and no match SHALL show "No channels or signals match "<text>"."

#### Scenario: Filter narrows (panel e2e)
- **WHEN** the user types `refresh` in the filter
- **THEN** only the `refresh` signal row and its ancestors remain visible

#### Scenario: No match (unit)
- **WHEN** the filter is `zzz`
- **THEN** the text "No channels or signals match "zzz"." is shown

### Requirement: Single click selects, listeners load on demand
A single click or Enter on a name SHALL select it and load only that name's listeners into the detail; it SHALL NOT dispatch, open or navigate. The detail header SHALL show the name and a summary such as "signal · 3 listeners".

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
The detail SHALL offer, for the selected listener row, Open in Sources (channel or type subscriber), Select component (signal listener with an owner) and Log to console, and, for a selected signal, Dispatch. Buttons without a valid target SHALL be disabled with the reason as title.

#### Scenario: No row selected (unit)
- **WHEN** a channel is selected but no subscriber row
- **THEN** Open in Sources and Log to console are disabled with title "Select a subscriber"

#### Scenario: Flush row (unit)
- **WHEN** a `flush` listener row is selected
- **THEN** Select component is disabled and the row has no `aria-keyshortcuts`

### Requirement: Listener primary action
Double click or Alt+Enter on a listener row SHALL run its primary action: Open in Sources for a channel or type subscriber, Select component for an owned signal listener, nothing for a flush row.

#### Scenario: Double click a signal listener (unit)
- **WHEN** the user double-clicks an owned `refresh` listener
- **THEN** Select component is called with the owner's id and Open in Sources is not

#### Scenario: Open in Sources outside DevTools (panel e2e)
- **WHEN** Open in Sources runs in the panel bridge
- **THEN** the live region says "Open in Sources needs DevTools"

### Requirement: Select component
Select component SHALL switch to the Components tab, select the owner and focus its tree row; for a detached owner it SHALL announce "Component was detached" and stay.

#### Scenario: Keyboard path to the owner (panel e2e)
- **WHEN** the user focuses the selected tab, goes to Messaging with End (or ArrowLeft from Components), presses Ctrl+F, types `refresh`, presses Escape twice, ArrowDown to `refresh`, Enter, Alt+Enter and Alt+C
- **THEN** the Components tab is active and the owning component's row is focused

### Requirement: Dispatch a signal from the UI
A Dispatch button (no shortcut, no confirmation) SHALL dispatch the selected signal in the page and announce "Dispatched <name>".

#### Scenario: Dispatch updates the page (panel e2e)
- **WHEN** `refresh` is selected and the user activates Dispatch
- **THEN** the live region says "Dispatched refresh" and the signalled text in the page changes (polled)

### Requirement: Tab-scoped keyboard shortcuts
While the Messaging tab is visible, with focus anywhere in the panel, Ctrl/Cmd+F SHALL focus the filter and Alt+O, Alt+C and Alt+L SHALL run Open in Sources, Select component and Log on the selected listener. When the tab is hidden or the action has no target the key SHALL do nothing and not be prevented.

#### Scenario: Alt+C with focus on the tab bar (panel e2e)
- **GIVEN** an owned `refresh` listener is selected and focus is on the tab bar
- **WHEN** the user presses Alt+C
- **THEN** the Components tab shows the owner selected

#### Scenario: Hidden tab ignores keys (unit)
- **GIVEN** the Messaging tab is hidden
- **WHEN** Alt+O is pressed
- **THEN** no source call is made and the event is not prevented

### Requirement: Snapshot freshness
The tab SHALL read a snapshot on first show, on Refresh, after an inspected-page navigation, and, while the tab is visible, after router `navigation-end` events (coalesced to one read per 250 ms); it SHALL NOT poll or read while hidden. The selection SHALL be kept by name across snapshots and the selected name's listeners reloaded.
After an inspected-page navigation, a read that fails or finds no app SHALL be retried every 500 ms, up to 20 times, keeping the previous snapshot and showing no error until the page answers or the retries run out.

#### Scenario: Reload while the page is still loading (unit, fake timers)
- **GIVEN** the tab is visible
- **WHEN** the page navigates and the first read fails with "Operation failed: Inspected target navigated or closed" and the second finds no app
- **THEN** no error notice is shown and the third read, 1 s later, shows the new snapshot

#### Scenario: Full page reload in real DevTools (e2e)
- **GIVEN** the tab shows `counter:changed, 1 subscriber` on /about
- **WHEN** the page is reloaded at / and then at /about
- **THEN** the count follows each page without Refresh and no error notice stays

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

### Requirement: Empty, loading and error states
Each group without rows SHALL show its own line ("No channels. Nothing has called ea.subscribe yet.", "No signals. ISignaler is created by the first & signal binding.", "No event aggregator. Nothing in this app has resolved IEventAggregator."). An unavailable part SHALL show "Not available in this Aurelia version.". Snapshot and listener errors SHALL each show their own error notice with Retry.

#### Scenario: No signaler is not an error (unit)
- **GIVEN** a snapshot whose signals are `null`
- **WHEN** the tab renders
- **THEN** the Signals group shows "No signals. ISignaler is created by the first & signal binding." and no error notice

#### Scenario: Listener error keeps the tree (unit)
- **WHEN** the listener request for `refresh` fails
- **THEN** the detail shows an error notice with Retry and the names tree stays as it was

### Requirement: Aurelia 1 notice
On an Aurelia 1 page the tab SHALL show "Not supported in this version" with "The Messaging tab supports Aurelia 2." and SHALL make no messaging call.

#### Scenario: v1 app (unit)
- **WHEN** the tab is shown for an Aurelia 1 app
- **THEN** the notice is shown and no snapshot call is made

### Requirement: Narrow layout
Below 720px the panes SHALL stack; below 400px tab width (container query) the chip SHALL read "Fw" with the full label kept in its accessible name, and Open in Sources, Select component and Log SHALL fold into a "More actions" menu while Dispatch stays visible. There SHALL be no horizontal scroll.

#### Scenario: 380px panel (panel e2e)
- **WHEN** the panel is 380px wide and `refresh` is selected
- **THEN** Dispatch and "More actions" are visible, the page has no horizontal scrollbar, and the chip's accessible name is "Show framework channels"

### Requirement: Accessible actions
Every action button SHALL have an `aria-label` naming its target (for example "Dispatch signal refresh") and `aria-keyshortcuts` where a shortcut exists; listener rows with a primary action SHALL carry `aria-keyshortcuts="Alt+Enter"`.

#### Scenario: Labels (unit)
- **WHEN** `onUserSaved` is selected on `user:saved`
- **THEN** the Open button's `aria-label` is "Open onUserSaved in Sources" and its `aria-keyshortcuts` is "Alt+O"

### Requirement: Manual checks
Visual contrast of muted rows in light and dark themes and the real Sources-panel landing for an `anonymous` arrow subscriber SHALL be checked by hand in Chrome before archive.

#### Scenario: Manual pass
- **WHEN** the change is ready to archive
- **THEN** the tester confirms in real Chrome that muted rows are readable in both themes and that Open in Sources on an arrow subscriber lands on the arrow function
