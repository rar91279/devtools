## MODIFIED Requirements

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

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. "More actions" SHALL hold **Log to console** (Alt+L, title "Log the payload to console"), then **Copy as JSON**, which copies the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log to console logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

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
