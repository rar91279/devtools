## ADDED Requirements

### Requirement: A key presses the visible button
Alt+O (Sources), Alt+Shift+O (Editor), Alt+C (Select in Components), Alt+E (Elements) and Alt+L (Log to console) SHALL press the visible button of that name in the details of the shown tab, in every tab that has it, with the focus anywhere in the panel. Ctrl+E, Ctrl+Shift+E and Ctrl+L SHALL press the recording buttons of the shown tab. Without the button nothing SHALL happen; a disabled button SHALL only keep the key from Chrome.

#### Scenario: Profiler [unit]
- **WHEN** a component is selected in the Profiler and the user presses Alt+C
- **THEN** the same happens as after a click on Select in Components

#### Scenario: While typing [unit]
- **WHEN** the cursor is in the Navigate field of the Router and the user presses Alt+C
- **THEN** nothing is selected and the key is not prevented

#### Scenario: No button [unit]
- **WHEN** the details have no Editor button and the user presses Alt+Shift+O
- **THEN** nothing happens

#### Scenario: Disabled button [unit]
- **WHEN** Clear is disabled and the user presses Ctrl+L
- **THEN** nothing is cleared and the key is prevented

#### Scenario: From the tab bar [e2e]
- **WHEN** a click of `counter` is selected in the Timeline, the focus is on the tab bar and the user presses Alt+C, on both fixtures
- **THEN** `counter` is selected in Components

### Requirement: How a button gets its key
A button SHALL name its key in `aria-keyshortcuts` and in its title, unless the title gives the reason why the button is off. Icons on rows SHALL have no key. Alt keys SHALL be matched by their place on the keyboard; Ctrl+Alt (AltGr) SHALL press nothing. While the user types in a text field no Alt key SHALL act or be prevented. With the focus on a value, Alt+L SHALL log that value.

#### Scenario: AltGr [unit]
- **WHEN** a German keyboard sends Ctrl+Alt+E for "€"
- **THEN** no button is pressed and the key is not prevented

### Requirement: Keys in the graph and in More actions
While the reactivity graph is open, only its buttons SHALL have keys. In the inspector Alt+L (Log to console) and Alt+S (Show in Services) SHALL work while their menu "More actions" is closed, and Alt+E, Alt+O and Alt+Shift+O also in a pane so narrow that their buttons stand in that menu.

#### Scenario: Reactivity graph [unit]
- **WHEN** the graph is open with the details of a getter and the user presses Alt+O
- **THEN** the getter opens in Sources, not the component's class

## MODIFIED Requirements

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in every tab with a Clear button, outside text fields, through one `isClearShortcut` check in `src/shared/shortcuts.ts`. Inside a text field the key SHALL keep its default. The Store SHALL NOT clear on Ctrl+K. Clear buttons SHALL name Ctrl+L in their titles, for example "Clear timeline (Ctrl+L)", "Clear problems (Ctrl+L)" and "Clear the navigation history (Ctrl+L)".

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L outside the filter
- **THEN** the list is empty and "Messages cleared" is announced; Ctrl+L inside the filter clears nothing

#### Scenario: Store Ctrl+K [e2e]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+K
- **THEN** the action log keeps its actions

#### Scenario: Router History [unit]
- **WHEN** History is shown with rows and the user presses Ctrl+L
- **THEN** the history is empty

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record, also in i18n), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

### Requirement: Actions shown in pairs and on hover
Open actions on rows follow "Row actions show on hover or focus". Where a panel row or detail opens a class in Sources it SHALL also offer Editor; without a class both SHALL be disabled with the reason in their title. Jumps to a component SHALL read "Select in Components", stand first and have the title "Select <name> in Components (Alt+C)". Save SHALL be hidden while there is nothing to save.

#### Scenario: Timeline without rows [unit]
- **WHEN** the Timeline has no rows and no file is loaded
- **THEN** the menu "More actions" has Load and no Save

#### Scenario: Validation jump label [unit]
- **WHEN** a validation result owned by `counter` is selected
- **THEN** its button reads "Select in Components" and its title contains "counter"
