## ADDED Requirements

### Requirement: No Open in Sources in the Sources pane header
The Sources pane's inspector SHALL NOT offer Open in Sources for the selected component's class: no header button, no More menu entry, and Alt+O does nothing there. Reveal in Elements and Open in editor SHALL stay, and actions that open another file (template, hooks, members) SHALL stay.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Sources pane, wide and narrow
- **THEN** no element with aria-label "Open in Sources" and no More menu entry "Open in Sources" is rendered, and the Elements and Editor actions are

### Requirement: Bindables readable at a pause
In the Sources pane, an expanded Bindables section SHALL show one row per bindable with its name and value, visible in the pane at its default height (scrolling the pane if needed), after the pane is shown and after each pause.

#### Scenario: Bindables at a pause [e2e]
- **WHEN** the page pauses in the counter's `increment` and the Sources pane shows `user-card`, on both fixtures
- **THEN** the Bindables count equals the number of rows, each row has a non-zero height and shows its name and value, and scrolling the pane brings the last row into view

#### Scenario: Next pause [e2e]
- **WHEN** the page resumes and pauses again
- **THEN** the same rows are shown with the values at the new pause and the section stays expanded
