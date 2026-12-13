## ADDED Requirements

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
