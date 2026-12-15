## ADDED Requirements

### Requirement: A reopened field stays open
A value field opened right after a save (while the write is pending, or when its push arrives) or right after Escape SHALL stay open and focused until the user saves, cancels or leaves it, for every editable type (text, number, boolean, null, undefined, date) in the panel and the Elements pane, Aurelia 1 and 2. A row focus queued by an earlier Escape or menu action SHALL NOT take focus from an open editor, and a pushed value for the reopened row SHALL be held as for any edit.

#### Scenario: Reopen after Escape [unit]
- **WHEN** the user presses Escape on an open text field and clicks the same value again before queued tasks run
- **THEN** after the tasks settle the field is open and has focus

#### Scenario: Escape stays with the field [unit]
- **WHEN** the user presses Escape in an open field
- **THEN** the key does not reach the document, so the DevTools key forwarder does not open the drawer and take focus from the next field

#### Scenario: Reopen while the save is pending [unit]
- **WHEN** the user saves a number row with Enter, clicks the value again while the write is pending, types `7`, and then the write resolves and a push with the saved value arrives
- **THEN** the field is still open with `7`, and the push is applied after the edit ends

#### Scenario: Reopen a date field after a save [e2e]
- **WHEN** in the panel on the Aurelia 2 and the Aurelia 1 fixture the user saves a new date for `createdAt` and at once clicks the value again, changes it and presses Enter
- **THEN** the field opened on the first click and the page shows the second date within 500 ms, with no retry in the test

#### Scenario: Reopen after Escape [e2e]
- **WHEN** the user presses Escape on Main Counter's `label` field and at once clicks the value again, types a new text and presses Enter
- **THEN** the page shows the new text within 500 ms
