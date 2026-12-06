## ADDED Requirements

### Requirement: Frame link in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL show "App in an iframe?" with a link "Choose the frame in the Aurelia panel" that opens the Aurelia panel with its Frame select focused and announces "Choose a frame". When the panel shows no Frame select it SHALL announce "This page has no other frames with an Aurelia app.".

#### Scenario: Link opens the frame chooser [e2e]
- **WHEN** the pane shows the not-found notice on the iframe fixture page and the user activates "Choose the frame in the Aurelia panel"
- **THEN** the Aurelia panel is shown with the Frame select focused

#### Scenario: Message sent [unit]
- **WHEN** the link is activated
- **THEN** the debug host sends `OpenPanelMessage` with `focus: 'frame'`
