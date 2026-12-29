## ADDED Requirements

### Requirement: Value of an observable property
The Errors table SHALL show the value of a property that `@observable` of Aurelia 1 or Aurelia 2 made, also when its accessor is on the prototype. The hook SHALL read what Aurelia stores, SHALL NOT run a getter of the app and SHALL NOT create an observer. When nothing is stored yet, the cell SHALL be empty.

#### Scenario: Aurelia 2 [unit]
- **WHEN** `@observable` stands on the class or on the field `name`, and "" was written
- **THEN** the cell reads `""`

#### Scenario: Aurelia 1 [unit]
- **WHEN** `@observable name` holds "Bo"
- **THEN** the cell reads `"Bo"`

#### Scenario: Getter of the app [unit]
- **WHEN** the property is a getter with `@computedFrom` or `@computed`
- **THEN** the cell is empty and the getter did not run

#### Scenario: Nothing stored [unit]
- **WHEN** the property was never read or written
- **THEN** the cell is empty and the object has no new observer

#### Scenario: Observable in Chrome [e2e]
- **WHEN** a form with an `@observable` field is validated, on both fixtures
- **THEN** its error row shows the value
