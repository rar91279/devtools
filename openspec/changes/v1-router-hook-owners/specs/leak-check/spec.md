## ADDED Requirements

### Requirement: Aurelia 1 router hook reasons
While a check is armed on Aurelia 1, a listener, subscription, interval or signal listener added in a routed view-model's `canActivate`, `activate`, `canDeactivate` or `deactivate` SHALL be attributed to that component with the hook name, also when the hook ran before the component's controller existed. The check SHALL hold no strong reference to a view-model for this.

#### Scenario: Subscription in activate [unit]
- **WHEN** a v1 routed view-model subscribes to "leaky:ping" in `activate` before its controller binds, and the component is later removed and still alive after garbage collection
- **THEN** its reasons include the subscription "added in activate()"

#### Scenario: Never bound [unit]
- **WHEN** a routed view-model adds a listener in `canActivate` and its navigation is cancelled before `bind`
- **THEN** no reason is reported and the pending entry is held only by a `WeakMap`

#### Scenario: Fixture [e2e]
- **WHEN** the user runs the check on the Aurelia 1 fixture with `?leak` and makes a round trip through the `leaky-page` route
- **THEN** the results list `leaky-page` with the subscription reason "added in activate()"
