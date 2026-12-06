## MODIFIED Requirements

### Requirement: Dispatched from without a stack
Without a stack the section SHALL say "Dispatched from the Store tab." for the tab's own Dispatch, "No stack trace: this action was recorded before the setting was on." while the setting is on, and "Where this action came from was not recorded." with a button "Record origins" while the setting is off. The section SHALL NOT link to Settings.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section says "Where this action came from was not recorded." and shows "Record origins"

## ADDED Requirements

### Requirement: Record origins from the Store
"Record origins" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on through `setOriginCapture(true)` and the pref `recordOrigins`, and replace the text with "Recording origins from now on. Dispatch again to see where it came from.".

#### Scenario: Record origins [unit]
- **WHEN** the user presses "Record origins"
- **THEN** the debug host calls `setOriginCapture(true)`, the pref `recordOrigins` is saved and the section says "Recording origins from now on. Dispatch again to see where it came from."

#### Scenario: Next action has a stack [e2e]
- **WHEN** the user presses "Record origins", clicks the fixture's "Store add item from code" and selects the new action
- **THEN** "Dispatched from" lists a frame in `store-panel.ts`
