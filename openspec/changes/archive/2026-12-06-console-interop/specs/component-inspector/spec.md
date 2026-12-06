## ADDED Requirements

### Requirement: Log result to console in Evaluate
Evaluate SHALL offer "Log result to console" after Run (`aria-label` "Log the result of the expression to the Console", enabled when Run is), which logs the expression's value to the page console and announces "Logged to the Console"; an error SHALL show as the Evaluate error. Under the field it SHALL show "For a full object viewer, use the Console: $au<n> is this component.", or "For a full object viewer, use Log result to console." when no `$auN` slot is available.

#### Scenario: Log [e2e]
- **WHEN** the user types `this.value` in Evaluate for Main Counter and activates "Log result to console"
- **THEN** the page console receives "[Aurelia DevTools] this.value" with the counter's value

#### Scenario: Hint [unit]
- **WHEN** the selected component holds Console slot 0
- **THEN** the hint reads "For a full object viewer, use the Console: $au0 is this component."
