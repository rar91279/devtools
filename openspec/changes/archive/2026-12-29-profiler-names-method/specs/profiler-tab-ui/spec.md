## ADDED Requirements

### Requirement: One instance leads to Components
A Ranked row by component with one instance that is on the page SHALL offer "Select in Components" (Alt+C) in the place of "Show instances". A row with several instances SHALL keep "Show instances". When the one instance is gone, neither button SHALL show; in a loaded profile "Select in Components" SHALL be disabled with the title "Not available for a loaded profile".

#### Scenario: One instance [unit]
- **WHEN** `app` with one instance is selected in Ranked
- **THEN** the detail has "Select in Components" and no "Show instances"

#### Scenario: Gone [unit]
- **WHEN** the one instance of the selected row is no longer on the page
- **THEN** the detail has neither button

## MODIFIED Requirements

### Requirement: What Ranked leaves out
When a handler or long frame of the activities that Ranked shows lasted longer than its largest row, also without the component work inside it, one line above the table SHALL read "Not ranked: <name> <ms>" with the longest one, its name a link that opens its activity in the Waterfall. Otherwise there SHALL be no line.

#### Scenario: Slow handler [unit]
- **WHEN** a click ran `slowClick()` for 300 ms and the first ranked component took 0.4 ms
- **THEN** the line reads "Not ranked: click → slowClick() 300 ms" and its link selects that activity

#### Scenario: Fast handler [unit]
- **WHEN** the first ranked component took longer than every handler
- **THEN** there is no such line

#### Scenario: Components did the work [unit]
- **WHEN** ten components of 29 ms each fill a handler of 300 ms
- **THEN** there is no such line

#### Scenario: Another activity [unit]
- **WHEN** Ranked shows only the activity before the slow click
- **THEN** there is no such line

### Requirement: Group by component
While Ranked is shown, two toolbar buttons "By component" (title "Add up all instances of each component") and "By instance" (title "List each instance on its own") SHALL choose the rows, one of them pressed (`aria-pressed`), remembered between sessions, "By component" at first. "By component" SHALL list one row per component name with the column "Instances".

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and "By component" is pressed
- **THEN** one `user-card` option is named "user-card, 2 instances, time 8.0 ms, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Remembered [unit]
- **WHEN** the user presses "By instance" and the Profiler is created again
- **THEN** "By instance" reads `aria-pressed="true"`

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and record needs them) the user runs Reload and record on the v2 fixture, selects the startup activity and presses "By component" in Ranked
- **THEN** the `user-card` row shows at least 2 Instances, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Grouped row details
Selecting a grouped row SHALL show "<n> instances of <name> in this activity." (singular "1 instance of <name> in this activity."; "in this recording" for "All activities") and for several instances a button "Show instances" (title "List each instance of <name>") that switches to "By instance" and puts the name in Filter components.

#### Scenario: Show instances [unit]
- **WHEN** the grouped `user-card` row is selected and the user presses "Show instances"
- **THEN** "By instance" reads `aria-pressed="true"`, the filter is "user-card" and only `user-card` instances are listed

### Requirement: Component behind a long frame
When one component took at least half of a long frame, its detail SHALL read "Most time in: <component>, <time> in <n> instances", and when one step took half of that ", <time> of it in <method>()". The name SHALL open its row in Ranked. "By instance" a single instance SHALL have no count; several together SHALL be a component, whose link turns "By component" on. Joined updates SHALL count only when the frame held every event of the activity. Otherwise the line SHALL be absent.

#### Scenario: One component [unit]
- **WHEN** 30 `price-tag` take 149 ms of a long frame of 160 ms
- **THEN** the line reads "Most time in: price-tag, 149 ms in 30 instances" and the name selects its row in Ranked

#### Scenario: Shared time [unit]
- **WHEN** no component took half of the frame
- **THEN** there is no such line

#### Scenario: Joined updates of a longer activity [unit]
- **WHEN** a component updated several times in an activity that goes on after the frame
- **THEN** these updates do not make the line

#### Scenario: Slow method in a longer activity [unit]
- **WHEN** `binding()` takes 100 ms of a frame of 120 ms, sets state, and its component goes on updating after the frame
- **THEN** the line names the component with the whole time of `binding()`, however long the updates took

#### Scenario: Request after a slow click [unit]
- **WHEN** 200 joined updates of `big-list` ran in the frame of a click and a request of it ends after the frame
- **THEN** the frame still names `big-list` as "Most time in"

