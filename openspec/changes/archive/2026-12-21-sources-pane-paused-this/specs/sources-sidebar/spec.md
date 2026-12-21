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

### Requirement: Bindables readable at a pause
In the Sources pane, an expanded Bindables section SHALL show one row per bindable with its name and value; at the pane's default height (about 200 px) the first row SHALL be visible without scrolling, after the pane is shown and after each pause.

#### Scenario: Bindables at a pause [e2e]
- **WHEN** the page pauses in a plain function (its `this` is no component) and the Sources pane shows `user-card`, on both fixtures
- **THEN** the Bindables count equals the number of rows, each row has a non-zero height and shows its name and value, the first row is inside the pane without scrolling, and scrolling the pane brings the last row into view

#### Scenario: Next pause [e2e]
- **WHEN** the page resumes and pauses again
- **THEN** the same rows are shown with the values at the new pause and the section stays expanded

### Requirement: Pane height follows its content
In the stacked Sources sidebar (a wide DevTools window, or Panel layout set to horizontal) the Aurelia pane SHALL set its section height to its content height through `pane.setHeight`, at least 200 px and at most the DevTools window height (`min(<n>px, 100vh)`), updated when the content height changes by 4 px or more. In the tabbed Sources sidebar the pane keeps filling its tab. "Shows the Bindables rows at a pause without scrolling the pane" SHALL keep passing.

#### Scenario: Pause with user-card in the stacked sidebar [e2e]
- **GIVEN** DevTools with `sidebar-position` set to `right`, `user-card` selected in the panel and the page paused in a plain function
- **WHEN** the Aurelia section in the Sources sidebar is expanded, on the v1 and the v2 fixture
- **THEN** the pane iframe is taller than 200 px and as tall as its content (within 2 px), capped at the DevTools window height

#### Scenario: Little content [unit]
- **WHEN** the pane content is 80 px tall
- **THEN** the devtools page calls `setHeight('min(200px, 100vh)')`

#### Scenario: No loop [unit]
- **WHEN** the content height repeats, or changes by less than 4 px
- **THEN** `setHeight` is not called again

### Requirement: Sources pane Refresh with its word
The Sources pane toolbar SHALL use the shared Refresh button: the refresh icon with the word "Refresh", the accessible name "Refresh values", the title "Read values again from the page", disabled while no element is selected, followed by the "Paused in" or "Last selected" note and "Read only".

#### Scenario: Refresh button [unit]
- **WHEN** the Sources pane shows a component
- **THEN** the toolbar's first button is named "Refresh values", reads "Refresh", and the "Last selected" and "Read only" notes follow it

#### Scenario: No selection [unit]
- **WHEN** no element is selected
- **THEN** the "Refresh values" button is disabled

## ADDED Requirements

### Requirement: Paused in or last selected
The Sources pane toolbar SHALL show a muted note before "Read only": "Paused in <name>" when the shown component is the paused frame's `this`, else "Last selected", with the titles "The page is paused in a method of <name>." and "The component last selected in the Aurelia panel or the Elements pane."; no note while the pane is empty. A change of the note SHALL be announced.

#### Scenario: Paused in [unit]
- **WHEN** a read answers with the paused frame's component `app`
- **THEN** the toolbar note reads "Paused in app" and "Paused in app" is announced

#### Scenario: Last selected [unit]
- **WHEN** a read answers with the last selection
- **THEN** the toolbar note reads "Last selected"
