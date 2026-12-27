## ADDED Requirements

### Requirement: Every recording is visible from outside its tab
While Timeline, Profiler, Memory (creations) or i18n (missing keys) records, its tab SHALL have the recording dot and the Overview SHALL have a line for it that leads to the tab. Both SHALL go when the recording ends, also when an agent or a reload ended it while the tab was hidden, without a new poll of the page. The dot's title SHALL read "<tab> is recording" and its accessible name "recording".

#### Scenario: Creations [unit]
- **WHEN** Record creations runs and the user opens the Overview
- **THEN** Memory has the dot and the Overview has a line for it

#### Scenario: Stopped by an agent [unit]
- **WHEN** an agent stops its profile while Components is shown
- **THEN** the Profiler's dot goes without a visit to the tab

#### Scenario: Stopped at its limit [unit]
- **WHEN** a profile reached its limit while Components is shown and the user opens another tab
- **THEN** the panel reads the status once and the Profiler's dot goes

#### Scenario: Reload while hidden [unit]
- **WHEN** missing keys are recorded, Components is shown and the page reloads
- **THEN** the i18n tab has no dot

#### Scenario: Each of the four [e2e]
- **WHEN** each recording is started and the Overview is opened, on either fixture
- **THEN** its tab has the dot and the Overview has its line, whose link leads to the tab, until it is stopped

## MODIFIED Requirements

### Requirement: Profiler for a file only
With a valid file and no app detected, the panel SHALL show only the Profiler tab with the file's loaded line and a toolbar of Load, Compare… and "Close profile" (title "Close the profile and go back"); Record, Reload and record, Save and Clear SHALL NOT be rendered.

#### Scenario: File shown [unit]
- **WHEN** the user opens a valid profile from the notice
- **THEN** the tab bar lists only "Profiler", the loaded line starts with "Loaded from" and there is no Record, Save or Clear button

#### Scenario: In Chrome [e2e]
- **WHEN** the panel is open on a page without Aurelia and the user opens a saved profile from `e2e/fixtures/`
- **THEN** the Profiler lists the file's activities

### Requirement: Each tab is mounted once
The Aurelia panel SHALL hold at most one mounted instance of each tab at any time, also when the detection state changes while the inspected page reloads. A tab instance that has been detached SHALL start no timer and SHALL change no panel state afterwards, even when an asynchronous call it started before detaching resolves later.

#### Scenario: Detection flips during a reload [unit]
- **GIVEN** the panel is mounted with a detected app and the Profiler tab is active
- **WHEN** the page reloads and the detection state goes to not detected and back to detected before the earlier tab activation has settled
- **THEN** the panel has exactly one element with id `panel-profiler`, and one with each other tab id

#### Scenario: Call resolves after detaching [unit]
- **GIVEN** the Profiler tab pressed "Reload and record" and the reload call has not resolved
- **WHEN** the tab is detached and the reload call then resolves
- **THEN** the detached instance starts no status poll and does not mark the panel as recording

#### Scenario: Reload and profile after the click loops [e2e]
- **WHEN** the measurement repeat runs the recording-cost click loops and then "Reload and record" on either fixture
- **THEN** after every step exactly one `#panel-profiler` exists, and its record button reads "Stop" while the page records

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record, also in i18n), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and record and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`