#### Scenario: Slow method [unit]
- **WHEN** 30 `price-tag` take 177 ms of a frame of 200 ms, 176 ms of it in `binding()`
- **THEN** the line reads "Most time in: price-tag, 177 ms in 30 instances, 176 ms of it in binding()"

### Requirement: Sortable Ranked columns
Every column header of Ranked SHALL sort by its column, a second press the other way round, and SHALL say the order in the header button's name ("Time, sorted descending"). The list SHALL open sorted by Time, descending, and return to it when the sorted column is gone. Time SHALL be own plus update time, with the title "Hooks and updates of this component. Without child components and event handlers." and a bar for its part of the largest row; none in forced colors.

#### Scenario: Order is visible [unit]
- **WHEN** Ranked opens
- **THEN** the Time column falls from top to bottom

#### Scenario: Sort by updates [unit]
- **WHEN** the user presses "Updates" twice
- **THEN** the rows are ordered by updates, first descending, then ascending, and the header says so

### Requirement: Ranked components
The Ranked view SHALL list the selected activity's components sorted by own time plus update time as a `role=listbox` "Ranked components" under the header row "Component", "Instances" (by component only), "Updates", "Time", "Own time", "Waiting", "Requests", with "Start" and "Average" off at first in the column menu, each option named "<name>, time <ms> ms, own <ms> ms, <n> updates, waiting <ms> ms, <n> requests" with zero parts left out of the name and shown as "–" in cells.

#### Scenario: Order [unit]
- **WHEN** `app` has 1 ms own time and `user-card` 4 ms own time and 2 ms updates
- **THEN** `user-card` is first

### Requirement: Ranked in a narrow list
Below 620 px of list width, with Updates, Time, Own time and Waiting all shown, Instances and Requests SHALL leave the Ranked list; below 460 px every column but Component and Time SHALL. The option's name and the detail SHALL keep them.

#### Scenario: Narrow [e2e]
- **WHEN** the pane is 280 px wide
- **THEN** only Component and Time show

### Requirement: Ranked counts each component once
Ranked SHALL leave the time of component rows that ran inside an update out of the time of that update, nested rows only once. The own times of all components SHALL NOT add up to more than the activity. When several updates were joined in one row and time was left out, the title of its Time SHALL say "Approximate: several updates were joined.". Agents SHALL get the same numbers. Aurelia 1 and Aurelia 2.

#### Scenario: Parent around slow children [unit]
- **WHEN** an update of `app` lasts 157 ms and 30 `price-tag` rows inside it take 149 ms
- **THEN** `price-tag` is first with 149 ms and `app` has 8 ms

#### Scenario: Nested children [unit]
- **WHEN** a child row of 100 ms holds a grandchild row of 60 ms inside an update of 120 ms
- **THEN** 20 ms stay with the update

#### Scenario: Joined updates [unit]
- **WHEN** a component wrote three times in one activity around child rows
- **THEN** its Time has the title about joined updates and is not negative

#### Scenario: Slow child in Chrome [e2e]
- **WHEN** a parent update with a slow child is recorded on the v2 and the v1 fixture
- **THEN** the child is the first row of Ranked

### Requirement: Filter components
While a profile is shown, a search row "Filter components" above the rows SHALL follow `devtools-panel` "One filter field" and narrow Ranked to names containing its text (case-insensitive) and Waterfall to matching rows and their ancestors. Both SHALL read a duration as the Timeline filter does ("Duration threshold in the filter"); the field's title SHALL be "Name, or >1 for rows longer than 1 ms". With no match the view SHALL say "No components match "<text>"."

#### Scenario: Filter [unit]
- **WHEN** the activity has `app`, `user-list` and `user-card`, Ranked is shown and the user types `USER`
- **THEN** `user-list` and `user-card` are listed

#### Scenario: Filter Waterfall [unit]
- **WHEN** the same filter is applied in Waterfall
- **THEN** the `user-card` rows and their ancestors are shown and no `counter` row is

#### Scenario: No match [unit]
- **WHEN** the user types `zzz`
- **THEN** the view says "No components match "zzz"."

#### Scenario: Duration [unit]
- **WHEN** the user types `>1`
- **THEN** the Waterfall shows the rows of at least 1 ms and their ancestors, Ranked the components with at least 1 ms Time
