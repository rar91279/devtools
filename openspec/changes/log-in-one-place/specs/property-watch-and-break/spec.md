## MODIFIED Requirements

### Requirement: Row actions menu
`<property-list>` rows SHALL show at most two buttons: Copy and "More actions" (`⋯`, `aria-label` "More actions for <key>", `aria-haspopup="menu"`), visible on hover and always on the focused row, at the right end. The menu SHALL list, when they apply to the row, "Log to console", "Edit value", "Log changes to console" and "Pause when it changes"; the last two are `menuitemcheckbox` items that set the existing Watch and Break state. Items that cannot apply SHALL not be rendered.

#### Scenario: Eligible row menu
- **WHEN** the user opens "More actions for value" on Main Counter's Bindables
- **THEN** the menu lists "Log to console", "Edit value", "Log changes to console" and "Pause when it changes", and no eye or tag icon exists in the row

#### Scenario: Pause from the menu
- **WHEN** the user activates "Pause when it changes" for `value`
- **THEN** the host receives the Break request for `value` and the item is checked

#### Scenario: Sidebar renders the same menu
- **WHEN** the Elements sidebar inspects `counter`
- **THEN** the `value` row has the same two buttons and menu

### Requirement: Row actions menu by keyboard
The row "More actions" menu SHALL be fully usable by keyboard: Tab from a focused row SHALL reach Copy and then "More actions"; Enter, Space or ArrowDown on "More actions", and Shift+F10 or the ContextMenu key on the focused row, SHALL open the menu with focus on its first item; ArrowUp, ArrowDown, Home and End SHALL move between items; Escape SHALL close the menu and return focus to "More actions"; Tab SHALL close it and move focus on.

#### Scenario: Shift+F10 [unit]
- **WHEN** the `value` row of Main Counter has focus and the user presses Shift+F10
- **THEN** the menu is open and "Log to console" has focus

#### Scenario: Escape returns focus [unit]
- **WHEN** the menu is open and the user presses Escape
- **THEN** the menu is closed and "More actions for value" has focus

#### Scenario: Real DevTools [e2e]
- **WHEN** the user tabs to "More actions for value" in the panel inspector and presses Enter twice
- **THEN** "Log to console" runs
