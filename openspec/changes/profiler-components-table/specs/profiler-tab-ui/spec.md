## ADDED Requirements

### Requirement: Whole recording in Ranked
When a profile has an activity, the activity list SHALL start with "All activities". Selecting it SHALL show Ranked over every activity of the profile, each component's numbers added up and each instance counted once. The Waterfall button SHALL then be `aria-disabled` with the title "Select one activity to see its Waterfall", and the view chosen before SHALL come back with the next activity. Compare SHALL select the longest activity first. A profile that was cut SHALL say so beside the shares.

#### Scenario: Two activities [unit]
- **WHEN** `counter` has a total of 3 ms in one activity and 4 ms in another
- **THEN** "All activities" shows `counter` with 7.0 ms and 1 instance

#### Scenario: On both fixtures [e2e]
- **WHEN** the user records two clicks on a counter and selects "All activities"
- **THEN** `counter` has more updates than in one of the activities

### Requirement: Sortable Ranked columns
Every column header of Ranked SHALL sort by its column, a second press the other way round, and SHALL say the order in the header button's name ("Total, sorted descending"). When the sorted column is hidden or gone, the order SHALL be Total again. The list SHALL open sorted by Total, descending. Total SHALL be own time plus update time, without child components, with a bar that shows its part of the largest row; forced colors show no bar.

#### Scenario: Order is visible [unit]
- **WHEN** Ranked opens
- **THEN** the Total column falls from top to bottom

#### Scenario: Sort by updates [unit]
- **WHEN** the user presses "Updates" twice
- **THEN** the rows are ordered by updates, first descending, then ascending, and the header says so

### Requirement: Key numbers of a ranked component
The detail of a Ranked row SHALL show "Own time", "Updates", "Average update", "Waiting" and "Requests" as far as they are not zero, and the share of its total in the component time of the activity or recording.

#### Scenario: Share [unit]
- **WHEN** `user-card` has 3 of 25 ms component time in the recording
- **THEN** its detail reads "12 % of all component time in this recording"

#### Scenario: Cut profile [unit]
- **WHEN** the recording stopped at 20,000 spans
- **THEN** the share is followed by "The recording was cut at its limit."

### Requirement: Ranked row cap
Ranked SHALL draw at most 500 rows, those first in the chosen order, followed by "and <n> more; filter to see them". The match count SHALL count every match.

#### Scenario: 2,000 instances [unit]
- **WHEN** an activity has 2,000 instances and "By instance" is pressed
- **THEN** 500 rows and "and 1,500 more; filter to see them" are shown

### Requirement: Ranked in a narrow list
Below 620 px of list width, with Updates, Total, Own time and Waiting all shown, Instances and Requests SHALL leave the Ranked list; below 460 px every column but Component and Total SHALL. The option's name and the detail SHALL keep them.

#### Scenario: Narrow [e2e]
- **WHEN** the pane is 280 px wide
- **THEN** only Component and Total show

### Requirement: Sums of a grouped row
A row by component SHALL sum own time, update time and requests, and take waiting as the union of the instances' waiting intervals. There SHALL be no checkbox for it.

#### Scenario: Waiting is a union [unit]
- **WHEN** the two instances waited from 0 to 10 ms and from 5 to 15 ms
- **THEN** the grouped waiting is 15 ms

## MODIFIED Requirements

### Requirement: Ranked components
The Ranked view SHALL list the selected activity's components sorted by own time plus update time as a `role=listbox` "Ranked components" under the header row "Component", "Instances" (by component only), "Updates", "Total", "Own time", "Waiting", "Requests", with "Start" and "Average" off at first in the column menu, each option named "<name>, total <ms> ms, own <ms> ms, <n> updates, waiting <ms> ms, <n> requests" with zero parts left out of the name and shown as "–" in cells.

#### Scenario: Order [unit]
- **WHEN** `app` has 1 ms own time and `user-card` 4 ms own time and 2 ms updates
- **THEN** `user-card` is first

### Requirement: Group by component
While Ranked is shown, two toolbar buttons "By component" (title "Add up all instances of each component") and "By instance" (title "List each instance on its own") SHALL choose the rows, one of them pressed (`aria-pressed`), remembered between sessions, "By component" at first. "By component" SHALL list one row per component name with the column "Instances".

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and "By component" is pressed
- **THEN** one `user-card` option is named "user-card, 2 instances, total 8.0 ms, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Remembered [unit]
- **WHEN** the user presses "By instance" and the Profiler is created again
- **THEN** "By instance" reads `aria-pressed="true"`

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and profile needs them) the user runs Reload and profile on the v2 fixture, selects the startup activity and presses "By component" in Ranked
- **THEN** the `user-card` row shows at least 2 Instances, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Grouped row details
Selecting a grouped row SHALL show "<n> instances of <name> in this activity." (singular "1 instance of <name> in this activity."; "in this recording" for "All activities") and a button "Show instances" (title "List each instance of <name>") that switches to "By instance" and puts the name in Filter components.

#### Scenario: Show instances [unit]
- **WHEN** the grouped `user-card` row is selected and the user presses "Show instances"
- **THEN** "By instance" reads `aria-pressed="true"`, the filter is "user-card" and only `user-card` instances are listed

### Requirement: Show instances lists one component
After "Show instances", Ranked SHALL list only rows whose component name equals the shown name (case-insensitive) while Filter components holds exactly that name; once the text changes, the filter SHALL match substrings again.

#### Scenario: Exact [unit]
- **WHEN** the activity has `user-card` and `user-card-list` instances, "By component" is pressed and the user presses "Show instances" on `user-card`
- **THEN** only the `user-card` instances are listed

#### Scenario: Edited [unit]
- **WHEN** the user then types one more character and deletes it
- **THEN** `user-card` and `user-card-list` instances are listed

### Requirement: One own time per Ranked row
Selecting a Ranked row by instance SHALL show the list's Own time as the key number "Own time", so the list and the Selected row show the same text for the same quantity. When the component has an activation in the selected activity, its activation line SHALL follow, with the activation's own time labelled by that line. "waits for <n> requests" SHALL stand beside the name.

#### Scenario: Own time of all the component's rows [unit]
- **GIVEN** an activity where `about-page` has a 0.2 ms template compile row and a 0.4 ms activation
- **WHEN** its Ranked row (Own time "0.6 ms") is selected
- **THEN** the detail is headed `about-page`, has the key number Own time 0.6 ms and the line `about-page · activate · 0.4 ms · own 0.4 ms · Aurelia 0.4 ms`

#### Scenario: Same number on the fixture [e2e]
- **WHEN** a navigation to About is recorded on the v2 fixture and the `about-page` Ranked row is selected by instance
- **THEN** the key number Own time shows the row's Own time text
