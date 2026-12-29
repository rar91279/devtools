# profiler-tab-ui Specification

## Purpose

The Profiler tab of the Aurelia panel records activities (what the app did after a click, a navigation or an update) and shows the selected one as a waterfall of typed rows (navigation, components, hooks, router hooks, requests, templates, updates) or as a ranked list of components, with the selected row's details and actions under the waterfall and ways to jump to the component, its code or a request URL.

## Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording) and a "More actions" menu with "Save", "Load…" and "Compare…", Save and Compare only with a profile. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and record, Clear and More actions, whose menu holds only Load…; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and record runs

### Requirement: Profiler states
The tab SHALL say "Press Record, use the app, then press Stop to see where the time went." before recording, "Nothing was recorded. Use the app while recording." after an empty recording, and "Recording stopped at the limit of 500 activities." or "Recording stopped at the limit of 20,000 spans." after an automatic stop. A hook error SHALL show its text with a Retry button.

#### Scenario: Empty recording [unit]
- **WHEN** a recording stops with no activities and no other requests
- **THEN** the tab shows "Nothing was recorded. Use the app while recording."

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

### Requirement: Waterfall tree
The Waterfall view SHALL show the selected activity as a `role=tree` "Waterfall": one `treeitem` per span in start order, nested by parent (`aria-level`, `aria-expanded`), with a name column and a bar on a shared time axis with a ruler. Own time SHALL be solid in the type colour and waiting SHALL use the hatch pattern. Each item SHALL be named "<row name>, <ms> ms" plus ", waiting <ms> ms" when it waited.

#### Scenario: Waiting hook [unit]
- **WHEN** the `loading()` hook of `user-detail` took 212 ms of which it waited 208 ms
- **THEN** its item is named "user-detail loading(), 212 ms, waiting 208 ms" and its bar has a hatched part

### Requirement: Waterfall keyboard
The waterfall SHALL have one tab stop. Up and Down SHALL move between visible rows, Right SHALL expand a collapsed row or move to its first child, Left SHALL collapse an expanded row or move to its parent, Home and End SHALL go to the first and last row, PageUp and PageDown by one visible page, `*` SHALL expand every row, and Enter or a click SHALL select a row. Enter SHALL then move the focus to the details, and Esc there back to the row.

#### Scenario: Expand [unit]
- **WHEN** focus is on a collapsed activation row and the user presses Right
- **THEN** the row has `aria-expanded="true"` and its children are shown

#### Scenario: Expand all [unit]
- **WHEN** two rows are collapsed and the user presses `*`
- **THEN** every row is shown

### Requirement: Legend and zoom above the waterfall
Above the waterfall one bar SHALL hold the `toolbar` "Row types" (`layer-chip` buttons with `aria-pressed` and the type word, on by default, no check glyph, only for types the profile has, not rendered below 2 types; plus the non-interactive keys) and the buttons "Zoom out" and "Zoom in", as icons, and "Fit", in this order, with its word and disabled at full view. Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile with component and request rows is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar, "Zoom out", "Zoom in" and "Fit" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

#### Scenario: One type [unit]
- **WHEN** the profile has only component rows
- **THEN** no "Row types" toolbar is rendered and "Zoom in" is

### Requirement: Legend lists the row types present
The "Row types" toolbar SHALL show a type only when the selected activity has at least one span of that type; the "Waiting" key SHALL show only when a span has `waiting`.

#### Scenario: No template or update spans [unit]
- **WHEN** an activity without `compile`, `render` and `update` spans is shown
- **THEN** the toolbar has no "Templates" and no "Updates" button

#### Scenario: Aurelia 1 navigation [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** the longest activity "Navigation to /users/1" is selected and has the rows `user-detail` activate, `activate`, `rendered` and `GET /api/users/1`, and the toolbar shows "Templates"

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
Directly under the waterfall a region named "Selected row" (no visible heading of that text) SHALL show the selected row's name as an `h3`, the rest of its first detail line as a muted line, then the actions "Select in Components", "Show in Timeline", "Copy URL", "Open in Sources" and "Open in editor" (each only where it applies), then the other lines. It SHALL stay visible without scrolling, and without a selection read "Select a row to see its details."

#### Scenario: Visible at once [e2e]
- **WHEN** the user records a click on `+`, stops, and the panel is 800 × 600 px
- **THEN** the region "Selected row" is inside the viewport and has "Select in Components"

#### Scenario: Heading first [unit]
- **WHEN** the `loading()` row of `user-detail` is selected
- **THEN** the region's heading reads "user-detail", the muted line starts with "loading()", the action row follows, and no element reads "Selected row"

### Requirement: Waterfall row cap
The waterfall SHALL draw at most 1,000 rows, followed by a button "Show 500 more" that draws the next 500.

#### Scenario: Large activity [unit]
- **WHEN** an activity has 1,500 spans
- **THEN** 1,000 rows and "Show 500 more" are shown, and 1,500 rows after pressing it

### Requirement: Hook and activation detail
Selecting a hook or router hook row SHALL show "<name> · <hook>() · <ms> ms · own <ms> ms · waiting <ms> ms · started <n> request(s)", where started counts only requests no "waits for" line names; an activation row "<name> · activate · <ms> ms · own <ms> ms · Aurelia <ms> ms · waiting <ms> ms · parent <parent>". Parts that are 0 or missing SHALL be left out. Both SHALL offer "Select in Components", "Open in Sources" and "Open in editor".

#### Scenario: Hook line [unit]
- **WHEN** the `loading()` row of `user-detail` (212 ms, own 4.1 ms, waiting 208 ms, one request it waits for) is selected
- **THEN** the detail reads "user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms", then "waits for GET /users/1.json (177 ms)"

### Requirement: Request detail
Selecting a request row SHALL show "<METHOD> <path> · <status or failed> · <ms> ms" followed by "· started in <name> <hook>()", "· probably started by <name> <hook>() (it was waiting at the time)" or "· not started by a component hook", and "· time until the response headers arrived" when no timing entry was joined. A second line SHALL show the full URL.

#### Scenario: Probably [unit]
- **WHEN** a request row with `by.how: 'probably'` naming `user-detail` `loading` is selected
- **THEN** the first line ends with "· probably started by user-detail loading() (it was waiting at the time)"

### Requirement: Request timing line and Copy URL
Under the full URL the request detail SHALL show "connect <ms> ms · waiting for server <ms> ms · download <ms> ms", or "The server hides timing details (no Timing-Allow-Origin header)." for hidden timing. A "Copy URL" button SHALL copy the full URL and announce "Copied the URL".

