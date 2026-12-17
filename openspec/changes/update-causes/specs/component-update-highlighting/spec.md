## ADDED Requirements

### Requirement: Causes of recent updates
A binding write recorded while a Timeline cause is held SHALL keep that cause in the component's recent updates and in `update-counts` `last`. The inspector's Recent updates SHALL show " after <label>" on such an entry: a link that shows the causing row in the Timeline in the Aurelia panel, plain text in the Elements and Sources panes. The component tree's update badge title SHALL name the cause of the last update. Aurelia 1 and Aurelia 2.

#### Scenario: Write keeps its cause [unit]
- **WHEN** a binding of a component writes while the cause `{ rowId: 'tl-4', label: 'click button.save' }` is held
- **THEN** `getRecentUpdates` returns the entry with that cause, and the next `update-counts` `last` for the component carries it

#### Scenario: Link in the panel, text in the panes [unit]
- **WHEN** an entry with a cause is shown in the panel's Components tab and in the Elements pane
- **THEN** the panel shows "after click button.save" as a link that calls `showTimelineRow('tl-4')`, and the Elements pane shows the same words without a link

#### Scenario: After a click in Chrome [e2e]
- **WHEN** Track updates is on, the Timeline records and the user clicks a button that changes a bound value, on both fixtures
- **THEN** the component's Recent updates read "after click …", and in the panel the link selects the click row in the Timeline

### Requirement: Cause hint while not recording
While the Timeline does not record, the Recent updates section SHALL show once "Record the Timeline to see what caused each update."

#### Scenario: Hint while not recording [unit]
- **WHEN** Recent updates are shown and the Timeline config says `recording: false`
- **THEN** the section shows "Record the Timeline to see what caused each update." once
