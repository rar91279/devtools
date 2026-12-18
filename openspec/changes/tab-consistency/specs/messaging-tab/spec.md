## ADDED Requirements

### Requirement: Preserve log in Messaging
The Messages toolbar SHALL offer a "Preserve log" checkbox after Clear, off by default and remembered (pref `au-devtools.messaging.preserve-log`). When it is on, a reload or navigation SHALL keep the shown messages under a divider row "Page reloaded at HH:MM:SS", with rows keyed by page and sequence number and one cap for all rows; when it is off, a reload SHALL empty the log as before.

#### Scenario: Kept under a divider [unit]
- **WHEN** the option is on, the log has two messages and the page navigates and publishes once
- **THEN** the rows are the new message, a divider "Page reloaded at …", then the two earlier messages, and each row has its own id

#### Scenario: Option off [unit]
- **WHEN** the option is off and the page navigates
- **THEN** the log is emptied

### Requirement: Messaging detail toolbar
The message and subscriber details SHALL each have one toolbar row (see `devtools-panel` "Detail toolbar model") and show Payload, Published from and Received by as collapsible `.section` blocks like the Inspector's, without `h3` titles.

#### Scenario: Sections [unit]
- **WHEN** a message with a payload is selected
- **THEN** the detail has one `.messaging-detail-toolbar` and a `.section` whose header reads "Payload"

## MODIFIED Requirements

### Requirement: Aurelia's own messages checkbox
The Messaging tab SHALL show one chip "Aurelia's own" (`layer-chip`, `aria-pressed`, accessible name and title "Include Aurelia's own messages") at the right end of the sub-tab strip, shared by both views, not pressed by default and remembered, that shows or hides `au:` and `i18n:` messages and the framework channels group.

#### Scenario: Default hides framework messages [unit]
- **WHEN** the Subscribers view opens with default settings
- **THEN** no `au:router:*` row is in the tree, and pressing the chip brings the group back

#### Scenario: Rendered once [unit]
- **WHEN** the Messaging tab is rendered
- **THEN** exactly one element is named "Include Aurelia's own messages" and no checkbox has that name

### Requirement: Message log toolbar and empty state
The Messages view toolbar SHALL show, in this order, Pause, Clear, Preserve log and a Filter field (matching channel and preview, see `devtools-panel` "One filter field"). The status bar SHALL show "N messages" (and "N channels" in Subscribers) and the match item while the filter has text. With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"

### Requirement: Narrow layout
Below 720px the panes SHALL stack; below 400px tab width (container query) the toolbars SHALL wrap, the detail summary and the message time SHALL be hidden, and the action buttons SHALL wrap. There SHALL be no horizontal scroll and no "More actions" menu.

#### Scenario: 380px panel (panel e2e)
- **WHEN** the panel is 380px wide and `refresh` is selected in Subscribers
- **THEN** Dispatch and Select in Components are visible, there is no "More actions" button, the page has no horizontal scrollbar, and the "Include Aurelia's own messages" chip is visible

### Requirement: Empty log text without a filter
When the log holds only Aurelia's own messages, they are hidden and the message filter is empty, the log SHALL say "Only Aurelia's own messages so far." with a button "Show Aurelia's own" that presses the chip. With a filter it SHALL say `No messages match "<filter>".`

#### Scenario: Only framework messages [unit]
- **WHEN** the log holds one `au:router:navigation-end` message, framework messages are hidden and the filter is empty
- **THEN** the log shows "Only Aurelia's own messages so far." and "Show Aurelia's own"; with the filter `user` it shows `No messages match "user".`

### Requirement: Published from
The message detail SHALL show a section "Published from" after "Payload", listing the stack's frames, each with a Sources link and an icon-only Editor button (`nav-action`), first app frame first. Without a stack the section SHALL stay collapsed with one header line from the helper Store "Dispatched from without a stack" uses: "Published from the Messaging tab", or "Origin not recorded" with the reason or a "Record origins" button.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section header reads "Published from the Messaging tab"

#### Scenario: Not recorded [unit]
- **WHEN** a message without a stack is selected while the setting is off
- **THEN** the section header reads "Origin not recorded" with "Record origins" and the section is collapsed
