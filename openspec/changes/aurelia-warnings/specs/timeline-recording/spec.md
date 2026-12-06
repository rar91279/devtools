## ADDED Requirements

### Requirement: Warnings layer rows
While the hook is installed, a `console.warn` call whose first argument starts with `[DEV:aurelia]`, matches `^AUR\d{4}` or starts with `WARN [` SHALL give a row of layer `warnings` with the message, `count`, the stack without extension frames and the first app frame as `site`. The same text again in the same document, until the Timeline is cleared, SHALL raise `count` of the existing row. At most 200 distinct warnings SHALL be kept per document; further new texts SHALL be counted as dropped.

#### Scenario: Repeated warning [unit]
- **WHEN** `console.warn('[DEV:aurelia] x')` is called twice
- **THEN** there is one `warnings` row with `count: 2`, pushed again with its id, a new `seq` and the time of the second call

#### Scenario: Other warnings [unit]
- **WHEN** `console.warn('hello')` is called
- **THEN** no row is added

### Requirement: Console stays the page's
The `console.warn` wrapper SHALL call the original first, once, with the same `this` and arguments, and return its result; the hook's own work SHALL run inside `try` so that it never throws into the caller. Opt-out (noticed at the next matching call) and hook teardown SHALL restore the original when `console.warn` is still the hook's wrapper.

#### Scenario: Our part throws [unit]
- **WHEN** building the row throws
- **THEN** the original `console.warn` was called once and the call returns normally

#### Scenario: Restore [unit]
- **WHEN** the hook is torn down
- **THEN** `console.warn` is the page's original function

## MODIFIED Requirements

### Requirement: Aurelia 1 supports Event bus, Navigation and Errors
On a v1 page, `configureTimeline` SHALL record only the `event-bus`, `navigation`, `errors` and `warnings` layers, and SHALL drop the other layers from the effective `layers` it returns. Event bus rows come from the same `publish` patch, applied to the `aurelia-event-aggregator` instance found by shape in the v1 container; the v1 router's `router:navigation:*` publishes are Event bus rows.

#### Scenario: v1 configure
- **WHEN** `configureTimeline({ recording: true, layers: [all five], bufferSize: 500 })` is called on a v1 page
- **THEN** the result's `layers` is `['event-bus', 'navigation', 'errors', 'warnings']`