#### Scenario: Hidden timing [unit]
- **WHEN** a request row with `timing: 'hidden'` is selected
- **THEN** the detail shows "The server hides timing details (no Timing-Allow-Origin header)."

### Requirement: Other row details
Selecting a navigation row SHALL show "Navigation to <path> · <ms> ms · ended" (or "cancelled", "failed: <error>"); a compile row "<name> template compiled · <ms> ms · first use only"; a render row "<name> rendered · <ms> ms"; an update row "<name> · <k> binding updates · <ms> ms" with "Select in Components".

#### Scenario: Compile [unit]
- **WHEN** a compile row of `user-detail` taking 3.2 ms is selected
- **THEN** the detail reads "user-detail template compiled · 3.2 ms · first use only"

### Requirement: Ranked components
The Ranked view SHALL list the selected activity's components sorted by own time plus update time as a `role=listbox` "Ranked components" under the header row "Component", "Instances" (by component only), "Updates", "Time", "Own time", "Waiting", "Requests", with "Start" and "Average" off at first in the column menu, each option named "<name>, time <ms> ms, own <ms> ms, <n> updates, waiting <ms> ms, <n> requests" with zero parts left out of the name and shown as "–" in cells.

#### Scenario: Order [unit]
- **WHEN** `app` has 1 ms own time and `user-card` 4 ms own time and 2 ms updates
- **THEN** `user-card` is first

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

### Requirement: Show instances lists one component
After "Show instances", Ranked SHALL list only rows whose component name equals the shown name (case-insensitive) while Filter components holds exactly that name; once the text changes, the filter SHALL match substrings again.

#### Scenario: Exact [unit]
- **WHEN** the activity has `user-card` and `user-card-list` instances, "By component" is pressed and the user presses "Show instances" on `user-card`
- **THEN** only the `user-card` instances are listed

#### Scenario: Edited [unit]
- **WHEN** the user then types one more character and deletes it
- **THEN** `user-card` and `user-card-list` instances are listed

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

### Requirement: Profiler narrow list size
While stacked, the Activities list SHALL start 3 rows high (scrolling past that) until the user resizes it. Dragging or the keyboard SHALL make it taller or shorter, the size SHALL be remembered, and the separator's `aria-valuenow` SHALL match the shown size.

#### Scenario: Narrow list grows [e2e]
- **WHEN** the panel is 360px wide and the user presses ArrowDown three times on the Activities separator
- **THEN** the Activities list is 48px taller and `aria-valuenow` matches its height

### Requirement: Profiler toolbar words at every width
The Profiler toolbar SHALL show "Record" or "Stop" and "Clear" as visible words at every width and wrap below 480px instead of hiding them.

#### Scenario: Narrow [unit]
- **WHEN** the Profiler renders in a 360px container
- **THEN** Record and Clear show their words and neither has an icon-only class

### Requirement: Show in Timeline from the Profiler
A selected activity and a selected navigation row SHALL offer a text button "Show in Timeline" (`aria-label` "Show in Timeline: <name>") that switches to the Timeline at `timeOrigin + start`, selecting the row nearest to that time. When the Timeline has no row within a second of it, the button SHALL be hidden. For a loaded profile it SHALL stay, disabled.

#### Scenario: Navigation row [unit]
- **WHEN** the user selects the row "Navigation to /users/1" and presses "Show in Timeline"
- **THEN** the panel shows the Timeline at that navigation's start time

#### Scenario: Nothing in the Timeline [unit]
- **WHEN** the Timeline holds no row within a second of that time
- **THEN** the button is not shown

### Requirement: Reload and profile
The Profiler toolbar SHALL have a button "Reload and record" (title "Reload the page and record from the start") after Record. It SHALL reload the page with the record-on-start flag `{ profile: true }`, and the tab SHALL show the recording state until the user presses Stop.

#### Scenario: Button [unit]
- **WHEN** the user presses "Reload and record"
- **THEN** the host receives `reloadAndRecord` with `profile: true` and Record reads "Stop" once the page reports recording

### Requirement: Save a profile
With a profile shown, "Save" (title "Save this profile as a JSON file. It contains this page's component names and request URLs.") SHALL download `aurelia-profile-<host>-<yyyy-mm-dd-hhmm>.json` holding `{ format: 'aurelia-devtools-profile', version: 1, savedAt, page: { url, aureliaVersion }, profile }` and announce "Saved <file name>". A profile kept for Compare and one measured by "Measure startup" SHALL have the same form, built in one place.

#### Scenario: File name [unit]
- **WHEN** a profile of `http://localhost:4173/users/1` is saved at 2026-12-06 14:12 local time
- **THEN** the file is named `aurelia-profile-localhost-2026-12-06-1412.json`

#### Scenario: Round trip [unit]
- **WHEN** a saved file is loaded again
- **THEN** the shown profile equals the saved one by `JSON.stringify`

### Requirement: Load a profile
"Load…" (title "Load a profile saved with Save") SHALL open a file picker for one JSON file and show the profile in it like a recorded one; it SHALL be disabled while recording.

#### Scenario: Save, clear, load [e2e]
- **WHEN** the user records a click on User 1, stops, saves, clears and loads the saved file
- **THEN** the same activity names are listed

### Requirement: Loaded profile
A loaded profile SHALL show above the Activities list "Loaded from <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a "Close" button whose title says what it shows again, and Select in Components, Open in Sources, Open in editor and Show in Timeline SHALL be disabled with the title "Not available for a loaded profile". No loaded profile SHALL cause a call to the page.

#### Scenario: Loaded line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is loaded
- **THEN** the line reads "Loaded from aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Live actions disabled [unit]
- **WHEN** a row of a loaded profile is selected
- **THEN** "Select in Components" is disabled with the title "Not available for a loaded profile" and "Copy URL" is enabled on a request row

### Requirement: Wrong profile file
Loading SHALL show "This file is not an Aurelia DevTools profile." for a file that is not JSON, has no `format` or holds a profile whose `version` is not 3, "This profile was saved by a newer version of the extension." for `version` above 1, and "This file is larger than 20 MB." for larger files, and SHALL keep the shown profile.

#### Scenario: Newer file [unit]
- **WHEN** a file with `format: 'aurelia-devtools-profile'` and `version: 2` is loaded
- **THEN** the notice reads "This profile was saved by a newer version of the extension." and the earlier profile is still shown

