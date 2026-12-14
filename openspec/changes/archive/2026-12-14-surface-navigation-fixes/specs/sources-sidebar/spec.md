## MODIFIED Requirements

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Its toolbar SHALL say "Read only. Edit values in the Aurelia panel or the Elements pane." on the line of Refresh, ellipsized with the full sentence in its title, so no note line takes height from the sections.

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control and the toolbar note is shown

## ADDED Requirements

### Requirement: No Open in Sources in the Sources pane header
The Sources pane's inspector SHALL NOT offer Open in Sources for the selected component's class: no header button, no More menu entry, and Alt+O does nothing there. Reveal in Elements and Open in editor SHALL stay, and actions that open another file (template, hooks, members) SHALL stay.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Sources pane, wide and narrow
- **THEN** no element with aria-label "Open in Sources" and no More menu entry "Open in Sources" is rendered, and the Elements and Editor actions are

### Requirement: Bindables readable at a pause
In the Sources pane, an expanded Bindables section SHALL show one row per bindable with its name and value; at the pane's default height (about 200 px) the first row SHALL be visible without scrolling, after the pane is shown and after each pause.

#### Scenario: Bindables at a pause [e2e]
- **WHEN** the page pauses in the counter's `increment` and the Sources pane shows `user-card`, on both fixtures
- **THEN** the Bindables count equals the number of rows, each row has a non-zero height and shows its name and value, the first row is inside the pane without scrolling, and scrolling the pane brings the last row into view

#### Scenario: Next pause [e2e]
- **WHEN** the page resumes and pauses again
- **THEN** the same rows are shown with the values at the new pause and the section stays expanded
