# component-live-state Specification

## Purpose

Keeps the inspector's view of a selected component's state live by subscribing to Aurelia's own property observers, and writes edits back so the page's bindings update.

## Requirements

### Requirement: Watching a component pushes property changes
`watchComponent(componentId)` SHALL subscribe to every observer in the component view-model's `$observers` (Aurelia 2) or `__observers__` (Aurelia 1, through `subscribe(context, callable)`; bindables are the behavior's `properties`) and return `true` if at least one subscription was made. While streaming is on, each observed change SHALL emit a `property-changed` `HookEvent` carrying `componentId`, `propertyName`, `propertyType`, sanitised `oldValue`/`newValue` and a timestamp.

#### Scenario: Aurelia 1 view-model (unit)
- **WHEN** a v1 controller's view-model has `__observers__` for a bindable `value` and a property `label`, and both change
- **THEN** `watchComponent` returns `true` and two `property-changed` events arrive, `value` as `bindable` and `label` as `property`

#### Scenario: Fixture counter value change is pushed
- **WHEN** the hook is injected into the fixture, streaming is on, `watchComponent` is called with the first `counter`'s id, and the counter's `+` button (`.increment`) is clicked
- **THEN** `watchComponent` returned `true` and a `property-changed` event for that id with `propertyName: 'value'` and the new number arrives within 500 ms

#### Scenario: Binding-driven change is pushed
- **WHEN** the first `counter` is watched and the fixture `.increment-btn` is clicked (which changes the bound `value`)
- **THEN** a `property-changed` event for `value` arrives within 500 ms

#### Scenario: Unit fake observers
- **WHEN** `watchComponent` runs on a fake view-model whose `$observers` holds two observers with `subscribe`/`unsubscribe`
- **THEN** both are subscribed, and calling a subscriber's `handleChange(2, 1)` emits one `property-changed` event with `newValue: 2`, `oldValue: 1`

### Requirement: Unwatching stops pushes
`unwatchComponent(componentId)` SHALL remove every subscription made for that component. Watching a new component SHALL NOT remove subscriptions of other watched ids. Watching an already watched id SHALL NOT duplicate subscriptions.

#### Scenario: Unwatch then change
- **WHEN** a watched fake component is unwatched and its observer then reports a change
- **THEN** no `property-changed` event is emitted and each observer's `unsubscribe` was called once

#### Scenario: Double watch
- **WHEN** `watchComponent` is called twice for the same id and the observer reports one change
- **THEN** exactly one `property-changed` event is emitted

### Requirement: Watch reports when live updates are unavailable
`watchComponent` SHALL return `false` when the id is unknown, the component is detached, the app is Aurelia v1, or the view-model has no `$observers`. It SHALL NOT throw.

#### Scenario: Plain view-model
- **WHEN** `watchComponent` is called for a fake controller whose view-model has no `$observers`
- **THEN** it returns `false`

#### Scenario: Unknown id
- **WHEN** `watchComponent('aui-999999')` is called
- **THEN** it returns `false`

### Requirement: Editing writes through Aurelia observers
`setPropertyById(componentId, name, value)` SHALL use `$observers[name].setValue(value)` when that observer exists and assign `viewModel[name] = value` otherwise, and SHALL return `{ ok: true }` or `{ error: string }` without throwing.

#### Scenario: Edit updates page text
- **WHEN** `setPropertyById(firstCounterId, 'value', 42)` is called on the fixture
- **THEN** it returns `{ ok: true }` and the first counter's `.counter-value` text becomes `42` within 500 ms

#### Scenario: Observer setValue preferred
- **WHEN** `setPropertyById` runs on a fake view-model whose `$observers.count.setValue` is a spy
- **THEN** the spy is called once with the value and `viewModel.count` is not assigned directly (a property-setter spy is not called)

#### Scenario: Detached target
- **WHEN** `setPropertyById` is called for an id whose controller is no longer active
- **THEN** it returns an object with an `error` string

### Requirement: Inspector applies pushed values in place
The inspector (panel and Elements sidebar) SHALL apply a `property-changed` push for the selected component to the matching property row without re-rendering the section, moving focus or scrolling, and SHALL mark the changed value for 600 ms (instant on/off under `prefers-reduced-motion: reduce`).

#### Scenario: Pushed value appears in panel inspector
- **WHEN** `panel.html` is loaded with the debug host, a component with property `value: 3` is selected, and the host delivers a `property-changed` batch with `newValue: 4`
- **THEN** the inspector shows `4` for `value` within 500 ms, the row carries the change marker, and `document.activeElement` is unchanged

