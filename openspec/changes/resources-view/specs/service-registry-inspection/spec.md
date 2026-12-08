## MODIFIED Requirements

### Requirement: Container list
The hook SHALL expose `listContainers()` returning, per Aurelia 2 app, one root entry with id `root:<appIndex>` and one entry per custom-element component whose own container holds at least one `app` registration, with id equal to the component's `aui-N` id. A container holding only framework or resource registrations (its own definition key, local `dependencies` resources) SHALL NOT be listed, because the Services tab hides resource rows; `findContainerId` for such a component returns its nearest listed ancestor with `own: false`.

#### Scenario: Root and component container
- **WHEN** an app's root container holds app registrations and one custom element registers a dependency on its own container
- **THEN** `listContainers()` returns `root:0` labelled "Root container" and an entry with that component's `aui-N` id labelled with its definition name

#### Scenario: Components with only framework registrations are not listed
- **WHEN** a component's own container holds only framework keys such as `IController` and `INode`
- **THEN** that component has no entry

#### Scenario: Components with only resource registrations are not listed
- **WHEN** a component's own container holds only resources from its `dependencies`
- **THEN** that component has no entry and `findContainerId` returns the nearest listed ancestor with `own: false`

#### Scenario: Second app
- **WHEN** two Aurelia 2 apps are running
- **THEN** the second root entry has id `root:1` and label "Root container (app 2)"
