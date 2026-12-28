## ADDED Requirements

### Requirement: Names hold the visible words
The accessible name of a button with visible text SHALL contain that text.

#### Scenario: Every button [unit]
- **WHEN** the templates of the panel and the panes are read
- **THEN** no button with text has an `aria-label` without that text

## MODIFIED Requirements

### Requirement: A key presses the visible button
Alt+O (Sources), Alt+Shift+O (Editor), Alt+C (Select in Components), Alt+E (Elements) and Alt+L (Log to console) SHALL press the visible button of that name in the details of the shown tab, in every tab that has it, with the focus anywhere in the panel. Ctrl+E (also Pause and Resume), Ctrl+Shift+E and Ctrl+L SHALL press the recording buttons of the shown tab. Without the button nothing SHALL happen; a disabled button SHALL only keep the key from Chrome.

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

### Requirement: More tabs menu
When the available tabs do not fit the tab bar, the tabs that do not fit SHALL move, from the end, into a "»" button (`aria-label` and title "More tabs", `aria-haspopup="menu"`) whose menu lists them as `menuitemradio`. Home and End SHALL go to its first and last entry. The active tab SHALL always stay in the bar. This SHALL be the only overflow mechanism at every width.

#### Scenario: Default width [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture
- **THEN** no tab label is clipped and every tab is either in the bar or in the "More tabs" menu

#### Scenario: Choosing from the menu [unit]
- **WHEN** the user chooses "Store" in the "More tabs" menu
- **THEN** the Store tab is selected and shown in the bar

#### Scenario: Home and End [unit]
- **WHEN** the menu is open and the user presses End, then Home
- **THEN** the last entry has the focus, then the first
