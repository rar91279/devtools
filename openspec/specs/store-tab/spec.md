# store-tab Specification

## Purpose

The Store tab of the Aurelia DevTools panel shows `@aurelia/state` stores (Aurelia 2) and the `aurelia-store` store (Aurelia 1): a store select when there are several stores, the action log, the state after any action as an expandable tree, and time travel with Jump to state.

## Requirements

### Requirement: Store tab placement
The Store tab SHALL exist only in the Aurelia panel, never in the Elements sidebar, and only while an app of the inspected frame has a store (see `devtools-panel` "Tabs the page can use"). Its layout SHALL use the shared split pane: store picker and action log on the left (top when stacked), state of the selected entry on the right (bottom when stacked). The status bar SHALL show "N actions" for this page and "N actions before reload" for kept earlier actions.

#### Scenario: Tab is in the panel only
- **WHEN** `panel.html` and `sidebar.html` are loaded with a debug host that reports a store
- **THEN** the panel has a `tab` named "Store" whose panel contains a `listbox` named "Actions for store default", and the sidebar has neither

#### Scenario: No store
- **WHEN** `getApps()` reports no store for any app
- **THEN** the panel has no Store tab

#### Scenario: Narrow panel stacks
- **WHEN** the panel is narrower than 720px
- **THEN** the action log and the state pane are stacked vertically with a `separator` between them, and the page has no horizontal scroll

### Requirement: Store toolbar without Reset
The Store toolbar SHALL not offer a Reset action, and Shift+R SHALL do nothing. Going back to the initial state SHALL be done by selecting `@init` and using Jump to state.

#### Scenario: No reset [unit]
- **WHEN** the Store toolbar renders and the user presses Shift+R in the tab
- **THEN** there is no "Reset" button and no `storeReset` call

### Requirement: Filter shows matching actions
A "Filter actions" field with the `.*` toggle (remembered as `au-devtools.filter-regex.store`) SHALL show only the rows whose label matches. It SHALL change what is shown, not what is recorded. Row 0 (`@init`) SHALL stay only while the filter is empty or matches it, an invalid pattern SHALL hide nothing, and keyboard navigation SHALL move over the shown rows only. There SHALL be no "Hide matching" toggle.

#### Scenario: Show only increments [unit]
- **WHEN** the log has `increment`, `addItem` and `increment` and the filter is `incr`
- **THEN** the log shows both `increment` rows, the count reads "2 matches", and no "Hide matching" button exists

### Requirement: Store select only with several stores
With two or more stores the tab SHALL show a select labelled "Store"; with one store it SHALL show no store name. The tab SHALL select `default` when present, else the first store.

#### Scenario: Single store [unit]
- **WHEN** the snapshot lists only `default`
- **THEN** no "Store" select and no "Store: default" text is shown

#### Scenario: Switching stores [unit]
- **WHEN** the snapshot lists `default` and `cart` and the user selects `cart`
- **THEN** the host is asked for the `cart` snapshot and the log is labelled "Actions for store cart"

### Requirement: Current row in words
The row whose state the page holds SHALL have `aria-current="true"` and its accessible name SHALL contain "current state"; it SHALL show a visible "current" label only when it is not the newest row (after a jump). Rows after it SHALL be muted, named "after current state", and stay in the log. Show in Timeline SHALL not be rendered for `@init`.

#### Scenario: After a jump back [unit]
- **WHEN** the page is at row 1 of 3
- **THEN** row 1 shows "current", rows 2 and 3 are muted and named "after current state"

#### Scenario: No time travel [unit]
- **WHEN** the newest row is current
- **THEN** no row shows the "current" label and the newest row has `aria-current="true"`

### Requirement: Store empty text
With only `@init`, the log SHALL show `@init` and "Only the initial state so far. Actions the app dispatches appear here.". Without a store the tab SHALL show "No store found" with one line naming `@aurelia/state` on Aurelia 2 and `aurelia-store` on Aurelia 1.

#### Scenario: Only init [unit]
- **WHEN** the snapshot has only `@init`
- **THEN** the log shows `@init` and "Only the initial state so far. Actions the app dispatches appear here."

#### Scenario: Aurelia v1 without aurelia-store [unit]
- **WHEN** the detected version is 1 and the snapshot has `status: 'none'`
- **THEN** the tab shows "No store found" with help that names `aurelia-store`

### Requirement: Action log rows
The log SHALL show one row per recorded action, newest first, so row 0 is at the bottom: index, action label and local time with milliseconds (`HH:MM:SS.mmm`, like Timeline, Messaging and Router). Row 0 SHALL be `@init`, or `@attached` when `timeTravel` is `false`. The label SHALL be `action.type` when it is a string, else `action.name`, else the action itself when it is a string, else the formatted value.

#### Scenario: Two actions in the fixture
- **WHEN** the snapshot has `@init` and two fixture actions
- **THEN** the listbox has three `option` rows, in order the second action, the first action and `@init`, each with a time

#### Scenario: Label rules
- **WHEN** actions are `{ type: 'add' }`, `{ name: 'toggle' }`, `'reset'` and `{ value: 1 }`
- **THEN** their labels are `add`, `toggle`, `reset` and the formatted value of `{ value: 1 }`

#### Scenario: Time text [unit]
- **WHEN** an action is recorded at 23:59:52.734
- **THEN** its row shows `23:59:52.734`, on Aurelia 1 and Aurelia 2

### Requirement: Live action rows
Each `store-action` event for the shown store SHALL append a row without a manual refresh. If the current row was selected, the selection SHALL move to the new row; otherwise selection and scroll position SHALL stay. New rows SHALL NOT be announced individually.

#### Scenario: Following the head
- **WHEN** the newest row is selected and a `store-action` event arrives
- **THEN** a row is appended and becomes selected

