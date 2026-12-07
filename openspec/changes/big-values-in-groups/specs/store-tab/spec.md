## ADDED Requirements

### Requirement: State tree groups large arrays
The State tree SHALL show an array with more than 100 items as group rows named like the inspector's (`[0 … 99]`, …) instead of cutting it, so every item can be reached. No "… <n> more" row SHALL be shown.

#### Scenario: Every item reachable [unit]
- **WHEN** the selected state has an array of 250 items and the user expands it, then `[200 … 249]`
- **THEN** item `249` is shown and there is no "more" row

#### Scenario: Groups stay open [unit]
- **WHEN** `[100 … 199]` is expanded and the user selects another row whose state has the same array
- **THEN** `[100 … 199]` is still expanded
