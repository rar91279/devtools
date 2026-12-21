## MODIFIED Requirements

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as `aurelia_timeline_rows` is. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; `route`, `activations`, `dependencies` and `definition` SHALL require an id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming the eleven areas

#### Scenario: Id required [unit]
- **WHEN** an agent reads `route`, `dependencies` or `definition` without an id
- **THEN** the result is an `error` saying that area needs an id

#### Scenario: Dependency preview masked [unit]
- **WHEN** a dependency's instance preview holds `token: 'x'` and an agent reads `dependencies`
- **THEN** the `token` value is `[hidden]`

### Requirement: Dependencies and definition areas
`aurelia_read` SHALL read `dependencies` (each injected key with the container that answered it) and `definition` (the definition facts, `declaredIn`, `owners` root first as `{ id, name }`, and `className` or `null`) for one component id, on Aurelia 1 and 2. An id without a component SHALL return an error naming the id.

#### Scenario: Dependencies [unit]
- **WHEN** an agent reads `dependencies` with id `aui-3` and the hook's DI snapshot for `aui-3` lists `AuthService` answered by the root container
- **THEN** the result lists `AuthService` with that container

#### Scenario: Declared in [unit]
- **WHEN** an agent reads `definition` with id `aui-5`, a component projected into another component's `au-slot` from `app` (`aui-1`)
- **THEN** the result holds the definition name and `declaredIn` with `componentId` `aui-1` and `name` `app`

#### Scenario: Owners and class name [unit]
- **WHEN** an agent reads `definition` for `counter` (`aui-4`, class `Counter`) inside `user-list` (`aui-2`) inside `app` (`aui-1`)
- **THEN** `owners` is `[{ id: 'aui-1', name: 'app' }, { id: 'aui-2', name: 'user-list' }]` and `className` is `Counter`; for `app` `owners` is empty

#### Scenario: Unknown id [unit]
- **WHEN** an agent reads `dependencies` with id `aui-999`
- **THEN** the result is an `error` naming `aui-999`

#### Scenario: Dependencies and definition in Chrome [e2e]
- **WHEN** an agent reads `dependencies` and `definition` for the fixture's root component and `definition` for a nested component on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, `definition` names the root, and the nested component's `owners` starts with the root

## ADDED Requirements

### Requirement: Route area
`aurelia_read` area `route` SHALL answer the Router tab's Check match for the path given as `id` (route, params, query, redirect, rest, child levels, fallback), on Aurelia 1 and 2, without navigating.

#### Scenario: Route match [unit]
- **WHEN** an agent reads `route` with id `/users/7?tab=a`
- **THEN** the result is what the hook's `testRoute` answers for that path, masked, and nothing navigates

#### Scenario: Route in Chrome [e2e]
- **WHEN** an agent reads `route` with a fixture route's path on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result names the matched route and the page URL is unchanged