#### Scenario: Looking at history
- **WHEN** row 1 of 3 is selected and a `store-action` event arrives
- **THEN** a row is appended and row 1 stays selected

#### Scenario: Gap in received events
- **WHEN** an event arrives whose index is more than one above the last row, or a batch reports `dropped > 0`
- **THEN** a row "N actions not recorded" is shown at the gap

### Requirement: State tree
The state pane SHALL show the state after the selected row as an expandable tree with copy-value, using the existing property list. Expanding a node SHALL NOT call the host. Expanded paths SHALL stay expanded when the selection changes. The pane SHALL show the action payload in a section collapsed by default, hidden for `@init`. Values SHALL be read-only except as "Edit a state value" allows.

#### Scenario: Expand a nested value
- **WHEN** a row whose state contains an array of objects is selected and the user expands the array
- **THEN** its items are shown and no host method is called

#### Scenario: Expansion survives selection
- **WHEN** `todos` is expanded and the user selects another row
- **THEN** `todos` is still expanded

#### Scenario: Read only
- **WHEN** a row that is not current is selected
- **THEN** no value has an edit control, a string, number, boolean or null value's title is the value followed by "Jump to this row to edit its state." on a second line, and an object or array value's title is only the value

#### Scenario: State not sent with the event
- **WHEN** a row whose record has `stateOmitted: true` is selected
- **THEN** the tab calls `getStoreState(name, index)` once and shows the result

#### Scenario: State no longer kept
- **WHEN** `getStoreState` returns `{ error: 'not-kept' }`
- **THEN** the state pane shows "This store does not keep the state of past actions." and Jump to state is disabled for that row

