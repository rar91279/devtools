## ADDED Requirements

### Requirement: Collapsible detail sections
The Services detail sections "Registration" and "State" SHALL have toggle-button headers with a disclosure mark and `aria-expanded`, like the inspector's sections. Both SHALL be expanded by default; their state SHALL persist while the tab lives, across selections.

#### Scenario: Collapse Registration [unit]
- **WHEN** the user activates the "Registration" header
- **THEN** `aria-expanded` is "false", the property list is gone, and it stays collapsed after selecting another service

#### Scenario: Keyboard [unit]
- **WHEN** the "State" header has focus and the user presses Enter
- **THEN** the State section collapses
