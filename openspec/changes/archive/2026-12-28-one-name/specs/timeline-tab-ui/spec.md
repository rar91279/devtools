## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load…, then a `toolbar` "Layers" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Save the Timeline
The Timeline toolbar SHALL offer "Save", which writes the panel's Timeline rows to a JSON file with the format tag `aurelia-devtools-timeline`, version 1, the save time, the page URL and Aurelia version, the dropped count and the rows with their causes. Values under keys that match the hide-secrets setting SHALL be written as `[hidden]`. Save SHALL be hidden while there are no rows; Load stays. Aurelia 1 and Aurelia 2.

#### Scenario: File content [unit]
- **WHEN** the rows hold an event-bus row whose payload has a `password` field and a row with a cause, and the user saves
- **THEN** the file has the format tag and version 1, the `password` value is `[hidden]`, and the row's `cause` is kept

#### Scenario: Nothing to save [unit]
- **WHEN** the Timeline has no rows
- **THEN** "More actions" has Load… and no Save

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

### Requirement: Save and Load icons as in Chrome
Where the Timeline or the Profiler shows Load… as a button, because a file is open, the button SHALL show an arrow up out of a tray, as Chrome's Performance and Network panels do. The label SHALL stay. The entries of "More actions" have no icons.

#### Scenario: Directions [manual]
- **WHEN** QA compares the Load… button of an opened file with Chrome's Network and Performance panels
- **THEN** the arrow points the same way

### Requirement: Timeline toolbar in a narrow pane
At every width Save and Load… SHALL stand in the "More actions" menu after Clear. Each SHALL be reachable by keyboard and SHALL exist once in the tab order. No control SHALL overlap another: the toolbar, the layers and the exclude chips SHALL NOT be squeezed below their own height.

#### Scenario: At 280 px [e2e]
- **WHEN** the Timeline is 280 px wide and has rows
- **THEN** Record, Reload and Clear show, "More actions" holds Save and Load…, and no two controls overlap
- **AND** the reload button keeps the name "Reload and record"

#### Scenario: Loaded file [unit]
- **WHEN** a saved Timeline is loaded
- **THEN** Load… stays a button and there is no menu

#### Scenario: Wide [e2e]
- **WHEN** the Timeline is 1,000 px wide
- **THEN** "More actions" holds Save and Load…, and neither is a button in the toolbar
