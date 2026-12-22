## ADDED Requirements

### Requirement: Computed rows not changed in place
Tagging a computed property row for the Inspector SHALL return a new row and SHALL leave the hook's answer as it was.

#### Scenario: Getter and setter row [unit]
- **GIVEN** a hook answer for a getter and setter with `observe: 'none'`
- **WHEN** the Inspector tags it
- **THEN** the shown row has the "get set" tag and no `observe`, and the answer still has `observe: 'none'`
