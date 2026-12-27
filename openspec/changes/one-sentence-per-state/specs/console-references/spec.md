## MODIFIED Requirements

### Requirement: Log failure states
Logging SHALL NOT throw in the page. A detached component SHALL show the existing "This component is no longer on the page." notice and log nothing. A path that no longer resolves SHALL log `undefined` with its label, and the live region SHALL say "<name> no longer exists".

#### Scenario: Detached component
- **GIVEN** the selected component was removed from the page
- **WHEN** the user logs a row or the header
- **THEN** nothing is logged and the header error notice is shown

#### Scenario: Path gone
- **GIVEN** the logged row's property was deleted in the page
- **WHEN** the user logs it
- **THEN** the console gets the label with `undefined`, and the live region says "count no longer exists"
