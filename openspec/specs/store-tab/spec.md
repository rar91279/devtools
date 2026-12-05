# store-tab Specification

## Purpose

The Store tab of the Aurelia DevTools panel shows `@aurelia/state` stores (Aurelia 2) and the `aurelia-store` store (Aurelia 1): a store picker, the action log, the state after any action as an expandable tree, and time-travel controls (Jump to state, Reset).

## Requirements

### Requirement: Store tab placement
The Store tab SHALL exist only in the Aurelia panel, never in the Elements sidebar. Its layout SHALL use the shared split pane: store picker and action log on the left (top when stacked), state of the selected entry on the right (bottom when stacked).

#### Scenario: Tab is in the panel only
- **WHEN** `panel.html` and `sidebar.html` are loaded with a debug host that reports a store
- **THEN** the panel has a `tab` named "Store" whose panel contains a `listbox` named "Actions for store default", and the sidebar has neither

#### Scenario: Narrow panel stacks
- **WHEN** the panel is narrower than 720px
- **THEN** the action log and the state pane are stacked vertically with a `separator` between them, and the page has no horizontal scroll

### Requirement: Store picker
The tab SHALL select `default` when present, else the first store. With more than one store it SHALL show a native select labelled "Store"; with one store it SHALL show the text "Store: <name>". Switching the store SHALL replace the log and state with that store's.

#### Scenario: Single store
- **WHEN** the snapshot lists only `default`
- **THEN** the tab shows "Store: default" and no select control

#### Scenario: Switching stores
- **WHEN** the snapshot lists `default` and `cart` and the user selects `cart`
- **THEN** the host is asked for the `cart` snapshot and the log is labelled "Actions for store cart"

### Requirement: Action log rows
The log SHALL show one row per recorded action, newest first, so row 0 is at the bottom: index, action label and local time (`HH:MM:SS.s`). Row 0 SHALL be `@init`, or `@attached` when `timeTravel` is `false`. The label SHALL be `action.type` when it is a string, else `action.name`, else the action itself when it is a string, else the formatted value.

#### Scenario: Two actions in the fixture
- **WHEN** the snapshot has `@init` and two fixture actions
- **THEN** the listbox has three `option` rows, in order the second action, the first action and `@init`, each with a time

#### Scenario: Label rules
- **WHEN** actions are `{ type: 'add' }`, `{ name: 'toggle' }`, `'reset'` and `{ value: 1 }`
- **THEN** their labels are `add`, `toggle`, `reset` and the formatted value of `{ value: 1 }`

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
The state pane SHALL show the state after the selected row as a read-only expandable tree with copy-value, using the existing property list. Expanding a node SHALL NOT call the host. Expanded paths SHALL stay expanded when the selection changes. The pane SHALL show the action payload in a section collapsed by default, hidden for `@init`.

#### Scenario: Expand a nested value
- **WHEN** a row whose state contains an array of objects is selected and the user expands the array
- **THEN** its items are shown and no host method is called

#### Scenario: Expansion survives selection
- **WHEN** `todos` is expanded and the user selects another row
- **THEN** `todos` is still expanded

#### Scenario: Read only
- **WHEN** any state value is shown
- **THEN** it has no edit control

#### Scenario: State not sent with the event
- **WHEN** a row whose record has `stateOmitted: true` is selected
- **THEN** the tab calls `getStoreState(name, index)` once and shows the result

#### Scenario: State no longer kept
- **WHEN** `getStoreState` returns `{ error: 'not-kept' }`
- **THEN** the state pane shows "State not kept" and Jump to state is disabled for that row

### Requirement: State changes per action
Each row whose record has a nonzero `changes` count SHALL show a muted "N changes" after its label (title "N state paths changed"; singular for 1). For a selected row that has `prev`, the state pane SHALL show a "Changes" section above the state, open by default and collapsible, listing the paths that differ between the state of record `prev` and the selected state, one row each: `+` (added), `−` (removed) or `~` (changed) with `aria-label` "added", "removed" or "changed", the path in monospace (`items[2]`, `user.token`) and a short value preview (`old → new` for changes). At most 200 paths SHALL be listed, followed by "and N more". With no difference the section SHALL say "No state change"; when the previous state is no longer kept it SHALL say "Changes unavailable: the previous state was not kept." Row 0 SHALL have no section. An omitted previous state SHALL be fetched with `getStoreState` once.

