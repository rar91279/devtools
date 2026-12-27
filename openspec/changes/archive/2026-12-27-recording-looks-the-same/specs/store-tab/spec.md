## MODIFIED Requirements

### Requirement: Dispatched from without a stack
Without a stack and a cause the "Dispatched from" section SHALL stay collapsed with one line in its header: "Dispatched from the Store tab" for the tab's own Dispatch, "Dispatched from an AI agent" for an agent's, "Origin not recorded" while the setting is on, and only the button "Record where they come from" while it is off. It SHALL NOT link to Settings. The text SHALL come from the helper of Messaging "Published from".

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack and a cause is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from": no "Origin not recorded", no toggle and no body

#### Scenario: Setting on [unit]
- **WHEN** an action without a stack and a cause is selected while the setting is on
- **THEN** the section header reads "Origin not recorded", has `aria-expanded="false"` and no body

### Requirement: Record origins from the Store
"Record where they come from" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on through `setOriginCapture(true)` and the pref `recordOrigins`, and the section SHALL then read "Origin not recorded · Dispatch again to record it".

#### Scenario: Record origins [unit]
- **WHEN** the user presses "Record where they come from"
- **THEN** the debug host calls `setOriginCapture(true)`, the pref `recordOrigins` is saved and the section says "Origin not recorded · Dispatch again to record it"

#### Scenario: Next action has a stack [e2e]
- **WHEN** the user presses "Record where they come from", clicks the fixture's "Store add item from code" and selects the new action
- **THEN** "Dispatched from" lists a frame in `store-panel.ts`

### Requirement: Kept log within the buffer
Earlier rows and dividers SHALL count toward the Timeline limit, the oldest dropped first, and Clear SHALL empty earlier and current rows.

#### Scenario: Cap and Clear [unit]
- **WHEN** the kept rows plus the new rows exceed the limit, and then the user presses Clear
- **THEN** the oldest earlier rows go first, and Clear leaves an empty log

### Requirement: Store log right after Record origins is turned on
When Record where they come from is turned on and the Store tab is opened right after, the Store tab SHALL list the store's records (at least `@init`) as it does with the setting off, on Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 1 store with Record origins turned on first [e2e]
- **GIVEN** the panel is open on the Aurelia 1 fixture
- **WHEN** Record where they come from is turned on and the Store tab is shown at once, 30 times in a row on a fresh DevTools each
- **THEN** the Store list reads `@init` within 10 s every time, and after "Add todo" it reads `addTodo`, `@init`

### Requirement: Origin before the state tree
The selected action's origin section ("Dispatched from", or the "Origin not recorded" line with Record where they come from) SHALL come after Changes and before "Filter state" and the state tree, the order Messaging uses.

#### Scenario: Origin before the state tree [unit]
- **WHEN** an action is selected
- **THEN** the origin section precedes the "Filter state" field in document order
