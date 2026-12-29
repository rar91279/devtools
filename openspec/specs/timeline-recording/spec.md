# timeline-recording Specification

## Purpose

Records what happens across an Aurelia app (template events, event-bus messages, navigation, errors and Aurelia warnings) on the page side, so the Timeline tab can show it. The recording is cheap when off and survives production builds.

## Requirements

### Requirement: Timeline control contract
The hook SHALL expose `configureTimeline(cfg)`, `getTimeline(sinceSeq?)` and `clearTimeline()` on the global hook object. All three SHALL return JSON-safe results. On failure they SHALL return `{ error: string }` instead of throwing. `configureTimeline` SHALL return the effective configuration after clamping and version checks, and SHALL ignore layer ids it does not know (such as the removed `lifecycle`).

#### Scenario: Configure returns effective config
- **WHEN** the UI calls `configureTimeline({ recording: true, layers: ['events','event-bus','lifecycle','navigation','errors'], bufferSize: 10 })` on a v2 page
- **THEN** the result is `{ recording: true, layers: ['events','event-bus','navigation','errors'], bufferSize: 50 }`, because `lifecycle` is unknown and the buffer size is clamped to the 50–5000 range

#### Scenario: Failure is returned, not thrown
- **WHEN** an internal error happens while installing a patch
- **THEN** `configureTimeline` returns `{ error: <message> }` and the reported `recording` state is unchanged

#### Scenario: Read current config without changing it
- **WHEN** the UI calls `configureTimeline()` with no argument
- **THEN** the current configuration is returned unchanged (default `{ recording: false, layers: [all four], bufferSize: 500 }`)

### Requirement: Patches reached through instances
Each layer's patch SHALL be applied to a prototype found by walking a live instance's prototype chain to the constructor whose `constructor.name` matches (`ListenerBinding`, `EventAggregator`, `Controller`). Globals SHALL NOT be used. Each prototype SHALL be patched at most once.

#### Scenario: ListenerBinding found through controller bindings
- **GIVEN** a fake controller whose `bindings` contain an instance of a class named `ListenerBinding`, and no `ListenerBinding` global
- **WHEN** recording starts with the `events` layer
- **THEN** that class's `prototype.handleEvent` is wrapped, and calling `configureTimeline` again does not wrap it a second time

#### Scenario: Prototype not yet reachable
- **WHEN** recording starts and no `ListenerBinding` instance exists yet
- **THEN** `configureTimeline` succeeds, and the patch is attempted again on the next `configureTimeline` call and on the next `tree-changed` event

### Requirement: Patches with mangled names
When the app bundler has mangled the class names, the recorder SHALL fall back to the prototype that owns the patched method on a known instance: the DI `IEventAggregator`, the app root controller, and a binding with a `handleEvent` method, a string `targetEvent` and an `ast`.

#### Scenario: EventAggregator found by DI friendly name
- **WHEN** recording starts with the `event-bus` layer on the production fixture
- **THEN** the `IEventAggregator` instance is resolved by `friendlyName` from the app root container, and its class's `publish` is wrapped

### Requirement: App roots from getAppRecords
The recorder SHALL take app roots from `getAppRecords()` in `src/hook/apps.ts`. It SHALL use only records with `version === 2`, with `record.aurelia.root.controller` as the root and `record.container` for `IEventAggregator`. It SHALL NOT read `pre.apps` or repeat the `$aurelia` DOM-scan fallback.

#### Scenario: App found without a pre-hook
- **GIVEN** `getAppRecords()` returns one `version: 2` record that came from the `$aurelia` DOM scan (no `pre.apps`), plus one v1 record `{ aurelia: null, container: null, host: null, version: 1 }`
- **WHEN** recording starts with the `event-bus` and `navigation` layers
- **THEN** `EventAggregator.prototype.publish` and `Controller.prototype.activate` are wrapped through the v2 record, and the v1 record is skipped without an error

### Requirement: Flag-only cost when not recording
While recording is off, or a layer is off, the patched functions SHALL do no work beyond one boolean check before they call the original. They SHALL NOT allocate, read the clock or write to the buffer. The lifecycle wrapper is the exception: it always catches throws and rejections of `activate`/`deactivate` for error recording (see error-recording), and returns or rethrows the original result unchanged.

#### Scenario: Patched function with recording off
- **GIVEN** the `events` patch was installed and recording was then stopped
- **WHEN** the patched `handleEvent` is called 1,000 times
- **THEN** the original is called 1,000 times with the same `this` and arguments, its return value is passed through, and the buffer stays empty

#### Scenario: Layer off while recording
- **GIVEN** recording is on with only the `navigation` layer
- **WHEN** `EventAggregator.publish('x', 1)` is called
- **THEN** no row is added and subscribers still receive the message

### Requirement: Events layer rows
While the `events` layer is recorded, each `ListenerBinding.handleEvent` call SHALL add one row with layer `events`, `title` = event type, a `detail` holding target (`tag#id.class`, max 60 chars) and handler expression, and a sanitized `payload`. The owning custom element SHALL be resolved without reading `_scope`.

#### Scenario: Click on the fixture counter (production build)
- **GIVEN** the hook is injected into the production fixture and recording is on with the `events` layer
- **WHEN** the first `counter`'s `button.increment` is clicked
- **THEN** `getTimeline()` contains a row with `layer: 'events'`, `title: 'click'`, `componentName: 'counter'`, and a `componentId` that is a node id in `getComponentTreeV2()`

#### Scenario: Listener inside a repeat
- **GIVEN** a fake `repeat` template controller whose synthetic view holds a `ListenerBinding` and whose parent is a `user-list` custom-element controller, and `walkControllers` yields only the custom-element and template controllers
- **WHEN** that binding's `handleEvent` is called while the `events` layer is recorded
- **THEN** the prototype is found through the synthetic view's `bindings`, and the row has `componentName: 'user-list'` and that controller's `componentId`

