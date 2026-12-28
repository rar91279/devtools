## MODIFIED Requirements

### Requirement: Time travel disabled
When the snapshot reports `timeTravel: false`, Jump to state SHALL be disabled (`aria-disabled`, still in the tab order, the reason in its title) with a visible note "Time travel is off: this store does not keep past states."; the log and state tree SHALL still work.

#### Scenario: No time travel
- **WHEN** the snapshot has `timeTravel: false`
- **THEN** no row can be jumped to, and the note is shown

#### Scenario: Reached by keyboard [unit]
- **WHEN** the store keeps no past states and the user tabs to "Jump to state" and presses Enter
- **THEN** the button has the focus, its title says why, and nothing is sent to the page
