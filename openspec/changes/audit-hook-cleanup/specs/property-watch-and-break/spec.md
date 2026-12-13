## ADDED Requirements

### Requirement: Watches end when DevTools closes
When the hook receives the DevTools-closed message, it SHALL end every live component watch and every Log and Break watch, restore each watched property and keep no reference to the watched controllers.

#### Scenario: Break watch then close [unit]
- **WHEN** a Break watch is set on `counter.value`, the devtools-closed message arrives and `value` is written
- **THEN** no pause or log happens and the property's descriptor is the one before the watch

#### Scenario: Live watch then close [unit]
- **WHEN** `watchComponent` is active for a component and the devtools-closed message arrives
- **THEN** every observer it subscribed was unsubscribed once
