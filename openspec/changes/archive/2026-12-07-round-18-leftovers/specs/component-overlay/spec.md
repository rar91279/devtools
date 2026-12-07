## MODIFIED Requirements

### Requirement: Component type lookup
The hook SHALL expose `getComponentType(id)` returning `controller.definition.Type` for Aurelia 2 components, the class from "Aurelia 1 component class" (component-source-navigation) for Aurelia 1 components, and `null` for unknown or detached ids.

#### Scenario: Type is the view-model class
- **WHEN** `getComponentType(id)` is called for a v2 component in a unit test with a fake controller
- **THEN** it returns the same function object as `controller.definition.Type`

#### Scenario: Unknown id for type
- **WHEN** `getComponentType` is called with an id that is not registered
- **THEN** it returns `null` and does not throw

### Requirement: Aurelia 1 custom elements
For Aurelia 1 the hook SHALL support highlight and host lookup for every v1 tree row, by the id `getInstanceId(controller)` the v1 tree reports. The host SHALL be `controller.container.element` (for the root, the app host registered when the tree reads it). A containerless element SHALL use a Range over its view's nodes, and `getComponentHost` SHALL return the first element in it. The picker walks up to the first element with `el.au.controller`.

#### Scenario: v1 containerless range
- **WHEN** a unit test highlights a fake v1 controller whose container element is a comment anchor and whose view spans a text node and a `<p>`
- **THEN** the Range starts before the text node and ends after the `<p>`, the label reads `plain-note` and `containerless`, and `getComponentHost` returns the `<p>`

#### Scenario: v1 custom attribute
- **WHEN** a unit test highlights a fake v1 attribute controller whose container element is a `<div>`
- **THEN** the overlay uses the `<div>` rect, the label reads `highlight (attr)` and `getComponentHost` returns the `<div>`

#### Scenario: v1 rect and host
- **WHEN** a unit test registers a happy-dom element with a fake `el.au.controller`, gets its id, stubs `el.getBoundingClientRect` to 5/6/70/80 and calls `highlight({ componentId })` and `getComponentHost(componentId)`
- **THEN** the overlay host's inline `left`, `top`, `width`, `height` are `5px`, `6px`, `70px`, `80px` and `getComponentHost` returns `el`

#### Scenario: v1 tree id resolves before any pick
- **WHEN** a unit test has a happy-dom element with a fake `el.au.controller`, calls `getComponentTreeV2()` and takes the v1 row's id, without starting the picker
- **THEN** `getComponentHost(id)` returns `el`

#### Scenario: v1 hit test
- **WHEN** a unit test with stubbed `elementsFromPoint` returning a `<span>` inside an element with a fake `au.controller` moves the pointer and clicks the catcher
- **THEN** the injected `emit` is called with `'picked'` and `{ componentId }` equal to `getInstanceId(el.au.controller)`

#### Scenario: v1 type
- **WHEN** `getComponentType(id)` is called for the id of a v1 controller whose `behavior.target` is `Counter`
- **THEN** it returns `Counter`
