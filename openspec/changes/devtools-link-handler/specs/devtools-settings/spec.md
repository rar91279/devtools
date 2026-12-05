## MODIFIED Requirements

### Requirement: Link handling hint in the Editor group
The Editor group of the Settings page on both surfaces SHALL show, after the editor settings hint, the line "To open links from the Console and other DevTools panels in your editor, choose AureliaDevTools in DevTools Settings > Preferences > Extensions > Link handling." It SHALL be static text with no control, shown whatever the editor settings are.

#### Scenario: Hint in the panel and the pane [unit]
- **WHEN** the Settings page renders in the panel and in the Elements pane
- **THEN** the Editor group contains that sentence once

#### Scenario: Hint in the real Settings page [e2e]
- **WHEN** the user opens Settings in the Aurelia panel
- **THEN** the Editor group shows the Link handling sentence
