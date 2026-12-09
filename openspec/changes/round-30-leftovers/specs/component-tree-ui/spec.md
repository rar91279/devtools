## ADDED Requirements

### Requirement: Find marks the registered name
When a component row matches the Find or search text only in its muted registered-name part, the tree SHALL mark the matched text inside that part as it marks a match in the label.

#### Scenario: Match only on the registered name [unit]
- **WHEN** the row "person-card (user-card)" is searched for `user-card`
- **THEN** the row matches, the label has no mark and the registered-name part marks "user-card"

#### Scenario: Aurelia 1 row [e2e]
- **WHEN** on the v1 fixture the user types `user-card` into Find in Components
- **THEN** the `person-card (user-card)` row shows "user-card" marked in its registered-name part

### Requirement: Star key with the written tag
A star SHALL be kept under "tag (name)" for a component written under another tag and under its name otherwise, so that starring one does not star the other; stars saved as plain names SHALL keep marking the rows whose written tag is that name.

#### Scenario: Star on a written tag [unit]
- **WHEN** the user stars the selected `person-card (user-card)` row
- **THEN** the stored key is "person-card (user-card)", that row shows the star and a plain `user-card` row does not

#### Scenario: Stored plain star [unit]
- **WHEN** the stored stars hold `user-card`
- **THEN** plain `user-card` rows show the star and a `person-card (user-card)` row does not

#### Scenario: Aurelia 1 star [e2e]
- **WHEN** on the v1 fixture the user stars `person-card` from the inspector header
- **THEN** `is:starred` lists the `person-card (user-card)` row and no plain `user-card` row
