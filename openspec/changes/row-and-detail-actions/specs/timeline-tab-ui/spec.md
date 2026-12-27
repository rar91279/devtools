## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load, then a `toolbar` "Layers" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Event detail
Selecting a row SHALL show the detail region "Details" with one action row (Select in Components, the docs link, Show in Messaging, Show in Router, Show in Profiler, Elements, Sources, Editor, each when it applies, then "More actions" with the Exclude actions), an Event facts list (see "Event facts without repeats") and a Payload section only when there is a payload. There SHALL be no Component section. The selection SHALL be kept by row id across new rows and filter changes.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show "Target" `button.increment` without quotes and no Type, name or time row, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "<counter> is detached"

### Requirement: Error row detail
Selecting an error row SHALL show, in the Details section, the message, source and code as properties, an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for the row's `site` that calls `openSourceSite(site)`, a docs link opening in a new tab only when the row's `detail.docs` is set, after "Select in Components" in the action row and reading "<code> docs" ("AUR0507 docs") when the row has a code, else "Docs", and the stack as a list of frame links (see "Stack frames are links").

#### Scenario: Error row detail
- **GIVEN** an error row with a stack and a site in `broken-widget.ts` line 5
- **WHEN** it is selected and "Open broken-widget.ts:5 in Sources" is activated
- **THEN** `openSourceSite` is called with that site, and no Docs link is shown

#### Scenario: Docs link first [unit]
- **WHEN** an error row with code `AUR0507` and an Aurelia docs URL is selected
- **THEN** the first control of the action row is "Select in Components" when the row has a component, and the next one a link "AUR0507 docs"

### Requirement: Show subscribers from a message row
The detail of a selected Message row SHALL show "Show in Messaging" (title "Show the subscribers of <channel> in Messaging") after "Select in Components" in the action row. It switches to the Messaging tab, filters by the exact channel (or the message class label), selects that name and focuses the names tree. A channel missing from the snapshot SHALL leave the filter set and show the no-match line. Other rows SHALL not show the button.

#### Scenario: Link opens Messaging [e2e]
- **WHEN** the user selects the `counter:changed` Message row and activates "Show in Messaging"
- **THEN** the Messaging tab is selected, its filter reads `counter:changed`, and that row is selected and focused

#### Scenario: Same style as the other links [unit]
- **WHEN** a Message row without a component is selected
- **THEN** the first button of the first links line has the class `text-btn` and the text "Show in Messaging", in the line that also holds "Show in Router" and "Show in Profiler" when they apply

### Requirement: Save the Timeline
The Timeline toolbar SHALL offer "Save", which writes the panel's Timeline rows to a JSON file with the format tag `aurelia-devtools-timeline`, version 1, the save time, the page URL and Aurelia version, the dropped count and the rows with their causes. Values under keys that match the hide-secrets setting SHALL be written as `[hidden]`. Save SHALL be hidden while there are no rows; Load stays. Aurelia 1 and Aurelia 2.

#### Scenario: File content [unit]
- **WHEN** the rows hold an event-bus row whose payload has a `password` field and a row with a cause, and the user saves
- **THEN** the file has the format tag and version 1, the `password` value is `[hidden]`, and the row's `cause` is kept

#### Scenario: Nothing to save [unit]
- **WHEN** the Timeline has no rows
- **THEN** "More actions" has Load and no Save

### Requirement: Save and Load icons as in Chrome
Where the Timeline or the Profiler shows Load as a button, because a file is open, the button SHALL show an arrow up out of a tray, as Chrome's Performance and Network panels do. The label SHALL stay. The entries of "More actions" have no icons.

#### Scenario: Directions [manual]
- **WHEN** QA compares the Load button of an opened file with Chrome's Network and Performance panels
- **THEN** the arrow points the same way

### Requirement: Timeline toolbar in a narrow pane
At every width Save and Load SHALL stand in the "More actions" menu after Clear. Each SHALL be reachable by keyboard and SHALL exist once in the tab order. No control SHALL overlap another: the toolbar, the layers and the exclude chips SHALL NOT be squeezed below their own height.

#### Scenario: At 280 px [e2e]
- **WHEN** the Timeline is 280 px wide and has rows
- **THEN** Record, Reload and Clear show, "More actions" holds Save and Load, and no two controls overlap
- **AND** the reload button keeps the name "Reload and record"

#### Scenario: Loaded file [unit]
- **WHEN** a saved Timeline is loaded
- **THEN** Load stays a button and there is no menu

#### Scenario: Wide [e2e]
- **WHEN** the Timeline is 1,000 px wide
- **THEN** "More actions" holds Save and Load, and neither is a button in the toolbar
