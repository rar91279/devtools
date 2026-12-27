## MODIFIED Requirements

### Requirement: Load a saved Timeline
The Timeline toolbar SHALL offer "Load…", which opens a saved Timeline file into a read-only view with the usual filters, layers and Details. While a file is loaded, recording, Reload and record, Clear and Save SHALL NOT be offered, and a line SHALL say "Loaded from <file>, saved <date> from <url>" with a "Close" button (title "Close the file and show the live Timeline"). A file that is not a Timeline file, is newer or is larger than 20 MB SHALL show a message and leave the view as it was.

#### Scenario: Loaded view [unit]
- **WHEN** the user loads a valid Timeline file with 3 rows
- **THEN** the list shows those 3 rows, the loaded line and "Close", and no Record, Clear or Save button

#### Scenario: Back to live [unit]
- **WHEN** live rows arrived while a file was loaded and the user activates "Close"
- **THEN** the list shows the live rows, including the ones that arrived meanwhile

#### Scenario: Not a Timeline file [unit]
- **WHEN** the user loads a profile file
- **THEN** the message "This file is not an Aurelia DevTools Timeline." shows and the live rows stay

#### Scenario: Save and load in Chrome [e2e]
- **WHEN** the user records clicks on the fixture, saves the Timeline and loads the file in the panel, on both fixtures
- **THEN** the loaded rows match the saved ones, "Caused by" selects a loaded row, and "Close" returns to the live Timeline
