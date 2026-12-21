## ADDED Requirements

### Requirement: List and detail keyboard
In a tab with a list and a detail, Enter on a list row SHALL move focus into the detail and Esc in the detail SHALL move focus back to the selected row, as in Services. Selectable lists SHALL use `role="listbox"` with `role="option"` rows and `aria-selected`; a clickable row that expands SHALL be a `<button aria-expanded>`. This applies to Resources, Router History and the inspector's binding and controller rows.

#### Scenario: Resources detail by keyboard [unit]
- **WHEN** a Resources row has focus and the user presses Enter, then Esc
- **THEN** focus moves into the detail, then back to the same row

#### Scenario: History options [unit]
- **WHEN** the Router History shows three navigations and the second is selected
- **THEN** the list has `role="listbox"` and three `option` rows, only the second with `aria-selected="true"`

### Requirement: Single choices and detail headers
Pressed chips (`aria-pressed`) SHALL be used only for choices that can be combined; a single choice SHALL be a segmented group like Waterfall/Ranked, and an on/off option in a toolbar SHALL be one toggle button. A detail SHALL start with its title, then a muted "time · type" line, then one action row, with no generic heading such as "Selected row".

#### Scenario: Profiler detail [unit]
- **WHEN** a Profiler row is selected
- **THEN** the detail's first heading is the row's name, no element reads "Selected row", and the region's accessible name is "Selected row"

#### Scenario: Group by component toggle [unit]
- **WHEN** Ranked is shown
- **THEN** "Group by component" is a button with `aria-pressed` in the toolbar and no checkbox of that name exists