#### Scenario: Push for another component is ignored
- **WHEN** a `property-changed` batch arrives for a `componentId` that is not selected
- **THEN** the inspector values do not change

### Requirement: Pushes are held while editing
While the user edits a property value, incoming pushes for that property SHALL NOT replace the editor text; the latest held value SHALL be applied when the edit is committed or cancelled.

#### Scenario: Push during edit
- **WHEN** the user is editing `value` and a push with `newValue: 9` arrives, then the user presses Escape
- **THEN** the editor text is unchanged until Escape, after which the row shows `9`

### Requirement: Edits are shown as pending until confirmed
After an edit is committed, the row SHALL show the committed text as pending (dimmed) until a matching `property-changed` push or the `setPropertyById` result arrives, at most 500 ms, then show the confirmed value. On `{ error }` the row SHALL revert to the old value and show "Could not set value: <message>" with `role=alert`.

#### Scenario: Keyboard edit sends the call
- **WHEN** a property row is focused, the user presses Enter (or F2), types `42` and presses Enter
- **THEN** the debug host receives `setPropertyById` with the selected `componentId`, the property name and `42` embedded via `JSON.stringify`

#### Scenario: Edit error reverts
- **WHEN** the host returns `{ error: 'read-only' }` for an edit
- **THEN** the row shows the previous value and an element with `role=alert` contains "Could not set value: read-only"

### Requirement: Single click edits a value
A click on the value of an editable primitive row SHALL start editing, with the title "Click to edit" on the value. Double-click, Enter and F2 SHALL keep starting it. A click on the key, the row gap or an object or array value SHALL not start editing; a click on an expandable value SHALL expand or collapse it.

#### Scenario: Click edits [e2e]
- **WHEN** the user clicks the value of Main Counter's `label` once
- **THEN** the value editor is open with the current value

#### Scenario: Object value expands [unit]
- **WHEN** the user clicks an object value once
- **THEN** the row expands and no editor opens

### Requirement: Nested values are edited by path
A nested Bindables or Properties row SHALL be written by `setPropertyPath(componentId, path, value)` from a top-level name. The hook SHALL change an array item with `splice`, a key by assignment and a Map entry's value with `Map.prototype.set` under its original key, SHALL refuse Set items, getters, frozen objects and arrays with "This value cannot be changed here" and SHALL answer "The value at <path> is no longer there" for a missing step. Pending and errors SHALL match top-level edits.

#### Scenario: Object key updates the page [e2e]
- **WHEN** the user expands `app` > `users` > `0` and edits `name` to `Ann`
- **THEN** the first `user-card` on the page shows `Ann` within 500 ms

#### Scenario: Array item through splice [unit]
- **WHEN** `setPropertyPath(id, ['tags', 1], 'b')` runs on a view-model whose `tags` array has a `splice` spy
- **THEN** `splice` was called with `(1, 1, 'b')` and the result is `{ ok: true }`

#### Scenario: Missing step [unit]
- **WHEN** `setPropertyPath(id, ['users', 5, 'name'], 'x')` runs and `users` has 2 items
- **THEN** it returns `{ error: 'The value at users[5].name is no longer there' }`

#### Scenario: Map refused [unit]
- **WHEN** a path step into a Map or a Set is a plain name or number instead of an entry segment
- **THEN** it returns `{ error: 'This value cannot be changed here' }`

#### Scenario: Map entry value [unit]
- **WHEN** the value of the `roleCounts` entry with key `admin` is edited to 5
- **THEN** `Map.prototype.set` was called with the original key and 5

#### Scenario: Map entry gone [unit]
- **WHEN** the entry's key was deleted from the Map after the row was shown
- **THEN** it returns `{ error: 'The value at roleCounts[2] is no longer there' }` and the Map is unchanged

#### Scenario: Object key by identity [unit]
- **WHEN** a Map has two object keys with the same preview and the second entry is edited
- **THEN** only the second key's value changes

#### Scenario: Edit in the page [e2e]
- **WHEN** a `teams[0].roleCounts` value is edited on the v2 fixture (`?scopes`)
- **THEN** the page's rendered count for that role changes

### Requirement: Add and delete nested entries
More actions SHALL offer "Add item" on an array row, "Add property" on a plain object row and "Delete" on any nested row of an editable list. "Add item" SHALL open a field "New item value" and push; "Add property" SHALL open fields "New property name" and "New property value"; Enter SHALL add, Escape SHALL cancel and refocus the parent row. "Delete" SHALL splice an array item or delete a key, without confirmation. New values SHALL be read as a number, `true`, `false`, `null`, JSON, else text.

