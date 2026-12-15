## ADDED Requirements

### Requirement: Updates notice on one line
The "Track updates is off." text and its "Turn on" button SHALL share one line, the button's vertical centre within 2 px of the text's, wrapping together in a narrow pane. Pressing "Turn on" SHALL change the section body at once to the empty text or the update rows, on the panel, the Elements pane and the Sources pane.

#### Scenario: Aligned [e2e]
- **WHEN** the Updates section is expanded with Track updates off in the panel at 600 px and in the Elements pane at 300 px
- **THEN** the centre of the button's box and the centre of the text line differ by at most 2 px

#### Scenario: Turn on shows the result [e2e]
- **WHEN** the user presses "Turn on" in the panel, in the Elements pane and in the Sources pane at a pause, on the v2 and the v1 fixture
- **THEN** that section shows "No updates yet. They appear here when a binding of this component writes to the page." or update rows, and Settings shows Track updates on
