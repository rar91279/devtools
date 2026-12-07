## ADDED Requirements

### Requirement: Find keeps a key match's children
In Find in state, a row that matches by key SHALL keep all its children in order: children holding a match expanded down to it, the other children shown collapsed and not marked. Counts and the 200 cap SHALL be unchanged.

#### Scenario: Key and descendant match [unit]
- **WHEN** the state is `{ user: { name: 'user1', tags: ['a'] } }` and the user types `user`
- **THEN** `user` is expanded with `name` (marked) and `tags` (collapsed, not marked), and the line says "2 matches"

#### Scenario: Value-only parent [unit]
- **WHEN** the state is `{ list: { name: 'ada', age: 3 } }` and the user types `ada`
- **THEN** `list` shows only `name`
