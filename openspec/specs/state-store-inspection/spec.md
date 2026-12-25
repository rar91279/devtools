# state-store-inspection Specification

## Purpose

Lets the extension read `@aurelia/state` stores (Aurelia 2) and the `aurelia-store` store (Aurelia 1) in the inspected page: which stores exist, every dispatched action with its resulting state, and time travel back to any recorded state, without breaking a real Redux DevTools extension on the same page.

## Requirements

### Requirement: Store discovery
The hook SHALL list every `@aurelia/state` store registered in each started Aurelia 2 app, by store name, with `source: 'state'`, and the `aurelia-store` `Store` instance registered in an Aurelia 1 app container as `default` with `source: 'store-v1'`. Discovery SHALL work on production (mangled) builds and SHALL NOT read mangled private members.

#### Scenario: Default store on the fixture
- **WHEN** the production fixture with one `@aurelia/state` store is loaded and the hook is injected
- **THEN** `getStoreSnapshot()` returns `status: 'ok'` and `stores` contains `{ name: 'default', source: 'state' }`

#### Scenario: Named stores
- **WHEN** an app registers the default store and a store named `cart` (`withStore('cart', ...)`)
- **THEN** `stores` lists both `default` and `cart`

#### Scenario: No store
- **WHEN** the page runs Aurelia 2 without `@aurelia/state`
- **THEN** `getStoreSnapshot()` returns `status: 'none'`, an empty `stores` list and no error

#### Scenario: aurelia-store on Aurelia v1
- **WHEN** the Aurelia 1 fixture with the `aurelia-store` plugin is loaded and the hook is injected
- **THEN** `getStoreSnapshot()` returns `status: 'ok'` and `stores` is `[{ name: 'default', source: 'store-v1' }]`, and a dispatched registered action is logged as `{ name, params }` with the resulting state

#### Scenario: Aurelia v1 page without aurelia-store
- **WHEN** the page runs Aurelia v1 without `aurelia-store`
- **THEN** `getStoreSnapshot()` returns `status: 'none'`

### Requirement: Snapshot of the selected store
`getStoreSnapshot(name?)` SHALL return the named store, or `default` when no name is given, or the first store when there is no `default`. The snapshot SHALL hold the current state, the recorded actions in index order, `currentIndex` (the record whose state the page holds now) and `timeTravel` (whether jump and reset are available).

#### Scenario: Snapshot before any action
- **WHEN** the store has had no dispatch since the hook attached and `timeTravel` is `true`
- **THEN** `actions` has exactly one record with `index: 0`, `action: { type: '@init' }` and the initial state, and `currentIndex` is 0

#### Scenario: Unknown store name
- **WHEN** `getStoreSnapshot('missing')` is called
- **THEN** it returns `{ error }` naming the store and does not throw

### Requirement: Action log with resulting state
Once the hook is attached to a store, every dispatched action not rejected by a `'before'` middleware SHALL be recorded, including actions that leave the state unchanged, with the next index, a timestamp (`t`, epoch ms), the action and a JSON copy of the resulting state. Indices SHALL be per store, start at 1 after `@init`, and never be reused.

#### Scenario: Two actions are logged in order
- **WHEN** the fixture dispatches action A and then action B after the hook attached
- **THEN** the snapshot `actions` are `@init`, A, B with indices 0, 1, 2, ascending timestamps, and the state of record 2 equals `getState()` after B

#### Scenario: Recorded state is a copy
- **WHEN** an action is recorded and the app later mutates the same objects
- **THEN** the recorded state of that action is unchanged

#### Scenario: Action rejected by a before-middleware
- **WHEN** a `'before'` middleware returns `false` for an action
- **THEN** no record is added for that action

#### Scenario: No-op action is still logged
- **WHEN** an action whose handler returns the unchanged state is dispatched
- **THEN** a record with the next index is added

### Requirement: Changed-path count per record
Every record after row 0 SHALL carry `prev`, the index of the record whose state the action started from (the current record when it was dispatched, so after a jump it is the jumped-to record), and `changes`, the number of state paths that differ from that record's state (objects compared by key, arrays by index).