#### Scenario: Add item [unit]
- **WHEN** the user chooses "Add item" on `tags`, types `42` and presses Enter
- **THEN** the debug host receives `addPropertyEntry(componentId, ['tags'], null, 42)`

#### Scenario: Add property exists [unit]
- **WHEN** the hook answers `{ error: 'A property named role already exists' }`
- **THEN** the parent row shows "Could not set value: A property named role already exists" in a `role=alert` element

#### Scenario: Delete a user [e2e]
- **WHEN** the user chooses "Delete" on `app` > `users` > `1`
- **THEN** the page shows one `user-card` fewer and the Components tree loses that row

#### Scenario: Aurelia 1 [unit]
- **WHEN** `deletePropertyEntry(id, ['items', 0])` runs on a v1 view-model double
- **THEN** `items.splice(0, 1)` was called

### Requirement: Parent preview follows Add and Delete
After a successful Add item, Add property or Delete, the inspector SHALL read the parent row's own value again together with its children, so its one-line preview matches the page. A failed change SHALL leave the parent row unchanged and show the existing error.

#### Scenario: Delete an item [unit]
- **WHEN** the user deletes `users[1]` of a 3-item `users` array and the hook answers `{ ok: true }`
- **THEN** the `users` row's value text equals the preview of the 2-item array

#### Scenario: Failed delete [unit]
- **WHEN** the hook answers `{ error: 'This value cannot be changed here' }`
- **THEN** the `users` row's value text is unchanged and the error is shown

### Requirement: Null and undefined values are editable
Rows whose value is `null` or `undefined` SHALL be editable. Their input SHALL be read as a number, `true`, `false`, `null`, a JSON object or array, a quoted string, or else text, with the placeholder "Number, true, false, null, text or JSON". Their editor SHALL open empty so the placeholder shows; empty input SHALL keep the value. RegExp and URL rows SHALL stay read-only.

#### Scenario: Hook marks null editable [unit]
- **WHEN** a view-model has `user = null`, `x = undefined` and `big = 10n`
- **THEN** the `user` and `x` rows have `canEdit: true` and `big` has `canEdit: false`

#### Scenario: Typed input [unit]
- **WHEN** a `null` row is edited to `{"name":"Ann"}`, to `42`, to `Ann`, or to an empty text
- **THEN** the writer receives the object `{ name: 'Ann' }`, the number 42, the string 'Ann', or is not called

#### Scenario: Null field on the page [e2e]
- **WHEN** a fixture component's `selectedUser` (null) is edited to `{"name":"Ann"}` on the v2 and on the v1 fixture
- **THEN** the page shows Ann within 500 ms

### Requirement: Invalid typed input is reported
Text that is not a number on a number row SHALL keep the row in edit and show "Could not set value: Enter a number" in the row's alert line; text other than `true` or `false` on a boolean row SHALL show "Could not set value: Enter true or false". `NaN`, `Infinity` and `-Infinity` SHALL be accepted as numbers.

#### Scenario: Bad number [unit]
- **WHEN** a number row is edited to `abc`
- **THEN** the writer is not called and a `role="alert"` element reads "Could not set value: Enter a number"

#### Scenario: NaN [unit]
- **WHEN** a number row is edited to `NaN`
- **THEN** the writer receives `NaN`

### Requirement: Non-finite numbers reach the page
Hook calls SHALL send top-level number arguments `Infinity`, `-Infinity`, `NaN` and `-0` and bigint arguments as JavaScript source, so the page receives the same value; every other argument SHALL be encoded with `JSON.stringify` as before.

#### Scenario: Encoded arguments [unit]
- **WHEN** `setPropertyById('aui-1', 'x', v)` is called with `Infinity`, `-Infinity`, `NaN`, `-0` and `10n`
- **THEN** the evaluated code ends with `, Infinity)`, `, -Infinity)`, `, NaN)`, `, -0)` and `, 10n)`, and an object argument is still `JSON.stringify`'d

### Requirement: The word undefined
On a row whose value is `null` or `undefined`, the trimmed input `undefined` SHALL set the value `undefined` and the trimmed input `null` SHALL set `null`, whichever of the two the row held. The quoted input `"undefined"` SHALL set the text "undefined".

#### Scenario: Null row set to undefined [unit]
- **WHEN** the user edits a `null` row and enters `undefined`
- **THEN** the page receives the value `undefined` and the row shows the type undefined, not the text "undefined"

