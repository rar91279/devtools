# profiler-tab-ui Specification

## Purpose

The Profiler tab of the Aurelia panel records activities (what the app did after a click, a navigation or an update) and shows the selected one as a waterfall of typed rows (navigation, components, hooks, router hooks, requests, templates, updates) or as a ranked list of components, with the selected row's details and actions under the waterfall and ways to jump to the component, its code or a request URL.

## Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have the Record toggle (`aria-pressed`, visible "Record" or "Stop", `aria-keyshortcuts="Control+E"`), "Reload and profile" and "Clear" (title "Clear the profile", disabled without a profile or while recording). "Waterfall" and "Ranked" (`aria-pressed`) SHALL show only with a profile. While recording, a polite live region SHALL read "Recording… <s> s, <n> activities", at most once per second.

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and profile, Clear; Clear is disabled and there is no "Waterfall" or "Ranked" button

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

### Requirement: Legend and zoom above the waterfall
Above the waterfall and below the toolbar, one bar SHALL hold the `toolbar` "Row types" (`aria-pressed` buttons with a colour swatch and the words Navigation, Components, Hooks, Router hooks, Requests, Templates and Updates, on by default with "✓" before the word, and a non-interactive "Waiting" key) and the buttons "Zoom in", "Zoom out" and "Fit". Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar and "Zoom in" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

### Requirement: Waterfall zoom with buttons, keys and wheel
"Zoom in", "Zoom out" and "Fit", and the keys `+`, `-` and `0` in the waterfall, SHALL zoom by 2 around the selected row, at most 64 times, and back to the whole activity. A `wheel` event with Ctrl (Cmd on macOS) SHALL zoom by `1.25 ** (-deltaY / 100)` around the time under the pointer and prevent scrolling; a wheel event without the modifier SHALL scroll and not zoom. The titles SHALL be "Zoom in (+, or Ctrl+wheel)", "Zoom out (-, or Ctrl+wheel)" and "Show the whole activity (0)".

#### Scenario: Ctrl+wheel [unit]
- **WHEN** a `wheel` event with `ctrlKey` and `deltaY` -100 happens over the 300 ms mark
- **THEN** the zoom is 1.25 times larger, the 300 ms mark stays under the pointer within 1 px and `preventDefault` was called

#### Scenario: Plain wheel [unit]
- **WHEN** a `wheel` event without modifier happens
- **THEN** the zoom is unchanged and `preventDefault` was not called

#### Scenario: Fit [unit]
- **WHEN** the user presses Zoom in twice and then Fit
- **THEN** the axis shows the whole activity and the selected row is in view

### Requirement: Selected row details under the waterfall
Directly under the waterfall a region "Selected row" SHALL show the selected row's detail lines and its actions in the order "Select in Components", "Open in Sources", "Open in editor", "Show in Timeline", "Copy URL" (each only where it applies). It SHALL stay visible without scrolling the tab, and without a selection read "Select a row to see its details."

#### Scenario: Visible at once [e2e]
- **WHEN** the user records a click on `+`, stops, and the panel is 800 × 600 px
- **THEN** the region "Selected row" is inside the viewport and has "Select in Components"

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
Below 480px tab width the Activities list SHALL stack above the waterfall, the name column SHALL cut with an ellipsis and keep the full name as its title, the legend SHALL wrap, and the lines of the "Selected row" region SHALL wrap instead of being cut. The tab SHALL have no horizontal scroll.

#### Scenario: 360 px [e2e]
- **WHEN** the panel is 360px wide with a profile shown
- **THEN** the Activities list is above the waterfall and `scrollWidth <= clientWidth` on the tab

#### Scenario: Selected row wraps [e2e]
- **WHEN** the panel is 360px wide and a request row is selected
- **THEN** no element in the "Selected row" region has `text-overflow: ellipsis` and the region has `scrollWidth <= clientWidth`

#### Scenario: Click activity [e2e]
- **WHEN** the user records, clicks `+` on Main Counter and stops
- **THEN** an activity "click → increment()" is listed and the waterfall has a row "counter updates (3)" (value text, its doubled title and counter-badge's count)

### Requirement: Aurelia 1 Profiler notice
The panel leaves the Profiler tab out on Aurelia 1 (see `devtools-panel` "Tabs the page can use"). When the tab is shown anyway (the hook answers `unsupported`, or the version is learned while it is open) the Profiler SHALL show heading "The Profiler needs Aurelia 2", text "This page runs Aurelia 1. The Timeline shows its navigations, messages and errors." and a button "Show in Timeline" that switches to the Timeline tab, without the Record button.

#### Scenario: v1 notice [unit]
- **WHEN** the Profiler tab renders for a shell reporting Aurelia 1
- **THEN** the heading and the "Show in Timeline" button are shown and there is no Record button

### Requirement: Profiler toolbar words at every width
The Profiler toolbar SHALL show "Record" or "Stop" and "Clear" as visible words at every width and wrap below 480px instead of hiding them.

#### Scenario: Narrow [unit]
- **WHEN** the Profiler renders in a 360px container
- **THEN** Record and Clear show their words and neither has an icon-only class

### Requirement: Show in Timeline from the Profiler
A selected activity and a selected navigation row SHALL offer a text button "Show in Timeline" (`aria-label` "Show <name> in Timeline") that switches to the Timeline at `timeOrigin + start`, selecting the row at that time or the nearest one after it.

#### Scenario: Navigation row [unit]
- **WHEN** the user selects the row "Navigation to /users/1" and presses "Show in Timeline"
- **THEN** the panel shows the Timeline at that navigation's start time

### Requirement: Reload and profile
The Profiler toolbar SHALL have a button "Reload and profile" (title "Reload the page and record from the start") after Record. It SHALL reload the page with the record-on-start flag `{ profile: true }`, and the tab SHALL show the recording state until the user presses Stop.

#### Scenario: Button [unit]
- **WHEN** the user presses "Reload and profile"
- **THEN** the host receives `reloadAndRecord` with `profile: true` and Record reads "Stop" once the page reports recording
