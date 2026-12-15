## ADDED Requirements

### Requirement: Pane height follows its content
The Sources panel's Aurelia pane SHALL set its height the same way as the Elements pane ("Pane height follows its content" in `elements-sidebar`): content height, at least 200 px, at most `100vh`. "Bindables readable at a pause" SHALL keep passing.

#### Scenario: Pause with user-card [e2e]
- **WHEN** the page pauses in the counter's `increment` and the Sources pane shows `user-card`, on both fixtures
- **THEN** the pane iframe is taller than 200 px, the Bindables rows are visible without scrolling the pane, and the sidebar below the pane is not left empty while content is cut off