#### Scenario: Handler errors are not swallowed
- **GIVEN** the default `ListenerBindingOptions.onError`, which re-throws when no `au-event-error` listener calls `preventDefault`
- **WHEN** the original handler throws
- **THEN** the row is still added, its `detail.error` holds the message, and the error reaches the binding's normal error path unchanged

#### Scenario: App handles au-event-error
- **GIVEN** the app calls `preventDefault` on the `au-event-error` window event
- **WHEN** the original handler throws
- **THEN** `handleEvent` returns normally, the row is added without `detail.error`, and the hook does not patch `callSource` or `onError`

### Requirement: Event bus layer rows
While the `event-bus` layer is recorded, each `EventAggregator.publish` call SHALL add one row with layer `event-bus`. The `title` SHALL be the channel string, or the message's `constructor.name` for instance publishes. The `detail` SHALL hold the subscriber count, and the `payload` SHALL hold the sanitized message. Channels starting with `au:router:` SHALL go to the Navigation layer instead.

#### Scenario: Fixture publish
- **GIVEN** recording is on with the `event-bus` layer on the fixture
- **WHEN** the counter's increment button is clicked (the fixture publishes `counter:changed`)
- **THEN** a row with `layer: 'event-bus'`, `title: 'counter:changed'` and a payload containing the new value is recorded

#### Scenario: Router channel is not duplicated
- **WHEN** `publish('au:router:navigation-end', msg)` is called while both `event-bus` and `navigation` are recorded
- **THEN** exactly one row is added, with `layer: 'navigation'` and `title: 'Navigated to /home'` for instructions `home`

### Requirement: Navigation layer rows
While the `navigation` layer is recorded, v2 SHALL add a row for each `au:router:*` publish and v1 SHALL add a row for each `router:navigation:processing`, `success`, `canceled` and `error` publish. The `title` SHALL name the rooted path as in "Requirement: Navigation rows name the target", and the `detail` SHALL hold `path`, `instructions`, `trigger`, `id` and `error`. v1 history rows follow "Aurelia 1 history rows only without a router navigation".

#### Scenario: v2 navigation error
- **WHEN** `au:router:navigation-error` is published with an error
- **THEN** the row has `title: 'Navigation to <path> failed: <error>'` and `detail.error` holds the error message

#### Scenario: v1 history change
- **GIVEN** a v1 page with the `navigation` layer recorded and no router navigation running
- **WHEN** `history.pushState({}, '', '/next')` is called
- **THEN** a navigation row with `title: 'pushState'` and `detail` `{ from, to }` is added

#### Scenario: v1 navigation cancelled
- **WHEN** the v1 router publishes `router:navigation:canceled` for `users/9`
- **THEN** the row title is "Navigation to /users/9 cancelled"

### Requirement: Aurelia 1 history rows only without a router navigation
On an Aurelia 1 page the hook SHALL record a row for each `history.pushState`, `history.replaceState` and `popstate` that changes `location.href`, except one a v1 router navigation causes: a change in the task before `router:navigation:processing`, or from `processing` until the task after `router:navigation:complete`.

#### Scenario: Router link [unit]
- **WHEN** the v1 router navigates to `users/1` and `history.pushState` is called in the task before `processing` and during the navigation
- **THEN** no `pushState` row is recorded

#### Scenario: Back [unit]
- **WHEN** the v1 router has handled Back and the hook sees the `popstate` in the same task
- **THEN** no `popstate` row is recorded

#### Scenario: App pushState [unit]
- **WHEN** app code calls `history.pushState({}, '', '/next')` with no navigation running
- **THEN** a row with title `pushState` is recorded in the next task

### Requirement: Page load row
When the `navigation` layer first records in a hook, and as soon as the pre-hook's `pageLoad` exists after that (the app may start later), the recorder SHALL add one navigation row for the page load, with `t` from `pageLoad`. The title SHALL be `Page loaded at <path>`, or `Page loaded at <requested> → <path>` when the requested path differs; paths keep query and hash. The `detail` SHALL hold `instructions`, `trigger: 'page load'` and, after a redirect, `redirectedFrom`.

#### Scenario: Typed URL with a redirect while recording
- **GIVEN** the Timeline is recording the Navigation layer
- **WHEN** the user types `/old-users` into the address bar
- **THEN** the Timeline shows a row titled `Page loaded at /old-users → /users/1`

### Requirement: Page load row once
The page load row SHALL be added at most once per hook, on Aurelia 1 and 2. When the hook recorded the first navigation live (recording from startup), that navigation is the page load row, and no second page load row SHALL be added from the pre-hook's `pageLoad`.

#### Scenario: Recording from startup
- **WHEN** the hook recorded the first router navigation live before the `navigation` layer reads the pre-hook's `pageLoad`
- **THEN** that navigation's row is the only page load row

### Requirement: Recording continues after a navigation
The Timeline tab SHALL, after the inspected page navigates while it records, resume recording on the new page's hook (retrying every 500 ms, up to 20 times) and accept its rows although their `seq` starts again at 1; earlier rows stay.

#### Scenario: Reload while recording
- **WHEN** the inspected page reloads while the Timeline records
- **THEN** recording resumes on the new hook, its rows starting at `seq` 1 are added and the earlier rows stay

### Requirement: In-app redirect on the navigation-end row
On Aurelia 2, when an `au:router:navigation-end` message's `finalInstructions` path differs from its `instructions` path (a redirect route moved the navigation), the row title SHALL be `Navigated to /<final> (redirected from /<requested>)`, `detail.instructions` the final path and `detail.redirectedFrom` the requested path. Other navigation-end rows are titled `Navigated to /<path>`. Aurelia 1 Timeline rows are not marked.

