## MODIFIED Requirements

### Requirement: Container list
The hook SHALL expose `listContainers()` returning, per Aurelia 2 app, one root entry with id `root:<appIndex>` and one entry per custom-element component whose own container holds an `app` registration or a `framework` one made with a real resolver that is not an instance, with id equal to the component's `aui-N` id. Other component containers SHALL NOT be listed; `findContainerId` for such a component returns its nearest listed ancestor with `own: false`.

#### Scenario: Root and component container
- **WHEN** an app's root container holds app registrations and one custom element registers a dependency on its own container
- **THEN** `listContainers()` returns `root:0` labelled "Root container" and an entry with that component's `aui-N` id labelled with its definition name

#### Scenario: Components with only framework registrations are not listed
- **WHEN** a component's own container holds only framework keys such as `IController` and `INode`
- **THEN** that component has no entry

#### Scenario: Framework-only feature container [unit]
- **WHEN** a component's own container holds only `Registration.singleton(IEventAggregator, EventAggregator)`
- **THEN** that component has an entry whose `ownNames.framework` lists `IEventAggregator` and whose `ownNames.app` is empty

#### Scenario: Aurelia 1 framework-only container [unit]
- **WHEN** an Aurelia 1 component's own child container registers only its own `EventAggregator` as a singleton
- **THEN** that component has an entry

#### Scenario: Framework instances stay out [unit]
- **WHEN** a component's own container holds only a framework instance registration, such as the router's `IRouteContext` or Aurelia 1's `aurelia-dom-boundary`
- **THEN** that component has no entry

#### Scenario: Components with only resource registrations are not listed
- **WHEN** a component's own container holds only resources from its `dependencies`
- **THEN** that component has no entry and `findContainerId` returns the nearest listed ancestor with `own: false`

#### Scenario: Second app
- **WHEN** two Aurelia 2 apps are running
- **THEN** the second root entry has id `root:1` and label "Root container (app 2)"

#### Scenario: Feature container in Chrome [e2e]
- **WHEN** the Services tab is shown on the v2 and v1 fixtures and the Framework chip is on
- **THEN** `static-badge`, which registers only its own event aggregator, is in the Containers tree and lists `IEventAggregator` (`EventAggregator` on Aurelia 1)
