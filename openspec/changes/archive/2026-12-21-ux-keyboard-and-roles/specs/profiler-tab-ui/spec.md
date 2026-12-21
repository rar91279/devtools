## MODIFIED Requirements

### Requirement: Selected row details under the waterfall
Directly under the waterfall a region named "Selected row" (no visible heading of that text) SHALL show the selected row's name as an `h3`, the rest of its first detail line as a muted line, then the actions "Select in Components", "Show in Timeline", "Copy URL", "Open in Sources" and "Open in editor" (each only where it applies), then the other lines. It SHALL stay visible without scrolling, and without a selection read "Select a row to see its details."

#### Scenario: Visible at once [e2e]
- **WHEN** the user records a click on `+`, stops, and the panel is 800 × 600 px
- **THEN** the region "Selected row" is inside the viewport and has "Select in Components"

#### Scenario: Heading first [unit]
- **WHEN** the `loading()` row of `user-detail` is selected
- **THEN** the region's heading reads "user-detail", the muted line starts with "loading()", the action row follows, and no element reads "Selected row"

### Requirement: Hook and activation detail
Selecting a hook or router hook row SHALL show "<name> · <hook>() · <ms> ms · own <ms> ms · waiting <ms> ms · started <n> request(s)", where started counts only requests no "waits for" line names; an activation row "<name> · activate · <ms> ms · own <ms> ms · Aurelia <ms> ms · waiting <ms> ms · parent <parent>". Parts that are 0 or missing SHALL be left out. Both SHALL offer "Select in Components", "Open in Sources" and "Open in editor".

#### Scenario: Hook line [unit]
- **WHEN** the `loading()` row of `user-detail` (212 ms, own 4.1 ms, waiting 208 ms, one request it waits for) is selected
- **THEN** the detail reads "user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms", then "waits for GET /users/1.json (177 ms)"

### Requirement: Group by component
While Ranked is shown, a toolbar toggle button "Group by component" (`aria-pressed`, title "Add up all instances of each component", remembered between sessions) SHALL list one row per component name with the header "Component", "Count", "Own time", "Waiting", "Requests": own time, update time and requests summed, waiting as the union of the instances' waiting intervals, sorted by own plus update time. There SHALL be no checkbox for it.

#### Scenario: Sums [unit]
- **WHEN** two `user-card` instances have own 3 ms and 5 ms and requests 1 and 2, and Group by component is pressed
- **THEN** one `user-card` option is named "user-card, 2 instances, own 8.0 ms, 3 requests" (milliseconds keep one decimal under 10 ms, as everywhere in the Profiler)

#### Scenario: Waiting is a union [unit]
- **WHEN** the two instances waited from 0 to 10 ms and from 5 to 15 ms
- **THEN** the grouped waiting is 15 ms

#### Scenario: Remembered [unit]
- **WHEN** the user presses Group by component and the Profiler is created again
- **THEN** the toggle reads `aria-pressed="true"`

#### Scenario: In Chrome [e2e]
- **WHEN** in real DevTools (Reload and profile needs them) the user runs Reload and profile on the v2 fixture, selects the startup activity and presses Group by component in Ranked
- **THEN** the `user-card` row has a Count of at least 2, and typing `user` in Filter components leaves only `user-*` rows

### Requirement: Grouped row details
Selecting a grouped row SHALL show "<n> instances of <name> in this activity." (singular "1 instance of <name> in this activity.") and a button "Show instances" (title "List each instance of <name>") that releases Group by component and puts the name in Filter components.

#### Scenario: Show instances [unit]
- **WHEN** the grouped `user-card` row is selected and the user presses "Show instances"
- **THEN** Group by component reads `aria-pressed="false"`, the filter is "user-card" and only `user-card` instances are listed