#### Scenario: Count after a jump
- **WHEN** the store logged `increment` and `addItem`, the page jumped to record 1, and `addItem` is dispatched again
- **THEN** the new record has `prev: 1` and `changes: 1`, and row 0 has neither field

### Requirement: Actions before the hook attached
When `timeTravel` is `true` and the store state differs from its initial state when the hook first attaches, the hook SHALL add a record `@attached` with index 1 holding the state at that moment, so the log never claims the page is at `@init` when it is not.

#### Scenario: Actions dispatched before DevTools opened
- **WHEN** the fixture dispatches an action, then the hook is injected with the pre-hook shim present (`timeTravel` is `true`)
- **THEN** the snapshot `actions` are `@init` (index 0) and `@attached` (index 1), and `currentIndex` is 1

### Requirement: Bounded log
Each store's log SHALL keep at most the Timeline buffer size (the `configureTimeline` setting, 50-5000; 500 when it was never configured) records. When full, the oldest record after row 0 SHALL be dropped. Row 0 (`@init` or `@attached`) SHALL never be dropped. The state kept with the records SHALL also follow the state size budget.

#### Scenario: Cap reached
- **WHEN** `configureTimeline({ bufferSize: 50 })` was called and 52 actions are dispatched
- **THEN** the log holds 50 records: `@init` and actions 4 to 52 with their original indices

#### Scenario: Default size
- **WHEN** `configureTimeline` was never called
- **THEN** the buffer size is 500

#### Scenario: State of a dropped record
- **WHEN** `getStoreState(name, index)` is called for an index that was dropped
- **THEN** it returns `{ error: 'not-kept' }`

### Requirement: Store action push event
For each recorded action the hook SHALL emit a `store-action` `HookEvent` whose payload is the `StoreActionRecord`. When the serialised state is larger than 64 KB the payload SHALL omit `state` and set `stateOmitted: true`; the state SHALL stay available through `getStoreState(name, index)`.

#### Scenario: Small state is pushed with the action
- **WHEN** streaming is on and the fixture dispatches an action
- **THEN** one `store-action` event is emitted with `store`, `index`, `t`, `action` and `state`

#### Scenario: Large state is pulled on demand
- **WHEN** a dispatched action produces a state larger than 64 KB
- **THEN** the event has `stateOmitted: true` and no `state`, and `getStoreState(name, index)` returns the full state

### Requirement: Jump to a recorded state
`storeJumpTo(name, index)` SHALL set the store's state to the recorded state of that index through the store's own DevTools message handler (`DISPATCH` with `JUMP_TO_STATE`), set `currentIndex` to that index, and add no log record. It SHALL return `{ ok: true }` or `{ error }`, never throw.

#### Scenario: Jump changes the page
- **WHEN** the fixture has dispatched two actions and `storeJumpTo('default', 1)` is called
- **THEN** the page DOM shows the state after action 1, `currentIndex` is 1, and the log still holds both actions

#### Scenario: Jump to a dropped record
- **WHEN** `storeJumpTo` is called with an index that is no longer kept
- **THEN** it returns `{ error: 'not-kept' }` and the page state is unchanged

#### Scenario: New action after a jump
- **WHEN** the page is at index 1 of 2 and the app dispatches a new action
- **THEN** the new record gets index 3, its state is computed from the state of index 1, and `currentIndex` is 3

### Requirement: Reset to the initial state
`storeReset(name)` SHALL restore the store's initial state through the store's own handler (`DISPATCH` with `RESET`), set `currentIndex` to 0 and keep the log.

#### Scenario: Reset restores the fixture
- **WHEN** two actions were dispatched and `storeReset('default')` is called
- **THEN** the page DOM shows the initial state, `currentIndex` is 0, and the log still holds both actions

### Requirement: Dispatch from the panel
`storeDispatch(name, json, action?)` SHALL parse `json` and dispatch it through the store's own `dispatch`: on `@aurelia/state` the parsed value is the action; on `aurelia-store` `json` SHALL be an array of arguments and `action` a registered action name, called as `dispatch(action, ...args)`. Snapshots of an `aurelia-store` store SHALL list the registered action names as `actionNames`.

