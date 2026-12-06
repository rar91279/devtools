## ADDED Requirements

### Requirement: Legend lists the row types present
The "Row types" toolbar SHALL show a type only when the selected activity has at least one span of that type; the "Waiting" key SHALL show only when a span has `waiting`.

#### Scenario: Aurelia 1 profile [unit]
- **WHEN** an activity without `compile`, `render` and `update` spans is shown
- **THEN** the toolbar has no "Templates" and no "Updates" button

#### Scenario: Aurelia 1 navigation [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** the longest activity "Navigation to /users/1" is selected and has the rows `user-detail` activate, `activate` and `GET /api/users/1`

## REMOVED Requirements

### Requirement: Aurelia 1 Profiler notice
**Reason**: The Profiler works on Aurelia 1 (`aurelia1-profiler`).
**Migration**: None; the tab shows on Aurelia 1 like on Aurelia 2.
