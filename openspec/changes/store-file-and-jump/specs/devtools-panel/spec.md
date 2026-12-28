## MODIFIED Requirements

### Requirement: Arrows select in every list
In every list ArrowUp, ArrowDown, Home, End, PageUp and PageDown SHALL select the row they reach, through one shared handler; in a tree they SHALL move the focus only and Enter SHALL select. While a key is held down, what a selection loads SHALL be read once, for the row it stops on. No key of a list SHALL change the page, except Alt+Enter in the Store log (`store-tab` "Jump to state").

#### Scenario: Arrows select [unit]
- **WHEN** a row of Router History has focus and the user presses ArrowDown
- **THEN** the next row is selected and its detail is shown

#### Scenario: Every list [unit]
- **WHEN** a row has focus in Messaging, Store, Router, i18n, Validation, Plugins or the Profiler and the user presses Enter, then Esc
- **THEN** the focus is in the detail, then back on the row
