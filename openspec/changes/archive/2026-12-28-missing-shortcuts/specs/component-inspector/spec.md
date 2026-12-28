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
- **THEN** the page's live value is logged to its console, or copied

### Requirement: Show the component's route in the Router
In the Aurelia panel, the Route section SHALL show a button "Show in Router" (`aria-label` "Show in Router: <path>") after the route path. It SHALL open the Router tab's Routes view with the route node whose component is the inspected component selected and focused; when no node has it, the current route SHALL be selected and "This component has no route of its own. Showing the current route." announced. The Elements pane SHALL NOT show the button.

#### Scenario: Routed component [e2e]
- **WHEN** the user inspects the fixture's routed page component and activates "Show in Router"
- **THEN** the Router tab is active and its selected route row is that component's route

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane with a route
- **THEN** no "Show in Router" button exists

### Requirement: Evaluate with one button
Evaluate SHALL have one "Run" button. After a result it SHALL show a link button "Log to console" (`aria-label` "Log to console: the result of the expression") that logs the value to the page console and announces "Logged to console". There SHALL be no hint paragraph.

#### Scenario: Log after a result [unit]
- **WHEN** the user runs `this.value` and activates "Log to console"
- **THEN** `logExpression` is called with that expression and "Logged to console" is announced
