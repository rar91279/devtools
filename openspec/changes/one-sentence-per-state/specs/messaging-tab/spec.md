## MODIFIED Requirements

### Requirement: Select in Components
Select in Components SHALL switch to the Components tab, select the owner and focus its tree row; for a detached owner it SHALL announce "This component is no longer on the page." and stay.

#### Scenario: Keyboard path to the owner (panel e2e)
- **WHEN** the user focuses the selected tab, goes to Messaging with End (or ArrowLeft from Components), presses Ctrl+F, types `refresh`, presses Escape twice, ArrowDown to `refresh`, Enter, Alt+Enter and Alt+C
- **THEN** the Components tab is active and the owning component's row is focused
