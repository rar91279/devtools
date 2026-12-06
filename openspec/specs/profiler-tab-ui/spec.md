# profiler-tab-ui Specification

## Purpose

The Profiler tab of the Aurelia panel records component activity and shows, per frame, a flame graph of activations and updates and a ranked chart of the most expensive components, with a way to jump to a component in the Components tab.

## Requirements

### Requirement: Profiler toolbar with words
The Profiler toolbar SHALL have a Record toggle (`aria-pressed`, visible text "Record" or "Stop", `aria-keyshortcuts="Control+E"`) and a "Clear" button (title "Clear the profile"), disabled while there is no profile or while recording. "Flame graph" and "Ranked" SHALL be rendered only while a profile is shown. Ctrl+E SHALL toggle recording only while the Profiler tab is active.

#### Scenario: First visit [unit]
- **WHEN** the Profiler tab opens without a profile
- **THEN** Clear is disabled and there is no "Flame graph" or "Ranked" button

#### Scenario: Recording [e2e]
- **WHEN** the user presses Record, clicks the fixture's increment button twice and presses Stop
- **THEN** the button read "Stop" while recording, and the Flame graph shows a bar "counter update <ms> ms"

### Requirement: Profiler states and copy
The tab SHALL show one state text for each of: no recording yet, recording, an empty recording, an automatic stop, Aurelia 1 and a hook error, as given in the scenarios.

#### Scenario: Before recording [unit]
- **WHEN** the tab opens on a v2 page
- **THEN** it shows "Press Record, use the app, then press Stop to see which components take time."

#### Scenario: While recording [unit]
- **WHEN** recording runs for 3 seconds with 12 frames
- **THEN** a polite live region shows "Recording… 3 s, 12 frames", updated at most once per second

#### Scenario: Automatic stop [unit]
- **WHEN** the status reports `truncated: true`
- **THEN** "Recording stopped at the limit of 500 frames." is shown above the results (or "Recording stopped at the limit of 20,000 spans." when the span cap was reached first)

#### Scenario: Hook error [unit]
- **WHEN** `startProfiling` returns `{ error: 'boom' }`
- **THEN** the state notice shows the error with a Retry button

#### Scenario: Empty recording [unit]
- **WHEN** a recording is stopped with no frames
- **THEN** the tab shows "No component activity was recorded."

#### Scenario: Aurelia 1 [unit]
- **WHEN** the page runs only Aurelia 1
- **THEN** the tab shows heading "The Profiler needs Aurelia 2", text "This page runs Aurelia 1. The Timeline shows its navigations, messages and errors.", a "Show in Timeline" button that switches to and focuses the Timeline tab, and no Record button

### Requirement: Frame strip
After a recording the tab SHALL show the frames as a `role=listbox` labelled "Frames", one bar per frame with height proportional to its duration, each option named "Frame <n>: <ms> ms, <k> components". The longest frame SHALL be selected after Stop. Arrow keys, Home and End SHALL change the selected frame.

#### Scenario: Longest frame selected [unit]
- **WHEN** a profile with frames of 2, 9 and 4 ms is shown
- **THEN** "Frame 2: 9.0 ms" is selected

### Requirement: Flame graph
The Flame graph view SHALL draw the selected frame's spans as SVG bars: x from start time, width from duration, one row per depth (parent above child). Each bar SHALL be labelled "<name> <hook> <ms> ms" (text clipped to the bar, full text in its title) and belong to a `role=list` named "Flame graph" in depth-first order with one tab stop; Up/Down move between bars and Enter selects. Spans narrower than 1 px SHALL be merged per row into one bar "<n> small spans".

#### Scenario: Keyboard through bars [unit]
- **WHEN** focus is on the first bar and the user presses Down then Enter
- **THEN** the second bar in depth-first order is selected and the detail line names it

