## ADDED Requirements

### Requirement: Value of an error
The Errors table SHALL show the preview of the value that the property holds. It SHALL be read without running a getter of the app; where only a getter could tell, the cell SHALL be empty. A rule on a path such as `address.city` SHALL show the value at its end. Hide values SHALL apply to it. Agents SHALL get the rule as before and no value. Aurelia 1 and Aurelia 2.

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

## MODIFIED Requirements

### Requirement: Controller tables
The controller detail SHALL show, as collapsible sections with their row count in the count slot, a Fields table (Property, Element, Trigger, Rules), an Objects table for objects added with `addObject`, a Rules table per property (rule by `messageKey`, sequence, tag, "when" when the rule has a condition), and an Errors table (Property, Message, Value) from `results`. The Errors section SHALL come first and open when it has rows; Rules SHALL start closed.

#### Scenario: Required rule [e2e]
- **WHEN** the user selects the forms-page controller on the v2 fixture
- **THEN** Fields has `name` with Element `input.forms-name`, Trigger `focusout`, Rules `required`, and Rules lists `name` `1. required`

#### Scenario: Validation detail sections [unit]
- **WHEN** a controller with one field and one error is selected
- **THEN** the first section is "Errors" with the count 1, open, and the detail has no `h3`

#### Scenario: Validated header [unit]
- **WHEN** a controller with one field is selected
- **THEN** the Fields headers read Property, Element, Trigger and Rules, and no column says whether the field has validated
