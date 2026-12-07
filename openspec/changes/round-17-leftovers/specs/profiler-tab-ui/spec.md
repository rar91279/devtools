## ADDED Requirements

### Requirement: Show instances lists one component
After "Show instances", Ranked SHALL list only rows whose component name equals the shown name (case-insensitive) while Filter components holds exactly that name; once the text changes, the filter SHALL match substrings again.

#### Scenario: Exact [unit]
- **WHEN** the activity has `user-card` and `user-card-list` instances, Group by component is checked and the user presses "Show instances" on `user-card`
- **THEN** only the `user-card` instances are listed

#### Scenario: Edited [unit]
- **WHEN** the user then types one more character and deletes it
- **THEN** `user-card` and `user-card-list` instances are listed