#### Scenario: Aurelia 2 action
- **WHEN** `storeDispatch('default', '{ "type": "increment" }')` is called
- **THEN** `store.dispatch({ type: 'increment' })` runs and the log records it

#### Scenario: Aurelia 1 action
- **WHEN** `storeDispatch('default', '[3]', 'increment')` is called on `aurelia-store`
- **THEN** `store.dispatch('increment', 3)` runs

### Requirement: Dispatch results
`storeDispatch` SHALL return `{ ok: true }` or `{ error }` (`Invalid JSON: …`, `Arguments must be a JSON array`, `Unknown action "<name>"`, or the thrown message) and never throw; nothing SHALL be dispatched when the input is rejected. A rejected async dispatch SHALL NOT surface as an unhandled rejection caused by the hook.

#### Scenario: Unknown action
- **WHEN** `storeDispatch('main', '[]', 'nope')` is called on an `aurelia-store` store without that action
- **THEN** it returns `{ error: 'Unknown action "nope"' }` and nothing is dispatched

### Requirement: Import a state
`storeImport(name, json)` SHALL parse `json` and set it as the store state through the same handler as a jump (`DISPATCH` with `JUMP_TO_STATE`), then add a record `@import` with that state and make it current. Invalid JSON SHALL return `{ error: 'Invalid JSON: …' }` and change nothing; without time travel it SHALL return `{ error: 'time-travel-unavailable' }`.

#### Scenario: Import after an action
- **WHEN** `increment` was logged and `storeImport('default', '{ "count": 5, "items": ["a"] }')` is called
- **THEN** `getState()` is that state, the log ends with `@import` (with `prev: 1`), and `currentIndex` points at it

### Requirement: Own DevTools connection per store
When it attaches to a store and the pre-hook shim is present (pre-hook Redux state exists and `window.__REDUX_DEVTOOLS_EXTENSION__` is the shim), the hook SHALL open its own connection through the store's public DevTools API, independent of any connection the app made, so jump and reset work. Otherwise the hook SHALL NOT call the store's DevTools API.

#### Scenario: Plain app without Redux DevTools
- **WHEN** the fixture store never connected to DevTools on its own and the hook is injected
- **THEN** `timeTravel` is `true` and `storeJumpTo` changes the page

#### Scenario: aurelia-store connects itself
- **WHEN** an `aurelia-store` store was created after the pre-hook installed the shim
- **THEN** the hook opens no connection of its own and uses the connection the store made in its constructor (matched by its `initialState`), so `storeJumpTo` and `storeReset` change the page; a store created without the shim has `timeTravel: false`

#### Scenario: No pre-hook, real extension present
- **WHEN** the pre-hook did not run and a fake real `__REDUX_DEVTOOLS_EXTENSION__` is on the page when the hook attaches
- **THEN** the fake's `connect` is never called by the hook, `timeTravel` is `false`, and row 0 is `@attached`

### Requirement: Log without time travel
Without an own connection (shim absent, or the connection failed), `timeTravel` SHALL be `false`, the log SHALL still work, jump and reset SHALL return `{ error: 'time-travel-unavailable' }`, and row 0 SHALL be `{ index: 0, action: { type: '@attached' } }` holding the state at attach time, with no `@init` row and `currentIndex` 0.

#### Scenario: Page without the pre-hook
- **WHEN** the hook runs on a page where `__REDUX_DEVTOOLS_EXTENSION__` is absent
- **THEN** `timeTravel` is `false`, `actions[0]` is `@attached` with index 0, `currentIndex` is 0, actions are still logged from index 1, and `storeReset` returns `{ error: 'time-travel-unavailable' }`

### Requirement: Coexistence with a real Redux DevTools extension
When a real `__REDUX_DEVTOOLS_EXTENSION__` is present, store connections made by the app SHALL still reach it (init, subscribe, send), and jump and reset from this extension SHALL still work. Connections the hook makes itself SHALL NOT be forwarded to the real extension.

