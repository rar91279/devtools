## MODIFIED Requirements

### Requirement: Tree keyboard navigation
With focus on a row, Down/Up SHALL move to the next/previous visible row, Right SHALL expand a collapsed row or move to the first child of an expanded one, Left SHALL collapse an expanded row or move to the parent, Home/End SHALL move to the first/last visible row, PageUp/PageDown SHALL move by one visible page, `*` SHALL expand all siblings, and Enter/Space SHALL select. Arrow keys SHALL move focus only, not selection.

#### Scenario: Arrow and Home/End keys
- **WHEN** the first row is focused and the user presses Down, Right, Left, End, Home
- **THEN** `document.activeElement.id` after each key is respectively the second row, the expected child or expanded row, its parent, the last visible row, and the first row

#### Scenario: Focus is not selection
- **WHEN** the user presses Down twice and then Enter
- **THEN** no `select` occurs for the intermediate row, and after Enter that row has `aria-selected="true"`, the inspector loads it and has the focus ("List and detail keyboard")

#### Scenario: Page keys [unit]
- **WHEN** the first of 100 rows is focused, ten rows fit and the user presses PageDown, then PageUp
- **THEN** the focus is on the eleventh row, then on the first
