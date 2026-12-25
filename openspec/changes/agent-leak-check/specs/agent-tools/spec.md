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
