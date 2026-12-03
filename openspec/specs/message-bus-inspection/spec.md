# message-bus-inspection Specification

## Purpose

Lets the DevTools UI read, per Aurelia 2 app, who is subscribed to the root event aggregator's channels and message types and who listens to each binding signal, and act on one listener (open its source, log it, dispatch a signal), robustly against production mangling.

## Requirements

### Requirement: Counts-only messaging snapshot
The hook SHALL return, for each Aurelia 2 app on the page, a JSON-safe snapshot of the root container's event aggregator channels and message types and of the signaler's signal names, each with a name and a subscriber or listener count, and no listener rows. Channels, types and signals SHALL each be sorted by name.

#### Scenario: Channels, types and signals with counts
- **GIVEN** an event aggregator whose `eventLookup` has `user:saved` with 2 functions and `counter:changed` with 1, whose `messageHandlers` has one handler of type `CounterChanged`, and a signaler whose `signals` has `refresh` with 3 subscribers
- **WHEN** the snapshot is read
- **THEN** the app lists channels `counter:changed` (1) and `user:saved` (2) in that order, type `CounterChanged` (1) and signal `refresh` (3)
- **AND** the result contains no subscriber functions or bindings and survives `JSON.stringify`

#### Scenario: Several apps
- **GIVEN** a page with two Aurelia 2 apps, each with its own root container
- **WHEN** the snapshot is read
- **THEN** it holds one entry per app in app order, each read from that app's root container only

#### Scenario: Production build (hook e2e, port 4174)
- **GIVEN** the fixture built with `build:prod` (mangled) and the counter page attached
- **WHEN** the snapshot is read through `page.evaluate`
- **THEN** `counter:changed` is listed with at least 1 subscriber and `refresh` is listed as a signal

### Requirement: Instances found by interface name
The hook SHALL find the event aggregator and the signaler only by DI interface name on each app's root container, never by class name, and SHALL treat a missing instance as "absent", not as an error.

#### Scenario: Renamed classes
- **GIVEN** fakes whose constructors are named `Lm` and `Tv`, registered under `IEventAggregator` and `ISignaler`
- **WHEN** the snapshot is read
- **THEN** both are read normally

#### Scenario: Signaler not yet created
- **GIVEN** an app whose root container has no `ISignaler` registration (no signal binding was ever bound)
- **WHEN** the snapshot is read
- **THEN** the app's signals are `null` and there is no error

#### Scenario: No event aggregator
- **GIVEN** an app that never resolved `IEventAggregator`
- **WHEN** the snapshot is read
- **THEN** the app's event aggregator part is `null` and there is no error

### Requirement: Disposed channels kept
A channel whose subscriber list is empty SHALL stay in the snapshot with count 0.

#### Scenario: Subscription disposed after navigating away (hook e2e)
- **GIVEN** the fixture page component subscribes to `counter:changed` in `attached` and disposes in `detaching`
- **WHEN** the user navigates to that page, away, back and away again, and the snapshot is read after each step
- **THEN** `counter:changed` shows 1 while the page is attached and 0 after leaving, on the repeated round trip as on the first

### Requirement: Framework and opaque channels
The hook SHALL mark channels whose name starts with `au:` or `i18n:` as framework channels, and SHALL mark `au:router:` channels as opaque, meaning their subscribers cannot be named or opened. The UI SHALL NOT classify channels itself.

#### Scenario: Router channel
- **WHEN** the snapshot contains `au:router:navigation-end`
- **THEN** that channel has `framework: true` and `opaque: true`

#### Scenario: i18n channel
- **WHEN** the snapshot contains `i18n:locale:changed`
- **THEN** that channel has `framework: true` and `opaque: false`

#### Scenario: App channel
- **WHEN** the snapshot contains `user:saved`
- **THEN** that channel has `framework: false` and `opaque: false`

#### Scenario: Router channels in the fixture (hook e2e)
- **WHEN** the production fixture has loaded its first route
- **THEN** the snapshot lists `au:router:navigation-end` as a framework, opaque channel

### Requirement: Channel and type subscriber rows
For one selected channel or message type, the hook SHALL return its subscribers in subscription order, each labelled with the function's name or `anonymous`, with a leading `bound ` moved into a `bound` flag. A message-type row SHALL carry the type's class name as given by the build. An opaque channel SHALL return no rows.

#### Scenario: Named, bound and anonymous subscribers
- **GIVEN** channel `user:saved` with subscribers `onUserSaved`, a bound function `bound handleSave` and an arrow function
- **WHEN** its listeners are read
- **THEN** the rows are `onUserSaved`, `handleSave` with `bound: true`, and `anonymous`, in that order

#### Scenario: subscribeOnce counts as a normal anonymous subscriber
- **GIVEN** a `subscribeOnce` on `wizard:step`
- **WHEN** its listeners are read
- **THEN** one `anonymous` row is returned with no "once" marker
- **AND** after one publish the channel count is 0

