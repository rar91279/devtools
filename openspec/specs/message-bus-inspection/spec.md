# message-bus-inspection Specification

## Purpose

Lets the DevTools UI read, per Aurelia 2 app, who is subscribed to the root event aggregator's channels and message types and who listens to each binding signal, record the messages published while the panel is open, and act on one listener or message (open its source, log it, dispatch a signal, copy a payload), robustly against production mangling.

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

### Requirement: Subscription tracking
The hook SHALL wrap `subscribe` and `subscribeOnce` on the event aggregator's prototype (found through the root container's `IEventAggregator`, at install, on `au-started` and on each snapshot) and remember, per stored handler function, the real callback, the subscribe site and whether it came from `subscribeOnce`. Subscriptions made before the hook attached have no such record. The prehook SHALL NOT patch anything.

#### Scenario: Only framework frames (unit)
- **WHEN** every frame is in `@aurelia/kernel`, `aurelia-event-aggregator` or `chrome-extension://`
- **THEN** there is no site

### Requirement: Subscribe site
The subscribe site SHALL be the first stack frame with an `http(s)` or `file` URL outside `@aurelia/*`, `aurelia-*`, `node_modules`, the extension and the hook's own script.

#### Scenario: Stack parser (unit)
- **WHEN** the stack is the hook frame, a `node_modules/.vite/deps` frame and `about-page.ts?t=12:10:23`
- **THEN** the site is `about-page.ts?t=12` line 10 column 23, shown as `about-page.ts:10`

### Requirement: Channel and type subscriber rows
For one selected channel or message type, the hook SHALL return its subscribers in subscription order. Each row's label SHALL be, in order of preference, the real callback's function name, its subscribe site as `file:line`, then `anonymous function`; a leading `bound ` SHALL move into a `bound` flag, `site` and `once` SHALL be set when known, and a row that cannot be opened SHALL carry the reason in `sourceless`.

#### Scenario: Named, bound and anonymous subscribers
- **GIVEN** channel `user:saved` with subscribers `onUserSaved`, a bound function `bound handleSave` and an arrow function, all made before the hook attached
- **WHEN** its listeners are read
- **THEN** the rows are `onUserSaved`, `handleSave` with `bound: true`, and `anonymous`, in that order

#### Scenario: Subscriptions made after the hook attached (unit)
- **GIVEN** a named callback, an arrow and a bound function subscribed from `about-page.ts` line 10
- **THEN** the rows are `onCounterChanged` (site `about-page.ts:10`), `about-page.ts:10`, and `onCounterChanged` with `bound: true`

#### Scenario: subscribeOnce after the hook attached (unit)
- **GIVEN** `subscribeOnce('wizard:step', onCounterChanged)` after the hook attached
- **THEN** the row is `onCounterChanged` with `once: true` and its site
- **AND** after one publish the channel count is 0

### Requirement: Subscriber rows from page start and unknown wrappers
Subscriptions the pre-hook recorded from page start SHALL be resolved like those made after the hook attached. A `subscribeOnce` wrapper that neither recorded (an unnamed function whose source calls `.dispose()`) SHALL be labelled "subscribeOnce (made before recording started)". A message-type row SHALL carry the type's class name as given by the build. An opaque channel SHALL return no rows.

#### Scenario: Startup subscribeOnce recorded by the pre-hook (unit, CDP e2e)
- **GIVEN** the fixture's startup `subscribeOnce('wizard:step', ...)` in `App`'s constructor, made before DevTools opened
- **THEN** the row is its subscribe site with `once: true`
- **AND** Open in Sources reveals the arrow in the fixture's `app.ts`

#### Scenario: subscribeOnce made before recording started (unit)
- **GIVEN** a `subscribeOnce` wrapper that neither the pre-hook nor the hook recorded (the extension loaded after the page)
- **THEN** the row is "subscribeOnce (made before recording started)" with `sourceless` "Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start."

### Requirement: Subscription recording from page start
The MAIN-world pre-hook SHALL define a setter for `eventLookup` on `Object.prototype`. When an object whose prototype chain has `subscribeOnce` assigns `eventLookup` (the constructor of `@aurelia/kernel`'s and `aurelia-event-aggregator`'s `EventAggregator`), the setter SHALL define the value as an ordinary own property and wrap that prototype's `subscribe` and `subscribeOnce` once, recording `{ callback, stack, once }` per subscribed function in `pre.subscriptions` (a `WeakMap`).

