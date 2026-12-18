## ADDED Requirements

### Requirement: Hop mode only when it differs
A hop SHALL leave out its mode label when it equals the expanded row's own mode; its title keeps the mode text.

#### Scenario: Same mode [unit]
- **WHEN** a toView row has a toView hop
- **THEN** the hop shows no mode label

## MODIFIED Requirements

### Requirement: Chain groups
An expanded row SHALL show the groups "Comes from", "Reacts here" and "Goes to" in this order; "Reacts here" SHALL be left out when it has no entries, and a hop SHALL show no "reacts: none" note.

#### Scenario: Three groups [e2e]
- **WHEN** the `value` row of `counter` is expanded
- **THEN** Comes from shows "app · counter", Reacts here shows "valueChanged()", "@watch logValue()" and "get doubled", and Goes to shows "counter-badge · count" with "toView" and "reacts: countChanged()"

#### Scenario: Nothing reacts [unit]
- **WHEN** a row whose property has no change handler, watcher or getter is expanded
- **THEN** there is no "Reacts here" group and no text "reacts: none"