#### Scenario: Increment on the fixture
- **WHEN** the fixture dispatched `increment` and the user selects its row
- **THEN** the row shows "1 change" and the Changes section lists `~ count 0 → 1`

#### Scenario: Previous state dropped
- **WHEN** the selected record's `prev` is no longer in the log
- **THEN** the Changes section says "Changes unavailable: the previous state was not kept."

### Requirement: Current-state marker
The row whose state the page holds SHALL be marked with `aria-current="true"` and a visible `*`, and its accessible name SHALL contain "current state". Rows after it SHALL be shown in the muted text color and their names SHALL contain "after current state". These rows SHALL stay in the log.

#### Scenario: After a jump back
- **WHEN** the page is at row 1 of 3
- **THEN** row 1 has `aria-current="true"`, rows 2 and 3 are muted and named "after current state", and all rows are still present

#### Scenario: New action on a branch
- **WHEN** the page is at row 1 of 3 and a new action arrives
- **THEN** a divider row "Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path." is shown before the new row, and the new row is current

### Requirement: Jump to state
"Jump to state" SHALL call `storeJumpTo(store, index)` for the selected row. It SHALL be offered as a button in the state pane header when the selected row is not current, and by Enter or double-click on a row. No confirmation SHALL be asked. On success the current marker SHALL move and the live region SHALL announce "Page state set to #N <label>".

#### Scenario: Jump from the button
- **WHEN** row 1 is selected while row 2 is current and the user activates "Jump to state"
- **THEN** the host receives `storeJumpTo('default', 1)`, row 1 becomes current and the live region announces "Page state set to #1 <label>"

#### Scenario: Jump with the keyboard
- **WHEN** row 1 has focus and the user presses Enter
- **THEN** the host receives `storeJumpTo('default', 1)`

#### Scenario: Button hidden on the current row
- **WHEN** the selected row is current
- **THEN** no "Jump to state" button is shown

#### Scenario: End to end on the fixture
- **WHEN** the production fixture dispatched two actions and the tab jumps to row 1
- **THEN** the fixture DOM shows the state after the first action

### Requirement: Reset
"Reset" SHALL call `storeReset(store)` without confirmation, make `@init` current and keep the log. Shift+R inside the tab SHALL do the same. The live region SHALL announce "Store reset to initial state".

#### Scenario: Reset from the toolbar
- **WHEN** the user activates "Reset"
- **THEN** the host receives `storeReset('default')`, row 0 becomes current and all rows remain

#### Scenario: Reset on the fixture
- **WHEN** the production fixture dispatched two actions and the tab resets
- **THEN** the fixture DOM shows the initial state

### Requirement: Clear log
"Clear action log" SHALL remove the rows from the tab only and never call the page. Afterwards the log SHALL hold one row `@cleared` with the current state, and focus SHALL move to the log. Ctrl/Cmd+L inside the tab SHALL do the same (button title "Clear action log (Ctrl+L)"); Ctrl/Cmd+K SHALL also do it in this release.

#### Scenario: Clear keeps the page
- **WHEN** the user activates "Clear action log"
- **THEN** no host method is called, the log has one row `@cleared`, and the page state is unchanged

### Requirement: Dispatch an action
A "Dispatch…" text button in the action log toolbar (`aria-label` "Dispatch an action", title "Dispatch an action to the selected store") SHALL open an inline editor below the toolbar, styled like the Messaging "Publish…" editor. For `@aurelia/state` it SHALL have a textarea "Action (JSON)" prefilled `{ "type": "" }`; for `aurelia-store` a select "Action" with the registered action names (`actionNames` of the snapshot) and a textarea "Arguments (JSON array)" prefilled `[]`. "Dispatch" or Ctrl/Cmd+Enter SHALL call `storeDispatch(store, json, action?)`; "Cancel" or Escape SHALL close the editor. Invalid JSON SHALL show "Invalid JSON: <parser message>" under the field and send nothing; a `{ error }` result SHALL show "Dispatch failed: <message>". On success the editor SHALL close and the live region SHALL announce "Dispatched <label>"; the action appears in the log like any other. Tab shortcuts (Shift+R, Ctrl/Cmd+L, Ctrl/Cmd+K) SHALL NOT fire while typing in the editor.

