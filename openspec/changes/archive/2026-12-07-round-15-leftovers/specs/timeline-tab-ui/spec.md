## ADDED Requirements

### Requirement: New layers start on
The Timeline tab SHALL remember the layers the user turned off, not the layers that are on, so a layer added in a later version starts on. A layer list saved by an older version SHALL be read once: the layers it could have named and did not name are off, every other layer is on.

#### Scenario: Saved before Warnings existed [unit]
- **GIVEN** `au-devtools.timeline.layers` holds `["events","navigation","errors"]` and no off-list is stored
- **WHEN** the Timeline tab activates
- **THEN** Events, Navigation, Errors and Warnings are on, Event bus is off, and the stored off-list is `["event-bus"]`

#### Scenario: Warnings turned off stays off [unit]
- **GIVEN** the user turned Warnings off
- **WHEN** the Timeline tab activates again
- **THEN** Warnings is off and the other layers are unchanged

#### Scenario: Nothing saved [unit]
- **WHEN** no layer preference is stored
- **THEN** every layer is on
