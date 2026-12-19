## ADDED Requirements

### Requirement: Origin before the state tree
The selected action's origin section ("Dispatched from", or the "Origin not recorded" line with Record origins) SHALL come after Changes and before "Find in state" and the state tree, the order Messaging uses.

#### Scenario: Origin before the state tree [unit]
- **WHEN** an action is selected
- **THEN** the origin section precedes the "Find in state" field in document order