#### Scenario: Redirect while recording (CDP e2e)
- **GIVEN** the Timeline records the Navigation layer
- **WHEN** the app navigates in-app to About and then to `/old-users`
- **THEN** the navigation-end rows are titled `Navigated to /about` and `Navigated to /users/1 (redirected from /old-users)`

### Requirement: Single source of Navigation rows
On v2, the `EventAggregator.publish` patch SHALL be the only source of Navigation rows. The recorder SHALL emit only `timeline` hook events and SHALL NOT emit `navigation` hook events, which belong to the router tap.

#### Scenario: One row and no navigation event
- **WHEN** `publish('au:router:navigation-start', msg)` is called while the `navigation` layer is recorded
- **THEN** exactly one `navigation` row titled `Navigating to <path>` is added, and the injected `emit` receives only kind `timeline`

### Requirement: Aurelia 1 records every layer
On a v1 page, `configureTimeline` SHALL record the `events`, `event-bus`, `navigation`, `errors` and `warnings` layers like on v2. Event bus rows come from the same `publish` patch, applied to the `aurelia-event-aggregator` instance found by shape in the v1 container; the v1 router's `router:navigation:*` publishes are Event bus rows.

#### Scenario: v1 configure
- **WHEN** `configureTimeline({ recording: true, layers: [all five], bufferSize: 500 })` is called on a v1 page
- **THEN** the result's `layers` is `['events', 'event-bus', 'navigation', 'errors', 'warnings']`

### Requirement: Aurelia 1 event rows
On Aurelia 1 the hook SHALL find the listener binding prototype by shape among the bindings of the v1 binding walk (own `targetEvent` and `delegationStrategy`, prototype owning `handleEvent` and `callSource`) and wrap `handleEvent` once. Each handled event SHALL add one `events` row with the event type as title, `detail.target`, `detail.handler` from `sourceExpression`, and the owner component; a throwing handler SHALL set `detail.error` and the same error SHALL reach the page.

#### Scenario: Wrapped once [unit]
- **WHEN** events recording is configured twice on Aurelia 1 fakes with a `trigger` and a `delegate` listener and a `.call` binding
- **THEN** the listener prototype's `handleEvent` is wrapped exactly once and the `.call` binding's prototype is not touched

#### Scenario: Row [unit]
- **WHEN** a v1 listener `click.trigger="increment()"` held by `counter`'s view handles a click
- **THEN** one `events` row "click" with `detail.handler` `increment()` and component `counter` is recorded

#### Scenario: Throwing handler [unit]
- **WHEN** the handler throws
- **THEN** the row has `detail.error` and the same error object is thrown to the caller

#### Scenario: Fixture [e2e]
- **WHEN** the Timeline records Events on the v1 fixture and the user clicks `counter`'s "+" and then "Increment (delegate)"
- **THEN** there is one "click" row with `increment()` and `counter`, then one with `increment()` and `app`

### Requirement: Capped ring buffer
Rows SHALL be kept in a buffer whose size is the configured `bufferSize` (default 500). When the buffer is full, the oldest rows SHALL be dropped first and counted in `dropped`. Shrinking `bufferSize` SHALL drop the oldest rows at once. Every row SHALL carry a strictly increasing `seq`.

#### Scenario: Overflow drops the oldest
- **GIVEN** `bufferSize` is 50
- **WHEN** 60 rows are recorded
- **THEN** `getTimeline()` returns 50 rows, the first has the 11th `seq`, and `dropped` is 10

#### Scenario: Shrinking the buffer
- **GIVEN** 200 rows are buffered
- **WHEN** `configureTimeline({ ..., bufferSize: 100 })` is called
- **THEN** the 100 newest rows remain and `dropped` grows by 100

### Requirement: Catch-up and clear
`getTimeline(sinceSeq)` SHALL return `{ rows, dropped, config }` with only the rows whose `seq` is greater than `sinceSeq` (all rows when it is omitted). `clearTimeline()` SHALL empty the buffer and reset `dropped` to 0. It SHALL NOT change `recording`, and it SHALL NOT reset `seq`.

#### Scenario: Incremental read
- **WHEN** `getTimeline(5)` is called with rows of seq 1..8 buffered
- **THEN** rows with seq 6, 7 and 8 are returned

#### Scenario: Clear keeps recording
- **GIVEN** recording is on
- **WHEN** `clearTimeline()` is called and another event happens
- **THEN** the buffer holds only the new row, its `seq` is greater than every earlier `seq`, and `configureTimeline()` still reports `recording: true`

### Requirement: Rows are pushed while streaming
When streaming is on, each new row SHALL be emitted as a `HookEvent` of kind `timeline` through the hook stream. When streaming is off, rows SHALL only be buffered.

#### Scenario: Streaming on
- **GIVEN** `setStreaming(true)` and recording on
- **WHEN** a row is recorded
- **THEN** the next stream batch contains a `timeline` event whose payload is that row

### Requirement: Early pre-hook events are not replayed
The timeline SHALL contain only rows recorded after Record was pressed, plus the page load row. Events held in the pre-hook buffer SHALL NOT be added to the timeline.

#### Scenario: Pre-hook buffer present at install
- **GIVEN** a pre-hook whose `buffer` holds an `app-started` event
- **WHEN** the timeline is created and `getTimeline()` is called
- **THEN** `rows` is empty and `dropped` is 0

### Requirement: Old interaction recorder removed
The hook SHALL NOT wrap `EventTarget.prototype.addEventListener`. It SHALL NOT look up `ListenerBinding` on globals, and it SHALL NOT dispatch `aurelia-devtools:interaction` events. The `getInteractionLog`, `replayInteraction`, `applyInteractionSnapshot`, `clearInteractionLog`, `startInteractionRecording` and `stopInteractionRecording` members SHALL be absent.

#### Scenario: No global patching
- **WHEN** the hook is injected into the fixture
- **THEN** `EventTarget.prototype.addEventListener` is the browser's own function, and the hook object has no `startInteractionRecording` member

