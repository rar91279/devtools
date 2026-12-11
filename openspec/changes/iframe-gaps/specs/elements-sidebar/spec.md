## ADDED Requirements

### Requirement: Open in Aurelia panel across frames
**Open in Aurelia panel** in the Elements pane SHALL send the pane's frame with the request (`frameUrl`, `null` for the top frame), so the panel switches its Frame select to that frame, announces "Inspecting <frame>." and selects the component; a frame the panel cannot inspect SHALL be announced as "This component is in a frame the panel cannot inspect.".

#### Scenario: Frame sent [unit]
- **WHEN** the pane follows an element inside the iframe `http://localhost:4173/` and the link is activated
- **THEN** the open-panel message carries `frameUrl: 'http://localhost:4173/'`, and from the top frame `frameUrl: null`

#### Scenario: Panel follows the frame [e2e]
- **GIVEN** the Aurelia panel inspects the top frame of `frames.html`
- **WHEN** the user selects an element inside the same-origin iframe's `user-card` in Elements and activates **Open in Aurelia panel**
- **THEN** the panel's Frame select shows that iframe and the `user-card` row is selected