#### Scenario: Recorded before the first subscribe (unit)
- **GIVEN** the pre-hook is loaded and an `EventAggregator` is constructed
- **WHEN** it calls `subscribeOnce('wizard:step', onStep)`
- **THEN** `pre.subscriptions` maps the kernel's wrapper to `{ callback: onStep, once: true }` with a stack

#### Scenario: Minified message type
- **GIVEN** a handler whose `type.name` is `Qx` and whose `cb` is named `onChanged`
- **WHEN** the snapshot and the type's listeners are read
- **THEN** the type is listed as `Qx` and its row is `onChanged`

#### Scenario: Opaque channel
- **WHEN** listeners of `au:router:navigation-end` are requested
- **THEN** an empty list is returned with `opaque: true`

### Requirement: Pre-hook setter limits
The pre-hook's `eventLookup` setter SHALL give any other object a plain own property and nothing else. The full hook SHALL use the same map and SHALL NOT wrap the methods again. The stack SHALL be parsed only when a row is read. On opt-out the pre-hook SHALL remove the setter.

#### Scenario: Other objects (unit)
- **WHEN** a plain object assigns `eventLookup`
- **THEN** it gets an enumerable, writable own property and `Object.prototype` gets no marks

#### Scenario: Opt-out (unit)
- **WHEN** the page opts out
- **THEN** `Object.prototype` has no `eventLookup` setter and new event aggregators are not wrapped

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

### Requirement: Aurelia 1
On an Aurelia 1 app the hook SHALL find the `aurelia-event-aggregator` instance and the `BindingSignaler` by shape among the instances held by the v1 container chain (`_resolvers` resolvers with `strategy` 0): an event aggregator has `publish`, `subscribe`, `eventLookup` and an array `messageHandlers`; a signaler has `signal` and `signals`.

#### Scenario: v1 page (unit)
- **WHEN** the snapshot is read for an Aurelia 1 app whose container holds an event aggregator and a signaler
- **THEN** the app has `version: 1` with its channels, class types and signals and their counts

### Requirement: Aurelia 1 subscriptions and signals
On Aurelia 1, class subscriptions SHALL be read from v1 `Handler` objects (`messageType`, `callback`). v1 signal lists are arrays of bindings, labelled with the binding's `sourceExpression`; Dispatch SHALL call `signal(name)`. The same publish and subscribe patches as on v2 SHALL feed the message log. `router:navigation:*` channels SHALL count as framework and opaque, like `au:router:*`.

#### Scenario: Signal rows
- **WHEN** an Aurelia 1 signal `refresh` has two bindings and the user dispatches it
- **THEN** the rows are labelled with each binding's `sourceExpression` and `signal('refresh')` is called

### Requirement: Dispatch a signal
The hook SHALL dispatch a named signal on the app's signaler on request and report `{ ok: true }`, or `{ error }` when there is no signaler.

#### Scenario: Dispatch refresh (panel e2e)
- **GIVEN** the fixture shows text bound with `& signal:'refresh'`
- **WHEN** Dispatch is requested for `refresh`
- **THEN** the call returns `{ ok: true }` and the bound text in the page changes (asserted by polling, since the update is asynchronous)

#### Scenario: No signaler
- **WHEN** Dispatch is requested on an app without a signaler
- **THEN** the call returns `{ error }` and nothing is thrown

### Requirement: Publish a message
The hook SHALL publish on request, `publishMessage(appIndex, channel, json, containerId?)`: parse `json`, call `publish(channel, payload)` on the app's root event aggregator or, with `containerId`, on that listed child aggregator (Aurelia 1 and 2), and report `{ ok: true }`. Invalid JSON SHALL return `{ error: "Invalid JSON: <parser message>" }` without publishing; a missing or gone aggregator SHALL return `{ error }`; nothing SHALL be resolved or created. The patched `publish` SHALL log it.

#### Scenario: Publish a JSON payload (unit)
- **WHEN** `publishMessage(0, 'counter:changed', '{"value": 42}')` is called
- **THEN** the root event aggregator's `publish` receives `('counter:changed', { value: 42 })` and the call returns `{ ok: true }`

