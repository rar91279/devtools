# memory-tab Specification

## Purpose

The Memory tab of the Aurelia panel takes snapshots of the hook's memory counts, shows them as columns with a Change column against the previous snapshot, collects garbage through the DevTools Command Line API, and shows page memory only on cross-origin isolated pages.

## Requirements

### Requirement: Memory toolbar
The Memory toolbar SHALL have, in this order, "Check for leaks", "Record creations", "Clear" (Ctrl+L, clears snapshots, creations and the message of a recording that ended, disabled without any of them), "Take snapshot" and "More actions" with "Collect garbage" in it. "Collect garbage" SHALL have the title "Runs a full garbage collection. It may print an empty list in the Console.", announce "Garbage collected", and neither it nor its menu be rendered without the DevTools Command Line API.

#### Scenario: Collect garbage [e2e]
- **WHEN** the user presses "Collect garbage" in real DevTools
- **THEN** "Garbage collected" is announced, the Aurelia panel stays shown and the Console has one more message

#### Scenario: Collect garbage call [unit]
- **WHEN** the user presses "Collect garbage"
- **THEN** the eval string runs `queryObjects`

#### Scenario: Clear both [unit]
- **WHEN** two snapshots and a creation recording are shown and the user presses Ctrl+L
- **THEN** the table and the flame graph are gone and "Snapshots and creations cleared" is announced

#### Scenario: Order [unit]
- **WHEN** the tab opens in real DevTools
- **THEN** the buttons are Check for leaks, Record creations, Clear, Take snapshot and More actions, and Collect garbage is only in the menu

### Requirement: Counts table
Each "Take snapshot" SHALL add a column "Snapshot <n>" to a table with the rows Components, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes and Window and document listeners, and a last column "Change" comparing the last two snapshots as "+<n>" or "−<n>", or "–" when the values are equal or either is unknown; rows without a change SHALL be muted. At most 10 snapshot columns SHALL be kept.

#### Scenario: One more card [unit]
- **WHEN** two snapshots differ by one `user-card`
- **THEN** "Components" shows "+1" under Change and a row with equal values shows "–"

#### Scenario: Unchanged rows muted [unit]
- **WHEN** two snapshots differ only in Components
- **THEN** the Components row is not muted and every other row has the muted class

### Requirement: Page memory row
On cross-origin isolated pages the table SHALL have a row "Page memory" with "<n> MB (measured by Chrome)", or "Measuring… Chrome measures at its next garbage collection, up to 20 s." while measuring. Otherwise there SHALL be no such row and no text about page memory.

#### Scenario: Not isolated [unit]
- **WHEN** the snapshot reports `pageMemory: { state: 'not-isolated' }`
- **THEN** there is no "Page memory" row and no "cross-origin isolated" text in the tab

### Requirement: Memory states
Before the first snapshot and while no creations are recorded or shown the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed. To find what leaks, use Check for leaks." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components" shows "+1" under Change and no line mentions Aurelia 2

#### Scenario: Only creations [unit]
- **WHEN** a creation recording ended and no snapshot was taken
- **THEN** the first-run text is gone

### Requirement: Memory narrow layout
Below 480px tab width the table SHALL show only the last two snapshot columns and Change, the toolbar SHALL wrap, and the tab SHALL have no horizontal scroll.

#### Scenario: 360 px [unit]
- **WHEN** three snapshots exist and the tab is 360px wide
- **THEN** only Snapshot 2, Snapshot 3 and Change are shown

### Requirement: First snapshot summary
After the first snapshot the Memory tab SHALL show one line above the counts table: `On the page: <n> components, <n> bindings. Most used: <name> (<n> instances), …` with the five most frequent component names; a name counted once SHALL show without a count.

#### Scenario: First snapshot [unit]
- **WHEN** the first snapshot counts 3 `user-card`, 2 `counter` and 1 `app`, 6 components and 40 bindings
- **THEN** the line reads `On the page: 6 components, 40 bindings. Most used: user-card (3 instances), counter (2 instances), app.`

### Requirement: Change summary
With two or more snapshots the line SHALL read `Since snapshot <n>: ` followed by every count row that changed between the last two snapshots, in table order, as `+<n> <measure>` or `−<n> <measure>` (singular for 1). Components SHALL be followed by up to five changed names in brackets, largest change first, as `<name> +<n>`. Without any change it SHALL read `Nothing changed since snapshot <n>.`

#### Scenario: One more card [unit]
- **WHEN** the second snapshot has one more `user-card` and 12 more bindings
- **THEN** the line reads `Since snapshot 1: +1 component (user-card +1), +12 bindings.`

