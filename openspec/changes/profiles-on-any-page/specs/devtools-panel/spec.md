## ADDED Requirements

### Requirement: Open a saved profile without an app
In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia application detected" SHALL offer a text button "Open a saved profile" (title "Open a profile saved with the Profiler's Save") that opens a file with the same checks and messages as the Profiler's Load. The Elements pane SHALL NOT show it.

#### Scenario: Button in the panel only [unit]
- **WHEN** the panel and the Elements pane show the `not-found` notice
- **THEN** only the panel's notice has "Open a saved profile"

#### Scenario: Invalid file [unit]
- **WHEN** the user picks a file that is not a saved profile
- **THEN** Load's error text is shown under the button as an alert and the notice stays

### Requirement: Profiler for a file only
With a valid file and no app detected, the panel SHALL show only the Profiler tab with the file's loaded line and a toolbar of Load, Compare… and "Close profile" (title "Close the profile and go back"); Record, Reload and profile, Save and Clear SHALL NOT be rendered.

#### Scenario: File shown [unit]
- **WHEN** the user opens a valid profile from the notice
- **THEN** the tab bar lists only "Profiler", the loaded line starts with "Loaded from" and there is no Record, Save or Clear button

#### Scenario: In Chrome [e2e]
- **WHEN** the panel is open on a page without Aurelia and the user opens a saved profile from `e2e/fixtures/`
- **THEN** the Profiler lists the file's activities

### Requirement: Close a file-only profile
"Close profile" SHALL return to the notice. When an app is detected while a file-only profile is shown, the normal tabs SHALL appear and the Profiler SHALL keep showing the file.

#### Scenario: Close [unit]
- **WHEN** the user presses "Close profile"
- **THEN** the notice "No Aurelia app on this page yet" is shown again

#### Scenario: App starts meanwhile [unit]
- **WHEN** an app is detected while the file is shown
- **THEN** all tabs are listed, the Profiler is selected and still shows the loaded line
