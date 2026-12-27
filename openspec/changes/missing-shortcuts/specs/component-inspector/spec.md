## MODIFIED Requirements

### Requirement: Scope chain section
Internals SHALL have a "Scope chain" subsection after Lifecycle hooks, loaded through `getScopeChain` with the other Internals sections (an Elements selection that is not a component asks with `{ nodeId }`) and hidden when the chain has only the component's own frame. It SHALL start with "Bindings on <name> look up names in these scopes, nearest first. …" and show one disclosure per frame at the same level, rows one indent step in, read-only, with Copy and Log to console as on other values.

#### Scenario: Hidden with one frame [unit]
- **WHEN** the chain has only the component's own frame
- **THEN** no "Scope chain" subsection is rendered

#### Scenario: Fixture user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture (default and production builds) and Internals > Scope chain is expanded
- **THEN** it lists `user-card view-model`, `repeat.for="user of users" · item 2 of 2` (the fixture has two users) and `app view-model`

#### Scenario: Copy and log a value [unit]
- **WHEN** a value row of a frame has the focus and the user presses Alt+L, or presses its Copy button
- **THEN** the value is logged to the page console, or copied
