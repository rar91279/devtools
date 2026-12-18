## ADDED Requirements

### Requirement: Save the Timeline
The Timeline toolbar SHALL offer "Save", which writes the panel's Timeline rows to a JSON file with the format tag `aurelia-devtools-timeline`, version 1, the save time, the page URL and Aurelia version, the dropped count and the rows with their causes. Values under keys that match the hide-secrets setting SHALL be written as `[hidden]`. Save SHALL be disabled while there are no rows. Aurelia 1 and Aurelia 2.

#### Scenario: File content [unit]
- **WHEN** the rows hold an event-bus row whose payload has a `password` field and a row with a cause, and the user saves
- **THEN** the file has the format tag and version 1, the `password` value is `[hidden]`, and the row's `cause` is kept

#### Scenario: Nothing to save [unit]
- **WHEN** the Timeline has no rows
- **THEN** Save is disabled

### Requirement: Load a saved Timeline
The Timeline toolbar SHALL offer "Load", which opens a saved Timeline file into a read-only view with the usual filters, layers and Event detail. While a file is loaded, recording, Reload and record, Clear and Save SHALL NOT be offered, and a line SHALL say "Loaded from <file>, saved <date> from <url>" with a "Back to live" button that shows the live rows again. A file that is not a Timeline file, is newer or is larger than 20 MB SHALL show a message and leave the view as it was.

#### Scenario: Loaded view [unit]
- **WHEN** the user loads a valid Timeline file with 3 rows
- **THEN** the list shows those 3 rows, the loaded line and "Back to live", and no Record, Clear or Save button

#### Scenario: Back to live [unit]
- **WHEN** live rows arrived while a file was loaded and the user activates "Back to live"
- **THEN** the list shows the live rows, including the ones that arrived meanwhile

#### Scenario: Not a Timeline file [unit]
- **WHEN** the user loads a profile file
- **THEN** the message "This file is not an Aurelia DevTools Timeline." shows and the live rows stay

#### Scenario: Save and load in Chrome [e2e]
- **WHEN** the user records clicks on the fixture, saves the Timeline and loads the file in the panel, on both fixtures
- **THEN** the loaded rows match the saved ones, "Caused by" selects a loaded row, and "Back to live" returns to the live Timeline
