## MODIFIED Requirements

### Requirement: State list stays put across reads
The Services State list SHALL keep its row objects across the 2 s poll, the re-read after a write and the re-read after a tree change when the service's property names and their order are unchanged, updating values and types in place. A field opened in the list SHALL stay open and focused, and an open More actions menu SHALL stay open, across those reads. When the names change, the rows of the names that stay SHALL be kept. Aurelia 1 and Aurelia 2.

#### Scenario: Poll keeps the rows [unit]
- **GIVEN** the State list of a selected service shows `count: 1` and `label: "a"`
- **WHEN** the poll reads `count: 2` and `label: "a"`
- **THEN** the `count` row shows `2` and both rows are the same `Property` objects as before

#### Scenario: Names change [unit]
- **WHEN** the next read lists `count` and `total`
- **THEN** the list shows both rows, and the `count` row is the same as before

#### Scenario: Edit then edit the next value [e2e]
- **WHEN** on the v1 fixture the user edits a State value of the created AuthService singleton, presses Enter and at once clicks the next value and types
- **THEN** the second field stays open, takes the typed text and its Enter writes it; the same passes on the v2 fixture

#### Scenario: More actions survives the poll [e2e]
- **WHEN** on the v1 fixture the user opens a State row's More actions, waits 2.5 s and picks "Log to console"
- **THEN** the menu stayed open until the pick and the status says "Logged user to console"; the same passes on the v2 fixture

#### Scenario: Field survives the poll [e2e]
- **WHEN** a State field is open on the v1 fixture and 2.5 s pass
- **THEN** the field is still open and focused
