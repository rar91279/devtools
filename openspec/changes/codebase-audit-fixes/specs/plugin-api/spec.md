## ADDED Requirements

### Requirement: Undefined arguments in page calls
Every hook call the debug host builds SHALL write an `undefined` argument as the literal `undefined`, so the call is valid JavaScript.

#### Scenario: Plugin value set to undefined [unit]
- **WHEN** `editPluginValue` is called with the value `undefined`
- **THEN** the evaluated code contains `, undefined` in that argument's place and parses without a SyntaxError
