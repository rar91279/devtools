## ADDED Requirements

### Requirement: Row label with the written tag
A tree row whose node has a `tag` SHALL show the tag as its name and the registered name muted in parentheses after it, and its accessible name SHALL read both.

#### Scenario: Label parts [unit]
- **WHEN** a node has `name` "user-card" and `tag` "person-card"
- **THEN** the row reads "person-card (user-card)" with "(user-card)" muted and its `aria-label` is "person-card, registered as user-card"

#### Scenario: Aurelia 1 row [e2e]
- **WHEN** the Aurelia 1 fixture renders an element required as `person-card`
- **THEN** its Components row reads "person-card (user-card)"

#### Scenario: Aurelia 2 row [e2e]
- **WHEN** the Aurelia 2 fixture renders `role-chip` imported as `team-chip`
- **THEN** its Components row reads "team-chip (role-chip)" and a plain `role-chip` row reads "role-chip"

### Requirement: Search matches the written tag
Components search, Find and the `-word` qualifier SHALL match a row by its tag or its registered name; Find marks the tag when the tag matched.

#### Scenario: Either name [unit]
- **WHEN** the user searches "person-card" or "user-card", or leaves out `-person-card` or `-user-card`
- **THEN** the row matches both searches and both words leave it out

#### Scenario: Search selects it [e2e]
- **WHEN** the user searches the written tag on the Aurelia 1 fixture
- **THEN** the row is found and can be selected
