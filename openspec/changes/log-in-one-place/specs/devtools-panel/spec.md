## MODIFIED Requirements

### Requirement: Every double-click has a visible action and a key
Every double-click gesture in the panel and the Elements pane SHALL do the same as a visible, named control and a key on the focused row or element; a double-click SHALL NOT be the only way to an action. The shortcut list SHALL hold one line for all lists, "Alt+Enter", "Any list row", "Same as a double-click"; the title of a row, or of its name, SHALL say where it leads.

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

### Requirement: A key presses the visible button
Alt+O (Sources), Alt+Shift+O (Editor), Alt+C (Select in Components) and Alt+E (Elements) SHALL press the visible button of that name in the details of the shown tab, in every tab that has it, with the focus anywhere in the panel. Ctrl+E (also Pause and Resume), Ctrl+Shift+E and Ctrl+L SHALL press the recording buttons of the shown tab. Without the button nothing SHALL happen; a disabled button SHALL only keep the key from Chrome.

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

#### Scenario: Pause [unit]
- **WHEN** Messages or Store is shown and the user presses Ctrl+E twice
- **THEN** recording is paused and then resumed

### Requirement: Keys in the graph and in More actions
While the reactivity graph is open, only its buttons SHALL have keys. In the inspector Alt+L (Log to console) and Alt+S (Show in Services) SHALL work while their menu "More actions" is closed, and Alt+E, Alt+O and Alt+Shift+O also in a pane so narrow that their buttons stand in that menu. In Services and Messaging Alt+L SHALL log what is selected while its menu is closed.

#### Scenario: Reactivity graph [unit]
- **WHEN** the graph is open with the details of a getter and the user presses Alt+O
- **THEN** the getter opens in Sources, not the component's class
