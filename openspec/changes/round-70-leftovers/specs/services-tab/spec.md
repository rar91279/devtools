## ADDED Requirements

### Requirement: Registration section for names in several containers
For a name registered in more than one container, the Registration section SHALL show from the moment the row is selected, while the "Registered in" list still loads, and SHALL NOT hide and reappear.

#### Scenario: Section while loading [unit]
- **WHEN** a class-key singleton registered in two containers is selected and the second container's `listRegistrations` has not answered yet
- **THEN** the Registration region is shown and the header text has no key kind