### Requirement: State changes per action
Each row whose record has a nonzero `changes` count SHALL show the bare count N in the Changes column (title "N state paths changed"; singular for 1; the row's accessible name contains "N changes"). For a selected row that has `prev`, the state pane SHALL show a "Changes" section above the state, open by default and collapsible. Row 0 SHALL have no section. An omitted previous state SHALL be fetched with `getStoreState` once.

#### Scenario: Previous state dropped
- **WHEN** the selected record's `prev` is no longer in the log
- **THEN** the Changes section says "Changes unavailable: the previous state was not kept."

### Requirement: Changes section rows
The Changes section SHALL list the paths that differ between the state of record `prev` and the selected state, one row each: `+` (added), `−` (removed) or `~` (changed) with `aria-label` "added", "removed" or "changed", the path in monospace (`items[2]`, `user.token`) and a short value preview (`old → new` for changes). At most 200 paths SHALL be listed, followed by "and N more".

#### Scenario: Increment on the fixture
- **WHEN** the fixture dispatched `increment` and the user selects its row
- **THEN** the row shows "1 change" and the Changes section lists `~ count: 0 → 1`

### Requirement: Path and value of a change
A row that names a path and its value SHALL read "<path>: <value>".

#### Scenario: Added item [unit]
- **WHEN** an action added "item" at `items[0]`
- **THEN** the row reads `items[0]: "item"`

### Requirement: Changes section without rows
With no difference the Changes section SHALL say "No state change"; when the previous state is no longer kept it SHALL say "Changes unavailable: the previous state was not kept."

#### Scenario: Same state
- **WHEN** the selected action left the state as it was
- **THEN** the Changes section says "No state change"

### Requirement: Jump to state
"Jump to state" SHALL call `storeJumpTo(store, index)` for the selected row. It SHALL be a button in the state pane header while the selected row is not current, with the title "Jump to state (Alt+Enter in the list)", and Alt+Enter on that row. A click, Enter and a double-click SHALL NOT change the page. On success the current marker SHALL move and the live region SHALL announce "Page state set to #N <label>".

#### Scenario: Jump from the button
- **WHEN** row 1 is selected while row 2 is current and the user activates "Jump to state"
- **THEN** the host receives `storeJumpTo('default', 1)`, row 1 becomes current and the live region announces "Page state set to #1 <label>"

#### Scenario: Jump with the keyboard
- **WHEN** row 1 has focus and the user presses Enter, or double-clicks it
- **THEN** row 1 is selected, the host receives no `storeJumpTo` and the page keeps its state

#### Scenario: Button hidden on the current row
- **WHEN** the selected row is current
- **THEN** no "Jump to state" button is shown

#### Scenario: End to end on the fixture
- **WHEN** the production fixture dispatched two actions and the tab jumps to row 1
- **THEN** the fixture DOM shows the state after the first action

#### Scenario: Alt+Enter [unit]
- **WHEN** row 1 has focus while row 2 is current and the user presses Alt+Enter
- **THEN** the host receives `storeJumpTo('default', 1)` once

#### Scenario: Alt+Enter without effect [unit]
- **WHEN** the row is current, or the store has no time travel, and the user presses Alt+Enter
- **THEN** the host receives no `storeJumpTo`

### Requirement: Clear log
"Clear action log" (visible text "Clear", disabled while only row 0 is there) SHALL remove the rows from the tab only and never call the page. Afterwards the log SHALL hold one row `@cleared` with the current state, and focus SHALL move to the log. Ctrl/Cmd+L SHALL do the same (button title "Clear action log (Ctrl+L)"); Ctrl/Cmd+K SHALL NOT clear the log.

#### Scenario: Clear keeps the page
- **WHEN** the user activates "Clear action log"
- **THEN** no host method is called, the log has one row `@cleared`, and the page state is unchanged

### Requirement: Dispatch an action
A "Dispatch…" text button in the action log toolbar (`aria-label` "Dispatch an action", title "Dispatch an action to the selected store") SHALL open an inline editor below the toolbar, styled like the Messaging "Publish…" editor. For `@aurelia/state` it SHALL have a textarea "Action (JSON)" prefilled `{ "type": "" }`; for `aurelia-store` a select "Action" with the registered action names (`actionNames` of the snapshot) and a textarea "Arguments (JSON array)" prefilled `[]`.

#### Scenario: Dispatch on Aurelia 2
- **WHEN** the user dispatches `{ "type": "increment" }` on the fixture
- **THEN** the page count becomes 1 and the log shows an `increment` row

#### Scenario: Dispatch on Aurelia 1
- **WHEN** the user picks `addTodo` and dispatches `["From DevTools"]` on the Aurelia 1 fixture
- **THEN** the page shows one more todo and the log shows an `addTodo` row

### Requirement: Dispatch editor actions
In the Dispatch editor, "Dispatch" or Ctrl/Cmd+Enter SHALL call `storeDispatch(store, json, action?)`; "Cancel" or Escape SHALL close the editor. Invalid JSON SHALL show "Invalid JSON: <parser message>" under the field and send nothing; a `{ error }` result SHALL show "Could not dispatch the action: <message>". On success the editor SHALL close and the live region SHALL announce "Dispatched <label>". Tab shortcuts (Ctrl/Cmd+L) SHALL NOT fire while typing in the editor.

#### Scenario: Invalid JSON
- **WHEN** the field holds `{ type`
- **THEN** "Invalid JSON: …" is shown under it and the host is not called

### Requirement: Export and import state
The state pane SHALL offer "Export" (title "Download the shown state as JSON"), "Import…" (title "Replace the store state with JSON") and "Copy as test" as items of its "More actions" menu (see `devtools-panel` "Detail toolbar model"), after the buttons Jump to state and Show in Timeline. Export SHALL download the shown state, pretty-printed, as `<store>-state.json` through a Blob link from the panel; it SHALL be disabled while the shown state is not available.

#### Scenario: Export on the fixture
- **WHEN** the user selects the `increment` row and activates More actions, then Export
- **THEN** a file `default-state.json` with `{ "count": 1, "items": [] }` is downloaded

#### Scenario: Toolbar order [unit]
- **WHEN** a non-current row is selected
- **THEN** the state pane toolbar reads Jump to state, Show in Timeline, More actions, and the menu holds Export, Import… and Copy as test

### Requirement: Import state
Import SHALL open an inline editor "State (JSON)" prefilled with the shown state, with "Apply" (or Ctrl/Cmd+Enter) and "Cancel" (or Escape). Apply SHALL call `storeImport(store, json)`; invalid JSON SHALL show "Invalid JSON: <parser message>" and send nothing, a `{ error }` SHALL show "Could not import the state: <message>". On success the editor SHALL close, the live region SHALL announce "Store state replaced" and the snapshot SHALL be read again.

#### Scenario: Import on the fixture
- **WHEN** the user imports `{ "count": 5, "items": [] }`
- **THEN** the page shows 5 and the log's newest row is the current `@import`

### Requirement: Import opens a file
The import editor SHALL have a button "Open file…" that puts the text of a chosen file into the field and sends nothing; a file over 20 MB SHALL only show "This file is larger than 20 MB.". While the text holds the value "[hidden]", Apply and Ctrl/Cmd+Enter SHALL be off and the editor SHALL read "Some values were hidden when this was saved. Replace [hidden] first."

#### Scenario: Saved file [unit]
- **WHEN** the user opens a file with `{ "count": 5 }`
- **THEN** the field holds that text and the host received nothing

#### Scenario: Hidden value [unit]
- **WHEN** the text holds `"token": "[hidden]"`
- **THEN** Apply is off and the sentence is shown; after replacing it Apply is on

#### Scenario: Export and open [e2e]
- **WHEN** the user exports a state, opens the file and presses Apply, on both fixtures
- **THEN** the page shows that state

### Requirement: Import without time travel
Import SHALL be disabled with the title "Time travel is off: this store does not keep past states." when time travel is unavailable.

#### Scenario: Time travel off
- **WHEN** the selected store does not keep past states
- **THEN** "Import…" is disabled with the title "Time travel is off: this store does not keep past states."

### Requirement: Time travel disabled
When the snapshot reports `timeTravel: false`, Jump to state SHALL be disabled (`aria-disabled`, still in the tab order, the reason in its title) with a visible note "Time travel is off: this store does not keep past states."; the log and state tree SHALL still work.

#### Scenario: No time travel
- **WHEN** the snapshot has `timeTravel: false`
- **THEN** no row can be jumped to, and the note is shown

#### Scenario: Reached by keyboard [unit]
- **WHEN** the store keeps no past states and the user tabs to "Jump to state" and presses Enter
- **THEN** the button has the focus, its title says why, and nothing is sent to the page

### Requirement: Loading state
On first load the tab SHALL show "Loading store…" only if the snapshot takes longer than 300 ms. During refresh, store switch or jump it SHALL keep the old content dimmed with a progress bar, mark the tab panel `aria-busy="true"` and disable Jump to state until the call returns. A completed load SHALL be announced as "Load announcement on the selected tab" says.

#### Scenario: Slow first load
- **WHEN** the snapshot takes 500 ms
- **THEN** "Loading store…" appears after 300 ms and disappears when the snapshot arrives

#### Scenario: Load announcement
- **WHEN** a snapshot with `@init` and two actions arrives while the Store tab is selected
- **THEN** the live region announces "2 actions"

#### Scenario: Jump in flight
- **WHEN** a jump has been requested and has not returned
- **THEN** "Jump to state" is disabled and the tab panel has `aria-busy="true"`

### Requirement: Load announcement on the selected tab
When a snapshot load completes (first load, refresh or store switch) while the Store tab is the selected tab, the shell live region SHALL announce "N actions", where N is the number of log rows after row 0. A load made while another tab is selected, including the refresh when the panel is shown again, SHALL NOT announce. A Store tab that mounts while another tab or the Settings page is shown SHALL count as not selected from its first load.

#### Scenario: Store switch announced [unit]
- **WHEN** the user switches to a store with three actions while the Store tab is selected
- **THEN** the live region announces "3 actions"

#### Scenario: Panel shown on another tab [unit]
- **WHEN** the Store tab is mounted, Components is selected, and the panel is hidden and shown again
- **THEN** the Store tab reads one snapshot and the live region gets no "N actions"

#### Scenario: Mounted behind another tab or Settings [unit]
- **WHEN** the Store tab mounts while Components is selected, or while the Settings page is open, and "Aurelia performance track on" was just announced
- **THEN** its first snapshot load announces nothing and the live region still says "Aurelia performance track on"

#### Scenario: Other announcement kept [e2e]
- **WHEN** on the v2 fixture the user visits Store, selects Components, presses Alt+U, then hides and shows the panel
- **THEN** the live region still says "Track updates on" and no "N actions" was announced

### Requirement: Error state
A `{ error }` result SHALL show an inline notice with `role="alert"`, the message and a Retry button: in the left pane for snapshot errors, in the right pane for jump or reset errors. The existing content SHALL stay visible. A call that does not return within 2 s SHALL be treated as an error.

#### Scenario: Jump fails
- **WHEN** `storeJumpTo` returns `{ error: 'x' }`
- **THEN** the state pane shows an alert "Could not jump to #N" with Retry, and the current marker does not move

#### Scenario: Retry
- **WHEN** the user activates Retry after a failed snapshot
- **THEN** the snapshot is requested again

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row, Up to the next newer one, Home to the newest and End to row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL move the focus to the state of the selected row. No key of the log but Alt+Enter ("Jump to state") SHALL change the page. The shortcut list SHALL have a line for it. Shortcuts of the log SHALL apply only inside the Store tab; Ctrl+L follows "One Clear shortcut".

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** another tab is shown and the user presses Ctrl+L
- **THEN** the action log is not cleared

### Requirement: No work while hidden
While the panel is hidden the tab SHALL run no timers and SHALL NOT request snapshots. When shown again it SHALL request one snapshot of the shown store.

#### Scenario: Show after hide
- **WHEN** the panel is hidden, actions are dispatched, and the panel is shown again
- **THEN** exactly one snapshot request is made and the new actions appear

### Requirement: Plain branch label
Actions on an earlier branch SHALL be labelled "Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.".

#### Scenario: Branch after time travel [unit]
- **WHEN** the user jumps back and dispatches a new action
- **THEN** the older later actions carry that label

### Requirement: Show an action in the Timeline
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show in Timeline: <action>") that opens the Timeline tab at the row of that action, or at the row nearest to its time when the Timeline holds none. Its title SHALL be "Show this action in the Timeline, or the event nearest to it". For the `@init` row, and when the Timeline has no row within a second of the action, the button SHALL not be rendered. Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the Store row of that action

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** there is no "Show in Timeline" button

#### Scenario: Nothing recorded [unit]
- **WHEN** the Timeline has no rows
- **THEN** there is no "Show in Timeline" button

### Requirement: Show an action from the Timeline
A Store row of the page shown now SHALL offer "Show in Store" in the Timeline, titled "Show this action in the Store tab". It SHALL open the Store tab with the store and the action of that row selected and focused, and SHALL clear a filter that hides it. When the log no longer has the action, the panel SHALL announce "The Store log no longer has this action.". Rows from before a reload and of a loaded file SHALL not offer it. Aurelia 1 and Aurelia 2.

#### Scenario: Action shown [unit]
- **WHEN** a filter hides the action `increment` and "Show in Store" is pressed on its row
- **THEN** the filter is empty and the action is selected and focused

#### Scenario: Action gone [unit]
- **WHEN** the log no longer has the action
- **THEN** the announcement says so and the selection stays

### Requirement: Refresh store state
The status bar SHALL hold the shared Refresh button ("Refresh store state", "Read store state again from the page") while the Store tab is active; the Store toolbar SHALL hold none. It SHALL pull the store snapshot once and announce "<n> actions", on Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state).

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh store state" with 3 actions logged
- **THEN** the snapshot is pulled once and "3 actions" is announced

