## MODIFIED Requirements

### Requirement: Watched change row timing and cost
With Break on change the watched-change row SHALL be added before the pause. Without recording or with the `events` layer off, a change the user watches SHALL add no row and cost no more than a flag check. A change an agent watches (see agent-tools) SHALL add its row in every recording, whatever the layers.

#### Scenario: Break on change [unit]
- **WHEN** Break on change is on and the value changes while Events are recorded
- **THEN** the row is pushed before the pause runs

#### Scenario: Not recording [unit]
- **WHEN** the same change happens while the Timeline does not record
- **THEN** no row is added

#### Scenario: Agent without the events layer [unit]
- **WHEN** only the `errors` layer records and a property an agent watches changes
- **THEN** its row is added
