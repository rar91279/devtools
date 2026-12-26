## ADDED Requirements

### Requirement: Message names get the room first
In the Messages view the name SHALL get the free width up to its full text, and the preview the rest; a column width the user set SHALL win. A cut name SHALL have its full text as title.

#### Scenario: Short preview [e2e]
- **WHEN** `counter:changed` with the preview `1` is listed in a panel 900 px wide
- **THEN** the name is not cut

#### Scenario: Narrow [e2e]
- **WHEN** the name does not fit
- **THEN** it is cut, its title holds all of it, and the preview still shows its start
