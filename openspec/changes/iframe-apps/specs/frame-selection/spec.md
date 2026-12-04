## ADDED Requirements

### Requirement: Frames with Aurelia apps are discovered
While the panel is shown, the debug host SHALL list the inspected page's documents from `chrome.devtools.inspectedWindow.getResources()` and probe each iframe document once per discovery run with an eval in that frame that reads the pre-hook's `apps`. Discovery SHALL run when the panel is shown, on navigation, on new document resources (debounced 300 ms) and when the Frame select opens, and never on a timer.

#### Scenario: Two iframes found
- **WHEN** the panel opens on the v2 fixture's `frames.html`
- **THEN** the debug host lists the top frame and the same-origin iframe with one Aurelia 2 app each, and the cross-origin iframe either with its app or as not inspectable

#### Scenario: No iframes [unit]
- **WHEN** the page has no iframe documents
- **THEN** no probe runs and no Frame select is rendered

### Requirement: Frame select
The panel toolbar SHALL show a select labelled "Frame" with the title "Choose which frame's Aurelia app to inspect" only when at least one iframe has an Aurelia app. Its first option SHALL be "Top frame" ("Top frame (no Aurelia)" when the top frame has no app), followed by one option per Aurelia iframe labelled with host and path and titled with the full URL. Frames that cannot be evaluated SHALL be disabled options with the suffix " (cannot inspect)".

#### Scenario: Options [unit]
- **WHEN** the top frame and `http://localhost:4173/` in an iframe both have apps
- **THEN** the options are "Top frame" and "localhost:4173/"

### Requirement: Switching frames
Choosing a frame SHALL make every hook call of the panel target that frame, install the hook there through the DevTools page, move streaming and the stored hook settings to it, reload every tab as after a navigation and announce "Inspecting <option label>.".

#### Scenario: Inspect the iframe app
- **WHEN** the user chooses the same-origin iframe on `frames.html`
- **THEN** the Components tree shows that app's root, selecting `counter` fills the inspector, and hovering its row highlights it inside the iframe

#### Scenario: Every eval carries the frame [unit]
- **WHEN** an iframe is selected and any debug host method evaluates in the page
- **THEN** `inspectedWindow.eval` receives `{ frameURL }` with the selected URL

### Requirement: Selected frame disappears
When the selected iframe is removed or no longer has an app, the panel SHALL switch to the top frame and announce "The selected frame is gone. Showing the top frame.". A navigation of the top page SHALL reset the selection to the top frame.

#### Scenario: Frame removed [unit]
- **WHEN** the probe for the selected frame fails with "frame not found"
- **THEN** the top frame is selected and the announcement is made

### Requirement: Elements sidebar stays on the top frame
The Elements sidebar pane SHALL keep evaluating in the top frame. Selecting an element inside an iframe SHALL give the sidebar's normal "no Aurelia component" state, and the user guide SHALL say to use the panel's Frame select.

#### Scenario: Iframe element in the sidebar [unit]
- **WHEN** `$0` is an element inside an iframe
- **THEN** the sidebar evaluates without `frameURL` and shows its no-component state
