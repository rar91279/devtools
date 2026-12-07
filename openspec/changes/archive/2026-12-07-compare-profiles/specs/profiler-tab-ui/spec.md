## ADDED Requirements

### Requirement: Compare with a saved profile
With a profile shown, the Profiler toolbar SHALL show "Compare…" (title "Compare this profile with a saved one") after "Load", disabled while recording. It SHALL load a file with the same checks and error texts as Load; a valid file SHALL become "Before", the shown profile "After", and the tab SHALL show "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a button "Close comparison". No comparison SHALL call the page.

#### Scenario: Comparing line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is chosen with Compare…
- **THEN** the line reads "Comparing with aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Broken file [unit]
- **WHEN** a file that is not JSON is chosen with Compare…
- **THEN** "This file is not an Aurelia DevTools profile." is shown and the waterfall stays

### Requirement: Differences table
In comparison mode a table "Differences" with the columns "Component", "Step", "Before", "After", "Change" SHALL replace the waterfall: one row per component, row kind and label with summed durations, "–" for a missing side, changes as "+12.3 ms", "−4.0 ms" or "0 ms", largest absolute change first, at most 200 rows then "and <n> more", plus a row "Slow interactions".

#### Scenario: Rows [unit]
- **GIVEN** `user-detail` `loading` took 10 ms before and 22.3 ms after, and `user-card` `attached` exists only before with 4 ms
- **THEN** the first row is `user-detail`, `loading`, "10.0 ms", "22.3 ms", "+12.3 ms" and the `user-card` row shows "4.0 ms", "–", "−4.0 ms"

#### Scenario: Cap [unit]
- **WHEN** 212 keys differ
- **THEN** 200 rows are shown and "and 12 more"

#### Scenario: In Chrome [e2e]
- **WHEN** the user records a click on User 1, saves, records it again and compares with the saved file
- **THEN** the Differences table has a `user-detail` row with a Before and an After time

### Requirement: Compared activity
In comparison mode the selected activity SHALL be compared with the file activity chosen in the select "Compared with". Its default SHALL be the first file activity with the same trigger text, else the one at the same position, else "No matching activity".

#### Scenario: Same trigger text [unit]
- **WHEN** the selected activity is "click → open(1)" and the file holds "Page load" and "click → open(1)"
- **THEN** "Compared with" shows "click → open(1)"

### Requirement: Close a comparison
"Close comparison", Load, Record and Reload and profile SHALL leave comparison mode, drop the compared file and show the waterfall again.

#### Scenario: Close [unit]
- **WHEN** the user presses "Close comparison"
- **THEN** the waterfall is shown and no "Comparing with" line exists
