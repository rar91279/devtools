## MODIFIED Requirements

### Requirement: Detail sections keep the inspector's indent
The detail sections of the Services, Router, Store, Plugins, Timeline and Leak check tabs SHALL follow the same nesting rule as the inspector: the first visible content of a section's child rows starts one indent step (12 px, ± 2 px) right of its header's disclosure, never flush with it.

#### Scenario: Nested detail section [e2e]
- **GIVEN** a panel tab shows a detail section with an open nested section
- **WHEN** its first row and the nested header's disclosure are measured
- **THEN** the row's content starts 12 px (± 2 px) right of the disclosure