### Requirement: Profile file contents are checked
Loading SHALL refuse with "This file is not an Aurelia DevTools profile." a file whose activities, spans or other requests have the wrong shape: a non-numeric `start`, `end` or `index`, an unknown trigger kind, a non-string trigger text or URL, `spans` or `children` that are not arrays, or spans nested deeper than 64. It SHALL keep the shown profile. Unknown span kinds SHALL be accepted and shown as "Other".

#### Scenario: Broken activity [unit]
- **WHEN** a saved file is edited so that `profile.activities[0].spans` is `"x"`, or `activities[0].start` is `"0"`, or a span has `children: {}`
- **THEN** `parseProfileFile` returns `{ error: 'This file is not an Aurelia DevTools profile.' }` and the Profiler keeps the earlier profile

#### Scenario: Unknown span kind [unit]
- **WHEN** a saved file has a span with `kind: 'future-kind'`
- **THEN** the file loads and the row is shown with the legend type "Other"

### Requirement: Slow interactions list
When a profile has interactions, the Activities list SHALL end with the option "Slow interactions (<n>)". Selecting it SHALL show, in place of the waterfall, a `role=tree` "Slow interactions" with one row per interaction in time order, named "<type> on <target>, <ms> ms", each with one bar in three parts: input delay, processing, presentation. Without interactions the option SHALL not be shown.

#### Scenario: Option [unit]
- **WHEN** a profile with two interactions is shown
- **THEN** the last Activities option is "Slow interactions (2)"

#### Scenario: Slow click in Chrome [e2e]
- **WHEN** the user records, clicks "Slow click" in the fixture and stops
- **THEN** "Slow interactions (1)" is listed and selecting it shows a row whose name starts with `click on button "Slow click", `

### Requirement: Slow interaction detail
Selecting an interaction row SHALL show in "Selected row": "<type> on <target> in <component>" (" in <component>" only with an owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; "Longest script: <name> (<ms> ms)" as "One longest script format" says; "Updated: <names>" with the components updated or activated in the activity from the interaction's start on.

#### Scenario: Lines [unit]
- **WHEN** the interaction `click` on `button "Slow click"` owned by `app`, 312 ms (4, 300, 8), script `slowClick` in `http://localhost:4173/src/app.ts` 298 ms, overlapping an activity that updated `app` once and `counter` twice, is selected
- **THEN** the lines read exactly `click on button "Slow click" in app`, `312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms`, `Longest script: slowClick (298 ms)` and `Updated: app, counter (2 times)`

#### Scenario: Loaded profile [unit]
- **WHEN** the profile was loaded from a file
- **THEN** "Select in Components" and "Open in Sources" are disabled with the title "Not available for a loaded profile" and "Show activity" works

#### Scenario: Earlier updates left out [unit]
- **WHEN** `counter` updated 60 ms before the interaction began and `app` after it, in the same activity
- **THEN** the line reads `Updated: app`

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

### Requirement: Compare with a saved profile
With a profile shown, "Compare…" (title "Compare this profile with a saved one") SHALL stand after "Load…", disabled while recording. It SHALL load a file with the same checks and error texts as Load; a valid file SHALL become "Before", the shown profile "After", and the tab SHALL show "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." with a button "Close comparison". No comparison SHALL call the page.

#### Scenario: Comparing line [unit]
- **WHEN** `aurelia-profile-localhost-2026-12-06-1412.json` saved at 2026-12-06 14:12 from `http://localhost:4173/users/1` is chosen with Compare…
- **THEN** the line reads "Comparing with aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)."

#### Scenario: Broken file [unit]
- **WHEN** a file that is not JSON is chosen with Compare…
- **THEN** "This file is not an Aurelia DevTools profile." is shown and the waterfall stays

### Requirement: Differences table
In comparison mode a table "Differences" with the columns "Component", "Step", "Before", "After", "Change" SHALL replace the waterfall: one row per component, row kind and label with summed durations, "–" for a missing side, changes as "+12 ms", "−4.0 ms" or "0 ms", largest absolute change first, at most 200 rows then "and <n> more". Rows with a 0 ms change SHALL fold into one muted last row "<n> unchanged"; Step SHALL not repeat the component name; there SHALL be no "Slow interactions" row.

#### Scenario: Rows [unit]
- **GIVEN** `user-detail` `loading` took 10 ms before and 22.3 ms after, and `user-card` `attached` exists only before with 4 ms
- **THEN** the first row is `user-detail`, `loading`, "10 ms", "22 ms", "+12 ms" and the `user-card` row shows "4.0 ms", "–", "−4.0 ms"

#### Scenario: Cap [unit]
- **WHEN** 212 keys differ
- **THEN** 200 rows are shown and "and 12 more"

#### Scenario: In Chrome [e2e]
- **WHEN** the user records a click on User 1, saves, records it again and compares with the saved file
- **THEN** the Differences table has a `user-detail` row with a Before and an After time, or that row folded into "<n> unchanged" when both runs took the same time

### Requirement: Compared activity
In comparison mode the selected activity SHALL be compared with the file activity chosen in the select "Compared with". Its default SHALL be the first file activity with the same trigger text, else the one at the same position, else "No matching activity".

#### Scenario: Same trigger text [unit]
- **WHEN** the selected activity is "click → open(1)" and the file holds "Page load" and "click → open(1)"
- **THEN** "Compared with" shows "click → open(1)"

### Requirement: Close a comparison
"Close comparison", Load, Record and Reload and record SHALL leave comparison mode, drop the compared file and show the waterfall again.

#### Scenario: Close [unit]
- **WHEN** the user presses "Close comparison"
- **THEN** the waterfall is shown and no "Comparing with" line exists

### Requirement: Save and Export share one download
The Profiler's "Save" and the Store's "Export" SHALL download through the same panel helper: a Blob URL of type `application/json`, one anchor click with the file name as `download`, and the URL revoked afterwards. Save SHALL NOT show a failure message for the download, because Chrome does not tell the page when it blocks or cancels one; it SHALL announce "Saved <file name>".

#### Scenario: One anchor, URL revoked [unit]
- **GIVEN** fake timers
- **WHEN** the helper downloads `aurelia-profile-localhost-2026-12-06-1412.json`
- **THEN** one anchor with that `download` name is clicked and its Blob URL is revoked once the timer runs

#### Scenario: No failure text [unit]
- **WHEN** Save is pressed with a profile shown
- **THEN** the live region announces "Saved <file name>" and the tab shows no "Chrome did not save the file."

### Requirement: Saved page is where recording started
For a recorded profile, the saved `page` (`url`, `aureliaVersion`) SHALL be the page where recording started, read when recording starts (also for Reload and record). It SHALL be set before the profile is shown, also when Stop finds nothing recording. A loaded or compared file keeps its own page.

#### Scenario: Save right after Stop [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the user stops and saves before any later page URL read has answered
- **THEN** the file is named `aurelia-profile-localhost-<yyyy-mm-dd-hhmm>.json` and its `page.url` is `http://localhost:4173/users/1`

#### Scenario: Navigation during recording [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the page navigates to `/users/2` during recording and the user stops and saves
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`

#### Scenario: Stop with nothing recorded [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** Stop answers `not recording` and the user saves the empty profile
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`

### Requirement: Aurelia 1 Templates and Updates rows
On Aurelia 1 the Profiler SHALL show Updates and Templates rows with the same text, legend buttons and details as on Aurelia 2.

#### Scenario: Click on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks `counter`'s "+" and stops
- **THEN** the activity "click → increment()" has an Updates row `counter` and the toolbar shows "Updates"

#### Scenario: Navigation on the v1 fixture [e2e]
- **WHEN** the user records on the v1 fixture, clicks User 1 and stops
- **THEN** "Navigation to /users/1" has a row "user-detail rendered" whose detail reads "user-detail rendered · <time>", and the toolbar shows "Templates"

#### Scenario: Lazy route compile [e2e]
- **WHEN** the user records, opens `/reports` for the first time and stops
- **THEN** "Navigation to /reports" has a row "report-page template compiled" whose detail reads "report-page template compiled · <time> · first use only"

### Requirement: Profile request fields are checked
Loading SHALL refuse with "This file is not an Aurelia DevTools profile." a file with a request whose `status` is present and not a finite number, or whose `timing` is present and neither `"hidden"` nor an object with finite numeric `connect`, `waitingForServer` and `download`. It SHALL keep the shown profile.

#### Scenario: Broken request fields [unit]
- **WHEN** a saved file's request span has `status: "200"`, or `timing: { connect: "x", waitingForServer: 1, download: 1 }`
- **THEN** `parseProfileFile` returns `{ error: 'This file is not an Aurelia DevTools profile.' }`

#### Scenario: Valid request fields [unit]
- **WHEN** a saved file's request span has `timing: 'hidden'`, numeric timing, or no `status` and no `timing`
- **THEN** the file loads

### Requirement: Updates inside a component's own hooks counted once
Ranked and the span details SHALL count update time that ran inside a component's own activation or hooks once, in its Updates and not in its own time (an activation's own time also leaves out the `ownUpdates` of the hooks it keeps); an activation or hook row with such time SHALL show "updates inside <ms> ms" in its detail. Profiles saved without `ownUpdates` SHALL count these updates by the place of their row in time.

