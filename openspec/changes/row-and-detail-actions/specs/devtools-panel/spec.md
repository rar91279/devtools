## ADDED Requirements

### Requirement: Row actions show on hover or focus
Sources, Editor and Elements on the rows of every list, table and section SHALL be icons at the right end, visible only while the row is hovered or holds focus. They SHALL stay in the tab order while hidden. The text of the row SHALL NOT move when they appear. Toolbars, detail heads and notices keep the words.

#### Scenario: Same word for Elements [unit]
- **WHEN** a field row of Validation is hovered
- **THEN** its action is named "Elements" like in every other list

#### Scenario: Every row [unit]
- **WHEN** the templates are read
- **THEN** each Sources, Editor and Elements action on a row is an icon, and each icon stands on a row that shows it on hover and focus

## MODIFIED Requirements

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

### Requirement: Actions shown in pairs and on hover
Open actions on rows follow "Row actions show on hover or focus". Where a panel row or detail opens a class in Sources it SHALL also offer Editor; without a class both SHALL be disabled with the reason in their title. Jumps to a component SHALL read "Select in Components", stand first and have the title "Select <name> in Components (<key>)", without a key where the tab has none. Save SHALL be hidden while there is nothing to save.

#### Scenario: Timeline without rows [unit]
- **WHEN** the Timeline has no rows and no file is loaded
- **THEN** the menu "More actions" has Load and no Save

#### Scenario: Validation jump label [unit]
- **WHEN** a validation result owned by `counter` is selected
- **THEN** its button reads "Select in Components" and its title contains "counter"
