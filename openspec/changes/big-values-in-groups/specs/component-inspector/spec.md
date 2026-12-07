## ADDED Requirements

### Requirement: Large collections in groups
An array, Map or Set with more than 100 entries SHALL expand into group rows of 100 named `[<first> … <last>]`, and with more than 10 000 entries into groups of 10 000 that open into groups of 100. A Map or Set SHALL keep its `size` row first. Expanding a group SHALL return only the rows of its range. This SHALL work on Aurelia 1 and Aurelia 2.

#### Scenario: Three groups [unit]
- **WHEN** a property holds an array of 250 numbers and the user expands it
- **THEN** the rows are `[0 … 99]`, `[100 … 199]` and `[200 … 249]`

#### Scenario: One group's rows [unit]
- **WHEN** the user expands `[100 … 199]`
- **THEN** exactly 100 rows named `100` to `199` are returned

#### Scenario: Two levels [unit]
- **WHEN** an array has 25 000 items
- **THEN** the rows are `[0 … 9999]`, `[10000 … 19999]` and `[20000 … 24999]`

#### Scenario: Small arrays unchanged [unit]
- **WHEN** an array has 100 items
- **THEN** it expands to 100 item rows and no group

#### Scenario: Map [unit]
- **WHEN** a Map has 150 entries
- **THEN** the rows are `size`, `[0 … 99]` and `[100 … 149]`

#### Scenario: In Chrome [e2e]
- **WHEN** the user selects the fixture component `plain-note` (Aurelia 1 and 2), expands its 250-item `bigList`, then `[200 … 249]`
- **THEN** a row `249` is shown, and editing item `150` to 7 shows 7 when the component is selected again

### Requirement: Group rows
A group row SHALL show its name and disclosure only (no value, edit control, More actions, copy or Log to console), with the title "Items <first> to <last>", and SHALL add no segment to the edit path of the rows inside it.

#### Scenario: Edit path through a group [unit]
- **WHEN** the user edits item `150` inside `[100 … 199]` of `items`
- **THEN** the write uses the path `['items', 150]`

#### Scenario: No actions on a group [unit]
- **WHEN** a group row renders
- **THEN** it has no edit control and no More actions button
