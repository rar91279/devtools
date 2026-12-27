## ADDED Requirements

### Requirement: One detail head
Every detail pane of a tab SHALL start with the shared head: a bar of 26 px in the toolbar colour, the name in bold 8 px from the edge with an optional muted text behind it, and the actions at the right end. A name that does not fit SHALL be cut, with its full text as title. Actions that do not fit beside the name SHALL take a line of their own, from the left, or at the right end if they hold a menu. The inspector's header SHALL have the same height, edge and colour.

#### Scenario: Same head [unit]
- **WHEN** the templates of all tabs with a detail pane are read
- **THEN** each uses the shared head and none has a bar of its own

#### Scenario: Same measures [e2e]
- **WHEN** a row is selected in each tab
- **THEN** its bar is 26 px high and its name starts at 8 px, on the Aurelia 2 and the Aurelia 1 fixture

#### Scenario: Menu beside a long title [e2e]
- **WHEN** a Timeline event has a title so long that the actions wrap, and "More actions" is opened
- **THEN** the whole menu lies inside the detail pane

### Requirement: Second line of a detail head
A head with a second text line (Timeline, Problems, Profiler) SHALL put it below the bar on the same edge, and its name SHALL wrap instead of being cut.

#### Scenario: Long problem [unit]
- **WHEN** a head has a second text line
- **THEN** the line stands below the bar and the name wraps

### Requirement: Cause inside its section
"Caused by" SHALL stand inside the section it belongs to: Details in the Timeline, "Published from" in Messaging, "Dispatched from" in the Store. While that section has only the button that turns recording on, the line SHALL show below it.

#### Scenario: Cause of a message [unit]
- **WHEN** a message with a cause and without a stack is selected
- **THEN** "Caused by" stands in the section "Published from"

## MODIFIED Requirements

### Requirement: Single choices and detail headers
Pressed chips (`aria-pressed`) SHALL be used only for choices that can be combined; a single choice SHALL be a segmented group like Waterfall/Ranked, and an on/off option in a toolbar SHALL be one toggle button. A detail SHALL start with the shared head ("One detail head"), then, where it has one, a muted "time · type" line, with no generic heading such as "Selected row".

#### Scenario: Profiler detail [unit]
- **WHEN** a Profiler row is selected
- **THEN** the detail's first heading is the row's name, no element reads "Selected row", and the region's accessible name is "Selected row"

#### Scenario: By component or by instance [unit]
- **WHEN** Ranked is shown
- **THEN** "By component" and "By instance" are a segmented group in the toolbar, one of them pressed, and no checkbox for it exists

### Requirement: Detail toolbar model
A detail pane SHALL have one toolbar row, its head, in the order: name and summary, in-panel actions, open-actions (Sources, Editor) at the right end, then a "More actions" menu (`more-menu`) for rare actions when it has any. Blocks below SHALL be collapsible `.section`s like the Inspector's.

#### Scenario: Timeline detail [unit]
- **WHEN** a click row is selected in the Timeline
- **THEN** its detail has one action row with "Select in Components" and a "More actions" button whose menu holds "Exclude this event", and no Component section
