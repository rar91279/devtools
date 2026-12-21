## ADDED Requirements

### Requirement: Current path keeps its width
The current path button in the Navigate row SHALL NOT shrink while the Navigate input can; it SHALL be cut with an ellipsis only when its text is wider than 40% of the row.

#### Scenario: Default width [e2e]
- **WHEN** the Router tab is shown at 1280 px on `/about`
- **THEN** the path button shows "/about" in full (its `scrollWidth` is not above its `clientWidth`)

### Requirement: Home route from History
Selecting an older History row whose path is "/" (or empty) SHALL select the route that a dry Check match of "/" finds, on Aurelia 1 and 2; the Timeline "Show in Router" fallback SHALL find it the same way.

#### Scenario: Page load row [unit]
- **GIVEN** History holds the "/" page load and a later navigation to `about`, which is current
- **WHEN** the user selects the "/" row
- **THEN** the home route is selected and "No route matches this navigation now." is not announced
