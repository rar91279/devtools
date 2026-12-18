## MODIFIED Requirements

### Requirement: Memory toolbar
The Memory toolbar SHALL have, in this order, "Record creations", "Clear" (Ctrl+L, clears snapshots and creations, disabled without either), "Take snapshot", "Collect garbage" and, on Aurelia 2, "Check for leaks". "Collect garbage" SHALL have the title "Runs a full garbage collection. It may print an empty list in the Console.", announce "Garbage collected", and not be rendered without the DevTools Command Line API. The status bar SHALL show "N snapshots".

#### Scenario: Collect garbage [e2e]
- **WHEN** the user presses "Collect garbage" in real DevTools
- **THEN** "Garbage collected" is announced, the Aurelia panel stays shown and the Console has one more message

#### Scenario: Collect garbage call [unit]
- **WHEN** the user presses "Collect garbage"
- **THEN** the eval string runs `queryObjects`

#### Scenario: Clear both [unit]
- **WHEN** two snapshots and a creation recording are shown and the user presses Ctrl+L
- **THEN** the table and the flame graph are gone and "Snapshots and creations cleared" is announced

### Requirement: Counts table
Each "Take snapshot" SHALL add a column "Snapshot <n>" to a table with the rows Components on the page, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes in the app and Window and document listeners, and a last column "Change" comparing the last two snapshots as "+<n>" or "−<n>", or "–" when the values are equal or either is unknown; rows without a change SHALL be muted. At most 10 snapshot columns SHALL be kept.

#### Scenario: One more card [unit]
- **WHEN** two snapshots differ by one `user-card`
- **THEN** "Components on the page" shows "+1" under Change and a row with equal values shows "–"

### Requirement: Record creations
The Memory toolbar SHALL have a toggle "Record creations" (`aria-pressed`, Ctrl+E) that starts and stops creation sampling and reads "Stop" while recording; it is disabled while Check for leaks is open, and Check for leaks SHALL be disabled while it records. The creation totals SHALL be in the status bar ("Recording…" first while recording), not in a sentence. A page reload SHALL stop it and say "Recording stopped: page reloaded".

#### Scenario: Record and stop [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses "Record creations", adds a user card (or the v1 equivalent) and presses it again
- **THEN** the button read "Stop" while recording and "Record creations" after, the status bar shows totals above zero for components, views and bindings, and the section shows a flame graph

#### Scenario: Stop label [unit]
- **WHEN** a creation recording runs
- **THEN** the record button's text is "Stop" and it is pressed
