## ADDED Requirements

### Requirement: Hook rows name their component
A hook or router-hook row SHALL read "<component> <hook>()" ("user-detail loading()") when its span has a component name, and "<hook>()" otherwise, in the Waterfall, Ranked, the detail and accessible names.

#### Scenario: Named hook [unit]
- **WHEN** a `hook` span has name `user-detail` and label `loading`
- **THEN** its row name is "user-detail loading()"

### Requirement: Longest frame on the activity row
An activity whose longest long frame lasts longer than the activity SHALL show "<ms> ms frame" in the warn colour after its time, and its accessible name and title SHALL end with ", longest frame <ms> ms". Other activities SHALL show no frame text.

#### Scenario: Short activity, long frame [unit]
- **WHEN** an activity lasts 0.5 ms and has a 302 ms long frame
- **THEN** its row shows "302 ms frame" and its accessible name ends with ", longest frame 302 ms"

#### Scenario: No frame text [unit]
- **WHEN** an activity lasts 400 ms and its longest frame is 302 ms
- **THEN** its row shows no frame text

### Requirement: One longest script format
The Long frames list and the slow interaction detail SHALL print "Longest script: <name> (<ms>)". When the script name is an element handler (it ends in `.on<event>`) and the activity was started by an Aurelia event, <name> SHALL be the activity's trigger text. A Long frames line SHALL read "<ms> ms frame · Longest script: …", with the blocking time and the file in its title.

#### Scenario: Aurelia trigger [unit]
- **WHEN** a frame's longest script is `BUTTON.onclick` (300 ms) in an activity started by "click → slowClick()"
- **THEN** the line reads "302 ms frame · Longest script: click → slowClick() (300 ms)"

### Requirement: Zoom out and Fit while zoomed at narrow width
At the narrow layout, Zoom out and Fit SHALL be shown only while the Waterfall is zoomed in; Zoom in SHALL always show.

#### Scenario: Narrow, not zoomed [e2e]
- **WHEN** the Profiler is narrow and the zoom is 1×
- **THEN** Zoom in is visible and Zoom out and Fit are not

### Requirement: Blank Compare component
A Differences row without a component SHALL leave its Component cell blank.

#### Scenario: Navigation row [unit]
- **WHEN** a compared step has no component name
- **THEN** its Component cell is empty

## MODIFIED Requirements

### Requirement: Activities list
After a recording the tab SHALL show a `role=listbox` "Activities" with one option per activity in time order, named "<trigger text>, <ms> ms" (plus ", cut at 30 s" when cut, and ", longest frame <ms> ms" when a long frame outlasts the activity), and a last option "Other requests (<n>)" when there are other requests. After Stop the longest activity SHALL be selected. Up, Down, Home and End SHALL move the selection.

#### Scenario: Longest selected [unit]
- **WHEN** a profile with activities of 9, 412 and 30 ms is shown
- **THEN** "Navigation to /users/1, 412 ms" is selected

### Requirement: Waterfall tree
The Waterfall view SHALL show the selected activity as a `role=tree` "Waterfall": one `treeitem` per span in start order, nested by parent (`aria-level`, `aria-expanded`), with a name column and a bar on a shared time axis with a ruler. Own time SHALL be solid in the type colour and waiting SHALL use the hatch pattern. Each item SHALL be named "<row name>, <ms> ms" plus ", waiting <ms> ms" when it waited.

#### Scenario: Waiting hook [unit]
- **WHEN** the `loading()` hook of `user-detail` took 212 ms of which it waited 208 ms
- **THEN** its item is named "user-detail loading(), 212 ms, waiting 208 ms" and its bar has a hatched part

### Requirement: Slow interaction detail
Selecting an interaction row SHALL show in "Selected row": "<type> on <target> in <component>" (" in <component>" only with an owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; "Longest script: <name> (<ms> ms)" with a script, where <name> is the overlapping activity's trigger text when the script is an element handler (`.on<event>`) and an Aurelia event started that activity; "Updated: <names>" with an overlapping activity.

#### Scenario: Lines [unit]
- **WHEN** the interaction `click` on `button "Slow click"` owned by `app`, 312 ms (4, 300, 8), script `slowClick` in `http://localhost:4173/src/app.ts` 298 ms, overlapping an activity that updated `app` once and `counter` twice, is selected
- **THEN** the lines read exactly `click on button "Slow click" in app`, `312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms`, `Longest script: slowClick (298 ms)` and `Updated: app, counter (2 times)`

#### Scenario: Loaded profile [unit]
- **WHEN** the profile was loaded from a file
- **THEN** "Select in Components" and "Open in Sources" are disabled with the title "Not available for a loaded profile" and "Show activity" works

### Requirement: Long frames in the activity detail
An activity with long frames SHALL show a "Long frames" group in its detail, one line per frame, "<ms> ms frame · Longest script: <name> (<ms> ms)" (the blocking time and the script's file in the line's title), with Open in Sources and Open in editor at the right end, or "<ms> ms frame · no script attribution" when Chrome names no script.

#### Scenario: No script attribution [unit]
- **WHEN** an activity has a frame without a script
- **THEN** its line reads "no script attribution" and has no open actions

#### Scenario: Slow script in real DevTools [e2e]
- **WHEN** the user records a click on Slow script click (`?slowscript`) on either fixture
- **THEN** the activity's Long frames line names the click listener's function, and Open in Sources opens the fixture file
