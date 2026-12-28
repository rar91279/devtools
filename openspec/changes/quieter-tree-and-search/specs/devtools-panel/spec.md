## ADDED Requirements

### Requirement: Entries that need a typed word
The command palette SHALL list services, and the link attributes of the router, only once something is typed. Services SHALL come last, the app's own before Aurelia's, each with its container, and follow the app switcher. A service entry SHALL select the service in Services. The panel SHALL read them once per opening.

#### Scenario: Empty field [unit]
- **WHEN** the palette opens
- **THEN** no service and no link attribute is listed

#### Scenario: A service [unit]
- **WHEN** the user types "auth" and runs the entry `AuthService`
- **THEN** Services shows `AuthService` selected

### Requirement: Recordings in the palette
"Record a profile" and "Record the Timeline" SHALL show their tab and press its Record button, and read "Stop recording the profile" and "Stop recording the Timeline" while it records. They SHALL be left out while that button is: without an app, and for the Timeline while a file is loaded. The palette SHALL offer no other action of a tab.

#### Scenario: While recording [unit]
- **WHEN** the Profiler records and the palette opens
- **THEN** its entry reads "Stop recording the profile", and running it stops

#### Scenario: Loaded Timeline [unit]
- **WHEN** the Timeline shows a loaded file
- **THEN** the palette has no entry for the Timeline's recording

#### Scenario: Record in Chrome [e2e]
- **WHEN** the user presses Ctrl+K, types "record a profile" and presses Enter, on both fixtures
- **THEN** the Profiler tab is shown and records

## MODIFIED Requirements

### Requirement: Command palette
Ctrl+K (Cmd+K on macOS) in the Aurelia panel SHALL open a dialog "Run a command" with a text field and these entries: "Go to <tab>" for each usable tab, the panel actions labelled by their state (picker, Highlight on hover, Track updates, Settings, keyboard shortcuts, and Show reactivity graph while a component is selected), "Record a profile", "Record the Timeline", and one per loaded component row. The key SHALL not be handled while Settings is open.

#### Scenario: Go to a tab [unit]
- **WHEN** the palette is open and the user types "mem" and presses Enter
- **THEN** the Memory tab is active and the palette is closed

#### Scenario: Show reactivity graph [unit]
- **WHEN** a component is selected and the user runs "Show reactivity graph"
- **THEN** the graph of the whole component opens; without a selected component the entry is not listed

### Requirement: Command palette shortcut listed
The keyboard shortcut list and the Antora shortcuts page SHALL list "Ctrl+K / Cmd+K", where "Panel", action "Run a command: go to a tab, run a panel action, record, or select a component or service".

#### Scenario: Listed in Settings [unit]
- **WHEN** the shortcut list renders
- **THEN** it has the row "Ctrl+K / Cmd+K" for "Panel" after the Alt+[ / Alt+] row
