## ADDED Requirements

### Requirement: Words of an arrow stay readable
The word of an arrow SHALL stand on its own arrow and SHALL NOT be crossed by another arrow.

#### Scenario: Two arrows side by side [unit]
- **WHEN** two arrows with words run through the same gap
- **THEN** no other arrow crosses the box of either word, or the word covers it with the canvas colour

## MODIFIED Requirements

### Requirement: Boxes and arrows
Each box SHALL show its kind, its name, its current value when known, and its reason, in up to two lines, when it is not observed, dirty-checked or one time. All boxes SHALL have one shape, with a word and a dot for the kind. An arrow SHALL name a binding mode that differs from the default, and `toView` only while its chain is lit. A value hidden by the Hide values pattern SHALL be hidden in the box, the details and the accessible name.

#### Scenario: Hidden value [unit]
- **WHEN** the component has `password` and the default pattern is on
- **THEN** its box, details and accessible name hold no part of the value

#### Scenario: Hidden key inside an object [unit]
- **WHEN** the preview of `login`, an object or a Map, shows the key `token`
- **THEN** its whole value reads "[hidden]"

#### Scenario: Very long value [unit]
- **WHEN** a property holds a string of 500,000 characters
- **THEN** its box, details and accessible name hold at most its first 300 characters and "…"

#### Scenario: Reason [unit]
- **WHEN** a getter is dirty-checked
- **THEN** its box says so in words

#### Scenario: Magenta means selected [unit]
- **WHEN** the graph shows a child component and nothing is selected or focused
- **THEN** no box or arrow uses the accent colour

#### Scenario: Long reason [unit]
- **WHEN** `selectedCustomerName` is not observed
- **THEN** its box reads "Not observed: changing selectedCustomerName does not update the view." in two lines, without "…"
