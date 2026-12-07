## ADDED Requirements

### Requirement: Aurelia 1 Templates and Updates rows
On Aurelia 1 the Profiler SHALL show Updates and Templates rows with the same text, legend buttons and details as on Aurelia 2.

#### Scenario: Click on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks `counter`'s "+" and stops
- **THEN** the activity "click → increment()" has an Updates row `counter` and the toolbar shows "Updates"

#### Scenario: Navigation on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** "Navigation to /users/1" has a row "rendered" whose detail reads "user-detail rendered · <time>", and the toolbar shows "Templates"

#### Scenario: Lazy route compile [e2e]
- **WHEN** the user records, opens `/reports` for the first time and stops
- **THEN** "Navigation to /reports" has a row "template compiled" whose detail reads "report-page template compiled · <time> · first use only"

## MODIFIED Requirements

### Requirement: Legend lists the row types present
The "Row types" toolbar SHALL show a type only when the selected activity has at least one span of that type; the "Waiting" key SHALL show only when a span has `waiting`.

#### Scenario: No template or update spans [unit]
- **WHEN** an activity without `compile`, `render` and `update` spans is shown
- **THEN** the toolbar has no "Templates" and no "Updates" button

#### Scenario: Aurelia 1 navigation [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** the longest activity "Navigation to /users/1" is selected and has the rows `user-detail` activate, `activate`, `rendered` and `GET /api/users/1`, and the toolbar shows "Templates"