#### Scenario: Undefined row set to null [unit]
- **WHEN** the user edits an `undefined` row and enters `null`
- **THEN** the page receives `null`

#### Scenario: Quoted text [unit]
- **WHEN** the user edits a `null` row and enters `"undefined"`
- **THEN** the page receives the string "undefined"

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

### Requirement: Bounded property values
Property values sent to the inspector by the watchers, the property snapshot and Evaluate SHALL be copied with the same bounds as the Timeline: depth 5, 30 keys per object, 50 items per array, cycles marked. Copying SHALL NOT throw for cyclic or very large values.

#### Scenario: Large and cyclic values [unit]
- **WHEN** a selected component's property changes to a 10 000-item array or to a cyclic object
- **THEN** the pushed value holds 50 items with the more mark, or the cycle mark, and no error is raised

### Requirement: One changed property re-renders one row
When one property of the shown component changes, the property list SHALL update only that property's row; every row SHALL keep its element and its focus, and editing, expanding and the row menu SHALL keep working.

#### Scenario: Hot property [unit]
- **GIVEN** a list of 50 properties
- **WHEN** one property's value changes
- **THEN** all 50 row elements are the same elements as before, and a focused row keeps the focus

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

### Requirement: Map and Set entries are added and deleted
More actions SHALL offer "Add entry" on a Map row (fields "New entry key" and "New entry value"; an existing key replaces its value), "Add item" on a Set row, and "Delete" on each Map entry and Set item, through the Map and Set methods so the app's observers fire. Map keys and Set items SHALL NOT be edited in place.

#### Scenario: Add entry with an existing key [unit]
- **WHEN** Add entry runs with key `admin` on a Map that has it
- **THEN** `Map.prototype.set` replaces the value and no second entry appears

#### Scenario: Set add and delete [unit]
- **WHEN** Add item `x` and then Delete on that item run on a Set
- **THEN** `Set.prototype.add('x')` and `Set.prototype.delete('x')` were called

#### Scenario: Both fixtures [e2e]
- **WHEN** an entry is added to and deleted from `teams[0].roleCounts` on the v2 fixture, and the same on the Aurelia 1 fixture's Map and Set
- **THEN** the page and the inspector show the entry, then no longer

### Requirement: Expand click after a refresh
When the user opens a closed value and a refresh replaces the row, or the page's debug value behind it, while the value loads, the property list SHALL open the row now at the same path, asking once more with that row's debug id when it differs. If the answer is empty and no row with another debug id is at that path, or the second ask answers nothing too, the live region SHALL say "Could not open <name>: it changed while loading. Click again."

#### Scenario: Row replaced while loading [unit]
- **WHEN** a new pick of the same component replaces the clicked row with a new row (new debug id) before the answer arrives
- **THEN** the new row opens with the value read through its debug id

#### Scenario: Debug id replaced [unit]
- **WHEN** a refresh swaps a closed row's debug id between the render and the click and the old id answers nothing
- **THEN** one click opens the row through the new id

#### Scenario: Row gone [unit]
- **WHEN** the old id answers nothing and no row is at that path any more
- **THEN** the live region says "Could not open user: it changed while loading. Click again."

#### Scenario: Under CPU throttling [e2e]
- **WHEN** on the v2 fixture under 4x CPU throttling the user opens a closed value with one click, twenty times
- **THEN** the value opens each time

### Requirement: Unchanged edits write nothing
When an inline value editor closes by blur, Enter or Tab and its text equals the text it opened with, the property list SHALL NOT write to the page and SHALL NOT convert the text. A pushed primitive value SHALL also set the row's type (`null` for null, else `typeof value`).

#### Scenario: Blur after a null push [unit]
- **WHEN** `selectedName` shows `""` (type `string`), the app sets it to `null` and the push arrives, and the user clicks the value and then clicks away
- **THEN** no write reaches the debug host and the row's type is `null`

#### Scenario: Push sets the type [unit]
- **WHEN** a push sets a row of type `string` to `42`
- **THEN** the row's type is `number`

#### Scenario: Changed text still writes [unit]
- **WHEN** the user opens the editor on `"Ann"`, types `Bob` and presses Enter
- **THEN** the debug host receives a write of `"Bob"`

### Requirement: BigInt edits say why they fail
A BigInt row's editor SHALL reject empty text and text that `BigInt()` cannot read with the message "Enter a whole number" and SHALL NOT write.

