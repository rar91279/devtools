## MODIFIED Requirements

### Requirement: Memory states
Before the first snapshot the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed. To find what leaks, use Check for leaks." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components" shows "+1" under Change and no line mentions Aurelia 2

### Requirement: Creation scope note
The title of "Record creations" SHALL read "Record where components, views, bindings and subscriptions are created. Slows the page until Stop. (Ctrl+E)". When a recording was capped, the section SHALL say "Stacks stopped at the limit; totals are still exact." No other explaining text SHALL show.

#### Scenario: Note [unit]
- **WHEN** the Memory tab renders before any recording
- **THEN** the button has that title and no explaining text about creations is shown

### Requirement: Memory notes only where they apply
There SHALL be no creations explanation in the tab. While the leak check is open the Memory toolbar SHALL NOT be rendered.

#### Scenario: Visit after recording [unit]
- **WHEN** the Memory tab shows recorded creations on a page that is not cross-origin isolated
- **THEN** the creations explanation is not rendered, there is no Page memory row and no line under the table

### Requirement: Creations section header
The creations block SHALL be a shared collapsible section named "Where objects are created": a `section-header` button with `aria-expanded`, a disclosure and the title in sentence case (no uppercase transform), open by default. It SHALL show only while creations are recorded or read, with a result, or with a message such as "Recording stopped: page reloaded". Starting Record creations SHALL open it. No other Memory heading SHALL be uppercase.

#### Scenario: Header [unit]
- **WHEN** the Memory tab shows a creation recording
- **THEN** the region "Where objects are created" has a button with `aria-expanded="true"` whose `.section-title` reads "Where objects are created", and the tab has no `h2`

#### Scenario: Collapse and record [unit]
- **WHEN** the user collapses the section and then presses Record creations
- **THEN** the section is open again

#### Scenario: Nothing recorded [unit]
- **WHEN** the Memory tab opens, or the user clears it
- **THEN** there is no section "Where objects are created"

#### Scenario: Reload while recording [unit]
- **WHEN** the page reloads while creations are recorded
- **THEN** the section shows only "Recording stopped: page reloaded", and Clear removes it

### Requirement: Memory toolbar
The Memory toolbar SHALL have, in this order, "Record creations", "Clear" (Ctrl+L, clears snapshots, creations and the message of a recording that ended, disabled without any of them), "Take snapshot", "Collect garbage" and "Check for leaks". "Collect garbage" SHALL have the title "Runs a full garbage collection. It may print an empty list in the Console.", announce "Garbage collected", and not be rendered without the DevTools Command Line API.

#### Scenario: Collect garbage [e2e]
- **WHEN** the user presses "Collect garbage" in real DevTools
- **THEN** "Garbage collected" is announced, the Aurelia panel stays shown and the Console has one more message

#### Scenario: Collect garbage call [unit]
- **WHEN** the user presses "Collect garbage"
- **THEN** the eval string runs `queryObjects`

#### Scenario: Clear both [unit]
- **WHEN** two snapshots and a creation recording are shown and the user presses Ctrl+L
- **THEN** the table and the flame graph are gone and "Snapshots and creations cleared" is announced