#### Scenario: Real extension present before the app starts
- **WHEN** a fake `__REDUX_DEVTOOLS_EXTENSION__` exists before the store connects
- **THEN** the fake receives `connect` and `init` with the initial state, and `storeJumpTo` still sets the store state

#### Scenario: Real extension jumps too
- **WHEN** the fake extension calls the listener it received through `subscribe` with a `JUMP_TO_STATE` message
- **THEN** the store state changes, no log record is added, `currentIndex` is unchanged, and the snapshot's top-level `state` equals the jumped state (the top-level `state` is authoritative; `currentIndex` may be stale)

#### Scenario: Hook-made connection is not forwarded
- **WHEN** the hook connects a store and a fake extension is present
- **THEN** the fake extension's `connect` is called only for the app's own connection, never for the hook's

#### Scenario: Real extension injected after the pre-hook
- **WHEN** a fake extension is assigned to `window.__REDUX_DEVTOOLS_EXTENSION__` after the pre-hook installed the shim, and then the app connects
- **THEN** the fake receives `connect` and `init`, and `storeJumpTo` still sets the store state

### Requirement: Zero cost while DevTools is closed
No store middleware, connection or log SHALL exist before the full hook is installed.

#### Scenario: Fixture without DevTools
- **WHEN** the fixture is loaded and the full hook is never injected
- **THEN** the hook global has no store methods and the shim lists no connection made by this extension

