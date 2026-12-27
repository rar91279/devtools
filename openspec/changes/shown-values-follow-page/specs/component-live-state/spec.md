## ADDED Requirements

### Requirement: Shown values follow the page
While the inspector is shown, the values of the selected component SHALL follow the page within a second, also without an observer: bindables, properties, attributes, one-line previews, the rows of open objects and lists, and Computed values that Aurelia reads itself. Open rows SHALL stay open. A field being edited SHALL be left alone. A getter shown as "(…)" SHALL NOT run. No read SHALL run while the inspector is hidden or the last one is open. Aurelia 1 and 2, on every surface.

#### Scenario: Field without an observer [unit]
- **WHEN** the page changes a plain field from 3 to 1 and a second passes
- **THEN** its row reads 1 without a click

#### Scenario: Open object [unit]
- **WHEN** `order` is open and the page changes `order.status`
- **THEN** the preview and the child row show the new value, and `order` is still open

#### Scenario: Editing [unit]
- **WHEN** a row has an open editor field and the page changes its value
- **THEN** the text in the field stays

#### Scenario: Getter not read [unit]
- **WHEN** a Computed row shows "(…)" and ten seconds pass
- **THEN** its getter did not run

#### Scenario: Hidden inspector [unit]
- **WHEN** another tab is shown
- **THEN** the page is not asked

#### Scenario: Role added in the page [e2e]
- **WHEN** `teams[0].roleCounts` is open on the v2 fixture and the page adds a role, and the same with the Aurelia 1 fixture's Map and Set
- **THEN** the new entry shows within 2 s with the changed mark

#### Scenario: Computed beside its source [e2e]
- **WHEN** the page sets `value` to 1 on either fixture
- **THEN** `doubled` reads 2 within 2 s

### Requirement: Shown rows stay openable
A shown row SHALL stay openable however often the component was read, also one that shows the same object elsewhere, as in the Scope chain. The open value of a getter that ran on request SHALL follow the page without running the getter again. Aurelia 1 and 2.

#### Scenario: Value read on request [unit]
- **WHEN** a getter with a setter ran on request, its object is open and the page changes a field of that object after more than a minute
- **THEN** the row and its preview show the new value, and the getter ran once

#### Scenario: Same object in the Scope chain [unit]
- **WHEN** `order` is open in the Scope chain, was opened and closed in Properties, and the component was read 150 times
- **THEN** its rows in the Scope chain still open

### Requirement: Reads of the shown values wait
After a read that took the page more than 8 ms the next one SHALL wait 100 times as long, at least two seconds. While the page stands at a breakpoint only Refresh and an edit SHALL read. A row with an open menu, an open add form or a text selection SHALL stay as it is until that ends.

#### Scenario: Slow read [unit]
- **WHEN** a read took the page 30 ms
- **THEN** the next one starts three seconds after its answer

#### Scenario: Page at a breakpoint [unit]
- **WHEN** the page has not run since the last read
- **THEN** its values are not read again until it runs, or the user edits a value or presses Refresh

#### Scenario: Open row menu [unit]
- **WHEN** the menu of a row is open and the page changes its value
- **THEN** the row stays as it is until the menu closes

### Requirement: Refresh reads the selected component
Refresh in Components SHALL read the values of the selected component at once, as well as the tree.

#### Scenario: Refresh [unit]
- **WHEN** the user presses Refresh with `counter` selected
- **THEN** the tree and the values of `counter` are read

## MODIFIED Requirements

### Requirement: One changed property re-renders one row
When one property of the shown component changes, the property list SHALL update only that property's row; every row SHALL keep its element and its focus, and editing, expanding and the row menu SHALL keep working.

#### Scenario: Hot property [unit]
- **GIVEN** a list of 50 properties
- **WHEN** one property's value changes
- **THEN** all 50 row elements are the same elements as before, and a focused row keeps the focus

### Requirement: Pushes carry the row type
Each `property-changed` push SHALL carry `newType`, the type a row read gives the new value (`null`, `undefined`, `array`, `map`, `set`, `date`, else its `typeof`). The inspector SHALL give the row that type when `newType` is present (a decorated type such as `binding` or `node` stays when `newType` is `object`), and a row that becomes an object, array, Map or Set SHALL be read again so it can be expanded. Aurelia 1 and 2.

#### Scenario: Null becomes a Date [unit]
- **WHEN** a row of type `null` receives a push with the ISO text of a date and `newType: 'date'`
- **THEN** the row's type is `date`, its value `Date <ISO>`, and clicking it opens the date field

