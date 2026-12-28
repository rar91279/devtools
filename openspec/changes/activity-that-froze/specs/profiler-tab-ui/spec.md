## ADDED Requirements

### Requirement: Stop selects what blocked the page
After Stop the Profiler SHALL select the activity with the longest working time, long frames included; waiting SHALL decide only between equal ones. In it the longest row SHALL be selected and in view. An activity SHALL end where its last row ends, in the list, the Waterfall, Compare, a loaded file and the answer to an agent. The detail and the title of a row that still waited at Stop SHALL end with "still waiting at Stop"; those of a call that a limit cut while it ran SHALL not.

#### Scenario: Click before timer [unit]
- **WHEN** a timer activity works 2 ms and waits 987 ms, and a click works 301 ms
- **THEN** the click is selected with its longest row

#### Scenario: One time for one activity [unit]
- **WHEN** the last row of an activity ends 1,601 ms after its start
- **THEN** list and rows both show 1,601 ms

#### Scenario: Unfinished row [unit]
- **WHEN** a promise of `slow-panel` is pending at Stop
- **THEN** the detail and the title of its row end with "still waiting at Stop"

#### Scenario: Unfinished navigation [unit]
- **WHEN** a navigation has not ended at Stop
- **THEN** its detail says "still waiting at Stop" and not "ended"

#### Scenario: Stop in Chrome [e2e]
- **WHEN** a waiting activity and a blocking click are recorded on both fixtures
- **THEN** the click is selected after Stop

## MODIFIED Requirements

### Requirement: Activities list
After a recording the tab SHALL show a `role=listbox` "Activities" with one option per activity in time order, named "<trigger text>, <ms> ms" (plus ", cut at 30 s" when cut, and ", longest frame <ms> ms" when a long frame outlasts the activity), and a last option "Other requests (<n>)" when there are other requests. After Stop "Stop selects what blocked the page" says which one is selected. Up, Down, Home and End SHALL move the selection.

#### Scenario: Longest selected [unit]
- **WHEN** a profile with activities of 9, 412 and 30 ms is shown
- **THEN** "Navigation to /users/1, 412 ms" is selected

#### Scenario: Short activity with a long frame [unit]
- **WHEN** one activity lasts 40 ms and another 0.5 ms with a 302 ms frame
- **THEN** the second is selected after Stop

#### Scenario: Two activities in one frame [unit]
- **WHEN** one long frame overlaps two activities and is longer than both
- **THEN** the one whose rows worked longer is selected after Stop

### Requirement: Slow interaction actions
The selected interaction SHALL offer "Show activity" (selects the activity that ran when its first handler did, of several the one that began last, else the first one after it that overlaps; one that only waited on after its last event did not run), "Select in Components" (with an owner), "Open in Sources" and "Open in editor" (with a script URL; both open the script's line).

#### Scenario: Show activity [unit]
- **WHEN** the user presses "Show activity"
- **THEN** the activity overlapping the interaction is the selected Activities option

#### Scenario: Older activity still waiting [unit]
- **WHEN** a click opened its own activity while a row of an older one still waited
- **THEN** "Show activity" selects the one the click opened

#### Scenario: Older activity waiting for a request [unit]
- **WHEN** an older activity had its last event at 100 ms and its request is open until 9,000 ms, and an interaction at 1,000 ms opens an activity at 1,010 ms
- **THEN** "Show activity" selects the one that began at 1,010 ms

#### Scenario: Request after a slow click [unit]
- **WHEN** 200 joined updates of `big-list` ran in the frame of a click and a request of it ends after the frame
- **THEN** the frame still names `big-list` as "Most time in"

### Requirement: Long frame row
Each long frame of the shown activity SHALL be a row of the Waterfall, before the spans, longest first, named "Long frame · <handler>" when an Aurelia handler is certain ("One longest script format") and "Long frame" otherwise, with its duration. The time axis SHALL hold it. It SHALL have no row type button, the filter SHALL find it by its name, and Ranked SHALL not list it. After Stop it SHALL be selected when no row worked as long.

#### Scenario: Slow click [e2e]
- **WHEN** the user records one click on Slow click and presses Stop, on either fixture
- **THEN** the first row reads "Long frame · click → slowClick()", is selected, has the widest bar, and the details name the script with its time

#### Scenario: No sure name [unit]
- **WHEN** the frame's handler is not certain
- **THEN** the row reads "Long frame" and the details name what is known

#### Scenario: No long frame [unit]
- **WHEN** the activity has none
- **THEN** the Waterfall has no such row and the selection after Stop is as before

### Requirement: One time per activity
A row of the activity list SHALL show one time, and the time SHALL have the title "<time> from the first event to the end of the last row. The rows on the right show each part." followed by the longest frame when there is one. While Slow interactions is shown, the Waterfall and Ranked buttons SHALL NOT be rendered.

#### Scenario: Navigation with a long frame [unit]
- **WHEN** an activity took 2.8 ms and its longest frame 303 ms
- **THEN** the row shows "2.8 ms" only, and the title of the time ends with "303 ms frame."

#### Scenario: Slow interactions [unit]
- **WHEN** the user opens Slow interactions
- **THEN** no view button is shown, and both are back with an activity
