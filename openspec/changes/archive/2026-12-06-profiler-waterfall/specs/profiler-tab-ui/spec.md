## ADDED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have the Record toggle (`aria-pressed`, visible "Record" or "Stop", `aria-keyshortcuts="Control+E"`) and "Clear" (title "Clear the profile", disabled without a profile or while recording). "Waterfall" and "Ranked" (`aria-pressed`) SHALL show only with a profile. While recording, a polite live region SHALL read "Recording… <s> s, <n> activities", at most once per second.

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** Clear is disabled and there is no "Waterfall" or "Ranked" button

### Requirement: Profiler states
The tab SHALL say "Press Record, use the app, then press Stop to see where the time went." before recording, "Nothing was recorded. Use the app while recording." after an empty recording, and "Recording stopped at the limit of 500 activities." or "Recording stopped at the limit of 20,000 spans." after an automatic stop. A hook error SHALL show its text with a Retry button.

#### Scenario: Empty recording [unit]
- **WHEN** a recording stops with no activities and no other requests
- **THEN** the tab shows "Nothing was recorded. Use the app while recording."

### Requirement: Activities list
After a recording the tab SHALL show a `role=listbox` "Activities" with one option per activity in time order, named "<trigger text>, <ms> ms" (plus ", cut at 30 s" when cut), and a last option "Other requests (<n>)" when there are other requests. After Stop the longest activity SHALL be selected. Up, Down, Home and End SHALL move the selection.

#### Scenario: Longest selected [unit]
- **WHEN** a profile with activities of 9, 412 and 30 ms is shown
- **THEN** "Navigation to /users/1, 412 ms" is selected

### Requirement: Waterfall tree
The Waterfall view SHALL show the selected activity as a `role=tree` "Waterfall": one `treeitem` per span in start order, nested by parent (`aria-level`, `aria-expanded`), with a name column and a bar on a shared time axis with a ruler. Own time SHALL be solid in the type colour and waiting SHALL use the hatch pattern. Each item SHALL be named "<row name>, <ms> ms" plus ", waiting <ms> ms" when it waited.

#### Scenario: Waiting hook [unit]
- **WHEN** `loading()` took 212 ms of which it waited 208 ms
- **THEN** its item is named "loading(), 212 ms, waiting 208 ms" and its bar has a hatched part

### Requirement: Waterfall keyboard
The waterfall SHALL have one tab stop. Up and Down SHALL move between visible rows, Right SHALL expand a collapsed row or move to its first child, Left SHALL collapse an expanded row or move to its parent, Home and End SHALL go to the first and last row, and Enter or a click SHALL select a row.

#### Scenario: Expand [unit]
- **WHEN** focus is on a collapsed activation row and the user presses Right
- **THEN** the row has `aria-expanded="true"` and its children are shown

### Requirement: Row types legend
Under the waterfall a `toolbar` "Row types" SHALL hold `aria-pressed` buttons with a colour swatch and the words Navigation, Components, Hooks, Router hooks, Requests, Templates and Updates, on by default with "✓" before the word. Turning one off SHALL hide those rows and show their children under the nearest shown ancestor. A non-interactive key "Waiting" SHALL show the hatch.

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

### Requirement: Waterfall zoom
"Zoom in", "Zoom out" and "Fit" buttons, and the keys `+`, `-` and `0` while focus is in the waterfall, SHALL zoom by 2 around the selected row, at most 64 times, and back to the whole activity. The selected row SHALL stay in view. Only the waterfall region SHALL scroll horizontally.

#### Scenario: Fit [unit]
- **WHEN** the user presses Zoom in twice and then Fit
- **THEN** the axis shows the whole activity and the selected row is in view

### Requirement: Waterfall row cap
The waterfall SHALL draw at most 1,000 rows, followed by a button "Show 500 more" that draws the next 500.

#### Scenario: Large activity [unit]
- **WHEN** an activity has 1,500 spans
- **THEN** 1,000 rows and "Show 500 more" are shown, and 1,500 rows after pressing it

### Requirement: Hook and activation detail
Selecting a hook or router hook row SHALL show "<name> · <hook>() · <ms> ms · own <ms> ms · waiting <ms> ms · started <n> request(s)"; an activation row "<name> · activate · <ms> ms · own <ms> ms · Aurelia <ms> ms · waiting <ms> ms · parent <parent>". Parts that are 0 or missing SHALL be left out. Both SHALL offer "Select in Components", "Open in Sources" and "Open in editor".

