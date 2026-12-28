## MODIFIED Requirements

### Requirement: Show in Timeline from the Profiler
A selected activity and a selected navigation row SHALL offer a text button "Show in Timeline" (`aria-label` "Show in Timeline: <name>") that switches to the Timeline at `timeOrigin + start`, selecting the row nearest to that time. When the Timeline has no row within a second of it, the button SHALL be hidden. For a loaded profile it SHALL stay, disabled.

#### Scenario: Navigation row [unit]
- **WHEN** the user selects the row "Navigation to /users/1" and presses "Show in Timeline"
- **THEN** the panel shows the Timeline at that navigation's start time

#### Scenario: Nothing in the Timeline [unit]
- **WHEN** the Timeline holds no row within a second of that time
- **THEN** the button is not shown
