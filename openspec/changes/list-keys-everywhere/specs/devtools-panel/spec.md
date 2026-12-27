## MODIFIED Requirements

### Requirement: List and detail keyboard
In a tab with a list and a detail, Enter on a list row SHALL move focus into the detail and Esc in the detail SHALL move focus back to the selected row, in Components as everywhere. Enter SHALL focus the detail pane itself, never a button in it. Selectable lists SHALL use `role="listbox"` with `role="option"` rows and `aria-selected`; a clickable row that expands SHALL be a `<button aria-expanded>`. This applies to every tab with a list and to the inspector's binding and controller rows.

#### Scenario: Resources detail by keyboard [unit]
- **WHEN** a Resources row has focus and the user presses Enter, then Esc
- **THEN** focus moves into the detail, then back to the same row

#### Scenario: History options [unit]
- **WHEN** the Router History shows three navigations and the second is selected
- **THEN** the list has `role="listbox"` and three `option` rows, only the second with `aria-selected="true"`

#### Scenario: Components [unit]
- **WHEN** a tree row of Components has the focus and the user presses Enter, then Esc
- **THEN** the inspector pane has the focus, then the same tree row

#### Scenario: Second Enter [unit]
- **WHEN** the user presses Enter twice on a row in Timeline or Services
- **THEN** the tab, the selection and all sections stay as they were