#### Scenario: Date becomes text [unit]
- **WHEN** a `date` row receives a push with `'tomorrow'` and `newType: 'string'`
- **THEN** the row's type is `string` and its value `tomorrow`

#### Scenario: Null becomes an object [unit]
- **WHEN** a row of type `null` receives a push with an object and `newType: 'object'`
- **THEN** the row's type is `object` and the values of the selected component are read again once, after which the row can be expanded

#### Scenario: Watcher payload [unit]
- **WHEN** a watched property changes from `null` to `new Date(0)` on an Aurelia 2 and on an Aurelia 1 view-model
- **THEN** the `property-changed` payload has `newType: 'date'`

#### Scenario: Read without an observer [unit]
- **WHEN** the next read of the shown values finds a `Date` where the row showed `null`
- **THEN** the row becomes a `date` row

### Requirement: A late read never rolls back a push
A value read of a component whose answer arrives after a property push of the same component that came in after the read was sent SHALL NOT overwrite the pushed value: the selection read SHALL be sent once more and the second answer applied, and the read of the shown values SHALL leave the pushed row to the next read. Pushes of other components SHALL NOT affect the read. This holds for the panel, the Elements pane and the Sources pane, on Aurelia 1 and 2.

#### Scenario: Selection read overtaken [unit]
- **WHEN** `selectComponentByKey('aui-1')` is sent, a `property-changed` push sets `counter` of `aui-1` to 1, and then the read answers with `counter` 0
- **THEN** the read is sent once more and the shown `counter` is the second answer's, not 0

#### Scenario: Shown values read overtaken [unit]
- **WHEN** a read of the shown values of `aui-1` is overtaken by a push of its `counter`
- **THEN** the `counter` row keeps the pushed value and the other rows show the answer

#### Scenario: Other component [unit]
- **WHEN** a push of `aui-2` arrives while a read of `aui-1` is in flight
- **THEN** the read of `aui-1` is applied once, without a second read

#### Scenario: Values after resume [e2e]
- **WHEN** the page pauses in the root component's `increment` with the Sources pane open and resumes, on both fixtures
- **THEN** the pane shows counter 1

### Requirement: Watch before the fallback poll
On selection the shell SHALL ask the hook to watch the component; "Shown values follow the page" covers what the watch cannot see. No selection SHALL make an `attachPropertyWatchers` or `detachPropertyWatchers` call: the legacy property-change relay is gone, and the hook, the content script and the shell have no `aurelia-devtools:property-change` or `aurelia-devtools:tree-change` path.

#### Scenario: Aurelia 2 selection [unit]
- **WHEN** a v2 component is selected and `watchComponent` answers true
- **THEN** no `attachPropertyWatchers` and no `detachPropertyWatchers` eval is made

#### Scenario: Aurelia 1 selection [unit]
- **WHEN** a component is selected and `watchComponent` answers false
- **THEN** the values follow the page by the read once a second and no `attachPropertyWatchers` eval is made

#### Scenario: No relay listeners [unit]
- **WHEN** the content script and the shell start
- **THEN** neither listens for a property-change or tree-change relay message

### Requirement: Map and Set compare in the hook
For a published panel that still asks, `collectionStamps` of the hook SHALL compare each asked collection's size and the one-line previews of its shown range (at most 100 entries) with the previous ask, SHALL answer only changed collections, SHALL keep no app values between asks, and SHALL forget a collection left out of an ask.

#### Scenario: Entry added [unit]
- **WHEN** an expanded Map gains an entry between two asks
- **THEN** the next ask reports it once with the new size and rows, and the ask after that reports nothing

#### Scenario: Value changed under a key [unit]
- **WHEN** the value under an existing key changes its preview
- **THEN** the next ask reports that Map

#### Scenario: Unchanged and closed [unit]
- **WHEN** a Map has not changed, or its row was closed before the ask
- **THEN** it is not reported, and a closed row's compare state is dropped

#### Scenario: Large Map group [unit]
- **WHEN** the first group of a 10 000-entry Map is expanded
- **THEN** one ask compares 100 previews and takes under 2 ms (median of 7)

## REMOVED Requirements

### Requirement: Polling fallback when watch is unavailable
**Reason**: the read of "Shown values follow the page" covers a component without observers.
**Migration**: none.

### Requirement: Expanded Map and Set rows follow the page
**Reason**: open Maps and Sets are part of "Shown values follow the page".
**Migration**: none.
