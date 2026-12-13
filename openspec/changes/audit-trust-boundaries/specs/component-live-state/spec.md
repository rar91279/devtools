## MODIFIED Requirements

### Requirement: Watch before the fallback poll
On selection the shell SHALL ask the hook to watch the component first, and SHALL start the fallback poll only when the watch answers false. No selection SHALL make an `attachPropertyWatchers` or `detachPropertyWatchers` call: the legacy property-change relay is gone, and the hook, the content script and the shell have no `aurelia-devtools:property-change` or `aurelia-devtools:tree-change` path.

#### Scenario: Aurelia 2 selection [unit]
- **WHEN** a v2 component is selected and `watchComponent` answers true
- **THEN** no `attachPropertyWatchers` and no `detachPropertyWatchers` eval is made

#### Scenario: Aurelia 1 selection [unit]
- **WHEN** a component is selected and `watchComponent` answers false
- **THEN** the 500 ms poll runs and no `attachPropertyWatchers` eval is made

#### Scenario: No relay listeners [unit]
- **WHEN** the content script and the shell start
- **THEN** neither listens for a property-change or tree-change relay message
