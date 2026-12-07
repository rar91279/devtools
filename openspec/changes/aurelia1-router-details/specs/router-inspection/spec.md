## ADDED Requirements

### Requirement: Aurelia 1 active route under a child URL
On Aurelia 1, a route SHALL also be active when `currentInstruction.config` is its `/*childRoute` clone (`hasChildRouter` and `route` equal to the route's path plus `/*childRoute`), never by navModel; its child router SHALL be nested under it, and the wildcard param SHALL NOT be listed in its params.

#### Scenario: Clone config [unit]
- **WHEN** `currentInstruction.config` is `{ route: 'users/:id/*childRoute', hasChildRouter: true }` and the routes hold the original `users/:id`
- **THEN** `users/:id` is active with its child rows and its params exclude `childRoute`

#### Scenario: Shared navModel [unit]
- **WHEN** routes `''` and `home` come from one array config and the instruction is on `home`
- **THEN** only `home` is active

#### Scenario: v1 fixture child route [e2e]
- **WHEN** the Router tab navigates the v1 fixture to `/reports/q1`
- **THEN** `reports` is active with an active nested `:quarter` row whose params are `quarter = q1`

### Requirement: Child routes in the route test
`testRoute` SHALL return `child` with the active child router's answer for the rest of the path on Aurelia 1, using only the recognizers, and `rest` with the unchecked rest when no child router could check it (Aurelia 1 route not open or without a child router; Aurelia 2 recognizer residue). It SHALL NOT call `navigate`, `load` or `_createNavigationInstruction` on any router.

#### Scenario: Nested match [unit]
- **WHEN** `testRoute('reports/q1')` runs with `reports` active and a viewport child router whose recognizer matches `:quarter`
- **THEN** it returns `{ route: 'reports', params: {}, query: {}, child: { route: ':quarter', params: { quarter: 'q1' }, query: {} } }` and no `navigate` is called

#### Scenario: Rest [unit]
- **WHEN** `reports` is not active, or is active without a child router, or on Aurelia 2 `users/2/posts` leaves the residue `posts`
- **THEN** the result has `rest: 'q1'` (or `rest: 'posts'`) and no `child`
