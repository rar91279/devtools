## ADDED Requirements

### Requirement: Row actions menu by keyboard
The row "More actions" menu SHALL be fully usable by keyboard: Tab from a focused row SHALL reach Copy and then "More actions"; Enter, Space or ArrowDown on "More actions", and Shift+F10 or the ContextMenu key on the focused row, SHALL open the menu with focus on its first item; ArrowUp, ArrowDown, Home and End SHALL move between items; Escape SHALL close the menu and return focus to "More actions"; Tab SHALL close it and move focus on.

#### Scenario: Shift+F10 [unit]
- **WHEN** the `value` row of Main Counter has focus and the user presses Shift+F10
- **THEN** the menu is open and "Edit value" has focus

#### Scenario: Escape returns focus [unit]
- **WHEN** the menu is open and the user presses Escape
- **THEN** the menu is closed and "More actions for value" has focus

#### Scenario: Real DevTools [e2e]
- **WHEN** the user tabs to "More actions for value" in the panel inspector and presses Enter then ArrowDown then Enter
- **THEN** "Log to console" runs