#### Scenario: Counted once [unit]
- **WHEN** a component's activation span lasts 12 ms with `ownUpdates` 5 and its Updates hold 5 ms
- **THEN** Ranked shows own time 7 ms and the row's total is 12 ms

#### Scenario: Old profile [unit]
- **WHEN** a saved activation of 12 ms without `ownUpdates` holds an update row of 5 ms of the same component
- **THEN** Ranked shows own time 7 ms and total 12 ms

#### Scenario: Hook update in Chrome [e2e]
- **WHEN** on each fixture with `?profile` the Profiler records the activation whose hook sets a bound property
- **THEN** the activation has `ownUpdates` above 0, Ranked's own time for that component plus its `ownUpdates` equals its activation time plus its template rows before the activation within 1 ms, and the span detail shows "updates inside"

### Requirement: Body read segment
A request bar with `read` SHALL end in a lighter "Reading the body" segment as long as the read (call to settle), ending at the read end, the waterfall SHALL show a "Reading the body" key while a row has one (at 420 px tab width and wider), and the request row label and detail SHALL add "read <ms> ms".

#### Scenario: Read segment [unit]
- **WHEN** a request span with `read` is rendered
- **THEN** the bar has a read segment ending at the read end and the detail says "read"

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the Profiler records navigation to `/users/1` on each fixture
- **THEN** the user request row has a read segment ending at or after its download and its detail says "read"

### Requirement: What a hook waits for
The Profiler SHALL list, in a hook or router-hook detail, each request the hook started that was still open while the hook waited, as "waits for <request> (<overlap>)", longest first, at most three plus "and n more"; the component's activation detail SHALL repeat the longest among the component's hooks, wherever the hook sits in the waterfall; the Ranked row's description SHALL add "waits for n requests"; requests only "probably started" by the hook SHALL NOT be listed.

#### Scenario: Request spans the waiting tail [unit]
- **WHEN** a hook with waiting 1900 ms started a request open for that whole tail
- **THEN** the hook detail reads "waits for GET /users/1.json (1900 ms)"

#### Scenario: Request ended before the hook returned [unit]
- **WHEN** the request the hook started ended before the waiting tail began
- **THEN** no "waits for" line is shown

#### Scenario: Probably started [unit]
- **WHEN** a request's `by.how` is `probably`
- **THEN** it is not listed

#### Scenario: More than three [unit]
- **WHEN** a hook waited on four requests it started
- **THEN** three are listed and "and 1 more"

#### Scenario: Router hook under the navigation [unit]
- **WHEN** a `loading()` router hook that sits under the navigation waited on a request it started
- **THEN** the component's activation detail reads "loading() waits for GET /users/1.json"

#### Scenario: Ranked [unit]
- **WHEN** a component's hook waited on one request it started
- **THEN** its Ranked row's `aria-label` and description end with "waits for 1 request"

#### Scenario: Routed component in real DevTools [e2e]
- **WHEN** the user records navigating to `/users/1` on either fixture and selects the `user-detail` routing hook (`loading()` on Aurelia 2, `activate()` on Aurelia 1)
- **THEN** its detail says "waits for GET" with the fixture's user request, and the `user-detail` activation repeats it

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

### Requirement: Long frame details
The details of a long frame SHALL read "Longest script: <name> (<ms> ms)" with Open in Sources and Open in editor when the script has a file, or "no script attribution", with the blocking time and the file in the title. The details of other rows SHALL NOT list long frames.

#### Scenario: No script attribution [unit]
- **WHEN** a frame has no script
- **THEN** its details read "no script attribution" and have no open actions

#### Scenario: Other rows [unit]
- **WHEN** the row of `app` is selected in an activity with a long frame
- **THEN** its details have no "Long frames" group

