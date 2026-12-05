## ADDED Requirements

### Requirement: Count badge names the last update
The tree's update count badge title SHALL read "Updated <n> times. Last: <target> ← <expression>" when the last update is known, and "Updated <n> times." otherwise ("time" for one).

#### Scenario: Badge title [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: text ← value"

#### Scenario: Badge title in the panel [e2e]
- **WHEN** the user clicks + on Main Counter with the setting on
- **THEN** the counter row's `×N` badge title ends with "Last: text ← value"