#### Scenario: Dispatch on Aurelia 2
- **WHEN** the user dispatches `{ "type": "increment" }` on the fixture
- **THEN** the page count becomes 1 and the log shows an `increment` row

#### Scenario: Dispatch on Aurelia 1
- **WHEN** the user picks `addTodo` and dispatches `["From DevTools"]` on the Aurelia 1 fixture
- **THEN** the page shows one more todo and the log shows an `addTodo` row

#### Scenario: Invalid JSON
- **WHEN** the field holds `{ type`
- **THEN** "Invalid JSON: …" is shown under it and the host is not called

### Requirement: Export and import state
The state pane toolbar SHALL offer "Export" (title "Download the shown state as JSON") and "Import…" (title "Replace the store state with JSON"). Export SHALL download the shown state, pretty-printed, as `<store>-state.json` through a Blob link from the panel; it SHALL be disabled while the shown state is not available. Import SHALL open an inline editor "State (JSON)" prefilled with the shown state, with "Apply" (or Ctrl/Cmd+Enter) and "Cancel" (or Escape). Apply SHALL call `storeImport(store, json)`; invalid JSON SHALL show "Invalid JSON: <parser message>" and send nothing, a `{ error }` SHALL show "Import failed: <message>". On success the editor SHALL close, the live region SHALL announce "Store state replaced" and the snapshot SHALL be read again. Import SHALL be disabled with the title "Time travel unavailable on this page" when time travel is unavailable.

#### Scenario: Export on the fixture
- **WHEN** the user selects the `increment` row and activates Export
- **THEN** a file `default-state.json` with `{ "count": 1, "items": [] }` is downloaded

#### Scenario: Import on the fixture
- **WHEN** the user imports `{ "count": 5, "items": [] }`
- **THEN** the page shows 5 and the log's newest row is the current `@import`

### Requirement: Filter actions
A filter field above the log (placeholder and label "Filter actions") with the shared filter look and `.*` toggle (remembered as `au-devtools.filter-regex.store`) SHALL show only the rows whose label matches; a "Hide matching" toggle (`aria-pressed`, title "Hide matching actions instead of showing only them") SHALL hide the matching rows instead. It SHALL change what is shown, not what is recorded. Row 0 SHALL always stay, an invalid pattern SHALL hide nothing, gap and branch notes SHALL be hidden while filtering, and keyboard navigation SHALL move over the shown rows only.

#### Scenario: Show only increments
- **WHEN** the log has `increment`, `addItem` and `increment` and the filter is `incr`
- **THEN** the log shows both `increment` rows and row 0

#### Scenario: Hide matching
- **WHEN** "Hide matching" is pressed with the filter `incr`
- **THEN** the log shows `addItem` and row 0

### Requirement: Time travel disabled
When the snapshot reports `timeTravel: false`, Jump to state and Reset SHALL be disabled with a visible note "Time travel unavailable on this page"; the log and state tree SHALL still work.

#### Scenario: No time travel
- **WHEN** the snapshot has `timeTravel: false`
- **THEN** "Reset" is disabled, no row can be jumped to, and the note is shown

### Requirement: Empty states
The tab SHALL show "No store found" with one line of help when the snapshot has `status: 'none'`; the help names `@aurelia/state` on Aurelia 2 and `aurelia-store` on Aurelia 1. It SHALL show "No actions yet. Dispatch an action in the page." below `@init` when the store has no actions.

#### Scenario: No store
- **WHEN** the snapshot has `status: 'none'` and the app is Aurelia 2
- **THEN** the tab shows "No store found" and no split pane

