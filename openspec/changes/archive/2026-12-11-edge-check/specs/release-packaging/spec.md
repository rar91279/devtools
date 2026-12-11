## ADDED Requirements

### Requirement: Microsoft Edge check
The same `dist` build SHALL be checked in Microsoft Edge by an opt-in end-to-end spec (`EDGE=1`) on both fixtures, and the user guide's Install section and the Antora index page SHALL say that Edge loads the same folder in `edge://extensions` with Developer mode on, naming the Edge version checked. Edge SHALL NOT be part of the default suite and SHALL need no Edge-specific code.

#### Scenario: Edge loads the build [e2e]
- **WHEN** `EDGE=1` and the spec starts Edge headless with the built extension on either fixture
- **THEN** the detector shows the detected state, the Aurelia panel lists `user-card`, and the Elements pane shows the selected component

#### Scenario: Install names Edge [manual]
- **WHEN** a reader opens Install in the user guide or the Antora index page
- **THEN** it says "Microsoft Edge: load the same `dist` folder in `edge://extensions` with Developer mode on; checked with Edge 158."