### Requirement: Update bars
The Flame graph SHALL draw each component's binding updates in the frame as one bar "<name> update <ms> ms" that starts at its first update and is as wide as its total update time, one row below the component's own span when it has one in the frame and on the top row otherwise. Selecting it SHALL show "<name> · update · <k> binding updates · <ms> ms".

#### Scenario: Update bar [unit]
- **WHEN** a frame has `user-card` updates of 2 ms starting inside its activate span and the user selects that bar
- **THEN** the bar is labelled "user-card update 2.0 ms", sits one row below `user-card`, and the detail line reads "user-card · update · 2 binding updates · 2.0 ms"

### Requirement: Ranked chart
The Ranked view SHALL list the components of the selected frame sorted by self time plus update time, descending, as a `role=listbox` named "Ranked components" under a header row "Component", "Time", "Waiting"; each option shows the name, a bar proportional to its time, "<ms> ms (<k> updates)" and its waiting time, and is named "<name>, <ms> ms (<k> updates), waiting <ms> ms". Up/Down, Home and End SHALL move the selection.

#### Scenario: Order [unit]
- **WHEN** a frame has `app-root` with 1 ms self time and `user-card` with 4 ms self time and 2 ms update time
- **THEN** `user-card` is first with "6.0 ms (… updates)"

### Requirement: Detail line and navigation
Selecting a span bar SHALL show a detail line "<name> · <hook> · wall time <ms> ms · self <ms> ms · parent <parent name>" (no parent part for roots) and a "Select in Components" button that selects the component in the Components tab. Selecting a ranked row SHALL show "<name> · self <ms> ms · updates <ms> ms (<k> updates)" with the same button. For a component no longer on the page, the button SHALL be `aria-disabled` with the title "This component is no longer on the page.".

#### Scenario: Select in Components
- **WHEN** the user selects the `counter` bar and activates "Select in Components"
- **THEN** the Components tab is shown with `counter` selected in the tree

### Requirement: Awaited time apart from work
The Profiler SHALL show the time a hook awaited apart from its work. A span bar that awaited SHALL end in a dashed segment for the awaited part and add ", waiting <ms> ms" to its title. Both detail lines SHALL add "waiting <ms> ms" after the wall time (span) or the self time (ranked row) when there was any. The Ranked bar SHALL be followed by a dashed awaited segment and its Waiting column SHALL read "<ms> ms" or "–". Self time and the ranked time SHALL leave out awaited time.

#### Scenario: Awaiting component [unit]
- **WHEN** `app-root` activates for 10 ms, of which it awaited the last 6 ms, and `user-card` activated inside it for 2 ms
- **THEN** the `app-root` bar ends in an awaited segment 60% of its width, its detail line reads "app-root · activate · wall time 10.0 ms · waiting 6.0 ms · self 2.0 ms", and its Ranked row is named "app-root, 2.0 ms (0 updates), waiting 6.0 ms"

#### Scenario: Awaiting hook in the app
- **WHEN** the v2 fixture runs with `?slow`, the user records while showing the toggled panel (its `attaching` waits 60 ms) and selects its bar
- **THEN** the bar has an awaited segment and the detail line names the awaited time

### Requirement: Open the profiled component's code
The Profiler detail line SHALL offer "Open in Sources" (`aria-label` "Open <name> in Sources") and "Open in editor" (`aria-label` "Open <name> in editor") for the selected bar's or ranked row's component class, after "Select in Components". A failed Sources open SHALL be announced ("Could not open <name> in Sources: <error>" or "… Reload the page with DevTools open and try again."). Both SHALL be focusable with `aria-disabled="true"` and the title "This component is no longer on the page." when the component is gone; Open in editor SHALL also follow the editor's unavailable reason.

#### Scenario: Open in Sources from a bar [e2e]
- **WHEN** a recording with a `counter` bar is selected in the real DevTools panel and the user activates "Open in Sources"
- **THEN** Sources shows `counter.ts`

#### Scenario: Gone component [unit]
- **WHEN** the selected bar's component is no longer on the page
- **THEN** both buttons have `aria-disabled="true"` and that title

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