#### Scenario: Empty text [unit]
- **WHEN** the user clears the text of a `10n` row and presses Enter
- **THEN** the row shows "Enter a whole number" and nothing is written

#### Scenario: Invalid text [unit]
- **WHEN** the user types `1.5` in a BigInt row and presses Enter
- **THEN** the row shows "Enter a whole number" and nothing is written

### Requirement: Add form anchors by path value
The Add item / Add property form SHALL open after the last child row of its parent, comparing paths by value, also when the parent's path holds Map-entry segments.

#### Scenario: Map entry parent [unit]
- **WHEN** "Add property" is chosen on an object row inside a Map entry that has two child rows
- **THEN** the form opens after the second child row, not after the parent row

### Requirement: BigInt, Symbol and non-finite values are read
A component read SHALL send BigInt, Symbol, NaN, Infinity and -Infinity values as their previews (`10n`, `Symbol(busy)`, `NaN`, `Infinity`, `-Infinity`) with their type, at the top level and nested, so the inspector shows them and the read never fails with "Object couldn't be returned by value".

#### Scenario: Top-level values [unit]
- **WHEN** a component has `total = 10n`, `status = Symbol('busy')` and `progress = NaN`
- **THEN** the debug infos carry the values `'10n'`, `'Symbol(busy)'` and `'NaN'` with the types `bigint`, `symbol` and `number`

#### Scenario: Real DevTools answer [e2e]
- **WHEN** the panel evaluates `({a:1n})` and `({a:NaN})` through `chrome.devtools.inspectedWindow.eval` in real headless DevTools
- **THEN** the recorded answers match the design Results, and selecting a fixture component with a BigInt property shows its row with `10n`

### Requirement: Watch owners per surface
A live watch SHALL be owned per surface, named by the extension page that asks (`/panel.html`, `/sidebar.html`, `/sources.html`): watching an id adds the owner and subscribes only for the first owner; unwatching removes the owner and unsubscribes only when no owner is left. A call without an owner SHALL use the owner `default`. A component the leak check finds removed SHALL drop every owner.

#### Scenario: Panel and Elements pane watch the same component [unit]
- **GIVEN** the panel and the Elements pane both watch `aui-3`
- **WHEN** the panel unwatches `aui-3` and the component's observer then reports a change
- **THEN** one `property-changed` event is emitted for the Elements pane, and each observer's `unsubscribe` is called only after the Elements pane unwatches too

#### Scenario: Elements pane after the panel moves on [e2e]
- **GIVEN** real headless DevTools with the Elements pane showing `counter`
- **WHEN** the panel selects `counter`, then `app`, the Elements panel is shown again and the page sets `value` to 42 and then 43
- **THEN** the pane shows 42 and then 43 on Aurelia 1 and 2

### Requirement: Date values are edited with a date and time field
An editable `date` row in a component's Bindables, Properties or custom attribute list SHALL open `<input type="datetime-local" step="1">` with the value's local time, a label next to it with the offset of the field's instant (`(UTC+1)`, `(UTC+5:30)`, `(UTC)`) and the exact instant as the field's title; label and title SHALL follow the field. Enter and blur SHALL save, Escape SHALL cancel. This SHALL work in the panel and the Elements pane, on Aurelia 1 and Aurelia 2.

#### Scenario: Field, zone and title [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin`
- **WHEN** the user clicks the value of a `date` row holding `Date 2026-12-07T10:00:00.000Z`
- **THEN** a `datetime-local` input with `step="1"` reads `2026-12-07T11:00` (the field drops zero seconds), the label next to it reads `(UTC+1)` and the input's title is `2026-12-07T10:00:00.000Z (UTC)`

#### Scenario: Daylight-saving offset follows the field [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin`
- **WHEN** the field is changed to `2026-07-01T12:00:00`
- **THEN** the label reads `(UTC+2)` and the title `2026-07-01T10:00:00.123Z (UTC)` for an old value with 123 ms

#### Scenario: Escape cancels [unit]
- **WHEN** the user changes the field and presses Escape
- **THEN** nothing is written and the row shows its old value

#### Scenario: Edit in the page [e2e]
- **WHEN** the user edits `plain-note`'s `createdAt` to a new date and time in the panel on the v2 and on the v1 fixture, and once in the Elements pane on the v2 fixture
- **THEN** the page's `.plain-note-date` text shows the new instant within 500 ms and the row reads `Date <new ISO>`

### Requirement: Date edits keep the instant exact
Text equal to the opening text SHALL write nothing. A changed field SHALL write the new local time with the old value's milliseconds (0 for an Invalid Date). Pasting an ISO text that ends in `Z` or `±HH:MM` SHALL set the field to that instant and write its own milliseconds.

