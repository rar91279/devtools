## ADDED Requirements

### Requirement: Find key in the whole pane
In the Elements pane Ctrl+F (Cmd+F) SHALL focus "Find component" when the focus is outside the inspector; inside it the key SHALL go to Filter properties as before.

#### Scenario: From the header [unit]
- **WHEN** the pick button of the pane has the focus and the user presses Ctrl+F
- **THEN** "Find component" has the focus
