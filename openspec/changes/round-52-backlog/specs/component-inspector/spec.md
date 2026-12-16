## ADDED Requirements

### Requirement: Evaluate suggests this
When Evaluate fails with "<name> is not defined" and the selected component has a property `<name>`, the error SHALL read "<name> is not defined. Did you mean this.<name>?". The expression history SHALL be cleared when the inspected origin changes.

#### Scenario: Missing this [unit]
- **WHEN** Evaluate runs `value * 2` on a component with a property `value`
- **THEN** the error reads "value is not defined. Did you mean this.value?"

#### Scenario: Unknown name [unit]
- **WHEN** Evaluate runs `nope + 1` and the component has no `nope`
- **THEN** the error reads "nope is not defined"

#### Scenario: Other app [unit]
- **WHEN** the inspected origin changes
- **THEN** the expression history is empty
