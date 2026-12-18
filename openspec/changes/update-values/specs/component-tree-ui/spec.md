## MODIFIED Requirements

### Requirement: Count badge names the last update
The tree's update count badge title SHALL read "Updated <n> times. Last: <target> ← <expression>" when the last update is known, followed by " (<previous> → <value>)" when both values are known or " (<value>)" when only the value is, and "Updated <n> times." otherwise ("time" for one).

#### Scenario: Badge title [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: text ← value"

#### Scenario: Badge title with values [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: text ← value (3 → 4)"

#### Scenario: Badge title in the panel [e2e]
- **WHEN** the user clicks + on Main Counter with the setting on
- **THEN** the counter row's `×N` badge title names the last of its bindings that wrote, for example "Last: text ← value"
