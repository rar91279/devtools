## ADDED Requirements

### Requirement: Used in
The resource detail SHALL list under "Used in" the rendered components whose templates use the resource, with a count each, each a link that selects the component in Components, at most 200 then "and n more". The section SHALL carry the note "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted." With no use it SHALL read "Not used in what is rendered now."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used in
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** Used in reads "Not used in what is rendered now." and no text says "unused"

### Requirement: Converter and behaviour counts
Value converter and binding behaviour rows SHALL show how often rendered bindings use them, counted from the binding expressions, including uses nested inside other expressions.

#### Scenario: Nested use [unit]
- **WHEN** a binding reads `${date | dateFormat:'short' & debounce:100}`
- **THEN** `dateFormat` and `debounce` each count one use for that component
