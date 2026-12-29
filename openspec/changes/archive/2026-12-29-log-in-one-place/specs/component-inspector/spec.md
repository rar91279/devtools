## MODIFIED Requirements

### Requirement: Header actions in words
The inspector header SHALL show the buttons "Elements", "Sources" and "Editor" with icon and text (accessible names "Reveal in Elements", "Open in Sources", "Open in editor"), followed by "More actions" (`⋯`) whose menu holds "Log to console", "Scroll into view", "Copy as JSON" and, in the panel, "Show in Services". The Elements pane SHALL leave out "Elements" and the Sources pane "Sources". Below 320 px inspector width the shown buttons SHALL move into the menu, right after "Log to console".

#### Scenario: Pane header [e2e]
- **WHEN** a component is inspected in the Elements pane at the default width
- **THEN** the header shows "Sources" and "Editor" as text and no "Elements"

#### Scenario: Menu items [unit]
- **WHEN** the user opens "More actions" in the panel at 600 px
- **THEN** the menu lists exactly "Log to console", "Scroll into view", "Copy as JSON", "Show in Services"
