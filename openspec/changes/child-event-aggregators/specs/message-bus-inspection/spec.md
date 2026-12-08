## MODIFIED Requirements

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

## ADDED Requirements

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
The first publish of an unknown aggregator SHALL look it up once and remember a found aggregator; later publishes SHALL NOT walk the app records. A miss SHALL be remembered only until the next log read or app start, so an app whose router publishes before the app has a record, or a child aggregator that publishes before the tree lists it, is found on a later publish.

#### Scenario: One lookup [unit]
- **WHEN** an unknown aggregator publishes twice
- **THEN** the lookup walk ran once

#### Scenario: Late app [unit]
- **WHEN** an aggregator publishes before its app has a record, the app starts, and the log is read
- **THEN** its next publish is filed under that app, not as unregistered

