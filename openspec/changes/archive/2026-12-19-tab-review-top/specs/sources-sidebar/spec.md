## MODIFIED Requirements

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Its toolbar SHALL say "Read only" on the line of Refresh, with the title "Read only. Edit values in the Aurelia panel or the Elements pane.", so no note line takes height from the sections.

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control and the toolbar note is shown
