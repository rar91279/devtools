## ADDED Requirements

### Requirement: Show in Timeline from the Profiler
A selected activity and a selected navigation row SHALL offer a text button "Show in Timeline" (`aria-label` "Show <name> in Timeline") that switches to the Timeline at `timeOrigin + start`, selecting the row at that time or the nearest one after it.

#### Scenario: Navigation row [unit]
- **WHEN** the user selects the row "Navigation to /users/1" and presses "Show in Timeline"
- **THEN** the panel shows the Timeline at that navigation's start time

### Requirement: Reload and profile
The Profiler toolbar SHALL have a button "Reload and profile" (title "Reload the page and record from the start") after Record. It SHALL reload the page with the record-on-start flag `{ profile: true }`, and the tab SHALL show the recording state until the user presses Stop.

#### Scenario: Button [unit]
- **WHEN** the user presses "Reload and profile"
- **THEN** the host receives `reloadAndRecord` with `profile: true` and Record reads "Stop" once the page reports recording
