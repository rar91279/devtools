## MODIFIED Requirements

### Requirement: Memory states
Before the first snapshot the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components on the page" shows "+1" under Change and no line mentions Aurelia 2
