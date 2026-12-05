## ADDED Requirements

### Requirement: Dispatched from
The Store detail SHALL show a section "Dispatched from" after "Action payload" for every action except the entries the extension adds itself (`@init`, `@attached`, `@import`, `@cleared`), listing the stack's frames as links (click opens Sources, Shift+click the editor) with the first app frame first.

#### Scenario: Frame opens Sources [e2e]
- **WHEN** the setting is on and the user clicks the fixture's "Store add item from code", selects the action and activates its first frame
- **THEN** Sources shows a file ending in `store-panel.ts`

### Requirement: Dispatched from without a stack
Without a stack the section SHALL say "Dispatched from the Store tab." for the tab's own Dispatch, "Turn on Record where actions and messages come from in Settings to see the code that dispatched this action." with a link "Open Settings" (focusing the checkbox) while the setting is off, and "No stack trace: this action was recorded before the setting was on." otherwise.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section shows the "Turn on …" text and "Open Settings" opens Settings with the checkbox focused
