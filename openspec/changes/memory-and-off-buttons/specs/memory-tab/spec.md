## ADDED Requirements

### Requirement: Title of Stop
While creations record, the title of the record button SHALL be "Stop recording creations (Ctrl+E)", not the one of "Record creations".

#### Scenario: While recording [unit]
- **WHEN** a creation recording runs
- **THEN** the button "Stop" has that title

## MODIFIED Requirements

### Requirement: Creation flame graph
After a recording the tab SHALL show the merged stacks as a top-down flame graph (width = recorded creations, outermost frame on top), with chips for the kind (All, Components, Views, Bindings, Subscriptions; a kind not found greyed, `aria-disabled`, titled "Not found in this app") and a chip "Framework" (off by default) that shows framework frames.

#### Scenario: Merge [unit]
- **WHEN** two binding stacks share their two outer frames and differ in the third
- **THEN** the graph has one node per shared frame with the summed count and two children

#### Scenario: Filter [unit]
- **WHEN** the user picks "Views"
- **THEN** only view stacks are counted and the root width equals the recorded view creations

### Requirement: Kind chips with sampled and created counts
The kinds SHALL be one group "Kind" of chips (`layer-chip` with `aria-pressed`, one pressed). Each kind SHALL read "<label> (<created>)" for the last recording, the label alone when none was created, or "<label> (<kept> of <created>)" when fewer kept a stack because recording hit its limit (All: the sums). When the picked kind has no kept stack the graph SHALL say "<n> <kind> created, no stacks kept: recording hit its limit." or, with none created, "No <kind> created while recording.".

#### Scenario: Chips [unit]
- **WHEN** the recording created 4 views and kept 1 stack because it hit its limit, and created no bindings
- **THEN** the Views button reads "Views (1 of 4)", the Bindings button reads "Bindings", and every kind button is a `layer-chip`

#### Scenario: Empty kind [unit]
- **WHEN** Views is picked, 4 views were created and no stack kept because recording hit its limit
- **THEN** the graph says "4 views created, no stacks kept: recording hit its limit."

### Requirement: Framework area from mapped files
The area of a "Framework (<area>)" cell SHALL come from the innermost framework frame of the stack whose file, as served or as mapped through the page's source map, names a known area; Vite dev server deps chunks (`/node_modules/.vite/deps/…`, with or without a `?v=` query) SHALL be mapped like any other file. Only when no frame names an area SHALL the cell read "Framework".

#### Scenario: Dev server deps stack names its area [unit]
- **WHEN** a view stack's frames are all in `/node_modules/.vite/deps/chunk-*.js` as served on the Vite dev server, the source map maps them to `@aurelia/*` files, and the chip "Framework" is off
- **THEN** the graph has one cell "Framework (<area>)" named after the innermost of those frames with a known area, not "Framework"

#### Scenario: Dev server deps frames mapped [e2e]
- **WHEN** on the v2 fixture served by the Vite dev server, the v2 production build and the v1 fixture the user records creations while showing the profile card and adding users, and stops, with the chip "Framework" off
- **THEN** every framework-only stack whose frames name an area is drawn as a "Framework (<area>)" cell, so no cell reads plain "Framework"

#### Scenario: Dev server in Chrome [manual]
- **WHEN** on the v2 fixture's Vite dev server the user records creations while showing the profile card and stops, with the chip "Framework" off
- **THEN** no framework-only cell reads plain "Framework"

### Requirement: Framework-only stacks and the creator
With the chip "Framework" off, a sampled stack with no app frame SHALL be drawn as one cell "Framework (<area>)", or "Framework" when the area is unknown, with no Sources or Editor action. A selected frame SHALL name its creator: "created by <function>() (<file>:<line>)" for the innermost app frame of the heaviest stack through it, or "created by the framework (<area>)".

#### Scenario: Framework-only stack [unit]
- **WHEN** a binding stack has only `@aurelia/runtime-html` frames and the chip is off
- **THEN** the graph has one cell "Framework (templating)" with the stack's count and no site

#### Scenario: Creator named [unit]
- **WHEN** a stack's innermost app frame is `App.toggleProfile` at `app.ts:42` and the user selects a cell on that stack
- **THEN** the detail reads "created by App.toggleProfile() (app.ts:42)"

#### Scenario: Framework frames recognised on both fixtures [e2e]
- **WHEN** on the v2 and the v1 fixture the user records creations while showing the profile card and stops
- **THEN** with the chip "Framework" off no cell is named after a framework function, and every cell is an app frame or a "Framework" cell

### Requirement: Creation frame detail
Each frame SHALL have a title with name, file, count, share and creator. A selected frame SHALL show a "Sources" `nav-action` for its site, and an "Editor" `nav-action` only when the frame is an app frame, in a row above the graph that is always there, so selecting does not move the graph.

#### Scenario: Frame opens in Sources [e2e]
- **WHEN** on the v2 fixture the user selects the App.addUser frame and activates "Sources"
- **THEN** Sources opens the fixture file at that line

#### Scenario: No editor on a framework frame [unit]
- **WHEN** the chip "Framework" is on and the user selects a frame from `node_modules/.vite/deps/aurelia.js`
- **THEN** the detail shows "Sources" and no "Editor"

### Requirement: Disabled leak check says why
While creations are recording, "Check for leaks" SHALL be disabled (`aria-disabled`, still in the tab order) with the title "Stop recording creations first"; otherwise it SHALL have no such title.

#### Scenario: Recording creations [unit]
- **WHEN** the user starts recording creations
- **THEN** "Check for leaks" is disabled and titled "Stop recording creations first"

#### Scenario: Reached by keyboard [unit]
- **WHEN** creations record and the user tabs to "Check for leaks" and presses Enter
- **THEN** the button has the focus and no check starts