### Requirement: Weak target reference per DOM event row
For each recorded `events` row whose target is an `Element`, the hook SHALL keep a `WeakRef` to that element keyed by the row id, delete it when the row leaves the buffer and on Clear, and never hold more entries than the buffer size. `getTimelineTarget(rowId)` SHALL return the element while it is connected to the document, else `{ error: 'gone' }`.

#### Scenario: Target kept for a recorded click [unit]
- **WHEN** a click on `button#save` is recorded and `getTimelineTarget` is called with its row id
- **THEN** it returns that button

#### Scenario: Removed element [unit]
- **WHEN** the button is removed from the document
- **THEN** `getTimelineTarget` returns `{ error: 'gone' }`

#### Scenario: Bounded by the buffer [unit]
- **WHEN** the buffer size is 100 and 150 event rows are recorded, then Clear runs
- **THEN** at most 100 references exist after the 150 rows and none after Clear

### Requirement: Store actions on the Timeline clock
The hook SHALL time store action records with the Timeline's clock (`performance.timeOrigin + performance.now()`), so `StoreActionRecord.t` and `TimelineRow.t` are directly comparable.

#### Scenario: Same clock [unit]
- **WHEN** a store action and a Timeline row are recorded with a fake clock at the same moment
- **THEN** both have the same `t`

### Requirement: Record from startup flag
When `window.__AURELIA_DEVTOOLS_RECORD_ON_START__` holds `{ layers, bufferSize }` at install, the hook SHALL delete it, start recording those layers with that buffer size and start message recording. Unknown layers SHALL be ignored. Running the hook source twice SHALL install once.

#### Scenario: Armed install (unit)
- **GIVEN** the flag `{ layers: ['lifecycle', 'errors'], bufferSize: 800 }`
- **WHEN** the hook installs
- **THEN** `getTimeline().config` is `{ recording: true, layers: ['errors'], bufferSize: 800 }`, the message log records and the flag is gone

### Requirement: Startup controller trap
With the record-on-start flag, on Aurelia 2 the hook SHALL catch the first custom-element controller through temporary `$au` and `$aurelia` setters on `Node.prototype` and patch `activate`/`deactivate` and the root event aggregator's `publish` from it, then remove both setters; it SHALL also remove them on `au-started` or `aurelia-composed`, and attach the stores then. Without the flag nothing SHALL be trapped.

#### Scenario: First activate of an app that starts after install (unit)
- **WHEN** an armed hook is installed, then a host gets `$au`, its ref gets the root controller, the host gets `$aurelia` and the controller activates
- **THEN** `Controller.prototype.activate` is wrapped and the setters are gone

### Requirement: Reload and record injection
The debug host's `reloadAndRecord(config)` SHALL call `inspectedWindow.reload({ injectedScript })` with, in the top frame only, the flag, the pre-hook source and the hook source, and SHALL not reload when either source cannot be read. The pre-hook copy SHALL return at once when the pre-hook content script already ran.

#### Scenario: Reload and record (CDP e2e)
- **WHEN** Reload and record is used on the v2 fixture at `/users/2`
- **THEN** without pressing Record the Timeline shows the first navigation as one "Page loaded at /users/2" row, no "Navigated to /users/2" row, and the Store's first row is not `@attached`; on the v1 fixture it shows the `Page loaded at /` row

### Requirement: Navigation rows name the target
The hook SHALL title router navigation rows of Aurelia 1 and 2 with the rooted path as in "Navigating to /users/1" and SHALL set `componentId` and `componentName` of the deepest routed component on the "Navigated to" row, with `detail.components` listing all routed component names from the root.

#### Scenario: Navigation end [unit]
- **WHEN** the router publishes `au:router:navigation-end` for `users/1` with `user-detail` routed under `app`
- **THEN** the row title is "Navigated to /users/1", `componentName` is `user-detail` and `detail.components` is "app > user-detail"

#### Scenario: Aurelia 1 navigation end [unit]
- **WHEN** the v1 router publishes `router:navigation:success` for `users/1` with `user-detail` routed under `app`
- **THEN** the row title is "Navigated to /users/1", `componentName` is `user-detail` and `detail.components` is "app > user-detail"

### Requirement: Timeline snapshot carries the document
`getTimeline` SHALL return `timeOrigin`, the page's `performance.timeOrigin`.

#### Scenario: Snapshot [unit]
- **WHEN** `getTimeline(0)` is called
- **THEN** the result has `timeOrigin` equal to `performance.timeOrigin`

### Requirement: Recording never breaks the page's publish
The hook's wrapper around an event aggregator's `publish` SHALL run all of its own work (the publish tap, the Event bus row and the Aurelia 1 navigation row) inside one `try`, and SHALL call the page's original `publish` exactly once outside it. A throw in the hook's work SHALL drop that row only. An Aurelia 1 navigation error whose reason cannot be turned into text SHALL be recorded with the error "Navigation failed".

#### Scenario: Reason without a prototype [unit]
- **GIVEN** the Timeline records the Navigation layer on an Aurelia 1 app
- **WHEN** the router publishes `router:navigation:error` with `{ result: { output: Object.create(null) } }`
- **THEN** `publish` does not throw, the original `publish` was called once and the error row says "Navigation failed"

#### Scenario: Throw in our row [unit]
- **WHEN** building the row throws
- **THEN** `publish` does not throw and the original `publish` was called once

### Requirement: Warnings layer rows
While the hook is installed, a `console.warn` call whose first argument starts with `[DEV:aurelia]`, matches `^AUR\d{4}` or starts with `WARN [` SHALL give a row of layer `warnings` with the message, `count`, the stack without extension frames and the first app frame as `site`. The same text again in the same document, until the Timeline is cleared, SHALL raise `count` of the existing row. At most 200 distinct warnings SHALL be kept per document; further new texts SHALL be counted as dropped.