#### Scenario: One more card in Chrome [e2e]
- **WHEN** the user takes a snapshot, presses Add User and takes another in real DevTools
- **THEN** the line starts with `Since snapshot 1: +1 component (user-card +1)`

### Requirement: Summary names open Components search
Each component name in the Memory summary SHALL be a link titled "Search <name> in Components" that opens the Components tab with the name in its search. The summary's text, as read and announced, SHALL stay the same sentence.

#### Scenario: Most used name [unit]
- **WHEN** the first snapshot's summary names `user-card` and the user activates it
- **THEN** the shell's `searchComponents` is called with "user-card"

### Requirement: Disabled leak check says why
While creations are recording, "Check for leaks" SHALL be disabled (`aria-disabled`, still in the tab order) with the title "Stop recording creations first". While the Profiler records, it SHALL be disabled the same way with the title "Stop recording in the Profiler first: it keeps removed components in memory". Otherwise it SHALL have no such title.

#### Scenario: Profiler records [unit]
- **WHEN** the Profiler records and the user clicks "Check for leaks"
- **THEN** no check starts and the title names the Profiler; after Stop the button works

#### Scenario: Recording creations [unit]
- **WHEN** the user starts recording creations
- **THEN** "Check for leaks" is disabled and titled "Stop recording creations first"

#### Scenario: Reached by keyboard [unit]
- **WHEN** creations record and the user tabs to "Check for leaks" and presses Enter
- **THEN** the button has the focus and no check starts

### Requirement: Every snapshot finishes measuring
The Memory tab SHALL apply each page memory answer to every snapshot still measuring, so a second snapshot does not leave the first at "Measuring…". Clear SHALL be disabled while a snapshot is being taken.

#### Scenario: Two snapshots while measuring [unit]
- **WHEN** snapshot 1 is measuring, snapshot 2 is taken and the next poll answers with a measured page memory
- **THEN** both snapshots show that page memory and polling stops

#### Scenario: Clear while taking [unit]
- **WHEN** a snapshot is being taken
- **THEN** the Clear button is disabled

### Requirement: Record creations
The Memory toolbar SHALL have a toggle "Record creations" (`aria-pressed`, Ctrl+E) that starts and stops creation sampling and reads "Stop" while recording; it is disabled while Check for leaks is open, and Check for leaks SHALL be disabled while it records. The creation totals SHALL be in the status bar ("Recording…" first while recording), not in a sentence. A page reload SHALL stop it and say "Recording stopped: page reloaded".

#### Scenario: Record and stop [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses "Record creations", adds a user card (or the v1 equivalent) and presses it again
- **THEN** the button read "Stop" while recording and "Record creations" after, the status bar shows totals above zero for components, views and bindings, and the section shows a flame graph

#### Scenario: Stop label [unit]
- **WHEN** a creation recording runs
- **THEN** the record button's text is "Stop" and it is pressed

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

### Requirement: Creation frame detail
Each frame SHALL have a title with name, file, count, share and creator. A selected frame SHALL show a "Sources" `nav-action` for its site, and an "Editor" `nav-action` only when the frame is an app frame, in a row above the graph that is always there, so selecting does not move the graph.

#### Scenario: Frame opens in Sources [e2e]
- **WHEN** on the v2 fixture the user selects the App.addUser frame and activates "Sources"
- **THEN** Sources opens the fixture file at that line

#### Scenario: No editor on a framework frame [unit]
- **WHEN** the chip "Framework" is on and the user selects a frame from `node_modules/.vite/deps/aurelia.js`
- **THEN** the detail shows "Sources" and no "Editor"

### Requirement: Title of Stop
While creations record, the title of the record button SHALL be "Stop recording creations (Ctrl+E)", not the one of "Record creations".

#### Scenario: While recording [unit]
- **WHEN** a creation recording runs
- **THEN** the button "Stop" has that title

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

### Requirement: Creation flame labels
The creation flame SHALL leave out the creator line when the creator is the selected frame, and SHALL render no label in a cell too narrow for it (the title keeps the name).

#### Scenario: Narrow cell [unit]
- **WHEN** a cell is narrower than the label minimum
- **THEN** it has no text and its title names the frame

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

### Requirement: Columns button at the end of the header row
The counts table's Columns button SHALL sit at the right end of the header row, as in the other tables, not inside the Measure header cell, and the Measure column handle SHALL keep working.

#### Scenario: Place [e2e]
- **WHEN** the Memory tab shows two snapshots on the v2 fixture
- **THEN** the Columns button's right edge is within 8 px of the header row's right edge, and the "Measure" text and the button do not overlap