#### Scenario: Conversion [unit]
- **WHEN** `parseDateInput` gets `2026-12-07T11:00`, `2026-12-07T11:00:05`, `0050-01-01T00:00:00`, `2026-12-07T10:00:00.250Z`, `2026-12-07T11:00:00+01:00`, `2026-12-07 11:00`, `2026-12-07T11:00:00` as pasted text, and an empty text
- **THEN** the first three give local instants (the third in the year 50, not 1950), the next two give `Date.UTC(2026, 11, 7, 10, 0, 0, 250)` and `Date.UTC(2026, 11, 7, 10)`, and the last three give the errors for a missing zone, a missing zone and a missing date and time

#### Scenario: Unchanged keeps milliseconds [unit]
- **WHEN** the user opens the editor on a date with 123 ms and presses Enter without a change
- **THEN** no write reaches the debug host

#### Scenario: Changed field writes the instant [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin` and the row holds `2026-12-07T10:00:00.123Z`
- **WHEN** the user sets the field to `2026-12-08T11:00:00` and presses Enter
- **THEN** the debug host receives `setDatePath(id, ['createdAt'], Date.UTC(2026, 11, 8, 10, 0, 0, 123))`

### Requirement: Date editor input errors
Pasted text that is not an ISO time with a zone SHALL show "Could not set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and change nothing. An Invalid Date or a year outside 1 to 9999 SHALL open an empty field, and saving it empty SHALL write nothing; emptying the field of a valid date SHALL show "Could not set value: Enter a date and time" and write nothing.

#### Scenario: Pasted text without a zone [unit]
- **WHEN** the user pastes `2026-12-07 11:00` into the field
- **THEN** the row's alert reads "Could not set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and the field is unchanged

#### Scenario: Empty field [unit]
- **WHEN** an Invalid Date row is saved with an empty field, and a valid date row is saved after the field was emptied
- **THEN** nothing is written in both cases, and the second row's alert reads "Could not set value: Enter a date and time"

### Requirement: Date writes build a new Date in the page
`setDatePath(componentId, path, time)` SHALL build a new `Date` for `time` with the `Date` constructor of the old value's realm, keep the old value's prototype when it is a subclass, and write it through `setPropertyById` (one path step) or `setPropertyPath` (more steps), with their results and refusals. The old `Date` object SHALL NOT be changed.

#### Scenario: New object through the observer [unit]
- **WHEN** `setDatePath(id, ['createdAt'], 0)` runs on a view-model whose `$observers.createdAt.setValue` is a spy and whose `createdAt` is a `Date`
- **THEN** the spy receives a `Date` with `getTime() === 0` that is not the old object, the old object's time is unchanged, and the result is `{ ok: true }`

#### Scenario: Nested array item [unit]
- **WHEN** `setDatePath(id, ['dates', 1], 0)` runs and `dates` has a `splice` spy
- **THEN** `splice` was called with `(1, 1, <Date at 0>)`

#### Scenario: Other realm and subclass [unit]
- **WHEN** the old value comes from an iframe's `Date`, and in a second case is an instance of `class Deadline extends Date`
- **THEN** the new value is `instanceof` the iframe's `Date`, and in the second case `instanceof Deadline`

#### Scenario: Bindings update [unit]
- **WHEN** a rendered Aurelia 2 fixture component shows `${createdAt.toISOString()}` and `setDatePath` writes a new time
- **THEN** after `tasksSettled()` the text shows the new ISO

### Requirement: Date writes refuse bad input
`setDatePath` SHALL refuse a `time` that is not a finite number between -8.64e15 and 8.64e15 with `{ error: 'Enter a valid date' }` and a current value that is not a `Date` with `{ error: 'This value is no longer a date' }`, and SHALL write nothing then.

#### Scenario: Refusals [unit]
- **WHEN** `setDatePath` gets `NaN`, `9e15`, or a path whose value is now the string `'x'`
- **THEN** it returns `{ error: 'Enter a valid date' }`, `{ error: 'Enter a valid date' }` and `{ error: 'This value is no longer a date' }` and writes nothing

### Requirement: Pushed dates keep their row
A pushed value for a `date` row (ISO text from the watcher, or `Invalid Date`) SHALL keep the type `date` and SHALL show `Date <ISO>` (`Invalid Date` as is); a push while the row is being edited SHALL be held as for other rows.

