## MODIFIED Requirements

### Requirement: Dispatched from without a stack
Without a stack the "Dispatched from" section SHALL stay collapsed with one line in its header: "Dispatched from the Store tab" for the tab's own Dispatch, "Origin not recorded" while the setting is on, and only the button "Record origins" while it is off. The section SHALL NOT link to Settings. The text SHALL come from the helper Messaging "Published from" uses.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section shows only the button "Record origins": no "Origin not recorded", no toggle and no body

#### Scenario: Setting on [unit]
- **WHEN** an action without a stack is selected while the setting is on
- **THEN** the section header reads "Origin not recorded", has `aria-expanded="false"` and no body

### Requirement: Record origins from the Store
"Record origins" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on through `setOriginCapture(true)` and the pref `recordOrigins`, and the section SHALL then read "Origin not recorded · Dispatch again to record it".

#### Scenario: Record origins [unit]
- **WHEN** the user presses "Record origins"
- **THEN** the debug host calls `setOriginCapture(true)`, the pref `recordOrigins` is saved and the section says "Origin not recorded · Dispatch again to record it"

#### Scenario: Next action has a stack [e2e]
- **WHEN** the user presses "Record origins", clicks the fixture's "Store add item from code" and selects the new action
- **THEN** "Dispatched from" lists a frame in `store-panel.ts`
