## ADDED Requirements

### Requirement: Forced colours
With forced colours every icon, the active tab, and every pressed switch or button SHALL differ from their ground by a system colour. No state SHALL be told by a background or border colour that forced colours remove. Selected rows and pressed buttons SHALL have an outline in the system highlight colour, drawn double while they have the focus. The triangle of an expandable row SHALL keep its shape, so open and closed differ.

#### Scenario: Icons [e2e]
- **WHEN** the panel renders with `forcedColors: 'active'`
- **THEN** the icon of "Clear" has another colour than its button

#### Scenario: Active tab and pressed chip [e2e]
- **WHEN** the Timeline is active with its Errors chip off
- **THEN** the Timeline tab and the pressed chips have an outline in the system highlight colour, and the other tabs and the Errors chip have none

#### Scenario: Open and closed rows [e2e]
- **WHEN** the component tree renders with forced colours
- **THEN** the triangle of a row is in the system button text colour and its other edges stay transparent

### Requirement: Marks and lines in forced colours
With forced colours disabled buttons SHALL use the system's grey; dots, dividers and progress lines SHALL take a system colour; bars that show waiting SHALL keep their hatching; marked letters of a search SHALL stay readable; and an invalid pattern SHALL draw the outline of its search row dashed.

#### Scenario: Backgrounds that carry a meaning [unit]
- **WHEN** the stylesheets are read
- **THEN** every token used alone as the background of a dot, a line or a bar has a system colour in forced colours, or its stylesheet has a forced-colours rule

## MODIFIED Requirements

### Requirement: Search words and marks
A search that steps through matches SHALL be called "Find …" (Components, Router); a search that hides the other rows SHALL be called "Filter …". The match SHALL be marked in the row names with one shared colour. Regular expressions SHALL be offered in every list filter; not in Components, which has search words, nor in Router, Filter properties and Filter state, which search small sets.

#### Scenario: Same mark [unit]
- **WHEN** the styles are read
- **THEN** one rule sets the colours of `mark`, one more its system colours in forced colours, and no pane overrides them