#### Scenario: Aurelia v1 with aurelia-store
- **WHEN** the detected version is 1 and the app registers `aurelia-store`
- **THEN** the tab shows the `default` store, its state and its action log like on Aurelia 2, and Jump to state changes the page

#### Scenario: Aurelia v1 without aurelia-store
- **WHEN** the detected version is 1 and the snapshot has `status: 'none'`
- **THEN** the tab shows "No store found" with help that names `aurelia-store`

#### Scenario: No actions yet
- **WHEN** the snapshot has only `@init`
- **THEN** the log shows `@init` and "No actions yet. Dispatch an action in the page."

### Requirement: Loading state
On first load the tab SHALL show "Loading store..." only if the snapshot takes longer than 300 ms. During refresh, store switch, jump or reset it SHALL keep the old content dimmed with a progress bar, mark the tab panel `aria-busy="true"` and disable Jump to state and Reset until the call returns. When a snapshot load completes (first load, refresh or store switch), the shell live region SHALL announce "N actions", where N is the number of log rows after row 0.

#### Scenario: Slow first load
- **WHEN** the snapshot takes 500 ms
- **THEN** "Loading store..." appears after 300 ms and disappears when the snapshot arrives

#### Scenario: Load announcement
- **WHEN** a snapshot with `@init` and two actions arrives
- **THEN** the live region announces "2 actions"

#### Scenario: Jump in flight
- **WHEN** a jump has been requested and has not returned
- **THEN** "Jump to state" and "Reset" are disabled and the tab panel has `aria-busy="true"`

### Requirement: Error state
A `{ error }` result SHALL show an inline notice with `role="alert"`, the message and a Retry button: in the left pane for snapshot errors, in the right pane for jump or reset errors. The existing content SHALL stay visible. A call that does not return within 2 s SHALL be treated as an error.

#### Scenario: Jump fails
- **WHEN** `storeJumpTo` returns `{ error: 'x' }`
- **THEN** the state pane shows an alert "Could not jump to #N" with Retry, and the current marker does not move

#### Scenario: Retry
- **WHEN** the user activates Retry after a failed snapshot
- **THEN** the snapshot is requested again

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row and Up to the next newer one, Home SHALL select the newest row and End row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL jump. Shortcuts SHALL apply only while focus is inside the Store tab.

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** focus is outside the Store tab and the user presses Shift+R
- **THEN** no reset is requested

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
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show <action> in Timeline") that opens the Timeline tab at the moment of that action (`showMoment(t)`). For the `@init` row the button SHALL be disabled with the title "This is the initial state, so there is no moment to show.". Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the click event or the row nearest to it in time

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** "Show in Timeline" is disabled with that title

### Requirement: Refresh store state
The Store toolbar SHALL end with the shared Refresh button ("Refresh store state", "Reload store state from the page"). It SHALL pull the store snapshot once and announce "<n> actions", on Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state).

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh store state" with 3 actions logged
- **THEN** the snapshot is pulled once and "3 actions" is announced

#### Scenario: Aurelia 1 store [e2e]
- **WHEN** the user opens the Store tab on the Aurelia 1 fixture and activates "Refresh store state"
- **THEN** the action log still lists the fixture's actions and no error notice is shown

### Requirement: Dispatched from
The Store detail SHALL show a section "Dispatched from" after "Action payload" for every action except the entries the extension adds itself (`@init`, `@attached`, `@import`, `@cleared`), listing the stack's frames as links (click opens Sources, Shift+click the editor) with the first app frame first.

#### Scenario: Frame opens Sources [e2e]
- **WHEN** the setting is on and the user clicks the fixture's "Store add item from code", selects the action and activates its first frame
- **THEN** Sources shows a file ending in `store-panel.ts`

### Requirement: Dispatched from without a stack
Without a stack the section SHALL say "Dispatched from the Store tab." for the tab's own Dispatch, "Turn on Record where actions and messages come from in Settings to see the code that dispatched this action." with a link "Open Settings" (focusing the checkbox) while the setting is off, and "No stack trace: this action was recorded before the setting was on." otherwise.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section shows the "Turn on …" text and "Open Settings" opens Settings with the checkbox focused
