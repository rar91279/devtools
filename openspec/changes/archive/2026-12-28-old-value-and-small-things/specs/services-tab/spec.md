## ADDED Requirements

### Requirement: Container tree as high as its rows
Until the user drags the divider, the container tree SHALL be as high as its rows and at most 35 % of the height it shares with the list below it.

#### Scenario: Two containers [unit]
- **WHEN** the tree has two rows and no size is stored
- **THEN** its pane is as high as two rows

#### Scenario: Dragged [unit]
- **WHEN** a size is stored
- **THEN** that size is used

### Requirement: Log a service to the console
The detail of a created service SHALL offer "Log to console" (Alt+L) in its "…" menu. A service that is not created, a transient and a factory SHALL NOT.

#### Scenario: Created service [unit]
- **WHEN** `AuthService` is created, selected and the user presses Alt+L
- **THEN** the host is asked to log that service of that container

#### Scenario: In Chrome [e2e]
- **WHEN** the user runs Log to console for a created service on both fixtures
- **THEN** the page console holds the instance
