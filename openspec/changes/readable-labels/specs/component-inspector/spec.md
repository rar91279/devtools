## ADDED Requirements

### Requirement: Header text labels in a wide panel
When the panel's inspector is at least 560 px wide (container query), the Reveal in Elements, Open in Sources and Open in editor header buttons SHALL show the text labels "Elements", "Sources" and "Editor" next to their icons, with unchanged accessible names. The Elements pane SHALL NOT show them.

#### Scenario: Wide panel [e2e]
- **WHEN** the panel is 1200 px wide with a selected component
- **THEN** the inspector header shows "Elements", "Sources" and "Editor"

#### Scenario: Pane [unit]
- **WHEN** the inspector renders in the pane
- **THEN** no header text label is shown

### Requirement: Copy as JSON in the menu only
The inspector header SHALL NOT show a separate Copy as JSON button; "Copy as JSON" SHALL stay in the `⋯` menu.

#### Scenario: Header buttons [unit]
- **WHEN** the inspector header renders with a selected component
- **THEN** there is no Copy as JSON icon button and the `⋯` menu contains "Copy as JSON"