#### Scenario: Repeated warning [unit]
- **WHEN** `console.warn('[DEV:aurelia] x')` is called twice
- **THEN** there is one `warnings` row with `count: 2`, pushed again with its id, a new `seq` and the time of the second call

#### Scenario: Other warnings [unit]
- **WHEN** `console.warn('hello')` is called
- **THEN** no row is added

### Requirement: Warnings name their component
A new `warnings` row SHALL carry the `componentId` and `componentName` of the custom element whose lifecycle (Aurelia 2 `activate` or `deactivate`, Aurelia 1 `bind`, `attached`, `detached` or `unbind`) runs synchronously when the warning is printed; when none does, those of the owner of the running event handler (wrapped while the `events` or the `warnings` layer records); otherwise neither. Aurelia 1 and Aurelia 2.

#### Scenario: Warning inside a lifecycle hook [unit]
- **WHEN** the warnings layer records and `console.warn('[DEV:aurelia] x')` is called inside the `attaching` hook of `user-card`
- **THEN** the `warnings` row has `componentName: 'user-card'` and the `componentId` of that instance

#### Scenario: Warning after an awaited hook [unit]
- **WHEN** the warning is printed after an `await` inside the `attaching` hook of `user-card`, outside any recorded handler
- **THEN** the `warnings` row has no `componentId` and no `componentName`

#### Scenario: Warning from a click handler [unit]
- **WHEN** a recorded click handler of `app` prints the warning
- **THEN** the `warnings` row has `componentName: 'app'`

#### Scenario: Warning from a click handler without the events layer [unit]
- **WHEN** only the `warnings` layer records and a click handler of `app` prints the warning
- **THEN** the `warnings` row has `componentName: 'app'` and there is no `events` row

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the Timeline records and the user presses "Warn twice", on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the Warning row shows `app` in the Component column and its Details show the Component section with the `app` link

### Requirement: Warning component on repeats and rules
A repeated warning text SHALL keep the component of its first row. A component exclude rule SHALL apply to Warning rows like to other component rows.

#### Scenario: Repeat from another component [unit]
- **WHEN** `app` prints a warning and `user-card` prints the same text later
- **THEN** there is one `warnings` row with `count: 2` and `componentName: 'app'`

#### Scenario: Excluded component [unit]
- **WHEN** the exclude rules hold `{ on: 'component', name: 'user-card' }` and `user-card` prints a warning while recording
- **THEN** no `warnings` row is stored

### Requirement: Console stays the page's
The `console.warn` wrapper SHALL call the original first, once, with the same `this` and arguments, and return its result; the hook's own work SHALL run inside `try` so that it never throws into the caller. Opt-out (noticed at the next matching call) and hook teardown SHALL restore the original when `console.warn` is still the hook's wrapper.

#### Scenario: Our part throws [unit]
- **WHEN** building the row throws
- **THEN** the original `console.warn` was called once and the call returns normally

#### Scenario: Restore [unit]
- **WHEN** the hook is torn down
- **THEN** `console.warn` is the page's original function

### Requirement: Timeline timers come from the hook's deps
The Timeline recorder SHALL schedule its delayed work (the end of an Aurelia 1 navigation one task after `router:navigation:complete`, and the flush of held history rows) only through the `setTimeout` it receives in its deps, which the installed hook feeds from its own timers. It SHALL NOT call the page's global `setTimeout`.

#### Scenario: Navigation end waits for the injected timer [unit]
- **GIVEN** an Aurelia 1 timeline recording the `navigation` layer with a fake `setTimeout` in its deps
- **WHEN** the router publishes `router:navigation:complete` and the page fires `popstate` in the same task
- **THEN** no history row is added, and after the fake timer runs, a later `history.pushState` adds one history row

#### Scenario: No global timer [unit]
- **GIVEN** the global `setTimeout` is replaced by a spy
- **WHEN** the timeline records a v1 navigation and a history change
- **THEN** the spy is never called and the deps' `setTimeout` is called instead

### Requirement: Aurelia 1 listener owner after attach
On Aurelia 1 a listener binding whose owner the v1 index did not find SHALL be looked up again on its next event after the next tree change or after the next v1 custom element `attached`, whichever comes first; until then it SHALL NOT walk the tree again.

#### Scenario: Listener before its view is walkable [unit]
- **WHEN** a v1 listener of `counter`'s view handles a click before that view is reachable from the app root, then `counter`'s view becomes reachable and a v1 `attached` runs, and the listener handles a second click
- **THEN** the first `events` row has no component and the second names `counter`

#### Scenario: No retry without attach [unit]
- **WHEN** a listener outside every walked view handles two clicks with no `attached` and no tree change between them
- **THEN** the v1 tree is walked once

### Requirement: Watched change rows
While the `events` layer is recorded, each change of a property whose watch has Log changes or Break on change on SHALL add one row with layer `events`, title `<component>.<property>`, the component's id and name (none for a value of a service, which gives the title its name), a `detail` with `change: "watched"` and one-line previews of the old and new value, and the old and new value as a bounded payload.

#### Scenario: Logged change [unit]
- **WHEN** Log changes is on for `value` and it changes from 1 to 2 while Events are recorded
- **THEN** one row is added with title `<component>.value`, `from` `1` and `to` `2`

#### Scenario: Large value [unit]
- **WHEN** the new value is a 10 000-item array
- **THEN** the row's payload holds at most 50 items of it

#### Scenario: Value of a service [unit]
- **WHEN** Log changes is on for `user` of `SessionStore` and it changes while Events are recorded
- **THEN** the row has the title `SessionStore.user` and no component

### Requirement: Watched change row timing and cost
With Break on change the watched-change row SHALL be added before the pause. Without recording or with the `events` layer off, a change the user watches SHALL add no row and cost no more than a flag check. A change an agent watches (see agent-tools) SHALL add its row in every recording, whatever the layers.