#### Scenario: Push after an edit [unit]
- **WHEN** a push with `2026-12-08T10:00:00.000Z` reaches a `date` row
- **THEN** the row's type is `date` and its value `Date 2026-12-08T10:00:00.000Z`

### Requirement: Dates outside component lists stay read only
A `date` row SHALL NOT be editable in a list without an `owner` or with its own `setValue` or `setPath` writer (Store state, Services state, plugin values, the computed setter row) and in the Sources pane; strings that look like dates SHALL stay `string` rows.

#### Scenario: Store state date [unit]
- **WHEN** a property list with `owner: null`, `editable: true` and a `setPath` writer shows a `date` row
- **THEN** a click on its value opens no editor

#### Scenario: Date-like string [unit]
- **WHEN** a component property holds `'2026-12-07T10:00:00Z'`
- **THEN** its row has the type `string` and opens the text editor

### Requirement: A reopened field stays open
A value field opened right after a save (while the write is pending, or when its push arrives) or right after Escape SHALL stay open and focused until the user saves, cancels or leaves it, for every editable type (text, number, boolean, null, undefined, date) in the panel and the Elements pane, Aurelia 1 and 2. A row focus queued by an earlier Escape or menu action SHALL NOT take focus from an open editor, and a pushed value for the reopened row SHALL be held as for any edit.

#### Scenario: Reopen after Escape [unit]
- **WHEN** the user presses Escape on an open text field and clicks the same value again before queued tasks run
- **THEN** after the tasks settle the field is open and has focus

#### Scenario: Escape stays with the field [unit]
- **WHEN** the user presses Escape in an open field
- **THEN** the key does not reach the document, so the DevTools key forwarder does not open the drawer and take focus from the next field

#### Scenario: Reopen while the save is pending [unit]
- **WHEN** the user saves a number row with Enter, clicks the value again while the write is pending, types `7`, and then the write resolves and a push with the saved value arrives
- **THEN** the field is still open with `7`, and the push is applied after the edit ends

#### Scenario: Reopen a date field after a save [e2e]
- **WHEN** in the panel on the Aurelia 2 and the Aurelia 1 fixture the user saves a new date for `createdAt` and at once clicks the value again, changes it and presses Enter
- **THEN** the field opened on the first click and the page shows the second date within 500 ms, with no retry in the test

#### Scenario: Reopen after Escape [e2e]
- **WHEN** the user presses Escape on Main Counter's `label` field and at once clicks the value again, types a new text and presses Enter
- **THEN** the page shows the new text within 500 ms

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

### Requirement: Side effects show after an edit
After a successful write to a property of the selected component from the panel or the Elements pane, the inspector SHALL read that component's values once and update every row whose value changed, on Aurelia 1 and Aurelia 2, without selecting the component again. A failed write SHALL NOT trigger the read.

#### Scenario: Changed handler side effect [unit]
- **WHEN** the selected component's `step` is written successfully and the following values read returns `stepChanges` 2 where the row showed 1
- **THEN** the `stepChanges` row shows 2 and the component was not selected again

#### Scenario: Failed write [unit]
- **WHEN** a write answers with an error
- **THEN** no values read is made

#### Scenario: Profile card on both fixtures [e2e]
- **WHEN** on the v2 and the v1 fixture `/?profile` the user shows the profile card, selects `profile-card` and edits `step` to `5` in the panel, then does the same in the Elements pane
- **THEN** each time the `stepChanges` row goes up by one without another selection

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

### Requirement: Name click toggles an expandable row
In every surface that shows the property list, a click on the name of an expandable row (object, array, Map, Set or group row) SHALL expand or collapse it like the arrow, unless the click ends a text selection or the name is dotted ("Dotted name opens its explanation"). A click on the name of any other row SHALL do nothing new. Value clicks and keyboard behaviour SHALL NOT change.

#### Scenario: Name of an object row expands [unit]
- **WHEN** the user clicks the name of an object row once, then again
- **THEN** its disclosure has `aria-expanded="true"`, then `"false"`, and no editor opens

#### Scenario: Name of a primitive row [unit]
- **WHEN** the user clicks the name of an editable string row
- **THEN** no editor opens and nothing expands

#### Scenario: Name of a group row [unit]
- **WHEN** the user clicks the name of a group row
- **THEN** the group toggles

#### Scenario: Selecting the name [unit]
- **WHEN** a click on the name of an object row ends a text selection inside the name
- **THEN** the row does not toggle

#### Scenario: Name click in the panel [e2e]
- **WHEN** the user clicks the name of an object property of a selected component in the panel's Components tab
- **THEN** the row expands and shows its children