#### Scenario: Minified message type
- **GIVEN** a handler whose `type.name` is `Qx` and whose `cb` is named `onChanged`
- **WHEN** the snapshot and the type's listeners are read
- **THEN** the type is listed as `Qx` and its row is `onChanged`

#### Scenario: Opaque channel
- **WHEN** listeners of `au:router:navigation-end` are requested
- **THEN** an empty list is returned with `opaque: true`

### Requirement: Signal listener rows
For one selected signal, the hook SHALL return each listener with its kind (`text`, `interp`, `vc` or `flush`), its expression rendered from the binding's AST, and its owning component id and name when one is found. A listener with no AST SHALL be a `flush` row with no expression and no owner.

#### Scenario: Signal bindings with owners (hook e2e, production fixture)
- **GIVEN** a routed fixture component with `${tick() & signal:'refresh'}` and an attribute interpolation with `& signal:'refresh'`
- **WHEN** listeners of `refresh` are read
- **THEN** one row has kind `text`, expression `tick()&signal:'refresh'` (the shared unparser's output) and that component as owner, and one has kind `interp` with the same owner

#### Scenario: Value converter signal
- **GIVEN** a binding `${msg | probeLocale}` whose converter declares `signals: ['locale']`
- **WHEN** listeners of `locale` are read
- **THEN** one row has kind `vc` and an owner

#### Scenario: Debounce flush
- **GIVEN** a signal subscriber `{ handleChange }` with no AST
- **WHEN** listeners of that signal are read
- **THEN** the row has kind `flush`, label "debounce/throttle flush" and no owner

#### Scenario: Owner not found
- **GIVEN** a binding whose owner cannot be resolved
- **WHEN** listeners are read
- **THEN** the row has its kind and expression and no owner fields

### Requirement: Guarded reads
Every messaging hook call SHALL return a typed `{ error }` instead of throwing, and a missing internal field SHALL make only its own part "unavailable" while the rest of the snapshot is returned.

#### Scenario: eventLookup missing
- **GIVEN** an event aggregator fake without `eventLookup` but with `messageHandlers`
- **WHEN** the snapshot is read
- **THEN** channels are marked unavailable, message types are listed and no error is thrown

#### Scenario: Reader throws
- **GIVEN** a `signals` getter that throws
- **WHEN** the snapshot is read
- **THEN** the app's signals part is `{ error }` and the event aggregator part is still returned

#### Scenario: Unknown name
- **WHEN** listeners are requested for a name that no longer exists
- **THEN** the call returns `{ error: 'gone' }` and does not throw

### Requirement: Aurelia 1 not supported
On an Aurelia 1 app the messaging calls SHALL return `{ error: 'unsupported' }` without touching the v1 container.

#### Scenario: v1 page
- **WHEN** the snapshot is read for an Aurelia 1 app
- **THEN** the result for that app is `{ error: 'unsupported' }`

### Requirement: Dispatch a signal
The hook SHALL dispatch a named signal on the app's signaler on request and report `{ ok: true }`, or `{ error }` when there is no signaler.

#### Scenario: Dispatch refresh (panel e2e)
- **GIVEN** the fixture shows text bound with `& signal:'refresh'`
- **WHEN** Dispatch is requested for `refresh`
- **THEN** the call returns `{ ok: true }` and the bound text in the page changes (asserted by polling, since the update is asynchronous)

#### Scenario: No signaler
- **WHEN** Dispatch is requested on an app without a signaler
- **THEN** the call returns `{ error }` and nothing is thrown

### Requirement: Open a subscriber in Sources
The debug host SHALL open a channel or type subscriber's function in the Sources panel through DevTools' `inspect()`, and SHALL refuse opaque channels and signal listeners.

#### Scenario: Open in Sources (real DevTools over CDP)
- **GIVEN** DevTools is open on the production fixture with the counter page attached
- **WHEN** Open in Sources is requested for the `counter:changed` subscriber
- **THEN** the call returns `true` and the Sources panel shows the subscriber's source

#### Scenario: Opaque channel refused
- **WHEN** Open in Sources is requested for a row of `au:router:navigation-end`
- **THEN** the call returns `false` and nothing is inspected

### Requirement: Log a listener to the console
The hook SHALL log a selected subscriber function or signal listener object to the page console through the console-references path, returning `{ ok: true, found }`.

#### Scenario: Log a subscriber
- **WHEN** Log is requested for `onUserSaved` on `user:saved`
- **THEN** the page console receives the function with the console-references prefix and the call returns `{ ok: true, found: true }`

#### Scenario: Gone listener
- **WHEN** Log is requested for an index that no longer exists
- **THEN** the call returns `{ ok: true, found: false }`