#### Scenario: Break on change [unit]
- **WHEN** Break on change is on and the value changes while Events are recorded
- **THEN** the row is pushed before the pause runs

#### Scenario: Not recording [unit]
- **WHEN** the same change happens while the Timeline does not record
- **THEN** no row is added

#### Scenario: Agent without the events layer [unit]
- **WHEN** only the `errors` layer records and a property an agent watches changes
- **THEN** its row is added

### Requirement: Aurelia 1 navigation trigger
On Aurelia 1 each navigation event SHALL carry the trigger aurelia-router reports at `router:navigation:processing` (`popstate` for Back or Forward, `api` otherwise, none for the first navigation or a refresh), and its outcome event SHALL carry the same trigger. Timeline rows, the Router track and Router History SHALL read it as on Aurelia 2.

#### Scenario: Back [unit]
- **WHEN** a v1 navigation to `home` is processed while the router has `isNavigatingBack` set, and the flag is cleared before `success`
- **THEN** the "Navigating to /home" and "Navigated to /home" rows have `detail.trigger: 'popstate'`

#### Scenario: Link [unit]
- **WHEN** a v1 navigation is processed with none of the router's direction flags set
- **THEN** its rows and events have trigger `api`

#### Scenario: First navigation [unit]
- **WHEN** a v1 navigation is processed with `isNavigatingFirst` set
- **THEN** its events have trigger `null`

#### Scenario: Fixture [e2e]
- **WHEN** the Timeline records on the Aurelia 1 fixture and the user clicks About, then User 1, then presses Back
- **THEN** the three "Navigated to" rows show Trigger "link or code", "link or code" and "back or forward", and Router History's rows end in "by link or code", "by link or code" and "by back or forward"

### Requirement: Aurelia 1 Timeline module
The Aurelia 1 parts of the Timeline (v1 listener owners, v1 event and lifecycle wraps, the history tap and the v1 navigation rows) SHALL live in `src/hook/v1-timeline.ts`; `src/hook/timeline.ts` SHALL keep only the version switch and the calls into it.

#### Scenario: Behaviour unchanged [unit]
- **WHEN** the Timeline and Aurelia 1 Timeline spec files run before and after the move
- **THEN** they pass with the same test counts and no test changed

### Requirement: Watched change rows carry the path
A watched-change row of a nested or getter watch SHALL have the title `<component>.<path>` (for example `toggled-panel.selectedUser.name`), with the rest of the row as for a top-level watch.

#### Scenario: Nested watched change [e2e]
- **WHEN** the `events` layer is recorded and a watched `selectedUser.name` of `toggled-panel` changes
- **THEN** one row titled `toggled-panel.selectedUser.name` with `change: "watched"` is added

### Requirement: Durations on event and navigation rows
While the Timeline records, a DOM events row of a handled DOM event SHALL carry `duration`, the milliseconds its handler ran, and a router navigation end row SHALL carry `duration`, the milliseconds from the navigation's start to its end, on Aurelia 1 and Aurelia 2. No clock SHALL be read for this while the Timeline does not record.

#### Scenario: Event handler duration [unit]
- **GIVEN** the Timeline records the DOM events layer
- **WHEN** a click handler runs for 3 ms
- **THEN** its row carries a `duration` of about 3

#### Scenario: Navigation duration [unit]
- **GIVEN** the Timeline records the Navigation layer
- **WHEN** a router navigation starts at 100 ms and ends at 160 ms
- **THEN** its end row carries `duration` 60

#### Scenario: Not recording [unit]
- **WHEN** the Timeline does not record and a click handler runs
- **THEN** no row is pushed and no clock is read for it

### Requirement: Duration timing cost
Timing a handled event or a router navigation for its row's `duration` SHALL read the clock only when a row was pushed or the Performance track records, and Timeline recording SHALL show no real rise against the round 30 build (`8cc1a3a6`) in an interleaved same-hour measurement (500 counter clicks, median of 7) on Aurelia 1 and Aurelia 2. A real rise is B more than 15% slower than A on a fixture and B slower in at least three of four interleaved pairs.

#### Scenario: No row, no clock [unit]
- **GIVEN** the Timeline records only the Navigation layer and the Performance track is off
- **WHEN** a click handler runs
- **THEN** the Timeline clock is not read for it and the handler's result is passed through

#### Scenario: Interleaved cost [manual]
- **WHEN** the hooks of `8cc1a3a6` and of this change are measured in turn, A, B, A, B, on both fixtures
- **THEN** on neither fixture is B more than 15% slower than A and slower in at least three of four pairs

### Requirement: Timeline recording stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL turn Timeline recording off for every layer.

#### Scenario: DevTools closed while recording [unit]
- **WHEN** the Timeline records events and the devtools-closed message arrives
- **THEN** a later click records no row and `configureTimeline()` reports recording off

### Requirement: Handler runs when recording throws
The Timeline event wrapper SHALL call the app's handler exactly once and return its result even when building the row or the profiler entry throws.

#### Scenario: Throwing value getter [unit]
- **WHEN** the events layer records and the event target's `value` getter throws
- **THEN** the handler ran once, its return value is returned and no error reaches the caller from the hook

### Requirement: Warn wrapper only while warnings record
The hook SHALL wrap `console.warn` only while the warnings layer records, and SHALL restore the original when the layer turns off, when DevTools closes and on teardown.

#### Scenario: Layer off [unit]
- **WHEN** the hook is installed and the warnings layer has never been turned on
- **THEN** `console.warn` is the page's original function

#### Scenario: Layer turned off [unit]
- **WHEN** the warnings layer is turned on and then off
- **THEN** `console.warn` is the page's original function again

### Requirement: Repeated warnings and trims cost constant time
Raising the count of a repeated warning and dropping the oldest row from a full buffer SHALL each take constant time, independent of the buffer size. The repeated warning SHALL still become the newest row. A warning row dropped from the buffer SHALL be forgotten, so the same text later starts a new row with `count: 1`.

