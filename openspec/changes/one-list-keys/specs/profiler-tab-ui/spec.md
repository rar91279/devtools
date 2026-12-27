## MODIFIED Requirements

### Requirement: Waterfall keyboard
The waterfall SHALL have one tab stop. Up and Down SHALL move between visible rows, Right SHALL expand a collapsed row or move to its first child, Left SHALL collapse an expanded row or move to its parent, Home and End SHALL go to the first and last row, PageUp and PageDown by one visible page, `*` SHALL expand every row, and Enter or a click SHALL select a row. Enter SHALL then move the focus to the details, and Esc there back to the row.

#### Scenario: Expand [unit]
- **WHEN** focus is on a collapsed activation row and the user presses Right
- **THEN** the row has `aria-expanded="true"` and its children are shown

#### Scenario: Expand all [unit]
- **WHEN** two rows are collapsed and the user presses `*`
- **THEN** every row is shown
