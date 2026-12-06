## ADDED Requirements

### Requirement: Pause and resume
The Store toolbar SHALL show "Pause" (title "Pause recording actions", `aria-pressed="false"`) after "Dispatch…" and before "Clear". Pressing it SHALL turn recording off in the page, show "Resume" (title "Resume recording actions", `aria-pressed="true"`) and announce "Action recording paused"; pressing Resume SHALL turn it on and announce "Action recording resumed". A full page load SHALL show "Pause" again.

#### Scenario: Pause [unit]
- **WHEN** the user presses Pause and the page then dispatches an action
- **THEN** `configureStoreLog` was called with `{ recording: false }`, the button reads "Resume" with `aria-pressed="true"`, the live region says "Action recording paused" and no new row appears

#### Scenario: Pause in Chrome [e2e]
- **WHEN** the user presses Pause, clicks the fixture's store button twice, presses Resume and clicks it once
- **THEN** the log shows exactly one new action row

### Requirement: State over budget
A selected row whose state was dropped for the size budget SHALL show "State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first." in the state pane, and "Jump to this state" SHALL be disabled with the title "The state after this action was not kept". A row with `tooLarge` SHALL show no change count, and its State changes section SHALL say "Too large to compare (over 1 MB).".

#### Scenario: Dropped state [unit]
- **WHEN** a record with `stateDropped: true` is selected
- **THEN** the state pane text is exactly "State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first." and Jump is disabled with that title

#### Scenario: Too large [unit]
- **WHEN** a record with `tooLarge: true` is selected
- **THEN** the State changes section says "Too large to compare (over 1 MB)."