### Requirement: Checkbox in the boolean editor
The open editor of a boolean value SHALL show a checkbox with the current value next to the text field. Toggling it SHALL write the new value and close the editor. Typing `true` or `false`, Enter and Escape SHALL work as in the text field alone, and moving focus between the field and the checkbox SHALL NOT commit; leaving both, or Enter on the checkbox, SHALL commit the text of the field. A row that is not being edited SHALL show no checkbox.

#### Scenario: Toggle [unit]
- **WHEN** the user opens the editor of `active` (`true`) and clicks the checkbox
- **THEN** `false` is written once and the editor closes with focus on the row

#### Scenario: Keyboard [unit]
- **WHEN** the user presses Tab in the field and then Space
- **THEN** the value toggles once, and Escape instead of Space closes without a write

#### Scenario: Both fixtures [e2e]
- **WHEN** a boolean property is toggled by the checkbox on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the page shows the new value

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

### Requirement: Another read of the same component keeps its rows
When the selected component is read once more, as when Elements reports a selection made in the tree, the inspector SHALL keep the rows of its bindables, properties, context and getters: the focus stays on its row and open values stay open, and the rows take the new values. A getter that was just written or ran on request MAY get a new row. Another component SHALL get rows of its own.

#### Scenario: Selection reported by Elements [unit]
- **WHEN** `order` is open and Elements reports the selected component once more
- **THEN** `order` is still open and every row shows the value just read

#### Scenario: Focus on a getter [unit]
- **WHEN** the focus is on a getter and the same component is read once more
- **THEN** the focus stays on that getter

#### Scenario: Arrow keys right after a selection [e2e]
- **WHEN** the user selects a component by keyboard and walks its getters with the arrow keys at once
- **THEN** every key moves the focus by one getter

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

### Requirement: Value rows open by key
On a focused value row ArrowRight SHALL open an expandable value, or go to its first child when it is open; ArrowLeft SHALL close it, or go to its parent row. Enter SHALL edit an editable value and open or close an expandable one that cannot be edited. In an editor field the keys SHALL keep their meaning.

#### Scenario: Open and close [unit]
- **WHEN** the row `order` has focus and the user presses ArrowRight, then ArrowLeft
- **THEN** the object is open, then closed

#### Scenario: Enter on a read-only object [unit]
- **WHEN** a row with an object that cannot be edited has focus and the user presses Enter
- **THEN** the object is open

### Requirement: Frozen values offer no change
A field that cannot be written, as in a frozen object, SHALL offer neither "Edit value" nor "Delete", in the menu, by key or by click. Copy, Log to console and the sentence why it has no watch SHALL stay. The same SHALL hold for an item of a frozen array. A frozen or sealed array or object SHALL offer no "Add item" and no "Add property". A value of a sealed object SHALL stay editable. Aurelia 1 and Aurelia 2.

#### Scenario: Frozen object [unit]
- **WHEN** `limits` is frozen and `max` is shown
- **THEN** its menu has no "Edit value" and no "Delete", and F2 opens no editor

#### Scenario: Sealed object [unit]
- **WHEN** the holder of the value is sealed
- **THEN** "Edit value" is offered

#### Scenario: In Chrome [e2e]
- **WHEN** the frozen `limits` of the order form is opened, on both fixtures
- **THEN** `maxQuantity` has no "Edit value"

#### Scenario: Frozen array [unit]
- **WHEN** `tags` is a frozen array and its first item is shown, also in a group of a long array
- **THEN** the item has no "Edit value" and no "Delete", F2 opens no editor, and `tags` has no "Add item"

#### Scenario: Sealed array [unit]
- **WHEN** the array is sealed
- **THEN** an item has "Edit value" but no "Delete"

#### Scenario: Typed array [unit]
- **WHEN** the value is a `Uint8Array`
- **THEN** its items stay editable

#### Scenario: The page takes the edit [unit]
- **WHEN** a value of a sealed object, an item of a sealed array or the value of an entry of a frozen Map is edited
- **THEN** the page has the new value, and "Add" or "Delete" sent to a sealed or frozen object or array is refused and changes nothing

#### Scenario: Frozen Map [unit]
- **WHEN** a Map is frozen
- **THEN** its entries stay editable and "Add entry" is offered, because a frozen Map can still change

#### Scenario: Frozen array in Chrome [e2e]
- **WHEN** a frozen array of the order form is opened, on both fixtures
- **THEN** its first item has no "Edit value"
