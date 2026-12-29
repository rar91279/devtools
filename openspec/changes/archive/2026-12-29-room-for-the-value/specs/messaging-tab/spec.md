## ADDED Requirements

### Requirement: Messaging lists start wide
The split of Messaging SHALL start with 0.6 of the width for the list, as in Timeline and Problems, and Enter on the separator SHALL return to it. A width the user dragged SHALL stay.

#### Scenario: First use [unit]
- **WHEN** no width is stored
- **THEN** the separator is at 60

#### Scenario: Dragged before [unit]
- **WHEN** 0.45 is stored
- **THEN** the separator is at 45
