## MODIFIED Requirements
### Requirement: Messages and Subscribers views
The Messaging tab SHALL have two sub-tabs, **Messages** (the default) and **Subscribers**, in a tab bar like the Router tab's Routes | History. Each view is a split pane: Messages has the message log on the left and the selected message on the right; Subscribers has a search row and one tree named "Channels and signals" with names and counts on the left and the selected name's header, action buttons and listener list on the right. There SHALL be no "More actions" menu.

#### Scenario: Default view (unit)
- **WHEN** the Messaging tab is first shown
- **THEN** the Messages sub-tab is selected

#### Scenario: Default layout (panel e2e)
- **WHEN** the Subscribers sub-tab is shown on the fixture
- **THEN** the names tree has the groups Channels, Message types, Framework channels and Signals, and the detail shows "Select a channel or signal to see who is listening."

#### Scenario: Timeline link (CDP e2e)
- **WHEN** Show subscribers is used on a Timeline Message row
- **THEN** the Messaging tab opens on Subscribers, filtered to that channel, with it selected

### Requirement: Message log toolbar and empty state
The Messages view toolbar SHALL show, in this order, Pause, Clear and Preserve log; a search row above the list SHALL hold "Filter messages" (matching channel and preview); the "Aurelia's own" chip sits by the views (see "Aurelia's own messages checkbox"). The status bar SHALL show "N messages" (one item per non-empty group in Subscribers). With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"
