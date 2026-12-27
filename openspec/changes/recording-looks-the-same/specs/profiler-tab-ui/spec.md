## MODIFIED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording) and a "More actions" menu with "Save", "Load" and "Compare…", Save and Compare only with a profile. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and record, Clear and More actions, whose menu holds only Load; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and record runs

### Requirement: Group by component
While Ranked is shown, two toolbar buttons "By component" (title "Add up all instances of each component") and "By instance" (title "List each instance on its own") SHALL choose the rows, one of them pressed (`aria-pressed`), remembered between sessions, "By component" at first. "By component" SHALL list one row per component name with the column "Instances".

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and "By component" is pressed
- **THEN** one `user-card` option is named "user-card, 2 instances, total 8.0 ms, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Remembered [unit]
- **WHEN** the user presses "By instance" and the Profiler is created again
- **THEN** "By instance" reads `aria-pressed="true"`

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and record needs them) the user runs Reload and record on the v2 fixture, selects the startup activity and presses "By component" in Ranked
- **THEN** the `user-card` row shows at least 2 Instances, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Reload and profile
The Profiler toolbar SHALL have a button "Reload and record" (title "Reload the page and record from the start") after Record. It SHALL reload the page with the record-on-start flag `{ profile: true }`, and the tab SHALL show the recording state until the user presses Stop.

#### Scenario: Button [unit]
- **WHEN** the user presses "Reload and record"
- **THEN** the host receives `reloadAndRecord` with `profile: true` and Record reads "Stop" once the page reports recording

### Requirement: Close a comparison
"Close comparison", Load, Record and Reload and record SHALL leave comparison mode, drop the compared file and show the waterfall again.

#### Scenario: Close [unit]
- **WHEN** the user presses "Close comparison"
- **THEN** the waterfall is shown and no "Comparing with" line exists

### Requirement: Saved page is where recording started
For a recorded profile, the saved `page` (`url`, `aureliaVersion`) SHALL be the page where recording started, read when recording starts (also for Reload and record). It SHALL be set before the profile is shown, also when Stop finds nothing recording. A loaded or compared file keeps its own page.

#### Scenario: Save right after Stop [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the user stops and saves before any later page URL read has answered
- **THEN** the file is named `aurelia-profile-localhost-<yyyy-mm-dd-hhmm>.json` and its `page.url` is `http://localhost:4173/users/1`

#### Scenario: Navigation during recording [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the page navigates to `/users/2` during recording and the user stops and saves
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`

#### Scenario: Stop with nothing recorded [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** Stop answers `not recording` and the user saves the empty profile
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`

### Requirement: Recording state from the page on mount
When the Profiler tab mounts with an app (not for a file only), it SHALL ask the page hook whether a recording runs. While the page records, the tab SHALL show "Stop" and the live recording text and poll the status as after "Record"; it SHALL never show "Record" while the page records. When the page does not record, or the call fails, the tab SHALL stay in its idle state.

#### Scenario: Mount while the page records [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: true` and 3 activities
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Stop", the live text reads "Recording… 0 s, 3 activities", and the status is polled

#### Scenario: Mount while idle [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: false`
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Record" and no status poll runs

#### Scenario: Mount for a file only [unit]
- **WHEN** the Profiler tab mounts to show a saved profile without an app
- **THEN** `getProfilingStatus` is not called

#### Scenario: The unloading page answers after Reload and profile [unit]
- **GIVEN** the user pressed "Reload and record"
- **WHEN** the status poll is answered "not recording" before the reloaded page has answered "recording"
- **THEN** the tab keeps showing "Stop" and does not stop; a "not recording" answer after that stops as before

### Requirement: Reload and profile waits a bounded time
After Reload and record the Profiler tab SHALL ignore not-recording answers for at most 5 s. When no recording answer has arrived by then, the next not-recording answer SHALL stop the tab, so it shows Record again.

#### Scenario: New page never records [unit]
- **WHEN** Reload and record resolves, the fake clock runs 5 s and every `getProfilingStatus` answer is `recording: false`
- **THEN** the tab is no longer recording and shows Record

#### Scenario: New page records in time [unit]
- **WHEN** Reload and record resolves and a `recording: true` answer arrives after 1 s
- **THEN** the tab keeps recording after 6 s while the answers stay `recording: true`

### Requirement: One start at a time
While a Profiler start (Record, Ctrl+E or Reload and record) waits for the page hook, another start SHALL do nothing: the hook gets one `startProfiling` call, the button keeps its label and one "Recording started" is announced. A start that fails SHALL end the wait, so Record works again.

#### Scenario: Double click before the hook answers [unit]
- **WHEN** Record is clicked twice before `startProfiling` resolves
- **THEN** `startProfiling` is called once and, after it resolves, the button reads "Stop"

#### Scenario: Failed start [unit]
- **WHEN** the first start answers with a hook error and Record is clicked again
- **THEN** `startProfiling` is called a second time

### Requirement: Profiler toolbar in a narrow panel
The "More actions" menu SHALL stand after Clear at every width, reachable by keyboard and once in the tab order, and hold Save, Load and Compare. After an entry runs, the focus SHALL be on the "More actions" button. The toolbar SHALL NOT be squeezed below its own height.

#### Scenario: At 360 px [e2e]
- **WHEN** the Profiler is 360 px wide, and then 1,200 px, with a profile
- **THEN** both times the menu holds Save, Load and Compare and the toolbar does not

#### Scenario: Below 320 px [e2e]
- **WHEN** the Profiler is 280 px wide
- **THEN** "Reload and record" shows the word "Reload" and keeps its name

#### Scenario: Recording [unit]
- **WHEN** the menu is open while the Profiler records
- **THEN** Load and Compare are `aria-disabled` and open no file

#### Scenario: Opened without an app [unit]
- **WHEN** a saved profile is shown without an app
- **THEN** Load and Compare stay buttons and there is no menu
