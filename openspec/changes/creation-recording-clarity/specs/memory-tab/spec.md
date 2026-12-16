## ADDED Requirements

### Requirement: Kind chips with sampled and created counts
Each kind chip of the creation flame graph SHALL read "<label> <sampled> of <created>" for the last recording (All: the sums). When the picked kind has no sampled stack the graph SHALL say "<n> <kind> created, none sampled (1 in 10). Record longer, or pick another kind." or, with none created, "No <kind> created while recording.".

#### Scenario: Chips [unit]
- **WHEN** the recording created 4 views and sampled 1
- **THEN** the Views chip reads "Views 1 of 4"

#### Scenario: Empty kind [unit]
- **WHEN** Views is picked, 4 views were created and none sampled
- **THEN** the graph says "4 views created, none sampled (1 in 10). Record longer, or pick another kind."

### Requirement: Framework-only stacks and the creator
With "Hide framework frames" on, a sampled stack with no app frame SHALL be drawn as one cell "Framework (<area>)", or "Framework" when the area is unknown, with no Sources or Editor action. A selected frame SHALL name its creator: "created by <function>() (<file>:<line>)" for the innermost app frame of the heaviest stack through it, or "created by the framework (<area>)".

#### Scenario: Framework-only stack [unit]
- **WHEN** a binding stack has only `@aurelia/runtime-html` frames and hiding is on
- **THEN** the graph has one cell "Framework (templating)" with the stack's count and no site

#### Scenario: Creator named [unit]
- **WHEN** a stack's innermost app frame is `App.toggleProfile` at `app.ts:42` and the user selects a cell on that stack
- **THEN** the detail reads "created by App.toggleProfile() (app.ts:42)"

#### Scenario: Framework frames recognised on both fixtures [e2e]
- **WHEN** on the v2 and the v1 fixture the user records creations while showing the profile card and stops
- **THEN** with "Hide framework frames" on no cell is named after a framework function, and every cell is an app frame or a "Framework" cell

## MODIFIED Requirements

### Requirement: Record creations
The Memory toolbar SHALL have a toggle "Record creations" (`aria-pressed`) that starts and stops creation sampling and reads "Stop" while recording, as Timeline and Profiler do; it is disabled while Check for leaks is open, and Check for leaks SHALL be disabled while a recording runs. While recording the section "Where objects are created" SHALL say "Recording…" with live totals; a page reload SHALL stop it and say "Recording stopped: page reloaded".

#### Scenario: Record and stop [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses "Record creations", adds a user card (or the v1 equivalent) and presses it again
- **THEN** the button read "Stop" while recording and "Record creations" after, and the section shows totals above zero for components, views and bindings and a flame graph

#### Scenario: Stop label [unit]
- **WHEN** a creation recording runs
- **THEN** the record button's text is "Stop" and it is pressed

### Requirement: Creation frame detail
Each frame SHALL have a title with name, file, count, share and creator. A selected frame SHALL show a "Sources" `nav-action` for its site, and an "Editor" `nav-action` only when the frame is an app frame, in a row above the graph that is always there, so selecting does not move the graph.

#### Scenario: Frame opens in Sources [e2e]
- **WHEN** on the v2 fixture the user selects the App.addUser frame and activates "Sources"
- **THEN** Sources opens the fixture file at that line

#### Scenario: No editor on a framework frame [unit]
- **WHEN** "Hide framework frames" is off and the user selects a frame from `node_modules/.vite/deps/aurelia.js`
- **THEN** the detail shows "Sources" and no "Editor"
