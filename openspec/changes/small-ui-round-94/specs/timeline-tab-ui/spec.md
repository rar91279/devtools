## ADDED Requirements

### Requirement: Timeline toolbar in a narrow pane
When the Timeline toolbar has no room for all its buttons on one line, Save and Load SHALL stand in a "More actions" menu at the end of that line instead of in the toolbar. Each SHALL be reachable by keyboard and SHALL exist once in the tab order. No control SHALL overlap another. Where the Name column would fall below 12 characters, the Duration column SHALL be hidden first.

#### Scenario: At 280 px [e2e]
- **WHEN** the Timeline is 280 px wide and has rows
- **THEN** Record, Reload and Clear show, "More actions" holds Save and Load, and no two controls overlap

#### Scenario: Wide [e2e]
- **WHEN** the Timeline is 1,000 px wide
- **THEN** Save and Load are buttons and no "More actions" button is in the toolbar
