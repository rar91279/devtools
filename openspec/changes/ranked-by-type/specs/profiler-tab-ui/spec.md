## ADDED Requirements

### Requirement: Group by component
While Ranked is shown, a checkbox "Group by component" (title "Add up all instances of each component", remembered between sessions) SHALL list one row per component name with the header "Component", "Count", "Own time", "Waiting", "Requests": own time, update time and requests summed, waiting as the union of the instances' waiting intervals, sorted by own plus update time.

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and Group by component is checked
- **THEN** one `user-card` option is named "user-card, 2 instances, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Waiting is a union [unit]
- **WHEN** the two instances waited from 0 to 10 ms and from 5 to 15 ms
- **THEN** the grouped waiting is 15 ms

#### Scenario: Remembered [unit]
- **WHEN** the user checks Group by component and the Profiler is created again
- **THEN** the box is checked

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and profile needs them) the user runs Reload and profile on the v2 fixture, selects the startup activity and checks Group by component in Ranked
- **THEN** the `user-card` row has a Count of at least 2, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Grouped row details
Selecting a grouped row SHALL show "<n> instances of <name> in this activity." (singular "1 instance of <name> in this activity.") and a button "Show instances" (title "List each instance of <name>") that unchecks Group by component and puts the name in Filter components.

#### Scenario: Show instances [unit]
- **WHEN** the grouped `user-card` row is selected and the user presses "Show instances"
- **THEN** Group by component is unchecked, the filter is "user-card" and only `user-card` instances are listed

### Requirement: Filter components
While Ranked is shown, a field "Filter components" SHALL narrow the list to names containing its text (case-insensitive) in both modes; Ctrl/Cmd+F SHALL focus it and Escape clear it. With no match the list SHALL say "No component matches "<text>"."

#### Scenario: Filter [unit]
- **WHEN** the activity has `app`, `user-list` and `user-card` and the user types `USER`
- **THEN** `user-list` and `user-card` are listed

#### Scenario: No match [unit]
- **WHEN** the user types `zzz`
- **THEN** the list says "No component matches "zzz"."