#### Scenario: Repeat in a full buffer [unit]
- **GIVEN** a buffer of 5000 rows with one warning row first
- **WHEN** the same warning is printed again
- **THEN** that row is the last one returned by `get()`, with `count: 2`, and no array search or splice over the buffer runs (the buffer is keyed by row id)

#### Scenario: Trimmed warning starts again [unit]
- **GIVEN** a buffer size of 50 (the smallest) and the warning `[DEV:aurelia] x` pushed out by 50 newer rows
- **WHEN** `[DEV:aurelia] x` is printed again
- **THEN** a new warnings row with `count: 1` is added

### Requirement: Plugins layer rows
The Timeline SHALL have the layer `plugins` for rows that plugins record (plugin-api "Plugin Timeline rows"). It SHALL be part of the layer list and filtered, buffered, cleared and streamed like every other layer. Titles SHALL be cut to 200 characters and details sanitized like other payloads.

#### Scenario: Layer off [unit]
- **WHEN** recording runs without the `plugins` layer
- **THEN** no plugin `timeline` is called and no `plugins` row is added

### Requirement: Row causes
While the Timeline records, a row of the events, event-bus or navigation layer pushed outside any other recorded event or publish handler SHALL start a cause `{ rowId, label }`. Every later row of the same task SHALL carry it in a `cause` field, never in `detail`, until the next task starts. A second such row SHALL start its own cause even when the first has not ended. The hook SHALL hold the cause as strings only, not as a reference to the row. Aurelia 1 and Aurelia 2.

#### Scenario: Later rows carry the cause [unit]
- **WHEN** a click row is pushed and its handler publishes `users:added`
- **THEN** the publish row's `cause` is `{ rowId: <click row id>, label: 'click button.save' }` and no row has a `causedBy` key in `detail`

#### Scenario: Second event is its own cause [unit]
- **WHEN** two click rows are pushed in the same task, outside any handler
- **THEN** the second click row has no `cause`, and a row pushed after it carries the second click's row id

#### Scenario: Cause ends with the task [unit]
- **WHEN** a click row is pushed and a row is pushed after the next task has started
- **THEN** that row has no `cause`

#### Scenario: Causes on both fixtures [e2e]
- **WHEN** the Timeline records and the user clicks a button that publishes, on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the publish row read from the hook carries the click row's id as its cause

### Requirement: Nested causes
A cause-layer row pushed inside another recorded handler SHALL carry the outer cause and become the cause of the rows after it, with the outer label as its only `parent`. No deeper chain SHALL be kept.

#### Scenario: One parent level [unit]
- **WHEN** a click handler publishes `a`, a subscriber of `a` publishes `b`, and a row follows inside `b`
- **THEN** the row's cause names the `a` publish with `parent` 'click …', and no cause names a second parent

### Requirement: Unrecorded handlers keep inner causes
An event handler that the hook wraps but for which it pushes no Events row (the DOM events layer is off while warnings, the performance track or the profiler open the wrapper) SHALL NOT count as a recorded handler. A cause started inside it, such as a publish, SHALL stay the cause of the later rows of the task after the handler returns. Aurelia 1 and Aurelia 2.

#### Scenario: Publish then write with the performance track on [unit]
- **WHEN** the Timeline records the event-bus layer without the events layer, the performance track is on, and a click handler publishes `saved` and then a row follows
- **THEN** that row's `cause` is the `saved` publish row

#### Scenario: Publish with only bus and warnings [unit]
- **WHEN** only the event-bus and warnings layers record and a click handler publishes `saved`
- **THEN** after the handler the held cause is `{ rowId: <publish row id>, label: 'publish saved' }`

### Requirement: Exclude rules contract
The hook SHALL expose `setExcludeRules(rules)`, taking a list of `ExcludeRule` (`{ on: 'event', layer, title }`, `{ on: 'component', name }`, `{ on: 'message', name }`), ignoring malformed entries and keeping at most 50. Matching SHALL be exact and case-sensitive. With no rules the check SHALL cost one size test per row.

#### Scenario: Malformed rules [unit]
- **WHEN** `setExcludeRules([{ on: 'event', layer: 'events' }, { on: 'component', name: 'clock' }, 'x'])` is called
- **THEN** only the `clock` component rule applies

### Requirement: Settings come with the hook
The DevTools page SHALL install the hook, apply the stored settings (exclude rules and *Hide values* among them) and turn streaming on in one evaluation per frame, so a recording that a surface resumes in a new document never keeps a row that the settings leave out or a value that they hide.

#### Scenario: Reload with an exclude rule [unit]
- **WHEN** an exclude rule and a hide pattern are stored, the panel is shown and the page loads a new document
- **THEN** one evaluation holds the hook, then `setHideKeys`, `setExcludeRules` and `setStreaming(true)`, and no other evaluation carries them

### Requirement: Exclude rules before the buffer
A Timeline row whose layer and title match an event rule, or whose component name matches a component rule, SHALL NOT be stored, emitted, counted against the buffer or used as a cause, on Aurelia 1 and Aurelia 2. Rows recorded before the rule SHALL stay.

#### Scenario: Excluded event [unit]
- **WHEN** the rules hold `{ on: 'event', layer: 'events', title: 'input' }` and the page fires `input` and `click` events while recording
- **THEN** `getTimeline()` holds the `click` row and no `input` row, and the dropped count is unchanged

#### Scenario: Excluded component [unit]
- **WHEN** the rules hold `{ on: 'component', name: 'clock' }` and `clock` and `counter` both record rows
- **THEN** only the `counter` rows are stored

#### Scenario: Excluded row is no cause [unit]
- **WHEN** an excluded `click` row is followed in the same task by a publish
- **THEN** the publish row has no `cause` pointing at the excluded row

