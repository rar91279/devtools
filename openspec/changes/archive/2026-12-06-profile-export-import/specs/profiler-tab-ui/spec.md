## ADDED Requirements

### Requirement: Save a profile
With a profile shown, "Save" (title "Save this profile as a JSON file. It contains this page's component names and request URLs.") SHALL download `aurelia-profile-<host>-<yyyy-mm-dd-hhmm>.json` holding `{ format: 'aurelia-devtools-profile', version: 1, savedAt, page: { url, aureliaVersion }, profile }` and announce "Saved <file name>".

#### Scenario: File name [unit]
- **WHEN** a profile of `http://localhost:4173/users/1` is saved at 2026-12-06 14:12 local time
- **THEN** the file is named `aurelia-profile-localhost-2026-12-06-1412.json`

#### Scenario: Round trip [unit]
- **WHEN** a saved file is loaded again
- **THEN** the shown profile equals the saved one by `JSON.stringify`

### Requirement: Load a profile
"Load" (title "Load a profile saved with Save") SHALL open a file picker for one JSON file and show the profile in it like a recorded one; it SHALL be disabled while recording.

#### Scenario: Save, clear, load [e2e]
- **WHEN** the user records a click on User 1, stops, saves, clears and loads the saved file
- **THEN** the same activity names are listed

### Requirement: Loaded profile
A loaded profile SHALL show above the Activities list "Loaded from <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a "Close" button, and Select in Components, Open in Sources, Open in editor and Show in Timeline SHALL be disabled with the title "Not available for a loaded profile". No loaded profile SHALL cause a call to the page.

#### Scenario: Loaded line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is loaded
- **THEN** the line reads "Loaded from aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Live actions disabled [unit]
- **WHEN** a row of a loaded profile is selected
- **THEN** "Select in Components" is disabled with the title "Not available for a loaded profile" and "Copy URL" is enabled on a request row

### Requirement: Wrong profile file
Loading SHALL show "This file is not an Aurelia DevTools profile." for a file that is not JSON, has no `format` or holds a profile whose `version` is not 3, "This profile was saved by a newer version of the extension." for `version` above 1, and "This file is larger than 20 MB." for larger files, and SHALL keep the shown profile.

#### Scenario: Newer file [unit]
- **WHEN** a file with `format: 'aurelia-devtools-profile'` and `version: 2` is loaded
- **THEN** the notice reads "This profile was saved by a newer version of the extension." and the earlier profile is still shown

## MODIFIED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have the Record toggle (`aria-pressed`, visible "Record" or "Stop", `aria-keyshortcuts="Control+E"`), "Reload and profile", "Load", "Save" (only with a profile) and "Clear" (title "Clear the profile", disabled without a profile or while recording). "Waterfall" and "Ranked" (`aria-pressed`) SHALL show only with a profile. While recording, a polite live region SHALL read "Recording… <s> s, <n> activities", at most once per second.

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and profile, Load, Clear; Clear is disabled and there is no "Save", "Waterfall" or "Ranked" button
