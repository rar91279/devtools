## ADDED Requirements

### Requirement: Arrows select in every list
In every list ArrowUp, ArrowDown, Home, End, PageUp and PageDown SHALL select the row they reach, through one shared handler; in a tree they SHALL move the focus only and Enter SHALL select. While a key is held down, what a selection loads SHALL be read once, for the row it stops on. No key of a list SHALL change the page.

#### Scenario: Arrows select [unit]
- **WHEN** a row of Router History has focus and the user presses ArrowDown
- **THEN** the next row is selected and its detail is shown

#### Scenario: Every list [unit]
- **WHEN** a row has focus in Messaging, Store, Router, i18n, Validation, Plugins or the Profiler and the user presses Enter, then Esc
- **THEN** the focus is in the detail, then back on the row

### Requirement: Every menu opens with the arrow key
ArrowDown on a "More actions" button SHALL open its menu with the focus on the first entry, in rows, headers and toolbars.

#### Scenario: Component header [unit]
- **WHEN** "More actions" of the inspector header has focus and the user presses ArrowDown
- **THEN** the menu is open and its first entry has the focus

## MODIFIED Requirements

### Requirement: List and detail keyboard
In a tab with a list and a detail, Enter on a list row SHALL move focus into the detail and Esc in the detail SHALL move focus back to the selected row, as in Services. Selectable lists SHALL use `role="listbox"` with `role="option"` rows and `aria-selected`; a clickable row that expands SHALL be a `<button aria-expanded>`. This applies to every tab with a list and to the inspector's binding and controller rows.

#### Scenario: Resources detail by keyboard [unit]
- **WHEN** a Resources row has focus and the user presses Enter, then Esc
- **THEN** focus moves into the detail, then back to the same row

#### Scenario: History options [unit]
- **WHEN** the Router History shows three navigations and the second is selected
- **THEN** the list has `role="listbox"` and three `option` rows, only the second with `aria-selected="true"`