### Requirement: Dispatch stacks
While origin capture is on, each recorded Store action SHALL carry `stack` (the caller's stack, hook frames removed, at most 20 lines). Actions sent by the Store tab SHALL carry `origin: 'store-tab'` and an agent's `origin: 'agent'` instead, also while capture is off. While off, or while the Store log is paused, no stack SHALL be taken. For `aurelia-store`, which queues actions, the stack SHALL be taken when the action is queued and paired with the record through the action's parameters.

#### Scenario: Stack on [unit]
- **WHEN** origin capture is on and app code dispatches `increment`
- **THEN** the record's `stack` contains the app code's frame and no hook frame

#### Scenario: Off [unit]
- **WHEN** origin capture is off
- **THEN** records have no `stack` and no `Error` is created

#### Scenario: Paused log [unit]
- **WHEN** origin capture is on, the Store log is paused and app code dispatches, on Aurelia 1 and 2
- **THEN** no `Error` is created

### Requirement: State size budget
Each store SHALL keep at most 8 MiB of state JSON (sum of the JSON string lengths). Past it, the oldest records after row 0 SHALL lose their state and get `stateDropped: true`, keeping their action and index; row 0, the newest record and the current record (after a jump) SHALL keep their state. When the new or the previous state JSON is longer than 1 MiB, the record SHALL get `tooLarge: true` and no `changes`, and no diff SHALL be computed.

#### Scenario: Budget [unit]
- **WHEN** 20 actions are dispatched on a store whose state JSON is 1 MiB + 1 character long
- **THEN** the sum of kept JSON lengths is at most 8 MiB plus one state, row 0 and the last record have state, the dropped ones have `stateDropped: true`, and `getStoreState` for a dropped one returns `{ error: 'not-kept' }`

#### Scenario: No diff for large states [unit]
- **WHEN** an action changes a 2 MiB state
- **THEN** the record has `tooLarge: true`, no `changes`, and `diffStates` was not called

### Requirement: Pause recording actions
`configureStoreLog({ recording: false })` SHALL stop copying, comparing and logging actions for every store until `configureStoreLog({ recording: true })` or a new document. It SHALL return `{ ok: true }`.

#### Scenario: Paused [unit]
- **WHEN** recording is turned off and 3 actions are dispatched, then it is turned on and 1 action is dispatched
- **THEN** the log has one new record and `JSON.stringify` was not called for the 3 paused actions

### Requirement: Edit the current state
`storeEditState(name, path, value)` SHALL copy the store's current state, set the primitive value at `path`, set the result as the store state through the same handler as a jump (`DISPATCH` with `JUMP_TO_STATE`) and add a record with action `{ type: '@edit', path, value }` that becomes current, also while recording is paused. It SHALL return `{ ok: true }` and never throw.

#### Scenario: Edit a leaf [unit]
- **WHEN** `storeEditState('default', ['user', 'name'], 'Ann')` is called
- **THEN** `JUMP_TO_STATE` was sent once with `user.name` set to `"Ann"`, the log ends with `@edit user.name` with 1 change and `currentIndex` points at it

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user edits `filter` to `"open"` in the Aurelia 1 fixture's store
- **THEN** the page shows "filter open"

### Requirement: Edit errors
`storeEditState` SHALL change nothing and return `{ error: 'The value at <path> is no longer there' }` for a missing step, `{ error: 'This value cannot be changed here' }` for an object or array target, and `{ error: 'time-travel-unavailable' }` for a store without time travel.

#### Scenario: Object target [unit]
- **WHEN** `storeEditState('default', ['user'], 1)` is called
- **THEN** it returns `{ error: 'This value cannot be changed here' }` and no message was sent

### Requirement: Store log stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL turn the store action log off, so dispatches do no copying while DevTools is closed. The Store tab SHALL send `configureStoreLog({ recording: true })` after each snapshot read while it is not paused.

#### Scenario: Close stops the store log [unit]
- **GIVEN** a store with the action log recording
- **WHEN** the DevTools-closed message arrives and an action is dispatched
- **THEN** no action record is added

#### Scenario: Reopened tab records again [unit]
- **WHEN** the Store tab reads a snapshot and is not paused
- **THEN** it sends `configureStoreLog({ recording: true })`; when paused it sends `false`

### Requirement: One copy of each kept state
The hook SHALL keep each recorded state once, as its JSON text, and SHALL parse it only when a record's state is read. The state size budget SHALL count exactly what is kept.

#### Scenario: One string per record [unit]
- **WHEN** 10 actions are recorded
- **THEN** each record holds its JSON text and no parsed copy, and reading a record's state returns the parsed state

### Requirement: Pinned path value at dispatch
While a path is pinned for a store, the hook SHALL store on each new record a short preview (at most 80 characters) of the path's value in the new state, or "–" when a step of the path is missing; without a pin it SHALL read no path at dispatch. The path SHALL be read from the hook's copy of the state, so reading it SHALL NOT invoke page getters or throw into the app's dispatch.

#### Scenario: Pinned preview [unit]
- **WHEN** `cart.total` is pinned and an action sets `cart.total` to 42
- **THEN** the new record has `pinned` "42"

#### Scenario: Missing path [unit]
- **WHEN** the pinned path does not exist in the new state
- **THEN** the record has `pinned` "–"

#### Scenario: No pin, no read [unit]
- **WHEN** no path is pinned and an action is pushed
- **THEN** the record has no pinned value

#### Scenario: No getter call for the pin [unit]
- **WHEN** `cart.total` is pinned and an action is pushed whose state has a getter at `cart`
- **THEN** the getter runs no more often than without a pin

### Requirement: Setting a pin fills kept records
`storePin(storeName, path)` SHALL set the store's pin, fill `pinned` for every record whose state is still kept and mark records whose state was dropped as not kept; `storePin(storeName, null)` SHALL clear the pin and stop the work at dispatch.

#### Scenario: Kept and dropped records [unit]
- **WHEN** a pin is set on a store whose oldest record's state was dropped by the budget
- **THEN** kept records get their previews and the oldest record is marked not kept

#### Scenario: Unpin [unit]
- **WHEN** the pin is cleared and another action is pushed
- **THEN** the new record has no `pinned` and no path is read

### Requirement: Store attach is all or nothing
If attaching to a store throws before its middleware is in place, the hook SHALL NOT keep the store as attached, so a later discovery attaches it again. A state holding a BigInt SHALL attach and record.

#### Scenario: BigInt in the state [unit]
- **WHEN** a store whose state is `{ total: 10n }` is discovered and an action is dispatched
- **THEN** the store's records hold the attach record and the action

#### Scenario: Attach throws [unit]
- **WHEN** reading the store's state throws on the first discovery and not on the second
- **THEN** after the second discovery the store is attached and records actions
