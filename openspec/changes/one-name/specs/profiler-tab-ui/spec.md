## MODIFIED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording) and a "More actions" menu with "Save", "Load…" and "Compare…", Save and Compare only with a profile. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and record, Clear and More actions, whose menu holds only Load…; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and record runs

### Requirement: Load a profile
"Load…" (title "Load a profile saved with Save") SHALL open a file picker for one JSON file and show the profile in it like a recorded one; it SHALL be disabled while recording.

#### Scenario: Save, clear, load [e2e]
- **WHEN** the user records a click on User 1, stops, saves, clears and loads the saved file
- **THEN** the same activity names are listed

### Requirement: Loaded profile
A loaded profile SHALL show above the Activities list "Loaded from <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a "Close" button whose title says what it shows again, and Select in Components, Open in Sources, Open in editor and Show in Timeline SHALL be disabled with the title "Not available for a loaded profile". No loaded profile SHALL cause a call to the page.

#### Scenario: Loaded line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is loaded
- **THEN** the line reads "Loaded from aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Live actions disabled [unit]
- **WHEN** a row of a loaded profile is selected
- **THEN** "Select in Components" is disabled with the title "Not available for a loaded profile" and "Copy URL" is enabled on a request row

### Requirement: Compare with a saved profile
With a profile shown, "Compare…" (title "Compare this profile with a saved one") SHALL stand after "Load…", disabled while recording. It SHALL load a file with the same checks and error texts as Load; a valid file SHALL become "Before", the shown profile "After", and the tab SHALL show "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a button "Close comparison". No comparison SHALL call the page.

#### Scenario: Comparing line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is chosen with Compare…
- **THEN** the line reads "Comparing with aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Broken file [unit]
- **WHEN** a file that is not JSON is chosen with Compare…
- **THEN** "This file is not an Aurelia DevTools profile." is shown and the waterfall stays

### Requirement: Profiler toolbar in a narrow panel
The "More actions" menu SHALL stand after Clear at every width, reachable by keyboard and once in the tab order, and hold Save, Load… and Compare. After an entry runs, the focus SHALL be on the "More actions" button. The toolbar SHALL NOT be squeezed below its own height.

#### Scenario: At 360 px [e2e]
- **WHEN** the Profiler is 360 px wide, and then 1,200 px, with a profile
- **THEN** both times the menu holds Save, Load… and Compare and the toolbar does not

#### Scenario: Below 320 px [e2e]
- **WHEN** the Profiler is 280 px wide
- **THEN** "Reload and record" shows the word "Reload" and keeps its name

#### Scenario: Recording [unit]
- **WHEN** the menu is open while the Profiler records
- **THEN** Load… and Compare are `aria-disabled` and open no file

#### Scenario: Opened without an app [unit]
- **WHEN** a saved profile is shown without an app
- **THEN** Load… and Compare stay buttons and there is no menu

### Requirement: Toolbar while only a file is open
When a saved profile is shown without an app, "Load…", "Compare…" and "Close profile" SHALL be plain buttons and there SHALL be no menu and no Save.

#### Scenario: File only [unit]
- **WHEN** a profile is opened on a page without Aurelia
- **THEN** the toolbar has Load…, Compare… and Close profile and no "More actions"
