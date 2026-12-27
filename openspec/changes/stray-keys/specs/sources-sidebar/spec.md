## ADDED Requirements

### Requirement: No keys for what the pane lacks
The Sources pane SHALL ignore the keys of the keyboard help (?) and of the picker (Alt+P), because it has neither.

#### Scenario: Both keys [unit]
- **WHEN** the Sources pane has the focus and the user presses ? and then Alt+P
- **THEN** no settings open, no picker starts and neither key is prevented
