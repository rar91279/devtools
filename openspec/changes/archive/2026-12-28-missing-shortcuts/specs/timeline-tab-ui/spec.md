## MODIFIED Requirements

### Requirement: Show in Profiler
A selected Timeline row whose time lies inside an activity of the profile shown in the Profiler SHALL offer a text button "Show in Profiler" (`aria-label` "Show in Profiler: <title>") that switches to the Profiler, selects that activity and the deepest row whose span contains the time (the navigation row for a navigation row). Other rows SHALL not render the button.

#### Scenario: Inside a profile [unit]
- **GIVEN** the Profiler shows an activity from 1,000 to 1,412 ms with a navigation row
- **WHEN** the Timeline's folded "Navigated to /users/1" row at 1,000 ms is selected
- **THEN** "Show in Profiler" is shown and selects that activity and its navigation row

#### Scenario: Outside [unit]
- **WHEN** a row at 5,000 ms, outside every activity, is selected
- **THEN** there is no "Show in Profiler" button
