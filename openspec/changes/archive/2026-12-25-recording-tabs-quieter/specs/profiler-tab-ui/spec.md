## ADDED Requirements

### Requirement: Toolbar while only a file is open
When a saved profile is shown without an app, "Load", "Compare…" and "Close profile" SHALL be plain buttons and there SHALL be no menu and no Save.

#### Scenario: File only [unit]
- **WHEN** a profile is opened on a page without Aurelia
- **THEN** the toolbar has Load, Compare… and Close profile and no "More actions"

## MODIFIED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and profile" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording) and a "More actions" menu with "Save", "Load" and "Compare…", Save and Compare only with a profile. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and profile, Clear and More actions, whose menu holds only Load; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and profile runs

### Requirement: Profiler toolbar in a narrow panel
The "More actions" menu SHALL stand after Clear at every width, reachable by keyboard and once in the tab order, and hold Save, Load and Compare. After an entry runs, the focus SHALL be on the "More actions" button. The toolbar SHALL NOT be squeezed below its own height.

#### Scenario: At 360 px [e2e]
- **WHEN** the Profiler is 360 px wide, and then 1,200 px, with a profile
- **THEN** both times the menu holds Save, Load and Compare and the toolbar does not

#### Scenario: Below 320 px [e2e]
- **WHEN** the Profiler is 280 px wide
- **THEN** "Reload and profile" shows the word "Reload" and keeps its name

#### Scenario: Recording [unit]
- **WHEN** the menu is open while the Profiler records
- **THEN** Load and Compare are `aria-disabled` and open no file

#### Scenario: Opened without an app [unit]
- **WHEN** a saved profile is shown without an app
- **THEN** Load and Compare stay buttons and there is no menu

### Requirement: Legend and zoom above the waterfall
Above the waterfall one bar SHALL hold the `toolbar` "Row types" (`layer-chip` buttons with `aria-pressed` and the type word, on by default, no check glyph, only for types the profile has, not rendered below 2 types; plus the non-interactive keys) and the buttons "Zoom in" and "Zoom out", as icons, and "Fit", with its word and disabled at full view. Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile with component and request rows is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar and "Zoom in" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

#### Scenario: One type [unit]
- **WHEN** the profile has only component rows
- **THEN** no "Row types" toolbar is rendered and "Zoom in" is

### Requirement: Whole recording in Ranked
When a profile has two or more activities, the activity list SHALL start with "All activities": Ranked over every activity, each component's numbers added up and each instance counted once. The Waterfall button SHALL then be `aria-disabled` with the title "Select one activity to see its Waterfall", and the view chosen before SHALL come back with the next activity. Compare SHALL select the longest activity first. A profile that was cut SHALL say so beside the shares.

#### Scenario: Two activities [unit]
- **WHEN** `counter` has a total of 3 ms in one activity and 4 ms in another
- **THEN** "All activities" shows `counter` with 7.0 ms and 1 instance

#### Scenario: On both fixtures [e2e]
- **WHEN** the user records two clicks on a counter and selects "All activities"
- **THEN** `counter` has more updates than in one of the activities

#### Scenario: One activity [unit]
- **WHEN** a profile holds one activity
- **THEN** it is selected and the list has no "All activities"

### Requirement: Compare with a saved profile
With a profile shown, "Compare…" (title "Compare this profile with a saved one") SHALL stand after "Load", disabled while recording. It SHALL load a file with the same checks and error texts as Load; a valid file SHALL become "Before", the shown profile "After", and the tab SHALL show "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a button "Close comparison". No comparison SHALL call the page.

#### Scenario: Comparing line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is chosen with Compare…
- **THEN** the line reads "Comparing with aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Broken file [unit]
- **WHEN** a file that is not JSON is chosen with Compare…
- **THEN** "This file is not an Aurelia DevTools profile." is shown and the waterfall stays
