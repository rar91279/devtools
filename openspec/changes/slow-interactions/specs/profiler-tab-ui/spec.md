## ADDED Requirements

### Requirement: Slow interactions list
When a profile has interactions, the Activities list SHALL end with the option "Slow interactions (<n>)". Selecting it SHALL show, in place of the waterfall, a `role=tree` "Slow interactions" with one row per interaction in time order, named "<type> on <target>, <ms> ms", each with one bar in three parts: input delay, processing, presentation. Without interactions the option SHALL not be shown.

#### Scenario: Option [unit]
- **WHEN** a profile with two interactions is shown
- **THEN** the last Activities option is "Slow interactions (2)"

#### Scenario: Slow click in Chrome [e2e]
- **WHEN** the user records, clicks "Slow click" in the fixture and stops
- **THEN** "Slow interactions (1)" is listed and selecting it shows a row whose name starts with `click on button "Slow click", `

### Requirement: Slow interaction detail
Selecting an interaction row SHALL show in "Selected row": "<type> on <target> in <component>" (" in <component>" only with an owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; "Longest script: <name> in <file> (<ms> ms)" with a script (" in <file>" only when Chrome gives its URL); "Updated: <names>" with an overlapping activity. Actions: "Show activity" (selects the first activity whose time range overlaps the interaction), "Select in Components" (with an owner), "Open in Sources" (with a script URL).

#### Scenario: Lines [unit]
- **WHEN** the interaction `click` on `button "Slow click"` owned by `app`, 312 ms (4, 300, 8), script `slowClick` in `http://localhost:4173/src/app.ts` 298 ms, overlapping an activity that updated `app` once and `counter` twice, is selected
- **THEN** the lines read exactly `click on button "Slow click" in app`, `312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms`, `Longest script: slowClick in app.ts (298 ms)` and `Updated: app, counter ×2`

#### Scenario: Show activity [unit]
- **WHEN** the user presses "Show activity"
- **THEN** the activity overlapping the interaction is the selected Activities option

#### Scenario: Loaded profile [unit]
- **WHEN** the profile was loaded from a file
- **THEN** "Select in Components" and "Open in Sources" are disabled with the title "Not available for a loaded profile" and "Show activity" works
