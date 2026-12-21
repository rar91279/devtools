## MODIFIED Requirements

### Requirement: Last selected component
The Sources pane SHALL show the component last selected in the Aurelia panel or the Elements pane, in the compact inspector layout the Elements pane uses, except while the page is paused in code whose `this` is a component's view-model or controller: then it SHALL show that component. Following `this` SHALL NOT change the last selection. With no selection and no such pause it SHALL show "Shows the component last selected in the Aurelia panel or the Elements pane."

#### Scenario: Empty [unit]
- **WHEN** no component was selected in either surface
- **THEN** the pane shows the empty-state sentence

#### Scenario: Selected in the panel [e2e]
- **WHEN** the user selects `user-card` in the Aurelia panel and then opens the Sources pane, on both fixtures
- **THEN** the pane shows `user-card`

#### Scenario: Paused in another component [e2e]
- **WHEN** `user-card` is selected in the panel and the page pauses in the root component's `increment`, on both fixtures
- **THEN** the pane shows the root component with the count from before the click, and after resume the panel still shows `user-card`

#### Scenario: Paused outside a component [unit]
- **WHEN** the pane reads at a pause whose `this` is not a component
- **THEN** the pane shows the last selected component

## ADDED Requirements

### Requirement: Paused in or last selected
The Sources pane toolbar SHALL show a muted note before "Read only": "Paused in <name>" when the shown component is the paused frame's `this`, else "Last selected", with the titles "The page is paused in a method of <name>." and "The component last selected in the Aurelia panel or the Elements pane."; no note while the pane is empty. A change of the note SHALL be announced.

#### Scenario: Paused in [unit]
- **WHEN** a read answers with the paused frame's component `app`
- **THEN** the toolbar note reads "Paused in app" and "Paused in app" is announced

#### Scenario: Last selected [unit]
- **WHEN** a read answers with the last selection
- **THEN** the toolbar note reads "Last selected"
