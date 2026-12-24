## ADDED Requirements

### Requirement: Whole recording in Ranked
The activity list SHALL start with "All activities". Selecting it SHALL show Ranked over every activity of the profile, each component's numbers added up and each instance counted once. The Waterfall SHALL NOT be offered for it. A profile that was cut SHALL say so beside the shares.

#### Scenario: Two activities [unit]
- **WHEN** `counter` has a total of 3 ms in one activity and 4 ms in another
- **THEN** "All activities" shows `counter` with 7.0 ms and 1 instance

### Requirement: Sortable Ranked columns
Every column header of Ranked SHALL sort by its column, a second press the other way round, and SHALL tell assistive technology the order. The list SHALL open sorted by Total, descending. Total SHALL be own time plus update time, without child components, with a bar that shows its part of the largest row.

#### Scenario: Order is visible [unit]
- **WHEN** Ranked opens
- **THEN** the Total column falls from top to bottom

#### Scenario: Sort by updates [unit]
- **WHEN** the user presses "Updates" twice
- **THEN** the rows are ordered by updates, first descending, then ascending, and the header says so

### Requirement: Key numbers of a ranked component
The detail of a Ranked row SHALL show own time, updates, average time of an update, waiting and requests as far as they are not zero, and the share of the component time of the activity or recording.

#### Scenario: Share [unit]
- **WHEN** `user-card` has 3 of 25 ms component time in the recording
- **THEN** its detail reads "12 % of all component time in this recording"

## MODIFIED Requirements

### Requirement: Ranked components
The Ranked view SHALL list the selected activity's components sorted by own time plus update time as a `role=listbox` "Ranked components" under the header row "Component", "Instances" (by component only), "Updates", "Total", "Own time", "Waiting", "Requests", with "Start" and "Average" in the column menu, each option named "<name>, total <ms> ms, own <ms> ms, <n> updates, waiting <ms> ms, <n> requests" with zero parts left out of the name and shown as "–" in cells.

#### Scenario: Order [unit]
- **WHEN** `app` has 1 ms own time and `user-card` 4 ms own time and 2 ms updates
- **THEN** `user-card` is first

#### Scenario: Narrow [e2e]
- **WHEN** the pane is 280 px wide
- **THEN** only Component and Total show

### Requirement: Group by component
While Ranked is shown, two toolbar buttons "By component" (title "Add up all instances of each component") and "By instance" SHALL choose the rows, one of them pressed (`aria-pressed`), remembered between sessions, "By component" at first. "By component" SHALL list one row per component name with the column "Instances": own time, update time and requests summed, waiting as the union of the instances' waiting intervals, sorted by own plus update time. There SHALL be no checkbox for it.

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and "By component" is pressed
- **THEN** one `user-card` option is named "user-card, 2 instances, total 8.0 ms, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Waiting is a union [unit]
- **WHEN** the two instances waited from 0 to 10 ms and from 5 to 15 ms
- **THEN** the grouped waiting is 15 ms

#### Scenario: Remembered [unit]
- **WHEN** the user presses "By instance" and the Profiler is created again
- **THEN** "By instance" reads `aria-pressed="true"`

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and profile needs them) the user runs Reload and profile on the v2 fixture, selects the startup activity and presses "By component" in Ranked
- **THEN** the `user-card` row shows at least 2 Instances, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Grouped row details
Selecting a grouped row SHALL show "<n> instances of <name> in this activity." (singular "1 instance of <name> in this activity.") and a button "Show instances" (title "List each instance of <name>") that switches to "By instance" and puts the name in Filter components.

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
