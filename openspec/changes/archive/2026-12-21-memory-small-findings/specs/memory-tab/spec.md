## MODIFIED Requirements

### Requirement: Counts table
Each "Take snapshot" SHALL add a column "Snapshot <n>" to a table with the rows Components, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes and Window and document listeners, and a last column "Change" comparing the last two snapshots as "+<n>" or "−<n>", or "–" when the values are equal or either is unknown; rows without a change SHALL be muted. At most 10 snapshot columns SHALL be kept.

#### Scenario: One more card [unit]
- **WHEN** two snapshots differ by one `user-card`
- **THEN** "Components" shows "+1" under Change and a row with equal values shows "–"

#### Scenario: Unchanged rows muted [unit]
- **WHEN** two snapshots differ only in Components
- **THEN** the Components row is not muted and every other row has the muted class

## ADDED Requirements

### Requirement: Summary names open Components search
Each component name in the Memory summary SHALL be a link titled "Search <name> in Components" that opens the Components tab with the name in its search. The summary's text, as read and announced, SHALL stay the same sentence.

#### Scenario: Most used name [unit]
- **WHEN** the first snapshot's summary names `user-card` and the user activates it
- **THEN** the shell's `searchComponents` is called with "user-card"

### Requirement: Disabled leak check says why
While creations are recording, "Check for leaks" SHALL be disabled with the title "Stop recording creations first"; otherwise it SHALL have no such title.

#### Scenario: Recording creations [unit]
- **WHEN** the user starts recording creations
- **THEN** "Check for leaks" is disabled and titled "Stop recording creations first"
