## MODIFIED Requirements

### Requirement: Profiler narrow layout
Below 480px tab width the Activities list SHALL stack above the waterfall (sized as "Profiler narrow list size"), the name column SHALL cut with an ellipsis and keep the full name as its title, the legend SHALL wrap, and the lines of the "Selected row" region SHALL wrap instead of being cut. The tab SHALL have no horizontal scroll.

#### Scenario: 360 px [e2e]
- **WHEN** the panel is 360px wide with a profile shown
- **THEN** the Activities list is above the waterfall and `scrollWidth <= clientWidth` on the tab

#### Scenario: Narrow list height [e2e]
- **WHEN** the panel is 360px wide with a profile of one activity and no stored stacked size
- **THEN** the Activities list is no taller than 3 rows and the waterfall gets the rest of the height

#### Scenario: Selected row wraps [e2e]
- **WHEN** the panel is 360px wide and a request row is selected
- **THEN** no element in the "Selected row" region has `text-overflow: ellipsis` and the region has `scrollWidth <= clientWidth`

#### Scenario: Click activity [e2e]
- **WHEN** the user records, clicks `+` on Main Counter and stops
- **THEN** an activity "click → increment()" is listed and the waterfall has a row "counter: 3 updates" (value text, its doubled title and counter-badge's count)

### Requirement: Slow interaction detail
Selecting an interaction row SHALL show in "Selected row": "<type> on <target> in <component>" (" in <component>" only with an owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; "Longest script: <name> in <file> (<ms> ms)" with a script (" in <file>" only when Chrome gives its URL); "Updated: <names>" with an overlapping activity.

#### Scenario: Lines [unit]
- **WHEN** the interaction `click` on `button "Slow click"` owned by `app`, 312 ms (4, 300, 8), script `slowClick` in `http://localhost:4173/src/app.ts` 298 ms, overlapping an activity that updated `app` once and `counter` twice, is selected
- **THEN** the lines read exactly `click on button "Slow click" in app`, `312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms`, `Longest script: slowClick in app.ts (298 ms)` and `Updated: app, counter (2 times)`

#### Scenario: Loaded profile [unit]
- **WHEN** the profile was loaded from a file
- **THEN** "Select in Components" and "Open in Sources" are disabled with the title "Not available for a loaded profile" and "Show activity" works

### Requirement: Bindings in the update detail
The detail of a selected update row SHALL list the component's bindings under its summary line, one line each as "<expression> → <target> · <count> times · <ms> ms" ("1 time" for one) (without " → <target>" when the target is unknown), and an "and N more" line when some were left out.

#### Scenario: Binding lines [unit]
- **WHEN** an update row with the bindings `user.name` (textContent, 120 updates, 4.2 ms) and 2 left out is selected
- **THEN** the detail shows a line with `user.name`, textContent, "120 times" and 4.2 ms, and a last line "and 2 more"

#### Scenario: Counter bindings [e2e]
- **WHEN** on the v2 fixture the user records one counter click and selects the counter's update row
- **THEN** the detail lists the binding `value → text` with "1 time"

#### Scenario: Aurelia 1 counter bindings [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the detail lists the counter's binding `value → text` with its expression
