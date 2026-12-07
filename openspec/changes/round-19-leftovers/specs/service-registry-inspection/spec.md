## MODIFIED Requirements

### Requirement: Aurelia 1 container tree
On Aurelia 1 the tree SHALL list the root container and the own containers of the custom elements the v1 component tree walk reaches from the app root (including routed and containerless components, which have no `el.au.controller` host) that hold app registrations, each nested under its nearest listed ancestor in that walk, else under the root. A v1 record without a container SHALL list nothing.

#### Scenario: Routed component with registrations [unit]
- **WHEN** a v1 app root's `router-view` view slot holds a routed `report-page` controller with no host element whose own container holds an app registration
- **THEN** `listContainers()` lists `report-page` with the root container as parent

#### Scenario: Routed component on the real fixture [e2e]
- **WHEN** on the v1 fixture the user opens a routed page whose component registers its own service (`NewInstance.of`), selects that component in Components and activates "Show in Services"
- **THEN** the Services tree lists the component's container under Root container and its tree item has `aria-selected="true"`
