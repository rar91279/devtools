## ADDED Requirements

### Requirement: Scope chain section
Internals SHALL have a "Scope chain" subsection after Reactivity, loaded through `getScopeChain` with the other Internals sections (an Elements selection that is not a component asks with `{ nodeId }`) and hidden when the chain has only the component's own frame. It SHALL start with the intro copy of `design.md` ("Bindings on <name> look up names in these scopes, nearest first. …") and show one disclosure per frame at the same level, rows one indent step in, read-only, without a Log action.

#### Scenario: Hidden with one frame [unit]
- **WHEN** the chain has only the component's own frame
- **THEN** no "Scope chain" subsection is rendered

#### Scenario: Fixture user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture (default and production builds) and Internals > Scope chain is expanded
- **THEN** it lists `user-card view-model`, `repeat.for="user of users" · item 2 of 2` (the fixture has two users) and `app view-model`

### Requirement: Scope chain frame marks
The own frame SHALL carry the tag "this component" (not expandable, title "Its values are under Properties"); other component frames the tag "boundary" and a "Select" text button. A divider "Reached only with $parent" SHALL come before the first frame past the first boundary that bindings on the element reach (the component's own frame does not count), with the frames below dimmed.

#### Scenario: Frames and Select [unit]
- **WHEN** the chain is user-card, `repeat.for="user of users" · item 2 of 4`, app (boundary) and a Context object past app
- **THEN** the labels render in that order with the divider before the Context object, and "Select" on app selects app's component id

### Requirement: Scope chain hidden rows and errors
A shadowed row SHALL carry the tag "hidden" (title "A nearer scope also has <name>; bindings read that one."). A failed load SHALL show the shared state notice with retry label "Scope chain".

#### Scenario: Hidden row [unit]
- **WHEN** app's frame lists `user` in `hidden`
- **THEN** its `user` row carries the tag "hidden" with that title and has no More actions

#### Scenario: Retry [unit]
- **WHEN** `getScopeChain` returns an error and the user activates Retry
- **THEN** the subsection loads again

### Requirement: Repeat context reads the nearest item scope
The "Repeat context" section SHALL show the rows of the nearest repeat or `with` frame of the selected component or node, on Aurelia 2 from the scopes above the component's own scope and on Aurelia 1 including the item local.

#### Scenario: Aurelia 2 user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture
- **THEN** Repeat context shows `user` and `$index` with the value 1

#### Scenario: Aurelia 1 user-card [e2e]
- **WHEN** the second user-card is selected on the v1 fixture
- **THEN** Repeat context shows `user` and `$index` with the value 1
