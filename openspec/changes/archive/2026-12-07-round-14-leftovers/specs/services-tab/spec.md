## ADDED Requirements

### Requirement: Detail toolbar order
The Services detail toolbar SHALL show, from the left, the service name, the lifetime chip and the state word ("created" or "not created yet") next to each other, and "Open in Sources" and "Open in editor" at the right end.

#### Scenario: Created singleton [e2e]
- **WHEN** the user selects a singleton that was created
- **THEN** the state word starts at most 16 px right of the lifetime chip and the open actions end at the toolbar's right edge
