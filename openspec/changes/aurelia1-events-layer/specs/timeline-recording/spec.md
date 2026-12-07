## REMOVED Requirements

### Requirement: Aurelia 1 supports Event bus, Navigation and Errors
**Reason**: Aurelia 1 now records DOM events too (`aurelia1-events-layer`).
**Migration**: None; see "Aurelia 1 records every layer".

## ADDED Requirements

### Requirement: Aurelia 1 records every layer
On a v1 page, `configureTimeline` SHALL record the `events`, `event-bus`, `navigation`, `errors` and `warnings` layers like on v2. Event bus rows come from the same `publish` patch, applied to the `aurelia-event-aggregator` instance found by shape in the v1 container; the v1 router's `router:navigation:*` publishes are Event bus rows.

#### Scenario: v1 configure
- **WHEN** `configureTimeline({ recording: true, layers: [all five], bufferSize: 500 })` is called on a v1 page
- **THEN** the result's `layers` is `['events', 'event-bus', 'navigation', 'errors', 'warnings']`

### Requirement: Aurelia 1 event rows
On Aurelia 1 the hook SHALL find the listener binding prototype by shape among the bindings of the v1 binding walk (own `targetEvent` and `delegationStrategy`, prototype owning `handleEvent` and `callSource`) and wrap `handleEvent` once. Each handled event SHALL add one `events` row with the event type as title, `detail.target`, `detail.handler` from `sourceExpression`, and the owner component; a throwing handler SHALL set `detail.error` and the same error SHALL reach the page.

#### Scenario: Wrapped once [unit]
- **WHEN** events recording is configured twice on Aurelia 1 fakes with a `trigger` and a `delegate` listener and a `.call` binding
- **THEN** the listener prototype's `handleEvent` is wrapped exactly once and the `.call` binding's prototype is not touched

#### Scenario: Row [unit]
- **WHEN** a v1 listener `click.trigger="increment()"` held by `counter`'s view handles a click
- **THEN** one `events` row "click" with `detail.handler` `increment()` and component `counter` is recorded

#### Scenario: Throwing handler [unit]
- **WHEN** the handler throws
- **THEN** the row has `detail.error` and the same error object is thrown to the caller

#### Scenario: Fixture [e2e]
- **WHEN** the Timeline records Events on the v1 fixture and the user clicks `counter`'s "+" and then "Increment (delegate)"
- **THEN** there is one "click" row with `increment()` and `counter`, then one with `increment()` and `app`
