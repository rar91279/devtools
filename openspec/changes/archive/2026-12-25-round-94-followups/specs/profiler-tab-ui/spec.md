## MODIFIED Requirements

### Requirement: Save a profile
With a profile shown, "Save" (title "Save this profile as a JSON file. It contains this page's component names and request URLs.") SHALL download `aurelia-profile-<host>-<yyyy-mm-dd-hhmm>.json` holding `{ format: 'aurelia-devtools-profile', version: 1, savedAt, page: { url, aureliaVersion }, profile }` and announce "Saved <file name>". A profile kept for Compare and one measured by "Measure startup" SHALL have the same form, built in one place.

#### Scenario: File name [unit]
- **WHEN** a profile of `http://localhost:4173/users/1` is saved at 2026-12-06 14:12 local time
- **THEN** the file is named `aurelia-profile-localhost-2026-12-06-1412.json`

#### Scenario: Round trip [unit]
- **WHEN** a saved file is loaded again
- **THEN** the shown profile equals the saved one by `JSON.stringify`
