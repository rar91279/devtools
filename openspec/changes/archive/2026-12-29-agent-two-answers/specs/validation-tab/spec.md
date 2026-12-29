## MODIFIED Requirements

### Requirement: Value of an error
The Errors table SHALL show the preview of the value that the property holds. It SHALL be read without running a getter of the app; where only a getter could tell, the cell SHALL be empty. A rule on a path such as `address.city` SHALL show the value at its end. Hide values SHALL apply to it. Agents SHALL get the same value. Aurelia 1 and Aurelia 2.

#### Scenario: Empty name [unit]
- **WHEN** the required `name` is an empty string
- **THEN** the cell reads `""`

#### Scenario: Getter [unit]
- **WHEN** the property is a getter that nothing observes
- **THEN** the cell is empty and the getter did not run

#### Scenario: Value changed since [unit]
- **WHEN** the property of a listed error gets another value
- **THEN** the cell shows it with the next read, without Refresh

#### Scenario: Hidden name [unit]
- **WHEN** the property is `password`
- **THEN** the cell reads `[hidden]`

#### Scenario: In Chrome [e2e]
- **WHEN** a form with a wrong value is validated, on both fixtures
- **THEN** its error row shows the value
