## MODIFIED Requirements

### Requirement: Dispatched from without a stack
Without a stack the "Dispatched from" section SHALL stay collapsed with one line in its header: "Dispatched from the Store tab" for the tab's own Dispatch, "Origin not recorded" while the setting is on, and only the button "Record origins" while it is off. The section SHALL NOT link to Settings. The text SHALL come from the helper Messaging "Published from" uses.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section shows only "Record origins", not "Origin not recorded", has `aria-expanded="false"` and no body
