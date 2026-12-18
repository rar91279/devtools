## MODIFIED Requirements

### Requirement: Tool discovery
The installed page hook SHALL listen for the `devtoolstooldiscovery` event on `window` and SHALL answer with `event.respondWith` and a tool group named "Aurelia DevTools" holding the tools `aurelia_component_tree`, `aurelia_component_state`, `aurelia_timeline_rows` and `aurelia_set_property`, each with a JSON Schema draft-07 object `inputSchema`. The extension SHALL add no content script, manifest entry or permission for it.

#### Scenario: Discovery answer [unit]
- **WHEN** a `devtoolstooldiscovery` event with a `respondWith` function is dispatched on a page with the hook installed
- **THEN** `respondWith` is called once with the "Aurelia DevTools" group and its four tools

## REMOVED Requirements

### Requirement: Read-only tools
**Reason**: The user approved one write tool on 2026-12-18 (round 63 decision B).
**Migration**: Replaced by "Tools write only one property".

## ADDED Requirements

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write, and only one component property; no tool SHALL call an app method, publish a message or change the Timeline or profiler state. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

### Requirement: Set property tool
`aurelia_set_property` SHALL take a component id, a property name and a JSON value, and SHALL write it through the hook call the inspector's inline edit uses, on Aurelia 1 and Aurelia 2. It SHALL write only a bindable or property that `aurelia_component_state` lists for that id, and SHALL exist only where the read tools exist, with no new permission.

#### Scenario: Unknown name [unit]
- **WHEN** the name is not among the component's bindables and properties
- **THEN** it returns an `error` naming the property and `aurelia_component_state`, and nothing is written

#### Scenario: Set a value [e2e]
- **WHEN** an agent executes `aurelia_set_property` with `counter`'s id, `value` and `42` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result is `{ ok: true }`, the page shows 42 and `aurelia_component_state` returns `value: 42`

### Requirement: Hidden keys stay unwritable
`aurelia_set_property` SHALL refuse a name matching the Hide values pattern and a property whose current value holds a key matching it at any depth. An empty pattern SHALL refuse neither.

#### Scenario: Hidden name [unit]
- **WHEN** the component has a `password` property and an agent sets `password`
- **THEN** it returns an `error` saying the key is hidden by Hide values, and nothing is written

#### Scenario: Hidden key inside the value [unit]
- **WHEN** the installed hook's component `user` holds `{ name: 'a', token: 'x' }` and an agent sets `user`
- **THEN** it returns an `error` and nothing is written

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and an agent sets `password` to `"y"`
- **THEN** the result is `{ ok: true }` and the property is `"y"`
