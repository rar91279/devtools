## ADDED Requirements

### Requirement: Aurelia 1 listener owner after attach
On Aurelia 1 a listener binding whose owner the v1 index did not find SHALL be looked up again on its next event after the next tree change or after the next v1 custom element `attached`, whichever comes first; until then it SHALL NOT walk the tree again.

#### Scenario: Listener before its view is walkable [unit]
- **WHEN** a v1 listener of `counter`'s view handles a click before that view is reachable from the app root, then `counter`'s view becomes reachable and a v1 `attached` runs, and the listener handles a second click
- **THEN** the first `events` row has no component and the second names `counter`

#### Scenario: No retry without attach [unit]
- **WHEN** a listener outside every walked view handles two clicks with no `attached` and no tree change between them
- **THEN** the v1 tree is walked once
