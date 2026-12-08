## ADDED Requirements

### Requirement: Failed activation keeps its row
A component shown after the panel opened SHALL get its Components row within one tree refresh even when one of its activation hooks throws, as it does when it is already shown when the panel opens.

#### Scenario: Widget broken after the panel opened [e2e]
- **WHEN** the Components tab shows the v2 fixture tree and Break widget is checked, in each of 25 fresh panels
- **THEN** every panel shows a `broken-widget` row with its error badge within 3 s