#### Scenario: Aurelia 1 store [e2e]
- **WHEN** the user opens the Store tab on the Aurelia 1 fixture and activates "Refresh store state"
- **THEN** the action log still lists the fixture's actions and no error notice is shown

### Requirement: Dispatched from
The Store detail SHALL show a section "Dispatched from" after "Payload" for every action except the entries the extension adds itself (`@init`, `@attached`, `@import`, `@cleared`), listing the stack's frames, each with a Sources link and an icon-only Editor button (`nav-action`), with the first app frame first.

#### Scenario: Frame opens Sources [e2e]
- **WHEN** the setting is on and the user clicks the fixture's "Store add item from code", selects the action and activates its first frame
- **THEN** Sources shows a file ending in `store-panel.ts`

### Requirement: Dispatched from without a stack
Without a stack and a cause the "Dispatched from" section SHALL stay collapsed with one line in its header: "Dispatched from the Store tab" for the tab's own Dispatch, "Dispatched from an AI agent" for an agent's, "Origin not recorded" while the setting is on, and only the button "Record where they come from" while it is off. It SHALL NOT link to Settings. The text SHALL come from the helper of Messaging "Published from".

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack and a cause is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from": no "Origin not recorded", no toggle and no body

#### Scenario: Setting on [unit]
- **WHEN** an action without a stack and a cause is selected while the setting is on
- **THEN** the section header reads "Origin not recorded", has `aria-expanded="false"` and no body

### Requirement: Pause and resume
The Store toolbar SHALL show "Pause" (title "Pause recording actions (Ctrl+E)", `aria-pressed="false"`) after "Dispatch…" and before "Clear". Pressing it SHALL turn recording off in the page, show "Resume" (title "Resume recording actions (Ctrl+E)", `aria-pressed="true"`) and announce "Action recording paused"; pressing Resume SHALL turn it on and announce "Action recording resumed". A full page load SHALL show "Pause" again.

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