#### Scenario: Invalid JSON (unit)
- **WHEN** the JSON does not parse
- **THEN** the call returns an error starting with "Invalid JSON: " and `publish` is not called

#### Scenario: Publish on a child aggregator (unit)
- **WHEN** `publishMessage(0, 'scope:ping', '{}', id)` is called with the `containerId` of `service-scope`'s aggregator
- **THEN** that aggregator's `publish` is called and the root aggregator's is not

### Requirement: Open a subscriber in Sources
The debug host SHALL open a channel or type subscriber in the Sources panel: the real callback (unwrapped from `subscribeOnce`) through DevTools' `inspect()`; for a bound function with a known subscribe site, that site through `chrome.devtools.panels.openResource(url, line - 1, column - 1)`. It SHALL refuse opaque channels and signal listeners, and SHALL return the row's `sourceless` reason as an error instead of inspecting a framework wrapper.

#### Scenario: subscribeOnce opens the app callback (CDP e2e)
- **GIVEN** About's `subscribeOnce('about:ready', () => ...)` made after DevTools attached
- **WHEN** Open in Sources is used on its row
- **THEN** Sources shows the arrow in the app's code, not `@aurelia/kernel`

#### Scenario: Bound function (unit)
- **WHEN** Open in Sources is requested for a bound subscriber with a site
- **THEN** the hook returns the site and the debug host calls `openResource` with 0-based line and column

#### Scenario: No source (unit)
- **WHEN** the subscriber is a pre-attach subscribeOnce wrapper or a bound function without a site
- **THEN** the call returns `{ error: <reason> }` and nothing is inspected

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

#### Scenario: Log a subscribeOnce subscriber
- **WHEN** Log is requested for a subscribeOnce row recorded by the hook
- **THEN** the real callback is logged, not the kernel's wrapper

### Requirement: Message log
The hook SHALL record publishes while recording is on (`configureMessageLog({ recording })`, off by default), through the Timeline's single `publish` patch (`timeline.tapPublish`), never a second patch.

#### Scenario: Not recording (unit)
- **WHEN** recording is off
- **THEN** publishes add no entry and the tap is removed

