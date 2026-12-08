# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `messaging.ts` `readApp`, `messagingList`, `readMessagingListeners`, `messagingSource`, `publishMessage(records, deps, appIndex, channel, json)` all use the app's root aggregator (`eventAggregatorOf`, `v1.ts`).
- The publish and subscribe patches sit on the shared `EventAggregator` prototype, so a child aggregator's publish is already logged; `message-log.ts` `appIndexOf` runs `ensurePatched()` (a walk of all app records) for every publish on an instance it does not know, files it under app 0 and adds it to stats keyed `${appIndex}:${group}:${name}`.
- `services.ts` `collect` / `collectV1` walk component containers with own registrations, both versions, without resolving; `stateOf(resolver)` reads a singleton's instance; `resolveContainer(containerId)` maps an id back.
- Neither fixture registers an aggregator in a child container.

## Decisions

**D1 Discovery.** `MessagingDeps` gains the Services walk. On the snapshot pull, each listed container's own registration for the aggregator key (v2 `IEventAggregator`, v1 the `EventAggregator` class via `isEventAggregator`) with an instantiated singleton state is a child aggregator `{ containerId, owner }` of its app. Root and the app container are excluded. Nothing is resolved or created; a registered but never resolved aggregator is not listed.

**D2 Keys.** `MessagingApp` gains `aggregators?: { containerId: string; owner: string; channels; types }[]`; listener keys and `MessageLogEntry` gain `containerId?` (absent = root). Every hook call that takes `(appIndex, group, name)` takes an optional `containerId` and reads that aggregator through `resolveContainer` and the registration state; a gone container answers `{ error: 'This event aggregator is no longer there.' }`.

**D3 Log lookup.** `message-log.ts` keeps `WeakMap<aggregator, { appIndex, containerId? } | null>`: the first publish of an unknown instance does one walk (records plus D1) and stores the result or `null`; later publishes read the map only. Stats key `${appIndex}:${containerId ?? ''}:${group}:${name}`. A `null` entry is filed under app 0 with the label "an unregistered event aggregator".

**D4 Publish.** `publishMessage` takes an optional `containerId`; with it, it publishes on that aggregator (D2 lookup) and otherwise on the root, as today. The panel's Publish form shows a select "Publish on" (root first and preselected, then "<owner> event aggregator" per listed child) only when the app has child aggregators; the chosen `containerId` goes with the call. The live region says "Published on <channel> (<owner> event aggregator)" for a child.

**D5 Fixtures.** `service-scope` (both) registers its own aggregator (v2 `Registration.singleton(IEventAggregator, EventAggregator)` in its `dependencies`; v1 `container.registerSingleton(EventAggregator)` in its child container through an injected `Container`), subscribes `scope:ping` (counting pings into a text the e2e reads) and gets a "Ping scope" button that publishes it.

## Measurement

The snapshot's container walk on the v2 fixture with `?stress`, median of 7, asserted under 50 ms (the Resources budget); the recording-cost run with the Messaging log recording (500 counter clicks, median of 7) before and after, within run noise.

## Risks

- The listener key changes in a shared type used by four actions; each action gets a test before the change.
- The Aurelia 1 child-container registration and that `collectV1` lists it are read from source only; the first unit test pins it.

## Results

- Discovery is `services.ownInstances(test)`: it walks the component tree the way the Services walk does (v2 custom elements with their own container, v1 elements whose container is not the root) and reads each own registration's held instance through `resolverInstance`, so a registered but never resolved aggregator is skipped and nothing is constructed. It does not go through `listContainers`, because that keeps only containers with an app-origin row, and a container holding just its own `IEventAggregator` (framework origin) would be missed. `ownInstance(containerId, test)` reads one container for listener reads, sources, console roots and Publish.
- An aggregator that is the root one registered again in a component container is not listed as a child.
- D3 changed after review: `places` is a `WeakMap<aggregator, Place>` and misses sit in a `WeakSet` that is replaced on every log read and every `ensurePatched` (app start, snapshot read), so a router that publishes before its app has a record, or a child aggregator that publishes before the tree lists it, is found later; a miss costs at most one walk per poll. Entries of a miss carry `unregistered: true`; stats keys are `appIndex:containerId:group:name` (root `''`, unregistered `?`).
- The panel's root target is labelled "Root event aggregator". Publish keeps a chosen child that a refresh drops and lets the page answer "This event aggregator is no longer there." rather than publishing on the root.
- Fixture finding (Aurelia 2): `Registration.singleton(IEventAggregator, EventAggregator)` in `static dependencies` is registered when the element hydrates, after its constructor ran, so constructor injection of `IEventAggregator` got the root aggregator. `service-scope` therefore registers the aggregator in its injected `IContainer` in the constructor; the user guide says so.
- Measurements (Chromium headless, MEASURE=1 e2e/tests/child-event-aggregators.spec.ts): snapshot read on `?stress` 0.10 ms before, 1.0 to 1.4 ms after; 500 recorded publishes 4.0 ms before, 3.8 ms after.
- Tests: hook-services (3 new), hook-messaging (5 new), hook-message-log (3 new), messaging-tab (5 new), sidebar-debug-host (1 new); new e2e/tests/child-event-aggregators-devtools.spec.ts (2 cases on each fixture, Aurelia 1 3 of 3 with --repeat-each 3).