### Requirement: Record origins from the Store
"Record where they come from" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on through `setOriginCapture(true)` and the pref `recordOrigins`, and the section SHALL then read "Origin not recorded · Dispatch again to record it".

#### Scenario: Record origins [unit]
- **WHEN** the user presses "Record where they come from"
- **THEN** the debug host calls `setOriginCapture(true)`, the pref `recordOrigins` is saved and the section says "Origin not recorded · Dispatch again to record it"

#### Scenario: Next action has a stack [e2e]
- **WHEN** the user presses "Record where they come from", clicks the fixture's "Store add item from code" and selects the new action
- **THEN** "Dispatched from" lists a frame in `store-panel.ts`

### Requirement: Edit a state value
On the current row of a store with time travel whose state is not too large, string, number, boolean and null values SHALL be editable with the inspector's edit control; objects and arrays SHALL not, and Add item, Add property and Delete SHALL not be offered. A commit SHALL call `storeEditState(store, path, value)`, then show the new "@edit <path>" row selected and current and announce "Page state changed: <path>". An error SHALL show "Could not set value: <error>" under the value.

#### Scenario: Edit count [unit]
- **WHEN** the user edits `count` to `5` on the current row
- **THEN** the host receives `storeEditState('default', ['count'], 5)`, a row "@edit count" is selected and current and "Page state changed: count" is announced

#### Scenario: Without time travel [unit]
- **WHEN** the store has no time travel
- **THEN** no value has an edit control

#### Scenario: Edit and undo in Chrome [e2e]
- **WHEN** the user edits `count` to 5 on the Aurelia 2 fixture, then jumps to the previous row
- **THEN** the page shows 5, then the old count

### Requirement: State tree groups large arrays
The State tree SHALL show an array with more than 100 items as group rows named like the inspector's (`[0 … 99]`, …) instead of cutting it, so every item can be reached. No "… <n> more" row SHALL be shown.

#### Scenario: Every item reachable [unit]
- **WHEN** the selected state has an array of 250 items and the user expands it, then `[200 … 249]`
- **THEN** item `249` is shown and there is no "more" row

#### Scenario: Groups stay open [unit]
- **WHEN** `[100 … 199]` is expanded and the user selects another row whose state has the same array
- **THEN** `[100 … 199]` is still expanded

### Requirement: Find in state
Above the State tree a field "Filter state" (title "Find keys and values in this state") SHALL find keys and string, number, boolean and null values that contain its text, case-insensitive. While it has text the tree SHALL show only matching rows and their ancestors, expanded, with the match marked. Escape SHALL clear it and restore the previous expansion.

#### Scenario: Value match [unit]
- **WHEN** the state is `{ users: [{ name: 'Ada' }, { name: 'Bob' }] }` and the user types `ada`
- **THEN** only `users`, `0` and `name` are shown and `Ada` is marked

#### Scenario: Key match [unit]
- **WHEN** the state is `{ count: 3, todos: [] }` and the user types `count`
- **THEN** only `count` is shown

#### Scenario: Escape restores [unit]
- **WHEN** `todos` was collapsed, the user types `ada` and presses Escape
- **THEN** the field is empty, all rows are back and `todos` is collapsed

#### Scenario: In Chrome [e2e]
- **WHEN** the user types `count` in Filter state on the v2 fixture's store, or `filter` on the v1 fixture's store
- **THEN** only that row is shown, the count reads "1 match" and the status bar reads "0 actions"

### Requirement: Find keeps a key match's children
In Filter state, a row that matches by key SHALL keep all its children in order: children holding a match expanded down to it, the other children shown collapsed and not marked. Counts and the 200 cap SHALL be unchanged.

#### Scenario: Key and descendant match [unit]
- **WHEN** the state is `{ user: { name: 'user1', tags: ['a'] } }` and the user types `user`
- **THEN** `user` is expanded with `name` (marked) and `tags` (collapsed, not marked), and the count reads "2 matches"

#### Scenario: Value-only parent [unit]
- **WHEN** the state is `{ list: { name: 'ada', age: 3 } }` and the user types `ada`
- **THEN** `list` shows only `name`

### Requirement: Find in state results
The search row SHALL show the count: "<n> matches" ("1 match"), "200+ matches" above 200, or "No matches", announced like every search count. A line under the field SHALL say "Showing the first 200 matches." above 200, or `No keys or values match "<text>".` with a "Clear filter" button.

#### Scenario: Counts [unit]
- **WHEN** the text matches one value, then nothing (`zzz`)
- **THEN** the count reads "1 match", then "No matches" with the line "No keys or values match "zzz"."

#### Scenario: Cap [unit]
- **WHEN** the text matches 250 values
- **THEN** 200 are shown, the count reads "200+ matches" and the line says "Showing the first 200 matches."

### Requirement: State size
From 100 KB, the status bar SHALL give the selected state's JSON size as "State <size>" with the title "Largest: <key> <size>, …" for its three largest top-level keys (no title for an array or primitive state); below 100 KB, and while the state is not kept, it SHALL show no size. Sizes are whole "<n> KB" of 1,000 below 1 MB and "<n.n> MB" of 1,000,000 above. The state pane SHALL have no size line.

#### Scenario: Object state [unit]
- **WHEN** the state's JSON is 200,000 characters, of which `entities` is 150,000 and `ui` 3,000
- **THEN** the status bar has "State 200 KB" with the title starting "Largest: entities 150 KB, ui 3 KB"

#### Scenario: Array state [unit]
- **WHEN** the state is an array whose JSON is 200,000 characters
- **THEN** the status bar has "State 200 KB" without a title

