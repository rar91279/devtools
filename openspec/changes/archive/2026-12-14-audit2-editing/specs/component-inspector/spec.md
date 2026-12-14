## ADDED Requirements

### Requirement: Evaluate result belongs to one component
The inspector SHALL clear the Evaluate result, its error and the expression it shows a result for when the inspected component changes, and SHALL drop an Evaluate answer that arrives after the component changed. The typed expression SHALL stay.

#### Scenario: Component change clears the result [unit]
- **WHEN** `this.value` was run on `counter` and `user-card` is then selected
- **THEN** no result or error is shown and the expression field still holds `this.value`

#### Scenario: Late answer [unit]
- **WHEN** Evaluate runs on `counter`, `user-card` is selected and then the `counter` answer arrives
- **THEN** no result is shown for `user-card`
