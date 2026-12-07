## ADDED Requirements

### Requirement: Aurelia 1 Templates and Updates rows
On Aurelia 1 the Profiler SHALL show Updates and Templates rows with the same text, legend buttons and details as on Aurelia 2.

#### Scenario: Click on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks `counter`'s "+" and stops
- **THEN** the activity "click → increment()" has an Updates row `counter` and the toolbar shows "Updates"

#### Scenario: Navigation on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** "Navigation to /users/1" has the row "user-detail rendered" and the toolbar shows "Templates"

#### Scenario: Lazy route compile [e2e]
- **WHEN** the user records, opens `/reports` for the first time and stops
- **THEN** a row "report-page template compiled" is shown with the detail "first use only"
