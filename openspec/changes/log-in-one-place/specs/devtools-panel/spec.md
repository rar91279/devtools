## MODIFIED Requirements

### Requirement: Every double-click has a visible action and a key
Every double-click gesture in the panel and the Elements pane SHALL do the same as a visible, named control and a key on the focused row or element; a double-click SHALL NOT be the only way to an action. The shortcut list SHALL hold one line for all lists, "Alt+Enter", "Any list row", "Same as a double-click"; the title of a row SHALL say where it leads.

#### Scenario: Control and key run the double-click's action [unit]
- **WHEN** a row whose double-click had no visible control is rendered and the user activates the new control, then presses the row's key
- **THEN** each runs the same action as the double-click

#### Scenario: Split pane reset by key [unit]
- **WHEN** the split-pane divider has focus and the user presses its reset key
- **THEN** the split returns to its default size, as on double-click

#### Scenario: Changed tab in real DevTools [e2e]
- **WHEN** the user activates a new visible control in a tab the inventory changed, on the Aurelia 2 fixture
- **THEN** the same result appears as after a double-click on the row

#### Scenario: One line [unit]
- **WHEN** the keyboard shortcuts are shown
- **THEN** exactly one line for "Any list row" names Alt+Enter
