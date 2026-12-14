## ADDED Requirements

### Requirement: Named lookups never create services
The hook's lookup of a service by name (used by Messaging, the message log, the Timeline, the Router, the Store and the component extras) SHALL return only an instance that already exists and SHALL NOT construct a registered service that nothing has resolved.

#### Scenario: Registered, not resolved [unit]
- **WHEN** a singleton `IEventAggregator` is registered but not yet resolved and a lookup by name runs
- **THEN** the lookup returns nothing and the service's constructor did not run

#### Scenario: Already resolved [unit]
- **WHEN** the same singleton was resolved by the app
- **THEN** the lookup returns that instance
