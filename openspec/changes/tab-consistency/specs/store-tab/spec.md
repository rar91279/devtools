## MODIFIED Requirements

### Requirement: Store tab placement
The Store tab SHALL exist only in the Aurelia panel, never in the Elements sidebar, and only while an app of the inspected frame has a store (see `devtools-panel` "Tabs the page can use"). Its layout SHALL use the shared split pane: store picker and action log on the left (top when stacked), state of the selected entry on the right (bottom when stacked). The status bar SHALL show "N actions" for the shown log.

#### Scenario: Tab is in the panel only
- **WHEN** `panel.html` and `sidebar.html` are loaded with a debug host that reports a store
- **THEN** the panel has a `tab` named "Store" whose panel contains a `listbox` named "Actions for store default", and the sidebar has neither

#### Scenario: No store
- **WHEN** `getApps()` reports no store for any app
- **THEN** the panel has no Store tab

#### Scenario: Narrow panel stacks
- **WHEN** the panel is narrower than 720px
- **THEN** the action log and the state pane are stacked vertically with a `separator` between them, and the page has no horizontal scroll

### Requirement: State size
From 100 KB, the status bar SHALL give the selected state's JSON size as "State <size>" with the title "Largest: <key> <size>, …" for its three largest top-level keys (no title for an array or primitive state); below 100 KB, and while the state is not kept, it SHALL show no size. Sizes are whole "<n> KB" below 1 MB and "<n.n> MB" above. The state pane SHALL have no size line.

#### Scenario: Object state [unit]
- **WHEN** the state's JSON is 204,800 characters, of which `entities` is 150,000 and `ui` 3,000
- **THEN** the status bar has "State 200 KB" with the title starting "Largest: entities 146 KB, ui 3 KB"

#### Scenario: Array state [unit]
- **WHEN** the state is an array whose JSON is 204,800 characters
- **THEN** the status bar has "State 200 KB" without a title

#### Scenario: Small state [unit]
- **WHEN** the state's JSON is 2048 characters
- **THEN** the status bar has no "State" item and there is no `.store-size` element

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

### Requirement: Dispatched from without a stack
Without a stack the "Dispatched from" section SHALL stay collapsed with one line in its header: "Dispatched from the Store tab" for the tab's own Dispatch, "Origin not recorded · recorded before the setting was on" while the setting is on, and "Origin not recorded" with an inline button "Record origins" while the setting is off. The section SHALL NOT link to Settings. The text SHALL come from the helper Messaging "Published from" uses.

#### Scenario: Setting off [unit]
- **WHEN** an action without a stack is selected while the setting is off
- **THEN** the section header reads "Origin not recorded", shows "Record origins", has `aria-expanded="false"` and no body

### Requirement: Export and import state
The state pane SHALL offer "Export" (title "Download the shown state as JSON"), "Import…" (title "Replace the store state with JSON") and "Copy as test" as items of its "More actions" menu (see `devtools-panel` "Detail toolbar model"), after the buttons Jump to state and Show in Timeline. Export SHALL download the shown state, pretty-printed, as `<store>-state.json` through a Blob link from the panel; it SHALL be disabled while the shown state is not available.

#### Scenario: Export on the fixture
- **WHEN** the user selects the `increment` row and activates More actions, then Export
- **THEN** a file `default-state.json` with `{ "count": 1, "items": [] }` is downloaded

#### Scenario: Toolbar order [unit]
- **WHEN** a non-current row is selected
- **THEN** the state pane toolbar reads Jump to state, Show in Timeline, More actions, and the menu holds Export, Import… and Copy as test