#### Scenario: Hook line [unit]
- **WHEN** the `loading()` row of `user-detail` (212 ms, own 4.1 ms, waiting 208 ms, one request) is selected
- **THEN** the detail reads "user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms · started 1 request"

### Requirement: Request detail
Selecting a request row SHALL show "<METHOD> <path> · <status or failed> · <ms> ms" followed by "· started in <name> <hook>()", "· probably started by <name> <hook>() (it was waiting at the time)" or "· not started by a component hook", and "· time until the response headers arrived" when no timing entry was joined. A second line SHALL show the full URL.

#### Scenario: Probably [unit]
- **WHEN** a request row with `by.how: 'probably'` naming `user-detail` `loading` is selected
- **THEN** the first line ends with "· probably started by user-detail loading() (it was waiting at the time)"

### Requirement: Request timing line and Copy URL
Under the full URL the request detail SHALL show "connect <ms> ms · waiting for server <ms> ms · download <ms> ms", or "The server hides timing details (no Timing-Allow-Origin header)." for hidden timing. A "Copy URL" button SHALL copy the full URL and announce "URL copied".

#### Scenario: Hidden timing [unit]
- **WHEN** a request row with `timing: 'hidden'` is selected
- **THEN** the detail shows "The server hides timing details (no Timing-Allow-Origin header)."

### Requirement: Other row details
Selecting a navigation row SHALL show "Navigation to <path> · <ms> ms · ended" (or "cancelled", "failed: <error>"); a compile row "<name> template compiled · <ms> ms · first use only"; a render row "<name> rendered · <ms> ms"; an update row "<name> · <k> binding updates · <ms> ms" with "Select in Components".

#### Scenario: Compile [unit]
- **WHEN** a compile row of `user-detail` taking 3.2 ms is selected
- **THEN** the detail reads "user-detail template compiled · 3.2 ms · first use only"

### Requirement: Ranked components
The Ranked view SHALL list the selected activity's components sorted by own time plus update time as a `role=listbox` "Ranked components" under the header row "Component", "Own time", "Waiting", "Requests", each option named "<name>, own <ms> ms, waiting <ms> ms, <n> requests" with zero parts left out of the name and shown as "–" in cells.

#### Scenario: Order [unit]
- **WHEN** `app` has 1 ms own time and `user-card` 4 ms own time and 2 ms updates
- **THEN** `user-card` is first

### Requirement: Profiler narrow layout
Below 480px tab width the Activities list SHALL stack above the waterfall, the name column SHALL cut with an ellipsis and keep the full name as its title, and the legend SHALL wrap. The tab SHALL have no horizontal scroll.

#### Scenario: 360 px [e2e]
- **WHEN** the panel is 360px wide with a profile shown
- **THEN** the Activities list is above the waterfall and `scrollWidth <= clientWidth` on the tab

#### Scenario: Click activity [e2e]
- **WHEN** the user records, clicks `+` on Main Counter and stops
- **THEN** an activity "click → increment()" is listed and the waterfall has a row "counter updates (1)"

## REMOVED Requirements

### Requirement: Profiler toolbar with words
**Reason**: Replaced by "Profiler toolbar" (Waterfall instead of Flame graph, activities in the status).
**Migration**: None.

### Requirement: Profiler states and copy
**Reason**: Replaced by "Profiler states" (activities wording).
**Migration**: None.

### Requirement: Frame strip
**Reason**: Frames are replaced by activities ("Activities list").
**Migration**: None.

### Requirement: Flame graph
**Reason**: The user chose the Waterfall instead of the Flame graph.
**Migration**: None.

### Requirement: Update bars
**Reason**: Update rows are part of the Waterfall.
**Migration**: None.

### Requirement: Ranked chart
**Reason**: Replaced by "Ranked components" (own time, waiting, requests).
**Migration**: None.

### Requirement: Detail line and navigation
**Reason**: Replaced by the per-kind detail requirements.
**Migration**: None.

### Requirement: Awaited time apart from work
**Reason**: Waiting is drawn on every row ("Waterfall tree") and named in every detail line.
**Migration**: None.

### Requirement: Open the profiled component's code
**Reason**: Replaced by the buttons in "Hook and activation detail"; hook rows open the hook function.
**Migration**: None.
