## ADDED Requirements

### Requirement: Evaluate results of BigInt, Symbol and non-finite numbers
Evaluate SHALL show a BigInt, Symbol or non-finite number result as its preview with its type and SHALL NOT fail with "Object couldn't be returned by value".

#### Scenario: BigInt sum [unit]
- **WHEN** the user evaluates `1n + 1n`
- **THEN** the result is `2n` with the type `bigint`

#### Scenario: NaN [unit]
- **WHEN** the user evaluates `0 / 0`
- **THEN** the result is `NaN` with the type `number`, not `null`
