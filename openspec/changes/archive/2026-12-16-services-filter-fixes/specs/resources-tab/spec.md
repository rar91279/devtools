## MODIFIED Requirements

### Requirement: Local resources are listed right after the panel opens
When the Resources tab is shown right after the panel opens on a page whose component registers a resource in its own container, the tab SHALL list that resource (for the v2 fixture `local-tag, local to service-scope, …`) and its Show in Services SHALL select that component's container with the resource's registration selected, on every run.

#### Scenario: Show in Services from a local resource [e2e]
- **GIVEN** a fresh DevTools on the v2 production fixture
- **WHEN** the Resources tab is shown at once, `local-tag` is selected and Show in Services is pressed, 30 times in a row
- **THEN** every run lists `local-tag` within 10 s, the Services tab selects the `service-scope` container and its selected registration is `local-tag`'s