#### Scenario: Small state [unit]
- **WHEN** the state's JSON is 2048 characters
- **THEN** the status bar has no "State" item and there is no `.store-size` element

### Requirement: Old rows fetch their state
The Store tab SHALL keep the state of the newest 50 actions (and row 0). An older row SHALL drop its state and, when selected, SHALL read it from the page once and show its state and Changes.

#### Scenario: 500 actions [unit]
- **WHEN** 500 actions are pushed
- **THEN** at most 51 records hold a state

#### Scenario: Selecting an old row [unit]
- **WHEN** the user selects the 400th newest action
- **THEN** its state and the previous row's state are each read from the page once, and its state and Changes are shown

### Requirement: State rows built when opened
The State tree SHALL build rows only for the paths that are open: a closed object, array or array group row SHALL know only whether it can be opened and SHALL build its children when it is opened. Filter state SHALL build rows only for its matches and their ancestors. What the tree shows SHALL NOT change.

#### Scenario: Large state on selection [unit]
- **WHEN** a record whose state holds a 50 000-item array is selected
- **THEN** only the top-level rows and the array's first-level groups are built

#### Scenario: Open a closed row [unit]
- **WHEN** a closed group row is opened
- **THEN** its rows are built once and shown, and closing and opening it again builds nothing

#### Scenario: Open paths survive a new action [unit]
- **GIVEN** a nested row is open
- **WHEN** a new action is selected
- **THEN** the same path is open in the new state and no closed path below it is built

### Requirement: Size line computed once per action
The State size line SHALL be computed at most once per action record, with one serialisation of each top-level key, and SHALL show the same text as before.

#### Scenario: Reselect a record [unit]
- **WHEN** a record is selected, another one, and the first again
- **THEN** the first record's state is serialised for the size line only once

### Requirement: Long action log renders the rows in view
When the Store action log has more than 300 rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over an `aria-hidden` spacer that keeps the full scroll height. With 300 rows or fewer it SHALL render every row. Keyboard moves SHALL reach rows outside the rendered window by scrolling them into it first and focus them; rows arriving above the view SHALL keep the rows in view in place.

#### Scenario: 5000 actions [unit]
- **WHEN** the log holds 5000 records in a 400 px viewport
- **THEN** at most `400 / row + 40` option rows are rendered and the scroll height covers 5000 rows

#### Scenario: PageDown steps by the pane [unit]
- **WHEN** PageDown is pressed in a 300 px pane with 5000 records
- **THEN** the row 15 rows further down is selected

#### Scenario: Short log [unit]
- **WHEN** the log holds 299 records
- **THEN** all 299 are rendered

#### Scenario: End and Home reach unrendered rows [unit]
- **WHEN** End is pressed with 5000 records, then Enter, then Home
- **THEN** the oldest row is rendered, has `aria-selected="true"` and has focus, Enter keeps it selected, goes to its state and leaves the page as it is, and Home brings back the newest row with focus

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 5000 Store actions are recorded with the Timeline buffer at 5000, End, Home and the filter are used, and Show in Timeline is used on a row a thousand rows down
- **THEN** End and Home reach the oldest and newest rows, the filter windows its matches, and the Timeline selects the row of that action's moment

### Requirement: Pin a state path
Each state row's More actions menu SHALL offer **Pin in log**, labelled "Pin in log: <path>" with the title "Shows this value after each action, as a column in the log"; pinning SHALL replace the store's previous pin, and the log toolbar SHALL show "Pinned" and the path with an **Unpin** button labelled "Unpin <path>".

#### Scenario: Row action and chip [unit]
- **WHEN** the user presses Pin in log on the state row `filter`
- **THEN** the toolbar shows the chip "filter" with an Unpin button labelled "Unpin filter"

### Requirement: Pinned value on log rows
While a path is pinned, the log's column header row SHALL show a column named after the path (title "Value of <path> after each action"), and each log row SHALL show in it, as plain muted text, the path's value after that action, "–" when the path did not exist, or "not kept" when no value could be taken, with the full preview as its tooltip.

#### Scenario: Row value [unit]
- **WHEN** the log has rows with `pinned` "all", "–" and none for a dropped state
- **THEN** the rows show "all", "–" and "not kept"

#### Scenario: Column header [unit]
- **WHEN** the path `filter` is pinned
- **THEN** the column header row has a column "filter", and with no pin it has none

#### Scenario: Aurelia 1 values per action [e2e]
- **WHEN** the user pins `filter` on the Aurelia 1 fixture and clicks the button that dispatches `toggleFilter` twice
- **THEN** the two new log rows show the two filter values

#### Scenario: Aurelia 2 values per action [e2e]
- **WHEN** the user pins a state path on the Aurelia 2 fixture and dispatches twice
- **THEN** the two new log rows show the two values

### Requirement: Pin kept per site
The pin SHALL be kept per inspected origin and store name in the extension's local storage and SHALL be restored when DevTools opens again.

#### Scenario: Reopen DevTools [e2e]
- **WHEN** the user pins `filter` on the Aurelia 1 fixture, closes and reopens DevTools
- **THEN** the chip shows "filter" and new log rows show its value

### Requirement: Keep the Store log on reload
The Store log toolbar SHALL offer a "Preserve log" checkbox after Clear, off by default and remembered (pref `au-devtools.store-keep-on-reload`, the choice only, the key unchanged); when it is on, a page reload or navigation SHALL keep the current log in panel memory under a divider row "Page reloaded at HH:MM:SS" with the new page's actions after it; when it is off, a reload SHALL empty the log as before.

#### Scenario: Kept under a divider [unit]
- **WHEN** the option is on, the log has two actions and the page navigates and dispatches once
- **THEN** the rows are the two earlier actions, a divider, then the new action

#### Scenario: Option off [unit]
- **WHEN** the option is off and the page navigates
- **THEN** the log is emptied

