## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Own aggregators cached until the tree changes
The hook SHALL find the event aggregators in component containers once and reuse the list for Messaging snapshots, listener reads and publish lookups until the next tree change or app start, on Aurelia 1 and 2.

#### Scenario: Reads between tree changes [unit]
- **WHEN** 5000 component containers exist and the Messaging snapshot is read 20 times with new messages and no tree change
- **THEN** the component containers were walked once

#### Scenario: Tree change refreshes [unit]
- **WHEN** a component with its own instantiated aggregator is added, the tree change is emitted, and the snapshot is read
- **THEN** the new aggregator is listed
