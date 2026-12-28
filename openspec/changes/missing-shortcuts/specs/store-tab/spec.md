## MODIFIED Requirements

### Requirement: Show an action in the Timeline
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show in Timeline: <action>") that opens the Timeline tab at the moment of that action (`showMoment(t)`). Its title SHALL be "Show the event nearest to this action". For the `@init` row, and when the Timeline has no row within a second of the action, the button SHALL not be rendered. Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the click event or the row nearest to it in time

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** there is no "Show in Timeline" button

#### Scenario: Nothing recorded [unit]
- **WHEN** the Timeline has no rows
- **THEN** there is no "Show in Timeline" button

### Requirement: Pin a state path
Each state row's More actions menu SHALL offer **Pin in log**, labelled "Pin in log: <path>"; pinning SHALL replace the store's previous pin, and the log toolbar SHALL show "Pinned" and the path with an **Unpin** button labelled "Unpin <path>".

#### Scenario: Row action and chip [unit]
- **WHEN** the user presses Pin in log on the state row `filter`
- **THEN** the toolbar shows the chip "filter" with an Unpin button labelled "Unpin filter"

### Requirement: Pause and resume
The Store toolbar SHALL show "Pause" (title "Pause recording actions (Ctrl+E)", `aria-pressed="false"`) after "Dispatch…" and before "Clear". Pressing it SHALL turn recording off in the page, show "Resume" (title "Resume recording actions (Ctrl+E)", `aria-pressed="true"`) and announce "Action recording paused"; pressing Resume SHALL turn it on and announce "Action recording resumed". A full page load SHALL show "Pause" again.

#### Scenario: Pause [unit]
- **WHEN** the user presses Pause and the page then dispatches an action
- **THEN** `configureStoreLog` was called with `{ recording: false }`, the button reads "Resume" with `aria-pressed="true"`, the live region says "Action recording paused" and no new row appears

#### Scenario: Pause in Chrome [e2e]
- **WHEN** the user presses Pause, clicks the fixture's store button twice, presses Resume and clicks it once
- **THEN** the log shows exactly one new action row
