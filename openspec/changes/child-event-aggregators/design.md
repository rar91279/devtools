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
