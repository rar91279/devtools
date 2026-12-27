## MODIFIED Requirements

### Requirement: Selection outside any component
When following the Elements selection and the selected element is not a component host and has no component ancestor, the pane SHALL clear the inspector and show "&lt;<label>&gt; is not inside an Aurelia component." with "Select an element inside the app, or pick one on the page.", where `<label>` is the tag followed by `#id` or the first class.

#### Scenario: Body selected [e2e]
- **WHEN** the user selects `<body>` in the real Elements panel after inspecting `user-card`
- **THEN** the pane shows "<body> is not inside an Aurelia component." and no `user-card` header

#### Scenario: One notice [e2e]
- **WHEN** `<body>` is selected
- **THEN** the inspector is not displayed, and no text of the pane speaks of a tree
