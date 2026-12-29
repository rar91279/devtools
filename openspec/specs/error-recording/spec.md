# error-recording Specification

## Purpose

Records the errors an Aurelia app runs into on the page side, from the moment the hook is installed, so the Timeline, the Components tree and the inspector can show them. Recording never changes what the app sees.

## Requirements

### Requirement: Error sources
From hook install, on Aurelia 1 and 2, the hook SHALL record:
- `window` `error` events (source `error`) and `unhandledrejection` events (source `promise`), through passive listeners that never call `preventDefault`;
- router navigation errors (source `navigation`): `au:router:navigation-error` on Aurelia 2 and `router:navigation:error` on Aurelia 1, through the router taps that feed Router History.

#### Scenario: A thrown click handler is recorded
- **WHEN** a click handler throws and the browser reports it as a window `error` event
- **THEN** an entry with source `error` and the error's message is recorded, and the event's default is not prevented

### Requirement: Lifecycle error sources
From hook install the hook SHALL record lifecycle errors (source `lifecycle`):
- on Aurelia 2, throws and rejections of a custom element `Controller`'s `activate` and `deactivate`, through the lifecycle wrapper the Timeline uses, which SHALL be installed whatever Timeline layers are on;
- on Aurelia 1, throws of a custom element's `bind`, `attached`, `detached` and `unbind`, see "Aurelia 1 lifecycle errors".

#### Scenario: A throwing hook is recorded and rethrown
- **GIVEN** a custom element whose `attaching` throws
- **WHEN** its controller is activated
- **THEN** an entry with source `lifecycle`, the component id and name is recorded, and the same error is thrown to the caller

#### Scenario: A rejecting hook is recorded and the caller still gets the rejection
- **GIVEN** a custom element whose `binding` returns a promise rejecting with `new Error('AUR0000: fixture failure')`
- **WHEN** its controller is activated
- **THEN** `activate` returns the original promise, which still rejects with that error, and an entry with code `AUR0000` and the component id is recorded

### Requirement: Aurelia 1 lifecycle errors
On Aurelia 1 the hook SHALL wrap `bind`, `attached`, `detached` and `unbind` of the v1 `Controller.prototype` once, whatever Timeline layers are on, record a custom element's throw with the component id and element name, and rethrow the same error. This adds a `lifecycle` source on Aurelia 1 to "Error sources".

#### Scenario: Aurelia 1 attached throws [unit]
- **GIVEN** a v1 custom element `failing-panel` whose `attached` throws
- **WHEN** its controller's `attached` runs
- **THEN** one entry with source `lifecycle`, the component id and the name `failing-panel` is recorded, and the same error object is thrown to the caller

#### Scenario: Aurelia 1 custom attribute [unit]
- **WHEN** a v1 custom attribute's `bind` throws
- **THEN** no `lifecycle` entry is recorded and the error is rethrown

#### Scenario: Aurelia 1 fixture [e2e]
- **WHEN** the Timeline records Errors on the v1 fixture and the user presses "Throw in attached"
- **THEN** exactly one Errors row "Fixture attached failure" naming `failing-panel` is shown

### Requirement: Entry contents
Each entry SHALL carry an id, the time, the message, the source, the `AURnnnn` code when the message contains one, the stack when there is one, the first app frame of the stack (frames of Aurelia packages, `node_modules` and the hook are skipped), the component id and name when known, and a docs URL only when the message itself contains one; the hook SHALL NOT build docs links itself.

#### Scenario: Same error reported twice
- **WHEN** the same error object is recorded as a lifecycle rejection and later reaches `unhandledrejection`
- **THEN** only the first entry is kept, with its component

### Requirement: Buffer and API
The hook SHALL keep the newest 200 entries. It SHALL expose `getErrors(componentId?)` (oldest first, filtered by component when given), `getErrorCounts()` (entries per component id) and `clearErrors(componentId?)`, and SHALL push each new entry on the event stream as an `error` event.

#### Scenario: Clear one component
- **WHEN** the UI calls `clearErrors('aui-3')`
- **THEN** that component's entries are removed, and other entries are kept

### Requirement: Errors Timeline layer
`configureTimeline` SHALL accept the layer `errors` on Aurelia 1 and 2. While it records, each new entry SHALL also become a Timeline row with layer `errors`, the entry's time, the message as title, `detail` `{ error, source, code?, docs? }`, the component when known, and the entry's `stack` and `site`.

#### Scenario: Error row while recording
- **GIVEN** recording with the `errors` layer
- **WHEN** an entry is recorded for `<counter>`
- **THEN** a row `{ layer: 'errors', title: <message>, componentName: 'counter' }` is pushed; with the layer off, no row is pushed but the entry is still kept

### Requirement: Entry causes
When a recorded error has a `cause`, its entry SHALL carry `causes`, the messages of up to 5 linked causes in order (the error's `cause`, then that one's `cause`); an error without a cause SHALL have no `causes`.

#### Scenario: Entry causes [unit]
- **WHEN** `new Error('save failed', { cause: new Error('network down') })` is recorded
- **THEN** the entry's `causes` is `['network down']`

### Requirement: Navigation errors name the route
An error recorded from a router navigation error SHALL carry `route`, the path the router was navigating to, on Aurelia 1 and Aurelia 2, including a failed lazy module import during that navigation. The Timeline error detail SHALL read "Raised in navigation to <route>"; without a route it SHALL read as before. Agents SHALL get `route` as a field of the error entry.

#### Scenario: Failed lazy import [unit]
- **GIVEN** the v2 router publishes a navigation error for `/users/1` whose error is "Failed to fetch dynamically imported module: …"
- **WHEN** the error is recorded
- **THEN** the entry has source `navigation` and `route` "/users/1", and the Timeline detail reads "Raised in navigation to /users/1"

#### Scenario: Aurelia 1 navigation error [unit]
- **GIVEN** the v1 router publishes `router:navigation:error` with an instruction whose fragment is `users/1`
- **WHEN** the error is recorded
- **THEN** the entry has `route` "/users/1"

### Requirement: An error of a handler names its component
An error thrown while an event handler of a template runs SHALL carry the component whose template holds the handler, also when it reaches the window later. With nested handlers the innermost SHALL count. A promise that the call in the template returned and that is rejected later SHALL name it too. The hook SHALL NOT handle the promise. Aurelia 1 and Aurelia 2.

#### Scenario: Throwing click [unit]
- **WHEN** a click handler in `counter` throws and the window reports the error
- **THEN** its entry names `counter`

#### Scenario: Unrelated error [unit]
- **WHEN** a timer throws after that click
- **THEN** its entry names no component

#### Scenario: In Chrome [e2e]
- **WHEN** a throwing button is clicked while DevTools is open, on both fixtures
- **THEN** the rows in Problems and in the Timeline name its component

#### Scenario: Async handler fails later [unit]
- **WHEN** `click.trigger="save()"` of `counter` returns a promise that is rejected after an await, on both versions
- **THEN** the entry with the source `promise` names `counter`, and the event `unhandledrejection` was still sent

#### Scenario: Promise nobody returned [unit]
- **WHEN** the handler starts a promise and does not return it
- **THEN** the entry names no component

#### Scenario: Handler behind a behavior [unit]
- **WHEN** the handler has `& debounce`
- **THEN** it works as before and the entry names no component

#### Scenario: Async in Chrome [e2e]
- **WHEN** an async handler fails while DevTools is open, on both fixtures
- **THEN** the row names its component
