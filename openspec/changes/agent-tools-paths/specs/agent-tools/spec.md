## MODIFIED Requirements

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as `aurelia_timeline_rows` is. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; `route`, `activations`, `dependencies`, `definition`, `updates` and `reactivity` SHALL require an id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming the thirteen areas

#### Scenario: Id required [unit]
- **WHEN** an agent reads `route`, `dependencies` or `definition` without an id
- **THEN** the result is an `error` saying that area needs an id

#### Scenario: Dependency preview masked [unit]
- **WHEN** a dependency's instance preview holds `token: 'x'` and an agent reads `dependencies`
- **THEN** the `token` value is `[hidden]`

### Requirement: Descriptions guide the agent
Each tool description SHALL say in at most 200 characters when to use the tool and what to call first or next. The group description SHALL name `aurelia_issues` as the first call and say where component ids come from. The `aurelia_read` description SHALL name the areas that need an id and what that id is.

#### Scenario: Descriptions guide [unit]
- **WHEN** the discovery answer is read
- **THEN** every tool description is at most 200 characters, the group description names `aurelia_issues`, `aurelia_component_tree` and `aurelia_component_for_element`, and the `aurelia_read` description names `route`, `activations`, `dependencies`, `definition`, `updates` and `reactivity`

## ADDED Requirements

### Requirement: Read inside an object
`aurelia_component_state` SHALL take an optional `path` and then return only the value at that path of the component, through objects, arrays, Map keys and Set positions. Hidden keys SHALL stay hidden at every depth, and a path that names a hidden key SHALL return an error without the value. A result over 20,000 characters SHALL be cut, with `truncated: true` and the value's first 100 `keys`. An unknown path SHALL return an error that names the first missing step.

#### Scenario: Nested value [unit]
- **WHEN** `order.items` holds two items and an agent reads the path `order.items.0`
- **THEN** the result is the first item as JSON

#### Scenario: Hidden key on the path [unit]
- **WHEN** an agent reads `user.token`, or `user` whose `session` holds a `token`
- **THEN** the first is an error without the value, and in the second `token` is `[hidden]`

#### Scenario: Large value [unit]
- **WHEN** the value has more than 20,000 characters as JSON
- **THEN** the result is cut, has `truncated: true` and lists the keys

### Requirement: Framework state left out of paths
A `path` SHALL not step into names starting with `$` or `_` or into an element, its result SHALL leave such names out, and an element SHALL be its tag, since framework state holds values under other names than the hidden key.

#### Scenario: Framework state [unit]
- **WHEN** an agent reads `$controller.bindings`, `_value`, or an object that holds an element with a component on it
- **THEN** the first two are errors, and the element is its tag, such as `<input>`

### Requirement: Part of the tree
`aurelia_component_tree` SHALL take an optional `rootId`, to start at that component, and an optional `depth`, to stop that many levels below the start. A node whose children are left out SHALL say how many in `more`. An unknown `rootId` SHALL return an error that names it.

#### Scenario: Two levels [unit]
- **WHEN** an agent asks for `rootId` `aui-2` and `depth` 1
- **THEN** the result holds `aui-2` and its children, and a child with three children of its own has `more: 3`

### Requirement: Updates and reactivity areas
`aurelia_read` SHALL read `updates` (the component's recent updates with their causes, and whether Track updates is on) and `reactivity` (the data flow chains of the Reactivity section, cut at 20,000 characters with `truncated: true`) for one component id. A value or key note whose expression, target or property name matches the Hide values pattern SHALL be `[hidden]`, and so SHALL a value whose preview shows such a key and the key of a `repeat` keyed by such a property.

#### Scenario: Update of a hidden property [unit]
- **WHEN** a binding of `password` wrote and an agent reads `updates`
- **THEN** its value and previous value are `[hidden]`

#### Scenario: Both fixtures [e2e]
- **WHEN** an agent reads `reactivity` and `updates` of `counter`, a `path` and a tree with `depth` 1 on both fixtures
- **THEN** each result is an object without `error`
