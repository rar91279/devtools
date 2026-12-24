## ADDED Requirements

### Requirement: Profiler toolbar in a narrow panel
When the Profiler toolbar has no room for all its buttons on one line, Save, Load and Compare SHALL stand in a "More actions" menu in their place after Clear, each reachable by keyboard and once in the tab order: with a profile below 840 px, without one below 400 px of toolbar width. The toolbar SHALL NOT be squeezed below its own height.

#### Scenario: At 360 px [e2e]
- **WHEN** the Profiler is 360 px wide with a profile
- **THEN** the menu holds Save, Load and Compare and the toolbar does not

#### Scenario: Below 320 px [e2e]
- **WHEN** the Profiler is 280 px wide
- **THEN** "Reload and profile" shows the word "Reload" and keeps its name

#### Scenario: Recording [unit]
- **WHEN** the menu is open while the Profiler records
- **THEN** Load and Compare are `aria-disabled` and open no file

#### Scenario: Opened without an app [unit]
- **WHEN** a saved profile is shown without an app
- **THEN** Load and Compare stay buttons and there is no menu

## MODIFIED Requirements

### Requirement: Slow interaction actions
The selected interaction SHALL offer "Show activity" (selects the first activity whose time range overlaps the interaction), "Select in Components" (with an owner), "Open in Sources" and "Open in editor" (with a script URL; both open the script's line).

#### Scenario: Show activity [unit]
- **WHEN** the user presses "Show activity"
- **THEN** the activity overlapping the interaction is the selected Activities option
