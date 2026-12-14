## MODIFIED Requirements

### Requirement: Frame link in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL show "App in an iframe?" with a link "Show the frames in the Aurelia panel" that opens the Aurelia panel with its first frame row expanded and focused (once the tree is read, when the panel was not shown yet) and announces "Showing the frames in the Aurelia panel". When the tree has no frame row it SHALL announce "This page has no other frames with an Aurelia app.".

#### Scenario: Link opens the frame chooser [e2e]
- **WHEN** the pane shows the not-found notice on the iframe fixture page and the user activates "Show the frames in the Aurelia panel"
- **THEN** the Aurelia panel is shown with the first frame row focused and expanded

#### Scenario: Message sent [unit]
- **WHEN** the link is activated
- **THEN** the debug host sends `OpenPanelMessage` with `focus: 'frame'`

### Requirement: Open in Aurelia panel across frames
**Open in Aurelia panel** in the Elements pane SHALL send the pane's frame with the request (`frameUrl`, `null` for the top frame), so the panel expands that frame's row and selects the component's row in it; a frame the panel cannot inspect SHALL be announced as "This component is in a frame the panel cannot inspect.".

#### Scenario: Frame sent [unit]
- **WHEN** the pane follows an element inside the iframe `http://localhost:4173/` and the link is activated
- **THEN** the open-panel message carries `frameUrl: 'http://localhost:4173/'`, and from the top frame `frameUrl: null`

#### Scenario: Panel follows the frame [e2e]
- **GIVEN** the Aurelia panel shows `frames.html` with the frame rows collapsed
- **WHEN** the user selects an element inside the same-origin iframe's `user-card` in Elements and activates **Open in Aurelia panel**
- **THEN** that iframe's frame row is expanded and its `user-card` row is selected
