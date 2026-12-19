## MODIFIED Requirements

### Requirement: Tool discovery
The installed page hook SHALL listen for the `devtoolstooldiscovery` event on `window` and SHALL answer with `event.respondWith` and a tool group named "Aurelia DevTools" holding the tools of this spec, each with a JSON Schema draft-07 object `inputSchema` whose parameters are scalars. The extension SHALL add no content script, manifest entry, web-accessible resource, pre-hook code or permission for it.

#### Scenario: Discovery answer [unit]
- **WHEN** a `devtoolstooldiscovery` event with a `respondWith` function is dispatched on a page with the hook installed
- **THEN** `respondWith` is called once with the "Aurelia DevTools" group, and no tool's `inputSchema` has a property of type `array`

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write app state, and only one component property; no tool SHALL call an app method, publish a message, dispatch a store action, navigate or change the Timeline or Profiler state. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

### Requirement: Component tree tool
`aurelia_component_tree` SHALL return the component ids, names, kinds and children for Aurelia 1 and Aurelia 2 apps, at most 2000 nodes with `truncated: true` past that. With a non-empty optional `name` it SHALL instead return `matches`, a flat list of `{ id, name, kind }` for each component whose name contains `name`, case-insensitive, under the same 2000-node cap.

#### Scenario: Tree on both versions [e2e]
- **WHEN** an agent executes `aurelia_component_tree` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result holds the fixture's components with the same ids as the panel tree

#### Scenario: Find by name [unit]
- **WHEN** the tree holds `app`, `counter` and a nested `counter-badge`, and an agent executes `aurelia_component_tree` with `name` `COUNTER`
- **THEN** `matches` lists `counter` and `counter-badge` with their ids and kinds, and there is no `components` tree

## ADDED Requirements

### Requirement: Host element in the state tool
`aurelia_component_state` SHALL add `host`, the component's host element (null for a containerless component), which DevTools maps to a snapshot uid.

#### Scenario: Host element [unit]
- **WHEN** an agent executes `aurelia_component_state` for a component whose host is a `<counter>` element
- **THEN** the result's `host` is that element

### Requirement: Read tool
`aurelia_read` SHALL take an `area` and an optional `id`, and SHALL return what the matching existing hook call returns: `errors` (of one component with an id), `warnings` (recorded warning rows), `router`, `store` (the named store with an id, else the store named `default`, or the first), `services` (containers, or one container's registrations with an id), `resources`, `apps`, or `activations` (one component's pending activation; id required; Aurelia 2 only).

#### Scenario: Errors [unit]
- **WHEN** one error is recorded for `aui-3` and an agent reads `errors` with id `aui-3`
- **THEN** the result lists that entry with its message and component name

#### Scenario: Read tool in Chrome [e2e]
- **WHEN** an agent reads `router`, `services` and `apps` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, and `apps` names the fixture's root

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as `aurelia_timeline_rows` is. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming the eight areas
