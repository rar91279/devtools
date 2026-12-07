## ADDED Requirements

### Requirement: Store log stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL turn the store action log off, so dispatches do no copying while DevTools is closed. The Store tab SHALL send `configureStoreLog({ recording: true })` after each snapshot read while it is not paused.

#### Scenario: Close stops the store log [unit]
- **GIVEN** a store with the action log recording
- **WHEN** the DevTools-closed message arrives and an action is dispatched
- **THEN** no action record is added

#### Scenario: Reopened tab records again [unit]
- **WHEN** the Store tab reads a snapshot and is not paused
- **THEN** it sends `configureStoreLog({ recording: true })`; when paused it sends `false`