#### Scenario: Aurelia 1 reload [e2e]
- **WHEN** the user ticks Preserve log on the Aurelia 1 fixture, dispatches twice, reloads and dispatches once
- **THEN** the log shows the two earlier rows, the divider and the new row

### Requirement: Rows from before a reload
A row from before a reload SHALL be read-only, titled "From before the reload": it SHALL show its action, changes, pinned value and any state already fetched, with Jump to state disabled and no editing or Show in Timeline, and SHALL show "State not kept (page reloaded)" for a state never fetched; its state SHALL not be mixed with a new row of the same index.

#### Scenario: Earlier row [unit]
- **WHEN** the user selects an earlier row with index 3 while a new row also has index 3
- **THEN** each shows its own fetched state and Jump to state is disabled on the earlier one

#### Scenario: Aurelia 2 reload [e2e]
- **WHEN** the user ticks Preserve log on the Aurelia 2 fixture, adds twice, reloads and increments once
- **THEN** the log shows increment, @init, the divider, addItem, addItem and @init, and an earlier row has Jump to state disabled

#### Scenario: Earlier row selected [e2e]
- **WHEN** the user selects an earlier row after a reload on the Aurelia 1 fixture
- **THEN** its changes show, the pane title reads "State after #2 toggleFilter, before the reload" and Jump to state is disabled with the title "From before the reload"

### Requirement: Kept log within the buffer
Earlier rows and dividers SHALL count toward the Timeline limit, the oldest dropped first, and Clear SHALL empty earlier and current rows.

#### Scenario: Cap and Clear [unit]
- **WHEN** the kept rows plus the new rows exceed the limit, and then the user presses Clear
- **THEN** the oldest earlier rows go first, and Clear leaves an empty log

### Requirement: Copy an action as a test
The action detail pane SHALL offer **Copy as test**, which copies a test body with a comment naming the store, index and label, the state before, the action and the state after as JSON, and one `toEqual` assertion (`handler(before, action)` for Aurelia 2, `await <name>(before, ...params)` for Aurelia 1), with no imports and with secrets hidden as in other copies.

#### Scenario: Aurelia 2 text [unit]
- **WHEN** a v2 record has action `{ type: 'add', amount: 2 }`, before `{ total: 1 }` and after `{ total: 3 }`
- **THEN** the text holds both states, the action and `expect(handler(before, action)).toEqual(after);`

#### Scenario: Aurelia 1 text [unit]
- **WHEN** a v1 record has name `increment` and params `[2]`
- **THEN** the assertion is `expect(await increment(before, 2)).toEqual(after);`

#### Scenario: Secrets hidden [unit]
- **WHEN** a state key matches the Settings hide pattern
- **THEN** its value is hidden in both states

#### Scenario: Aurelia 1 clipboard [e2e]
- **WHEN** the user selects the second action on the Aurelia 1 fixture and presses Copy as test
- **THEN** the clipboard holds the label, both states and the assertion

#### Scenario: Aurelia 2 clipboard [e2e]
- **WHEN** the user selects the second action on the Aurelia 2 fixture and presses Copy as test
- **THEN** the clipboard holds the label, both states, the action and `expect(handler(before, action)).toEqual(after);`

#### Scenario: Cut at 1 MB [unit]
- **WHEN** the text is longer than 1 MB
- **THEN** it is cut at 1 MB and ends with the line `// cut at 1 MB`

### Requirement: Copy as test needs both states
Copy as test SHALL fetch states the panel does not hold yet, SHALL not be shown for `@init`, and SHALL be disabled with the title "The state before or after this action was not kept" when either state was dropped or the row is from before a reload.

#### Scenario: Dropped state [unit]
- **WHEN** the selected record's before state was dropped by the budget
- **THEN** Copy as test is disabled with that title

#### Scenario: Before state no longer in the log [unit]
- **WHEN** the selected record has no `prev`, or its `prev` record is no longer in the log
- **THEN** Copy as test is disabled with that title

#### Scenario: Row from before a reload [unit]
- **WHEN** the selected row is from before a reload
- **THEN** Copy as test is disabled with that title

### Requirement: Store picker across a reload
After a page reload or navigation, the Store tab SHALL ask for the store the user had chosen and show it when the new page has a store of that name. While the navigation retries last and the page has not yet registered the chosen store, the tab SHALL show the page's default store and keep asking for the chosen one, and SHALL switch to it once the page registers it. It SHALL fall back to the page's default store for good only when the retries run out without that store.

#### Scenario: Second store kept [unit]
- **WHEN** the user watches the second store with Preserve log on and the page reloads with the same two stores
- **THEN** the first snapshot is asked for the second store, the picker shows it and its kept rows show above the divider

#### Scenario: Read lost to the reload [unit]
- **WHEN** the user watched `cart`, the page reloads, the first read fails because the old page is gone, and the page already lists `cart`
- **THEN** the tab asks for `cart` again at once and the picker shows it without showing the default store first

#### Scenario: Chosen store registered late [unit]
- **WHEN** the user watched `cart`, the page reloads, and the first read after the reload answers `No store named "cart"` while the next answers `ok` with `cart`
- **THEN** the picker ends on `cart` and its kept rows show above the divider

#### Scenario: Store gone after reload [unit]
- **WHEN** the user watched a store the new page does not have and the navigation retries run out
- **THEN** the picker shows the page's default store

#### Scenario: Aurelia 2 second store [e2e]
- **WHEN** on the v2 fixture the user picks the second store, ticks Preserve log, dispatches once and reloads the page, twenty times in a row
- **THEN** each time the picker shows the second store and the earlier row shows above the "Page reloaded at" divider

### Requirement: Missing actions from store indices only
The Store tab SHALL show "N actions not recorded" only when a new record's index skips the last record's index, with N the size of that gap; dropped stream events of other kinds SHALL NOT count.

