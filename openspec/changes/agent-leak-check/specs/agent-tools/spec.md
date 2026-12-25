## ADDED Requirements

### Requirement: Memory tool
`aurelia_memory` SHALL take `action` `start`, `next`, `finish` or `cancel` and run the Check for leaks of the Memory tab on Aurelia 1 and 2, with a full garbage collection where Chrome allows it. Each answer SHALL say what to do before the next call. `finish` SHALL give the leaked components with their number and reasons in the words of the Memory tab, the counts that grew, and what Aurelia keeps on purpose. A check the user started SHALL be left alone.

#### Scenario: A leak [e2e]
- **WHEN** an agent runs the check with two round trips to the view that holds `leaky-panel`, on both fixtures and with the panel closed
- **THEN** `finish` names `leaky-panel` with the listener that keeps it

#### Scenario: No leak [e2e]
- **WHEN** the round trips go to a view without a leak
- **THEN** `finish` says that nothing leaked

#### Scenario: Wrong order [unit]
- **WHEN** an agent calls `finish` without `start`
- **THEN** it returns an `error` that names `start`

#### Scenario: User's check [unit]
- **WHEN** the user has started a check and an agent calls `start`, `next` or `cancel`
- **THEN** it returns an `error` and the user's check goes on

## MODIFIED Requirements

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write app state, and only one component property; no tool SHALL call an app method, publish a message, dispatch a store action or navigate, and only `aurelia_profiler` `start` with `reload` SHALL reload the page. Only `aurelia_timeline` SHALL start or stop a Timeline recording, apart from the one that comes with that reload, only `aurelia_profiler` a Profiler recording, and only `aurelia_memory` a check for leaks. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`
