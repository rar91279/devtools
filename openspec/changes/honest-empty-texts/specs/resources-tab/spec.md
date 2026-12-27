## ADDED Requirements

### Requirement: Used in by name
A row of "Used in" SHALL read "<component> · <n> instances · <n> rendered" (value converters and binding behaviors "used <n> times") and SHALL be a link with the title "Select the first <component> in Components". The page SHALL count the instances of every name, also when more than 200 components use the resource.

#### Scenario: Two instances [unit]
- **WHEN** two `counter` components each render the resource once
- **THEN** one row reads "counter · 2 instances · 2 rendered"

## MODIFIED Requirements

### Requirement: Used in
The resource detail SHALL show the section "Used in", listing the rendered components whose templates use the resource, one row per name ("Used in by name"), at most 200 names then "and n more". Its count slot SHALL show the component count (instances), or "none" as in "Empty sections close with none". Its header SHALL carry the title "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used in
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** the Used in header shows "none", the section has no body and no text says "unused"
