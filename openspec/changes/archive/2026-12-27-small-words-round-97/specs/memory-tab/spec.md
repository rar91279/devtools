## MODIFIED Requirements

### Requirement: Memory toolbar
The Memory toolbar SHALL have, in this order, "Check for leaks", "Record creations", "Clear" (Ctrl+L, clears snapshots, creations and the message of a recording that ended, disabled without any of them), "Take snapshot" and "More actions" with "Collect garbage" in it. "Collect garbage" SHALL have the title "Runs a full garbage collection. It may print an empty list in the Console.", announce "Garbage collected", and neither it nor its menu be rendered without the DevTools Command Line API.

#### Scenario: Collect garbage [e2e]
- **WHEN** the user presses "Collect garbage" in real DevTools
- **THEN** "Garbage collected" is announced, the Aurelia panel stays shown and the Console has one more message

#### Scenario: Collect garbage call [unit]
- **WHEN** the user presses "Collect garbage"
- **THEN** the eval string runs `queryObjects`

#### Scenario: Clear both [unit]
- **WHEN** two snapshots and a creation recording are shown and the user presses Ctrl+L
- **THEN** the table and the flame graph are gone and "Snapshots and creations cleared" is announced

#### Scenario: Order [unit]
- **WHEN** the tab opens in real DevTools
- **THEN** the buttons are Check for leaks, Record creations, Clear, Take snapshot and More actions, and Collect garbage is only in the menu

### Requirement: Memory states
Before the first snapshot and while no creations are recorded or shown the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed. To find what leaks, use Check for leaks." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components" shows "+1" under Change and no line mentions Aurelia 2

#### Scenario: Only creations [unit]
- **WHEN** a creation recording ended and no snapshot was taken
- **THEN** the first-run text is gone