### Requirement: Message log entries
Each message log entry SHALL have `seq`, `t`, `appIndex`, `name` (the channel, or the message's class name), `group` (`channel` or `type`), `framework` (`au:` or `i18n:`), `preview` (the shared one-line preview), the sanitized `payload` and `delivered` (the subscriber rows at publish time, without `sourceless`).

#### Scenario: Publish entry (unit)
- **GIVEN** `onCounterChanged` and a subscribeOnce arrow on `counter:changed`
- **WHEN** `publish('counter:changed', { label: 'A', value: 5 })` runs while recording
- **THEN** the entry has preview `{label: "A", value: 5}` and delivered `onCounterChanged` and the once arrow

#### Scenario: Class message and nobody listening (unit)
- **WHEN** `new CounterChanged(2)` and `'nobody'` are published
- **THEN** the entries are `CounterChanged` (group `type`, preview `CounterChanged {value: 2}`, 1 delivered) and `nobody` (0 delivered)

### Requirement: Message log buffer and reads
The message log buffer SHALL keep 500 entries and count drops; `getMessageLog(sinceSeq)` returns newer entries, `clearMessageLog()` empties it, `getMessageJson(seq)` returns the payload as JSON (Maps as objects, Sets as arrays, cycles as `[Circular]`), and console target `{ kind: 'message', seq }` logs the raw payload.

#### Scenario: Buffer limit
- **WHEN** 501 messages are published while recording
- **THEN** the log keeps the newest 500 and counts one drop

### Requirement: Publish counts in the snapshot
While recording, per-name publish counts and the last publish time SHALL be added to the snapshot as `published` and `lastT`, and a name published but never subscribed SHALL appear with count 0.

#### Scenario: Publish counts in the snapshot (unit)
- **WHEN** `a` was published twice and `lonely`, which nobody subscribes to, once
- **THEN** the snapshot lists `a` with `published: 2` and `lonely` with count 0 and `published: 1`

### Requirement: Publish stacks
While origin capture is on, each recorded message SHALL carry `stack` (the publisher's stack, hook frames removed, at most 20 lines). Messages sent by the Messaging tab's Publish SHALL carry `origin: 'messaging-tab'` and those of an agent `origin: 'agent'` instead of a stack, also while capture is off. While off, no stack SHALL be taken.

#### Scenario: Stack on [unit]
- **WHEN** origin capture is on and the fixture counter publishes `counter:changed`
- **THEN** the log entry's `stack` contains the `counter.ts` frame

### Requirement: Weak message payloads
The message log SHALL hold a raw payload weakly when it is an object or a function, so it never keeps a payload (for example a router navigation instruction with its page components) in memory. Once the payload is freed, console target `{ kind: 'message', seq }` SHALL return `not-found` and `getMessageJson(seq)` SHALL return `{ error: 'The payload is no longer in memory' }`. Primitive payloads SHALL be kept as they are.

#### Scenario: Freed payload (unit)
- **WHEN** a recorded object payload has been garbage collected
- **THEN** the console target returns `not-found` and `getMessageJson` returns `{ error: 'The payload is no longer in memory' }`

### Requirement: Message log stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL turn message recording off, so publishes do no recording work while DevTools is closed. The Messaging tab SHALL turn it back on when it reads the log again and is not paused.

#### Scenario: Close stops recording [unit]
- **GIVEN** the message log is recording
- **WHEN** the DevTools-closed message arrives and a message is published
- **THEN** `getMessageLog()` reports `recording: false` and no new entry

### Requirement: Message-logged notice
While recording, the hook SHALL emit one `message-logged` stream event with the newest seq when it records a message and no notice is pending since the last `getMessageLog` call. `getMessageLog` SHALL clear the pending notice.

#### Scenario: Burst [unit]
- **WHEN** 100 messages are published before the panel reads the log
- **THEN** one `message-logged` event is emitted, and the next publish after the read emits one more

### Requirement: Aurelia 1 signal listener owners
On Aurelia 1, each signal listener row SHALL carry its kind and, when its binding sits in a rendered view, the owning component's id and name: the component whose template holds the binding (a binding into a child's bindable belongs to the template around the child). The kind SHALL be `vc` for a binding whose expression uses a value converter, `interp` for a part of an attribute interpolation, else `text`. The owner index SHALL be built for the read only and not kept.

#### Scenario: Refresh signal on the Aurelia 1 fixture [unit]
- **GIVEN** `home-page` has `${tick() & signal:'refresh'}` and `title="t ${msg & signal:'refresh'}"`
- **WHEN** listeners of `refresh` are read
- **THEN** one row has kind `text` and one kind `interp`, both with `ownerName` `home-page` and its id

#### Scenario: Value converter signal on Aurelia 1 [unit]
- **WHEN** listeners of `locale` are read for `${msg | probeLocale & signal:'locale'}`
- **THEN** the row has kind `vc` and the owner `home-page`

#### Scenario: Binding outside a rendered view [unit]
- **WHEN** a v1 signal binding is not in any rendered view
- **THEN** its row has its label and kind, no owner fields, and the read does not fail

#### Scenario: Select the owner [e2e]
- **WHEN** Messaging › Subscribers › Signals › `refresh` is opened on the Aurelia 1 fixture and Alt+C is pressed on a row
- **THEN** each row shows `<home-page>` and Components selects `home-page`

### Requirement: Child event aggregators
The Messaging snapshot SHALL list, per app, every event aggregator registered in a component's own container whose singleton is already instantiated, with its `containerId`, owner name, channels and message types, on Aurelia 2 and Aurelia 1. It SHALL NOT resolve or create an aggregator. Listener reads, Log to console, Open in Sources and Open in editor SHALL take an optional `containerId` and read that aggregator.

#### Scenario: Instantiated child aggregator [unit]
- **WHEN** a component container has its own instantiated aggregator with a `scope:ping` subscriber
- **THEN** the app lists it with that owner and `scope:ping` 1 subscriber

#### Scenario: Never resolved [unit]
- **WHEN** a container registers an aggregator that was never resolved
- **THEN** it is not listed and no instance is created

#### Scenario: Aurelia 1 child container [unit]
- **WHEN** an Aurelia 1 child container has a singleton `EventAggregator` instance
- **THEN** it is listed the same way

#### Scenario: Listener read by container [unit]
- **WHEN** `messagingList` is called with that `containerId` for `scope:ping`
- **THEN** it returns the child aggregator's subscriber

### Requirement: Child aggregator messages in the log
A message published on a listed child aggregator SHALL be logged with its `containerId`, its app's index and the owner's name, and counted under that aggregator, not the root channel. A publish on an aggregator outside any container SHALL be labelled "an unregistered event aggregator".

#### Scenario: Entry and counts [unit]
- **WHEN** `scope:ping` is published on the child aggregator
- **THEN** the entry has the `containerId` and owner, and the root `scope:ping` count does not rise

#### Scenario: Unregistered aggregator [unit]
- **WHEN** a `new EventAggregator()` outside any container publishes
- **THEN** its entry is labelled "an unregistered event aggregator"

### Requirement: Aggregator lookup on publish
The first publish of an unknown aggregator SHALL look it up once and remember a found aggregator; later publishes SHALL NOT walk the app records. A miss SHALL be remembered until the next app start or tree change, not cleared by a log read, so an app whose router publishes before the app has a record, or a child aggregator that publishes before the tree lists it, is found on a later publish, and an aggregator outside any container does not walk the app records again after each panel read.

#### Scenario: One lookup [unit]
- **WHEN** an unknown aggregator publishes twice
- **THEN** the lookup walk ran once

#### Scenario: Late app [unit]
- **WHEN** an aggregator publishes before its app has a record, the app starts, and the log is read
- **THEN** its next publish is filed under that app, not as unregistered

#### Scenario: Log reads keep the miss [unit]
- **WHEN** a `new EventAggregator()` outside any container publishes, and then `getMessageLog` and a publish alternate 20 times with no tree change
- **THEN** the lookup walk ran once

#### Scenario: Late child aggregator [unit]
- **WHEN** a child aggregator publishes before the tree lists its component, the tree changes, and it publishes again
- **THEN** the second entry has its `containerId`

### Requirement: Own aggregators cached until the tree changes
The hook SHALL find the event aggregators in component containers once and reuse the list for Messaging snapshots, listener reads and publish lookups until the next tree change or app start, on Aurelia 1 and 2.

#### Scenario: Reads between tree changes [unit]
- **WHEN** 5000 component containers exist and the Messaging snapshot is read 20 times with new messages and no tree change
- **THEN** the component containers were walked once

#### Scenario: Tree change refreshes [unit]
- **WHEN** a component with its own instantiated aggregator is added, the tree change is emitted, and the snapshot is read
- **THEN** the new aggregator is listed

### Requirement: Subscription owner and site
Each subscription recorded while the hook is attached SHALL keep the id and name of the custom element whose lifecycle (Aurelia 2 `activate` or `deactivate`, Aurelia 1 `bind`, `attached`, `detached` or `unbind`) or recorded event handler runs when it subscribes, as strings, and its subscribe site as url, line and column. Channel and type listener rows and Received by rows SHALL carry them as `ownerId`, `ownerName` and `src`. Aurelia 1 and Aurelia 2.

#### Scenario: Subscribe in attached [unit]
- **WHEN** `user-card` subscribes to `user:saved` inside its `attached` hook
- **THEN** a delivered `user:saved` message's Received by row has `ownerName: 'user-card'`, that instance's `ownerId` and a `src` with the subscribe line

#### Scenario: Subscribe outside a lifecycle [unit]
- **WHEN** a subscription is made in a timer callback
- **THEN** its rows have no `ownerId` and no `ownerName`

### Requirement: Child aggregator found after a late container
When a publish comes from an event aggregator that the cached child aggregator list does not know, the hook SHALL read the list fresh once before it counts the aggregator as unknown. Aurelia 2.

#### Scenario: Container created after the first lookup [unit]
- **GIVEN** a child aggregator's container is created after the list was cached
- **WHEN** that aggregator publishes
- **THEN** the publish counts under the child container, and its Subscribers row shows "1 published"

### Requirement: Origins on by default
Record where they come from SHALL be on until the user turns it off. While it is off no stack SHALL be taken for a publish or a dispatch, and while a log is paused none SHALL be taken for that log. The measured cost of leaving it on SHALL stand in `docs/team/record-origins-cost.md`.

#### Scenario: Off [unit]
- **WHEN** a message is published and an action dispatched while origin capture is off
- **THEN** no `Error` is created for either