#### Scenario: Slow script in real DevTools [e2e]
- **WHEN** the user records a click on Slow script click (`?slowscript`) on either fixture and presses Stop
- **THEN** the row "Long frame" is selected, its details name the click listener's function, and Open in Sources opens the fixture file

### Requirement: Drag on the ruler to zoom
Dragging across the waterfall's ruler SHALL show a band over the dragged range and, on release, SHALL zoom so the range fills the visible track, capped at 64x, with its start at the left edge; Esc during the drag SHALL cancel and a drag under 4 px SHALL change nothing. The ruler SHALL carry the title "Drag to zoom to a range".

#### Scenario: Quarter drag [unit]
- **WHEN** at zoom 1 the user drags from 25% to 50% of the track
- **THEN** the zoom is 4 and the 25% point is at the left edge, and the band is cleared

#### Scenario: Cap, short drag and Esc [unit]
- **WHEN** at zoom 32 the user drags over a quarter of the visible track, or the drag is 3 px, or Esc is pressed while dragging
- **THEN** the zoom stops at 64, or nothing changes, or nothing changes

#### Scenario: Drag in real DevTools [e2e]
- **WHEN** the user records an activity on the Aurelia 2 or the Aurelia 1 fixture and drags from 25% to 50% of the ruler
- **THEN** the band shows while dragging, the zoom is 4, Zoom out is enabled, the band is gone and the 25% point is at the left edge

### Requirement: Bars follow a panel resize
The waterfall bars SHALL keep their share of the track when the panel is resized.

#### Scenario: Resize [e2e]
- **WHEN** the user resizes the panel with an activity shown
- **THEN** each bar's left and width stay the same percentage of the track

### Requirement: Bindings in the update detail
The detail of a selected update row SHALL list the component's bindings under its summary line, one line each as "<expression> in <target> · <count> times · <ms> ms" ("1 time" for one) (without " in <target>" when the target is unknown), and an "and N more" line when some were left out.

#### Scenario: Binding lines [unit]
- **WHEN** an update row with the bindings `user.name` (textContent, 120 updates, 4.2 ms) and 2 left out is selected
- **THEN** the detail shows a line with `user.name`, textContent, "120 times" and 4.2 ms, and a last line "and 2 more"

#### Scenario: Counter bindings [e2e]
- **WHEN** on the v2 fixture the user records one counter click and selects the counter's update row
- **THEN** the detail lists the binding `value in text` with "1 time"

#### Scenario: Aurelia 1 counter bindings [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the detail lists the counter's binding `value in text` with its expression

### Requirement: Profiler recording dot on the tab
While the Profiler records, the Profiler tab label SHALL show the recording dot the Timeline tab shows while it records, and each dot's title SHALL name its own tab.

#### Scenario: Dot title per tab [unit]
- **WHEN** the Profiler starts recording while the Timeline also records
- **THEN** both tabs show the dot, titled "Profiler is recording" and "Timeline is recording"

#### Scenario: Dot while recording [e2e]
- **WHEN** on the v2 fixture the user starts and then stops a Profiler recording
- **THEN** the Profiler tab shows the dot while recording and not after Stop

### Requirement: Recording state from the page on mount
When the Profiler tab mounts with an app (not for a file only), it SHALL ask the page hook whether a recording runs. While the page records, the tab SHALL show "Stop" and the live recording text and poll the status as after "Record"; it SHALL never show "Record" while the page records. When the page does not record, or the call fails, the tab SHALL stay in its idle state.

#### Scenario: Mount while the page records [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: true` and 3 activities
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Stop", the live text reads "Recording… 0 s, 3 activities", and the status is polled

#### Scenario: Mount while idle [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: false`
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Record" and no status poll runs

#### Scenario: Mount for a file only [unit]
- **WHEN** the Profiler tab mounts to show a saved profile without an app
- **THEN** `getProfilingStatus` is not called

#### Scenario: The unloading page answers after Reload and profile [unit]
- **GIVEN** the user pressed "Reload and record"
- **WHEN** the status poll is answered "not recording" before the reloaded page has answered "recording"
- **THEN** the tab keeps showing "Stop" and does not stop; a "not recording" answer after that stops as before

### Requirement: Reload and profile waits a bounded time
After Reload and record the Profiler tab SHALL ignore not-recording answers for at most 5 s. When no recording answer has arrived by then, the next not-recording answer SHALL stop the tab, so it shows Record again.

#### Scenario: New page never records [unit]
- **WHEN** Reload and record resolves, the fake clock runs 5 s and every `getProfilingStatus` answer is `recording: false`
- **THEN** the tab is no longer recording and shows Record

#### Scenario: New page records in time [unit]
- **WHEN** Reload and record resolves and a `recording: true` answer arrives after 1 s
- **THEN** the tab keeps recording after 6 s while the answers stay `recording: true`

### Requirement: One own time per Ranked row
Selecting a Ranked row by instance SHALL show the list's Own time as the key number "Own time", so the list and the Selected row show the same text for the same quantity. When the component has an activation in the selected activity, its activation line SHALL follow, with the activation's own time labelled by that line. "waits for <n> requests" SHALL stand beside the name.

#### Scenario: Own time of all the component's rows [unit]
- **GIVEN** an activity where `about-page` has a 0.2 ms template compile row and a 0.4 ms activation
- **WHEN** its Ranked row (Own time "0.6 ms") is selected
- **THEN** the detail is headed `about-page`, has the key number Own time 0.6 ms and the line `about-page · activate · 0.4 ms · own 0.4 ms · Aurelia 0.4 ms`

#### Scenario: Same number on the fixture [e2e]
- **WHEN** a navigation to About is recorded on the v2 fixture and the `about-page` Ranked row is selected by instance
- **THEN** the key number Own time shows the row's Own time text

### Requirement: Profiler counts in the status bar
The Profiler SHALL have no status bar. The component filter's count SHALL stand in its search row.

#### Scenario: Profile shown [unit]
- **WHEN** a profile with 3 activities is shown
- **THEN** there is no status bar

### Requirement: Waterfall row duration
Each waterfall row SHALL end its name cell with the span's duration as muted text ("12 ms"); the name SHALL ellipsize before it.

#### Scenario: Row text [unit]
- **WHEN** a 12 ms `user-detail` activate row is rendered
- **THEN** its name cell ends with "12 ms" in a muted span

### Requirement: Compile and render rows name the component
Compile and render rows SHALL read "<component> template compiled" and "<component> rendered" wherever the row name shows (waterfall, detail line, ranked list) when the span has a component name.

