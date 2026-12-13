## ADDED Requirements

### Requirement: The last tree choice wins
When components are chosen in quick succession, the inspector SHALL show the last one chosen; an answer for an earlier choice that arrives later SHALL be dropped.

#### Scenario: First answer last [unit]
- **WHEN** `aui-1` and then `aui-2` are selected by key and the `aui-2` answer arrives before the `aui-1` answer
- **THEN** `onElementPicked` is called once, with `aui-2`
