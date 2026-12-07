## MODIFIED Requirements

### Requirement: Aurelia 1 and errors
For Aurelia 1 apps the hook SHALL read the container's public `_resolvers` Map of `StrategyResolver { strategy, state }` (0 instance, 1 singleton, 2 transient, 3 callback, 4 array, 5 alias), with the same rows as Aurelia 2. A strategy-0 resolver whose state is an instance of its class key SHALL show as an instantiated singleton, because v1 turns a resolved singleton into strategy 0. Origin SHALL be framework for the keys aurelia-framework and its plugins register, resource for names ending in `BindingBehavior` or `ValueConverter`, and app otherwise, matching a row named `instance of <name>` or `callback <name>` by `<name>`; templating's per-element provider resolvers are framework. Every services method SHALL catch page errors and return `{ error: <message> }` instead of throwing.

#### Scenario: Aurelia 1 registrations (unit)
- **WHEN** a v1 root container holds registerSingleton, registerTransient, registerInstance, registerHandler, registerAlias and two registrations under one key
- **THEN** the rows show singleton, transient, instance, callback, alias with `aliasOf` and array with `count: 2`

#### Scenario: Aurelia 1 without a container
- **WHEN** the only app record has version 1 and no container
- **THEN** `listContainers()` returns an empty array

#### Scenario: Throwing container
- **WHEN** reading a container's registration map throws
- **THEN** `listRegistrations` returns `{ error }` with the message

### Requirement: Aurelia 1 container lookup
On Aurelia 1, `findContainerId(componentId)` SHALL go from the component up through its ancestors in the v1 component tree walk and answer the first container the tree lists (`own: true` when it is the component's own), else `root:<app index>` with `own: false`; a component the walk does not reach SHALL answer `root:0` with `own: false`. It SHALL return `{ error }` instead of throwing.

#### Scenario: Own container [unit]
- **WHEN** `findContainerId` is called for a v1 `service-scope` whose container holds an app registration
- **THEN** it answers `service-scope`'s instance id with `own: true`

#### Scenario: Nearest listed [unit]
- **WHEN** `findContainerId` is called for a v1 `counter` with no app registrations and no listed ancestor
- **THEN** it answers `root:0` with `own: false`

#### Scenario: Routed own container [unit]
- **WHEN** `findContainerId` is called for the routed `report-page` of "Routed component with registrations"
- **THEN** it answers `report-page`'s instance id with `own: true`

#### Scenario: Containerless inside a listed parent [unit]
- **WHEN** `findContainerId` is called for a containerless v1 component (comment anchor, no `el.au.controller`) inside a listed `service-scope`
- **THEN** it answers `service-scope`'s instance id with `own: false`

## ADDED Requirements

### Requirement: Aurelia 1 container tree
On Aurelia 1 the tree SHALL list the root container and the own containers of the custom elements the v1 component tree walk reaches from the app root (including routed and containerless components, which have no `el.au.controller` host) that hold app registrations, each nested under its nearest listed ancestor in that walk, else under the root. A v1 record without a container SHALL list nothing.

#### Scenario: Routed component with registrations [unit]
- **WHEN** a v1 app root's `router-view` view slot holds a routed `report-page` controller with no host element whose own container holds an app registration
- **THEN** `listContainers()` lists `report-page` with the root container as parent
