## MODIFIED Requirements

### Requirement: Save the Timeline
The Timeline toolbar SHALL offer "Save", which writes the panel's Timeline rows to a JSON file with the format tag `aurelia-devtools-timeline`, version 1, the save time, the page URL and Aurelia version, the dropped count and the rows with their causes. Values under keys that match the hide-secrets setting SHALL be written as `[hidden]`. Save SHALL be hidden while there are no rows; Load stays. Aurelia 1 and Aurelia 2.

#### Scenario: File content [unit]
- **WHEN** the rows hold an event-bus row whose payload has a `password` field and a row with a cause, and the user saves
- **THEN** the file has the format tag and version 1, the `password` value is `[hidden]`, and the row's `cause` is kept

#### Scenario: Nothing to save [unit]
- **WHEN** the Timeline has no rows
- **THEN** no Save button is rendered and Load is