#### Scenario: Rules after a reload [e2e]
- **WHEN** an event rule exists, the page reloads and the Timeline records on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** no row of the excluded event appears

### Requirement: Warning counts per component
The hook SHALL answer `getWarningCounts()` with, per component id, the sum of the `count` of the recorded `warnings` rows that name that component; rows without a component SHALL be left out. Clearing the Timeline SHALL empty the answer. It SHALL read only rows the Warnings layer already recorded. Aurelia 1 and Aurelia 2.

#### Scenario: Counts per component [unit]
- **WHEN** the Warnings layer records one warning twice inside a lifecycle hook of `user-card` and one warning with no component
- **THEN** `getWarningCounts()` answers `{ <user-card id>: 2 }`

#### Scenario: Cleared with the Timeline [unit]
- **WHEN** the Timeline is cleared
- **THEN** `getWarningCounts()` answers `{}`

### Requirement: Value converter callers while recording
While the Timeline records, the hook SHALL count value converter calls per converter and caller. On Aurelia 2 it SHALL wrap each binding prototype's `useConverter`, so the caller is the binding: its component, expression, target and direction (`toView` or `fromView`). On Aurelia 1 it SHALL wrap `ValueConverter.prototype.evaluate` (toView) and `assign` (fromView), so the caller is the scope's component and the converter part of the expression, with no target. Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 2 caller [unit]
- **GIVEN** recording is on and a `PropertyBinding` of `user-card` with `born | dateFormat` updates its `span` text twice
- **WHEN** `getConverterCalls('dateFormat')` is read
- **THEN** it has one call with `componentName` "user-card", expression "born|dateFormat", target "text", mode "toView" and count 2

#### Scenario: Aurelia 1 caller [unit]
- **GIVEN** recording is on and a v1 binding in `home-page` evaluates `msg | probeLocale & signal:'locale'`
- **WHEN** `getConverterCalls('probeLocale')` is read
- **THEN** it has one call with that component, the expression `msg|probeLocale` and no target

### Requirement: Converter call counts and read
Counts SHALL be capped at 100 converters and 50 callers each, `more` counting each further caller once, and cleared when a recording starts. `getConverterCalls(name)` SHALL return `{ recording, calls, more }`, JSON-safe, calls sorted by count. While not recording, the converter wrappers SHALL follow "Flag-only cost when not recording".

#### Scenario: Not recording [unit]
- **GIVEN** the wrapper was installed and recording stopped
- **WHEN** a binding calls a converter 1,000 times
- **THEN** the converter gets the same `this`, arguments and results, and the counts stay empty

#### Scenario: Caps [unit]
- **WHEN** 60 bindings call one converter while recording
- **THEN** `calls` has 50 entries and `more` is 10

### Requirement: Converter caller owner under a viewport
While the Timeline records, a value converter call from a binding that the tree walk does not reach, such as a binding of a routed component under `au-viewport`, SHALL still name its component. The owner SHALL come from the binding's own controller, without a new tree walk. Aurelia 2.

#### Scenario: Routed component [unit]
- **GIVEN** `home-page` is rendered under `au-viewport`, and the owner index was built from a walk that does not reach it
- **WHEN** a binding of `home-page` calls `probeLocale` while recording
- **THEN** the call names `home-page` with its component id

#### Scenario: Routed component in Chrome [e2e]
- **WHEN** the user records, uses the home page and opens `probeLocale` in Resources on the Aurelia 2 fixture
- **THEN** the caller row links to `home-page`

### Requirement: Aurelia 1 converter owner index on demand
While recording, the Aurelia 1 converter owner index SHALL be rebuilt only on the first lookup miss after a tree change, not on every tree change.

#### Scenario: Tree changes without calls [unit]
- **WHEN** three tree changes arrive while recording and no converter is called
- **THEN** the index is not rebuilt; the next call rebuilds it once

### Requirement: Page load caught live
A router navigation that the hook records before the app reports its start, while the page is still loading or less than 10 s old and no page load row exists, SHALL become the page load row (page load title, `detail.trigger` `page load`, its routed component and duration) and SHALL add no other row. Later navigations, and a hook in a page without the pre-hook, keep "Navigated to"; a navigation cancelled or failed before the page load keeps its own row. Aurelia 1 and 2.

#### Scenario: Slow load while recording [unit]
- **GIVEN** the Timeline records the Navigation layer and the app has not started
- **WHEN** the router ends a navigation to `/users/1` redirected from `/old-users`
- **THEN** one row titled `Page loaded at /old-users → /users/1` is added, and no "Navigated to" row

#### Scenario: App started without a start event [unit]
- **GIVEN** the pre-hook never saw `au-started` or `aurelia-composed` (an enhance-only start) and the page finished loading a minute ago
- **WHEN** the router ends a navigation to `/about`
- **THEN** the rows are "Navigating to /about" and "Navigated to /about"

#### Scenario: Navigation after start [unit]
- **GIVEN** the page load row exists
- **WHEN** the router ends a navigation to `/about`
- **THEN** the row is titled `Navigated to /about`

#### Scenario: Typed URL in a slow run [e2e]
- **WHEN** the Timeline records and the user types `/old-users` with the CPU slowed four times (`SLOW=4`)
- **THEN** the Timeline shows `Page loaded at /old-users → /users/1`

### Requirement: Page load window ends after a minute
A router navigation that ends more than 60 s after the page started SHALL never become the page load row, even while the page is still loading and the app has not reported its start; it keeps "Navigating to" and "Navigated to". This caps the window of "Page load caught live" (still loading, or less than 10 s old). Aurelia 1 and 2.

#### Scenario: Page still loading after a minute [unit]
- **GIVEN** the pre-hook never saw the app start and the page is still loading 61 s after it started
- **WHEN** the router ends a navigation to `/about`
- **THEN** the rows are "Navigating to /about" and "Navigated to /about", and no page load row is added
