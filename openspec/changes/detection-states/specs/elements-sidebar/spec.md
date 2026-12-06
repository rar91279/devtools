## ADDED Requirements

### Requirement: Selection outside any component
When following the Elements selection and the selected element is not a component host and has no component ancestor, the pane SHALL clear the inspector and show "&lt;<label>&gt; is not inside an Aurelia component." with "Select an element inside the app, or pick one on the page.", where `<label>` is the tag followed by `#id` or the first class.

#### Scenario: Body selected [e2e]
- **WHEN** the user selects `<body>` in the real Elements panel after inspecting `user-card`
- **THEN** the pane shows "<body> is not inside an Aurelia component." and no `user-card` header

### Requirement: Containing component note
When the selected element is inside a component but is not its host, the pane SHALL show that component with the line "Showing <name>, the component that contains <label>.". A host element SHALL show no line.

#### Scenario: Element inside user-card [unit]
- **WHEN** the selection is a `div.card` inside `user-card`
- **THEN** the inspector shows `user-card` and the line "Showing user-card, the component that contains div.card."

## REMOVED Requirements

### Requirement: Early events link to the Timeline
**Reason**: The pane's "N events happened before DevTools opened" note is not about the selected element and does not say what happened (W15). It is removed with its link.
**Migration**: Early events stay in the Timeline, which already starts with the page-load rows.