#### Scenario: Render row [unit]
- **WHEN** a render span of `user-card` is named
- **THEN** it reads "user-card rendered"

### Requirement: Activity list in a split pane
The Activities list and the waterfall SHALL sit in the shared split pane (stored as `profiler-activities`), stacking below the narrow breakpoint as today.

#### Scenario: Resize [unit]
- **WHEN** the Profiler renders a profile
- **THEN** the Activities list and the waterfall are the two panes of a `split-pane` with storage key `profiler-activities`

### Requirement: Profiler wording and colours
Detail lines SHALL use the UI font; interaction rows SHALL read "<type> on <target>" followed only by the muted duration, as waterfall rows do (the accessible name keeps "<type> on <target>, <ms> ms"); the router-hook colour SHALL be its own hue (orange) apart from the navigation teal in light and dark, each at least 4.5:1 against the background. Two mid-tone hues cannot also reach 3:1 against each other, so the legend words and hue tell them apart.

#### Scenario: Interaction label [unit]
- **WHEN** a click interaction on `button "Slow click"` is listed
- **THEN** its row name reads `click on button "Slow click"`, then the muted "312 ms"

### Requirement: One match pass per filter
The match count and the Waterfall rows SHALL share one `spansMatching` pass per spans array and filter text.

#### Scenario: Shared pass [unit]
- **WHEN** `spansMatching` is called twice with the same spans array and filter
- **THEN** the second call returns the first result without walking the spans again

### Requirement: Activity Caused by
The activity view SHALL show, above the waterfall, "Caused by <label>" (with " ← <parent>" when the cause has a parent) as a link that shows the causing row in the Timeline; a loaded profile file SHALL show it as text. With no cause the line SHALL be absent.

#### Scenario: Link to the Timeline [unit]
- **WHEN** an activity with cause `{ rowId: 'tl-4', label: 'click button.save' }` is selected
- **THEN** the line reads "Caused by click button.save" and activating it calls `showTimelineRow('tl-4', <time origin + activity start>)`

#### Scenario: Activity cause in Chrome [e2e]
- **WHEN** the Timeline and the Profiler record on the v2 and v1 fixtures and the user clicks the counter's increment button
- **THEN** the activity detail shows "Caused by click" with the button and the link shows that Timeline row

### Requirement: Legend chip look and keys
A pressed "Row types" chip SHALL show its type colour as its bottom border, the same look as the Timeline layer chips, and no chip SHALL hold a swatch. The keys "Waiting" and "Reading the body" SHALL follow the chips after a divider, without a chip border. Below 420 px tab width the keys SHALL NOT be shown; the bar's waiting and read segments SHALL carry the titles "Waiting" and "Reading the body".

#### Scenario: Chips without swatch [unit]
- **WHEN** a profile with component and request rows is shown
- **THEN** each "Row types" chip has its type class (`wf-component`, `wf-request`) and no `.wf-swatch`

#### Scenario: Keys after a divider [unit]
- **WHEN** a profile has a waiting row and a read request
- **THEN** the "Waiting" and "Reading the body" keys come after the last chip, are not buttons, and the bar's waiting segment has the title "Waiting"

#### Scenario: Chip underline and narrow keys in Chrome [e2e]
- **WHEN** the Profiler shows a recorded navigation on the v2 fixture at 760 px and at 400 px tab width
- **THEN** at 760 px a pressed chip's bottom border colour equals its type colour and the keys are visible after a divider; at 400 px no key is visible

### Requirement: Hook rows name their component
A hook or router-hook row SHALL read "<component> <hook>()" ("user-detail loading()") when its span has a component name, and "<hook>()" otherwise, in the Waterfall, Ranked, the detail and accessible names.

#### Scenario: Named hook [unit]
- **WHEN** a `hook` span has name `user-detail` and label `loading`
- **THEN** its row name is "user-detail loading()"

### Requirement: Longest frame on the activity row
An activity whose longest long frame lasts longer than the activity SHALL show its time in the warn colour, and the accessible name and title of its row SHALL end with ", longest frame <ms> ms". Other activities SHALL have neither.

#### Scenario: Short activity, long frame [unit]
- **WHEN** an activity lasts 0.5 ms and has a 302 ms long frame
- **THEN** its time has the warn colour and its accessible name ends with ", longest frame 302 ms"

#### Scenario: Long activity [unit]
- **WHEN** an activity lasts 400 ms and its longest frame is 302 ms
- **THEN** its time has the usual colour and its accessible name names no frame

### Requirement: One longest script format
The longest script SHALL never take another event's handler. An element handler (`.on<event>`) SHALL read "Longest script: <handler> (<ms>)" only by "Scripts named after their own handler" or, in a profile saved without handlers, when the slow interaction's own event opened the activity. Otherwise a slow interaction SHALL have no such line, and a long frame SHALL name "<type> on <target>" of the slow interaction of that event that it handled, or Chrome's name without one.

#### Scenario: Second click [unit]
- **WHEN** a profile was saved without handlers, an activity in it starts with "click → increment()" and a click on `button "Slow click"` 60 ms later causes a frame whose longest script is `BUTTON.onclick` (301 ms)
- **THEN** the frame reads `click on button "Slow click" (301 ms)`, the interaction has no "Longest script" line, and "increment" stands in neither

#### Scenario: Aurelia trigger [unit]
- **WHEN** a profile was saved without handlers and its activity "click → slowClick()" began right after the interaction's first listener ran
- **THEN** its line and the frame's read "Longest script: click → slowClick() (300 ms)"

#### Scenario: No interaction [unit]
- **WHEN** no slow interaction covers a frame whose longest script is `BUTTON.onclick`
- **THEN** it reads `BUTTON.onclick (301 ms)`

#### Scenario: Two interactions in one frame [unit]
- **WHEN** a frame handled two slow interactions
- **THEN** it reads as the one whose listeners worked longer

#### Scenario: Listener of the page [unit]
- **WHEN** the script is `BUTTON.onclick` with a file, so no handler Aurelia bound
- **THEN** the interaction names no Aurelia handler

### Requirement: Scripts named after their own handler
When a profile has the start of an element handler's script and the handlers of the activity, exactly one handler that started inside the script SHALL name it in the long frame row, its details and the slow interaction. It SHALL be a handler of the same event, and the script SHALL have no file. When several started inside, or none, or a full list ended before the script did, no handler SHALL be named.

