## ADDED Requirements

### Requirement: Detail sections keep the inspector's indent
The detail sections of the Services, Router, Store, Plugins, Timeline and Leak check tabs SHALL follow the same nesting rule as the inspector: child rows of a section start at or right of their header's disclosure and at most one indent step (12 px) plus 2 px right of it.

#### Scenario: Nested detail section [e2e]
- **GIVEN** a panel tab shows a detail section with an open nested section
- **WHEN** its first row and the nested header's disclosure are measured
- **THEN** the row is not left of the disclosure and at most 14 px right of it
