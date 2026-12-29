## MODIFIED Requirements

### Requirement: Count badge names the last update
The tree's update count badge title SHALL read "Updated <n> times. Last: <expression> in <target>" when the last update is known, followed by ": <value>" when the value is known and ": <previous> → <value>" when both are, with only the names in template text around values as <expression>, "Last: <target>: <value>" when it has no readable name, and "Updated <n> times." otherwise ("time" for one).

#### Scenario: Badge title [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: value in text"

#### Scenario: Badge title with values [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: value in text: 3 → 4"

#### Scenario: Badge title with text around a value [unit]
- **WHEN** the last update is `{ target: 'span.title', expression: 'No. ${value}', value: '"No. 4"' }`
- **THEN** the row's count badge title ends with `Last: span.title: "No. 4"`

#### Scenario: Badge title in the panel [e2e]
- **WHEN** the user clicks + on Main Counter with the setting on
- **THEN** the counter row's "N updates" badge title names the last of its bindings that wrote, for example "Last: value in text"
