## ADDED Requirements

### Requirement: Track pending activations
While a DevTools surface streams, the hook SHALL record each Aurelia 2 custom element activation that returns a promise until it settles. Every 500 ms while any is recorded it SHALL emit `activations-pending` with the ids that have waited at least 500 ms and were not reported before, and SHALL emit `activation-settled` with the wait time when a reported activation settles. With streaming off it SHALL record nothing.

#### Scenario: Slow activation reported [unit]
- **WHEN** a component's `binding()` returns a promise that settles after 1.2 s
- **THEN** one `activations-pending` names it after 500 ms and one `activation-settled` follows with `after` ≈ 1200

#### Scenario: Fast activation not reported [unit]
- **WHEN** an activation promise settles after 100 ms
- **THEN** no event is emitted

### Requirement: Pending state and promise branch in the tree snapshot
`ComponentNode` SHALL carry `pendingSince` for a tracked activation pending at least 500 ms, `pending: true` for a controller in the activating state that is not tracked, and, for a `promise` template controller, `branch` set to "pending", "resolved" or "rejected" by the branch that is rendered.

#### Scenario: Promise branch [unit]
- **WHEN** a `promise` controller's `fulfilled` branch view is rendered
- **THEN** its node has `branch: 'resolved'`
