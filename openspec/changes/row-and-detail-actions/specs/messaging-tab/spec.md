## MODIFIED Requirements

### Requirement: Messages and Subscribers views
The Messaging tab SHALL have two sub-tabs, **Messages** (the default) and **Subscribers**, in a tab bar like the Router tab's Routes | History. Each view is a split pane: Messages has the message log on the left and the selected message on the right; Subscribers has a search row and one tree named "Channels and signals" with names and counts on the left and the selected name's header, action buttons and listener list on the right. Subscribers SHALL have no "More actions" menu.

#### Scenario: Default view (unit)
- **WHEN** the Messaging tab is first shown
- **THEN** the Messages sub-tab is selected

#### Scenario: Default layout (panel e2e)
- **WHEN** the Subscribers sub-tab is shown on the fixture
- **THEN** the names tree has the groups Channels, Message types, Framework channels and Signals, and the detail shows "Select a channel or signal to see who is listening."

#### Scenario: Timeline link (CDP e2e)
- **WHEN** "Show in Messaging" is used on a Timeline Message row
- **THEN** the Messaging tab opens on Subscribers, filtered to that channel, with it selected

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. **Log to console** (Alt+L, title "Log the payload to the console (Alt+L)") SHALL log the payload to the console and **Copy as JSON** in "More actions" SHALL copy the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log to console logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

### Requirement: Exclude messages
The message detail SHALL offer "Exclude this message" in "More actions", which adds a message rule for the message's name and announces "<name> rows will not be recorded". The hook SHALL NOT log, hold or count a message whose channel or type name matches a message rule, on Aurelia 1 and Aurelia 2. While message rules exist, a "Not recorded" chip list under the Messages toolbar SHALL show them, each with a × button labelled "Record <name> again".

#### Scenario: Excluded channel [unit]
- **WHEN** the rules hold `{ on: 'message', name: 'tick' }` and the page publishes `tick` and `user:saved`
- **THEN** `getMessageLog(0)` holds `user:saved` only and the `tick` publish count is unchanged

#### Scenario: Exclude from the detail [e2e]
- **WHEN** the user excludes a channel from its message detail on the Aurelia 2 and the Aurelia 1 fixture and the page publishes it again
- **THEN** no new message of that channel appears and its chip shows
