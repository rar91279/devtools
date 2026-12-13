## ADDED Requirements

### Requirement: Store attach is all or nothing
If attaching to a store throws before its middleware is in place, the hook SHALL NOT keep the store as attached, so a later discovery attaches it again. A state holding a BigInt SHALL attach and record.

#### Scenario: BigInt in the state [unit]
- **WHEN** a store whose state is `{ total: 10n }` is discovered and an action is dispatched
- **THEN** the store's records hold the attach record and the action

#### Scenario: Attach throws [unit]
- **WHEN** reading the store's state throws on the first discovery and not on the second
- **THEN** after the second discovery the store is attached and records actions