#### Scenario: Second click [e2e]
- **WHEN** the user clicks + and 60 ms later Slow click, on either fixture
- **THEN** the row reads "Long frame · click → slowClick()" and the interaction's line "Longest script: click → slowClick()" with its time

#### Scenario: Two clicks in one animation frame [unit]
- **WHEN** one frame ran `increment()` and then the longer `slowClick()`, each in its own script
- **THEN** the frame is named after `slowClick()`

#### Scenario: Two handlers in one script [unit]
- **WHEN** two recorded handlers started inside the script
- **THEN** neither is named

#### Scenario: Handler not listed [unit]
- **WHEN** an activity lists 100 handlers and the script ran after the last of them
- **THEN** none is named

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

### Requirement: Interaction script file in the title
The Sources button of a slow interaction's longest script SHALL have the title "Open <name> in Sources (<file>) (Alt+O)" when the script has a URL, the file being the last path segment without query or fragment.

#### Scenario: Script file [unit]
- **WHEN** the selected interaction's longest script is `slowClick` from `http://localhost:4173/src/app.ts?t=1`
- **THEN** its Sources button title is "Open slowClick in Sources (app.ts) (Alt+O)"

### Requirement: Times below a tenth of a millisecond
Durations follow "One notation" of `devtools-panel`: a duration below 0.05 ms, an exact 0 included, SHALL read "<0.1 ms". Chrome rounds timings to 100 µs on pages that are not cross-origin isolated, so a measured 0 is a short time, not no time. The Waterfall ruler's first tick is a position and SHALL read "0 ms". Long frames and slow interactions, whose times Chrome gives in whole milliseconds, SHALL read as whole milliseconds, "8 ms".

#### Scenario: Tiny span [unit]
- **WHEN** a span lasts 0.03 ms
- **THEN** its Waterfall time reads "<0.1 ms" and its accessible name contains "<0.1 ms"

#### Scenario: Span measured as 0 [unit]
- **WHEN** a hook span starts and ends at the same rounded time
- **THEN** its Waterfall time reads "<0.1 ms", not "0 ms"

#### Scenario: Ruler start [unit]
- **WHEN** the Waterfall ruler is drawn
- **THEN** its first tick reads "0 ms"

### Requirement: Coloured changes are real changes
In the Differences table a change SHALL be coloured as slower or faster only when its size is at least 1 ms and at least 10% of the Before time (at least 1 ms when there is no Before). Other non-zero changes SHALL keep their text without the colour.

#### Scenario: Jitter [unit]
- **WHEN** a row took 10.0 ms before and 10.4 ms after
- **THEN** its change reads "+0.4 ms" without the slower colour

#### Scenario: Regression [unit]
- **WHEN** a row took 10.0 ms before and 12.0 ms after
- **THEN** its change reads "+2.0 ms" in the slower colour

### Requirement: One start at a time
While a Profiler start (Record, Ctrl+E or Reload and record) waits for the page hook, another start SHALL do nothing: the hook gets one `startProfiling` call, the button keeps its label and one "Recording started" is announced. A start that fails SHALL end the wait, so Record works again.

#### Scenario: Double click before the hook answers [unit]
- **WHEN** Record is clicked twice before `startProfiling` resolves
- **THEN** `startProfiling` is called once and, after it resolves, the button reads "Stop"

#### Scenario: Failed start [unit]
- **WHEN** the first start answers with a hook error and Record is clicked again
- **THEN** `startProfiling` is called a second time

### Requirement: Profiler toolbar in a narrow panel
The "More actions" menu SHALL stand after Clear at every width, reachable by keyboard and once in the tab order, and hold Save, Load… and Compare. After an entry runs, the focus SHALL be on the "More actions" button. The toolbar SHALL NOT be squeezed below its own height.

#### Scenario: At 360 px [e2e]
- **WHEN** the Profiler is 360 px wide, and then 1,200 px, with a profile
- **THEN** both times the menu holds Save, Load… and Compare and the toolbar does not

#### Scenario: Below 320 px [e2e]
- **WHEN** the Profiler is 280 px wide
- **THEN** "Reload and record" shows the word "Reload" and keeps its name

#### Scenario: Recording [unit]
- **WHEN** the menu is open while the Profiler records
- **THEN** Load… and Compare are `aria-disabled` and open no file

#### Scenario: Opened without an app [unit]
- **WHEN** a saved profile is shown without an app
- **THEN** Load… and Compare stay buttons and there is no menu

### Requirement: Whole recording in Ranked
When a profile has two or more activities, the activity list SHALL start with "All activities": Ranked over every activity, each component's numbers added up and each instance counted once. The Waterfall button SHALL then be `aria-disabled` with the title "Select one activity to see its Waterfall", and the view chosen before SHALL come back with the next activity. Compare SHALL select the longest activity first. A profile that was cut SHALL say so beside the shares.

#### Scenario: Two activities [unit]
- **WHEN** `counter` has a total of 3 ms in one activity and 4 ms in another
- **THEN** "All activities" shows `counter` with 7.0 ms and 1 instance

#### Scenario: On both fixtures [e2e]
- **WHEN** the user records two clicks on a counter and selects "All activities"
- **THEN** `counter` has more updates than in one of the activities

#### Scenario: One activity [unit]
- **WHEN** a profile holds one activity
- **THEN** it is selected and the list has no "All activities"

### Requirement: Sortable Ranked columns
Every column header of Ranked SHALL sort by its column, a second press the other way round, and SHALL say the order in the header button's name ("Time, sorted descending"). The list SHALL open sorted by Time, descending, and return to it when the sorted column is gone. Time SHALL be own plus update time, with the title "Hooks and updates of this component. Without child components and event handlers." and a bar for its part of the largest row; none in forced colors.

#### Scenario: Order is visible [unit]
- **WHEN** Ranked opens
- **THEN** the Time column falls from top to bottom

#### Scenario: Sort by updates [unit]
- **WHEN** the user presses "Updates" twice
- **THEN** the rows are ordered by updates, first descending, then ascending, and the header says so

### Requirement: Key numbers of a ranked component
The detail of a Ranked row SHALL show "Own time", "Updates", "Average update", "Waiting" and "Requests" as far as they are not zero, and the share of its total in the component time of the activity or recording. The share SHALL be left out when the component waited longer than it worked.

#### Scenario: Share [unit]
- **WHEN** `user-card` has 3 of 25 ms component time in the recording
- **THEN** its detail reads "12 % of all component time in this recording"

