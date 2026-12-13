## ADDED Requirements

### Requirement: No component kept across navigation
The Sources pane SHALL forget its component when the inspected page navigates or reloads, and show its empty state until the next selection.

#### Scenario: Reload [unit]
- **WHEN** the pane shows `aui-3` and the page reloads
- **THEN** the pane shows its empty state and does not read `aui-3` from the new page
