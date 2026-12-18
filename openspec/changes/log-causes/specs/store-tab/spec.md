## ADDED Requirements

### Requirement: Action causes
While the Timeline records, a store action dispatched by the app SHALL carry the Timeline cause held when it is recorded (`cause: { rowId, label, parent? }`); the hook's own rows (`@init`, `@attached`, `@import`, `@edit`) SHALL carry none. The action detail SHALL then show "Caused by <label>" (with " ← <parent label>" when it has a parent) as a link that shows the causing row in the Timeline tab; with no cause the line SHALL be absent. Aurelia 1 and Aurelia 2.

#### Scenario: Dispatch keeps the click [unit]
- **WHEN** a recorded click on `button.add` dispatches `addItem`
- **THEN** the recorded action's cause is `{ rowId: <click row id>, label: 'click button.add' }`

#### Scenario: Own rows have no cause [unit]
- **WHEN** the user edits a state value while a cause is held
- **THEN** the "@edit" row has no cause

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected action has the cause `{ rowId: 'tl-7', label: 'click button.add' }` and the user activates "Caused by click button.add"
- **THEN** the shell's `showTimelineRow` is called with `'tl-7'` and the action's time

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks the fixture's store button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the new action in Store
- **THEN** "Caused by click …" shows and activating it shows the Timeline tab with the click row selected