#### Scenario: Cut profile [unit]
- **WHEN** the recording stopped at 20,000 spans
- **THEN** the share is followed by "The recording was cut at its limit."

#### Scenario: Mostly waiting [unit]
- **WHEN** `slow-panel` waited 1,601 ms and worked 12 ms
- **THEN** its detail shows Waiting and no share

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

### Requirement: From a ranked component to its code
The detail of a Ranked row SHALL read "Slowest step: <method>(), <time> in <n> calls" when one lifecycle method took at least half of its own time, and SHALL offer Sources and Editor for that method, else for the class. A constructor SHALL open the class. A row by component SHALL open an instance that is still on the page when there is one. "Average update" SHALL be left out when updates are less than a tenth of the total.

#### Scenario: Slow binding [unit]
- **WHEN** `price-tag` spent 147 of 149 ms in 30 calls of `binding()`
- **THEN** the detail names `binding()`, has no Average update, and Sources asks for that method

#### Scenario: Updates after the slow method [unit]
- **WHEN** the first of several updates of a component ran in its `binding()` and the others later in the same activity
- **THEN** the later updates take no time from `binding()` in "Slowest step"

#### Scenario: No single step [unit]
- **WHEN** no method took half of the time
- **THEN** the line is absent and Sources opens the class

#### Scenario: Code in Chrome [e2e]
- **WHEN** a slow component is recorded and Sources is pressed in its Ranked detail, on both fixtures
- **THEN** Sources shows the file of the component

### Requirement: Ranked in a narrow list
Below 620 px of list width, with Updates, Time, Own time and Waiting all shown, Instances and Requests SHALL leave the Ranked list; below 460 px every column but Component and Time SHALL. The option's name and the detail SHALL keep them.

#### Scenario: Narrow [e2e]
- **WHEN** the pane is 280 px wide
- **THEN** only Component and Time show

### Requirement: Sums of a grouped row
A row by component SHALL sum own time, update time and requests, and take waiting as the union of the instances' waiting intervals. There SHALL be no checkbox for it.

#### Scenario: Waiting is a union [unit]
- **WHEN** the two instances waited from 0 to 10 ms and from 5 to 15 ms
- **THEN** the grouped waiting is 15 ms

### Requirement: Ranked row cap
Ranked SHALL draw at most 500 rows, those first in the chosen order, followed by "and <n> more; filter to see them". The match count SHALL count every match.

#### Scenario: 2,000 instances [unit]
- **WHEN** an activity has 2,000 instances and "By instance" is pressed
- **THEN** 500 rows and "and 1,500 more; filter to see them" are shown

### Requirement: Toolbar while only a file is open
When a saved profile is shown without an app, "Load…", "Compare…" and "Close profile" SHALL be plain buttons and there SHALL be no menu and no Save.

#### Scenario: File only [unit]
- **WHEN** a profile is opened on a page without Aurelia
- **THEN** the toolbar has Load…, Compare… and Close profile and no "More actions"

### Requirement: Activity with a later slow event
The trigger text of an activity that an event started SHALL be followed by " and more" when an event after its first one caused a long frame in it, in the Activities list, its accessible name and everywhere else the activity is named.

#### Scenario: Later slow click [unit]
- **WHEN** an activity starts with "click → increment()" and a second click in it causes a 301 ms frame
- **THEN** its option reads "click → increment() and more"

#### Scenario: Later quick click [unit]
- **WHEN** the second click causes no long frame
- **THEN** its option reads "click → increment()"

### Requirement: Way to the slow method
When the longest script of a slow interaction or long frame is a plain call of a method that exists on a known component, its line SHALL have Sources and Editor with the title "Open <call> of <component> in Sources (Alt+O)", which open that method. The component of a long frame SHALL be that of the one slow interaction it overlaps; with none or more than one it SHALL have no such buttons.

#### Scenario: Slow click [unit]
- **WHEN** the longest script is "click → slowClick()" and the interaction belongs to `app`, which has `slowClick`
- **THEN** the Sources button has the title "Open slowClick() of app in Sources (Alt+O)"

#### Scenario: Two interactions [unit]
- **WHEN** a long frame overlaps two slow interactions
- **THEN** its line has no buttons to a method

#### Scenario: Not on the component [unit]
- **WHEN** `app` has no member `slowClick`
- **THEN** there are no buttons to a method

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

### Requirement: One time per activity
A row of the activity list SHALL show one time, and the time SHALL have the title "<time> from the first event to the end of the last row. The rows on the right show each part." followed by the longest frame when there is one. While Slow interactions is shown, the Waterfall and Ranked buttons SHALL NOT be rendered.

#### Scenario: Navigation with a long frame [unit]
- **WHEN** an activity took 2.8 ms and its longest frame 303 ms
- **THEN** the row shows "2.8 ms" only, and the title of the time ends with "303 ms frame."

#### Scenario: Slow interactions [unit]
- **WHEN** the user opens Slow interactions
- **THEN** no view button is shown, and both are back with an activity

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

### Requirement: Names stay readable in a scrolled Waterfall
The name column of the Waterfall SHALL cover the bars below it in every state of a row: normal, hovered, selected and with forced colours, where the frame of the selected row SHALL have four sides.

#### Scenario: Selected and scrolled [e2e]
- **WHEN** the Waterfall is zoomed, scrolled sideways and a row is selected
- **THEN** the background of its name is opaque

### Requirement: One instance leads to Components
A Ranked row by component with one instance that is on the page SHALL offer "Select in Components" (Alt+C) in the place of "Show instances". A row with several instances SHALL keep "Show instances". When the one instance is gone, neither button SHALL show; in a loaded profile "Select in Components" SHALL be disabled with the title "Not available for a loaded profile".

#### Scenario: One instance [unit]
- **WHEN** `app` with one instance is selected in Ranked
- **THEN** the detail has "Select in Components" and no "Show instances"

#### Scenario: Gone [unit]
- **WHEN** the one instance of the selected row is no longer on the page
- **THEN** the detail has neither button

### Requirement: Dispatch in the name of an activity
An activity started by a handler that dispatches an action object with a text `type` SHALL read "<event> → dispatch <type>", in the list, the header, a saved profile and for agents.

#### Scenario: Activity of a dispatch [unit]
- **WHEN** a click runs `dispatch({ type: 'increment' })` while the Profiler records
- **THEN** the activity is named "click → dispatch increment"

#### Scenario: Old profile [unit]
- **WHEN** a file saved by rc.4 with the long name is loaded
- **THEN** it reads as before
