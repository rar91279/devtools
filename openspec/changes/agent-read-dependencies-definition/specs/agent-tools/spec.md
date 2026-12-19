## ADDED Requirements

### Requirement: Dependencies and definition areas
`aurelia_read` SHALL read `dependencies` (each injected key with the container that answered it) and `definition` (the definition facts plus `declaredIn` when another component's template declared it) for one component id, on Aurelia 1 and 2. An id without a component SHALL return an error naming the id.

#### Scenario: Dependencies [unit]
- **WHEN** an agent reads `dependencies` with id `aui-3` and the hook's DI snapshot for `aui-3` lists `AuthService` answered by the root container
- **THEN** the result lists `AuthService` with that container

#### Scenario: Declared in [unit]
- **WHEN** an agent reads `definition` with id `aui-5`, a component projected into another component's `au-slot` from `app` (`aui-1`)
- **THEN** the result holds the definition name and `declaredIn` with `componentId` `aui-1` and `name` `app`

#### Scenario: Unknown id [unit]
- **WHEN** an agent reads `dependencies` with id `aui-999`
- **THEN** the result is an `error` naming `aui-999`

#### Scenario: Dependencies and definition in Chrome [e2e]
- **WHEN** an agent reads `dependencies` and `definition` for the fixture's root component on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, and `definition` names the root

## MODIFIED Requirements

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as `aurelia_timeline_rows` is. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; `activations`, `dependencies` and `definition` SHALL require an id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming the ten areas

#### Scenario: Id required [unit]
- **WHEN** an agent reads `dependencies` or `definition` without an id
- **THEN** the result is an `error` saying that area needs an id

#### Scenario: Dependency preview masked [unit]
- **WHEN** a dependency's instance preview holds `token: 'x'` and an agent reads `dependencies`
- **THEN** the `token` value is `[hidden]`
