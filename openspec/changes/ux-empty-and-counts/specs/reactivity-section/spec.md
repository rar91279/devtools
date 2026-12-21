## MODIFIED Requirements

### Requirement: Chain groups
An expanded row SHALL show the groups "Comes from", "Reacts here" and "Goes to" in this order; "Reacts here" and "Goes to" SHALL be left out when they have no entries, and a hop SHALL show no "reacts: none" note.

#### Scenario: Three groups [e2e]
- **WHEN** the `value` row of `counter` is expanded
- **THEN** Comes from shows "app · counter", Reacts here shows "valueChanged()", "@watch logValue()" and "get doubled", and Goes to shows "counter-badge · count" with "toView" and "reacts: countChanged()"

#### Scenario: Nothing reacts [unit]
- **WHEN** a row whose property has no change handler, watcher or getter is expanded
- **THEN** there is no "Reacts here" group and no text "reacts: none"

#### Scenario: Nothing goes on [unit]
- **WHEN** a row whose property no binding of the template reads is expanded
- **THEN** there is no "Goes to" group
