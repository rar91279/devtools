## MODIFIED Requirements

### Requirement: Tool discovery
The installed page hook SHALL listen for the `devtoolstooldiscovery` event on `window` and SHALL answer with `event.respondWith` and a tool group named "Aurelia DevTools" holding the tools of this spec, each with a JSON Schema draft-07 object `inputSchema` whose parameters are scalars or an element input (`x-mcp-type`). The extension SHALL add no content script, manifest entry, web-accessible resource, pre-hook code or permission for it.

#### Scenario: Discovery answer [unit]
- **WHEN** a `devtoolstooldiscovery` event with a `respondWith` function is dispatched on a page with the hook installed
- **THEN** `respondWith` is called once with the "Aurelia DevTools" group, and no tool's `inputSchema` has a property of type `array`

## ADDED Requirements

### Requirement: Component for element tool
`aurelia_component_for_element` SHALL take a required page `element` and return `{ id, name }` of the component that owns it on Aurelia 1 and 2: its own component when it hosts one, else the nearest owner up the DOM and through shadow roots, down to the innermost active template controller holding it, as Inspect selects. The id SHALL be the one `aurelia_component_tree` uses. Non-element input and an element without owner SHALL return an `{ error }`.

#### Scenario: Element input schema [unit]
- **WHEN** the discovery answer is read
- **THEN** `aurelia_component_for_element` has `inputSchema.properties.element` `{ type: 'object', 'x-mcp-type': 'HTMLElement' }` and `required` `['element']`

#### Scenario: Owner of a child element [unit]
- **WHEN** the tool is executed with an element inside a component's view and `nearest` returns that component
- **THEN** it returns the component's id and name

#### Scenario: Not an element [unit]
- **WHEN** the tool is executed with `{ element: 'button' }` or no element
- **THEN** it returns the error "element must be a page element."

#### Scenario: No owner [unit]
- **WHEN** the tool is executed with an element outside every app
- **THEN** it returns the error "No Aurelia component owns this element."

#### Scenario: Both versions in Chrome [e2e]
- **WHEN** an agent executes the tool with a button inside a counter component of the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the id is in the `aurelia_component_tree` result and `aurelia_component_state` with it lists the owner.s properties
