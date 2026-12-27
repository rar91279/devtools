## ADDED Requirements

### Requirement: Message names get the room first
In the Messages view the name column SHALL be as wide as the longest listed name while there is room, the preview SHALL take the rest and at least 7 characters, and all rows and the header SHALL share these widths. A preview width the user set SHALL win. A name SHALL have its full text as title.

#### Scenario: Room for the name [e2e]
- **WHEN** `counter:changed` is listed in a panel 1200 px wide
- **THEN** the name is not cut

#### Scenario: Narrow [e2e]
- **WHEN** the name does not fit
- **THEN** it is cut, its title holds all of it, and the preview still shows its start