#### Scenario: Consecutive indices with stream drops [unit]
- **WHEN** records with index 4 and 5 arrive and the stream reports 3 dropped events
- **THEN** no "actions not recorded" note is shown

### Requirement: Notes trimmed with records
When the Store tab trims old records, it SHALL also drop notes older than the first kept record.

#### Scenario: Trim [unit]
- **WHEN** the record cap is exceeded and a note sits before the first kept record
- **THEN** that note is gone

### Requirement: Store log right after Record origins is turned on
When Record where they come from is turned on and the Store tab is opened right after, the Store tab SHALL list the store's records (at least `@init`) as it does with the setting off, on Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 1 store with Record origins turned on first [e2e]
- **GIVEN** the panel is open on the Aurelia 1 fixture
- **WHEN** Record where they come from is turned on and the Store tab is shown at once, 30 times in a row on a fresh DevTools each
- **THEN** the Store list reads `@init` within 10 s every time, and after "Add todo" it reads `addTodo`, `@init`

### Requirement: Action causes
An action of the app SHALL carry the cause held then, with `rowId` only when the Timeline recorded it; the rows of the hook (`@init`, `@edit`, …) none. "Dispatched from" SHALL end with "<event> → <component>.<method>()", or "<event> → dispatch <action> in <component>" for a dispatch in a template, else with "Caused by <label>"; then " ← <parent label>", if any. The event or label SHALL link to its Timeline row, if any. With no cause the line SHALL be absent.

#### Scenario: Dispatch keeps the click [unit]
- **WHEN** a recorded click on `button.add` dispatches `addItem`
- **THEN** the recorded action's cause has the click row's id, the label 'click button.add', the event with its handler and the component

#### Scenario: A message before it is no cause [unit]
- **WHEN** code outside an event publishes `a` and then dispatches in the same task
- **THEN** the action has no cause; one dispatched by a subscriber of `a` has "publish a"

#### Scenario: Component of an iframe [unit]
- **WHEN** the panel reads an iframe and the user activates the component's name
- **THEN** the component of that iframe is selected, not one of the top page with the same id

#### Scenario: Own rows have no cause [unit]
- **WHEN** the user edits a state value while a cause is held
- **THEN** the "@edit" row has no cause

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected action has the cause `{ rowId: 'tl-7', label: 'click button.add' }` and the user activates "Caused by click button.add"
- **THEN** the shell's `showTimelineRow` is called with `'tl-7'` and the action's time

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks the fixture's store button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the new action in Store
- **THEN** the line names the click with its component, and its first link shows the Timeline tab with the click row selected

### Requirement: The click behind an action without a recording
While the Timeline does not record, an action SHALL carry the event that ran when it was dispatched, and "Dispatched from" SHALL name it in the words of "Action causes". The component SHALL be a link and a method SHALL have Sources and Editor, except after a reload. With an event the sentence about framework code and the one that asks to record SHALL NOT show; without an app frame no frames SHALL show. Messaging SHALL do the same under "Published from". Aurelia 1 and Aurelia 2.

#### Scenario: Dispatch in a template [unit]
- **WHEN** nothing records and a click in `basket` dispatches `removeLine` from its template
- **THEN** the section reads "click → dispatch removeLine in basket" and neither other sentence shows

#### Scenario: No event [unit]
- **WHEN** an action is dispatched from a timer
- **THEN** the section reads as before

#### Scenario: After a reload [unit]
- **WHEN** the action was kept from the page before a reload
- **THEN** the line names the component as text, without links and buttons

#### Scenario: In Chrome [e2e]
- **WHEN** nothing records and the user clicks a button that dispatches or publishes, on both fixtures
- **THEN** Store and Messaging name the click and the component

### Requirement: Action payload under Changes
The state pane SHALL show, in this order, Changes, Payload (open by default), Dispatched from and the state. The Payload SHALL leave out the `type` (or, without one, the `name`) whose value is the row label, an undefined `type` and `pipedActions` with one action, and SHALL be hidden when nothing else is left. Aurelia 1 and Aurelia 2.

#### Scenario: Order [unit]
- **WHEN** a row with a payload and a previous state is selected
- **THEN** the sections are Changes, Payload (expanded), Dispatched from and the state tree, in this order

#### Scenario: Payload with only its type [unit]
- **WHEN** a row whose action is `{ type: 'increment' }` is selected
- **THEN** no Payload section is shown

#### Scenario: Label key left out [unit]
- **WHEN** a row whose action is `{ name: 'add', params: [1] }` is selected
- **THEN** the Payload lists only `params`

#### Scenario: Aurelia 1 dispatch [unit]
- **WHEN** aurelia-store sends `{ name: "add", params: [1], pipedActions: [one], type: undefined }`
- **THEN** the Payload lists only `params`

### Requirement: Origin before the state tree
The selected action's origin section ("Dispatched from", or the "Origin not recorded" line with Record where they come from) SHALL come after Changes and before "Filter state" and the state tree, the order Messaging uses.

#### Scenario: Origin before the state tree [unit]
- **WHEN** an action is selected
- **THEN** the origin section precedes the "Filter state" field in document order

### Requirement: Dispatched by framework code
When the stack of an action has no app frame and no event is known, all its frames SHALL fold behind one button that reads "a template binding or other framework code"; expanding it SHALL list the frames. Other tabs keep "N framework frames". With an event known and no app frame, Store and Messaging SHALL show only the line of the event, without frames.

#### Scenario: Dispatch from a template [unit]
- **WHEN** a stack has two framework frames and no app frame
- **THEN** the button has that text, and expanding the button lists the two frames

#### Scenario: Event known [unit]
- **WHEN** a template dispatches `addItem` and no frame is the app's
- **THEN** the section holds only "click → dispatch addItem in store-panel"
