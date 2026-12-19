## ADDED Requirements

### Requirement: Consumers of a registration
The hook SHALL answer, for one registration (container id and name), the components under that container (the whole app for a root container, the component's subtree for a component container) that declare its key or hold its existing instance in an own view-model field, each with its component id, name and how ("declared", or "field" with the field name), reading the component tree once and creating nothing. Aurelia 1 and Aurelia 2.

#### Scenario: Held event aggregator [e2e]
- **WHEN** consumers of `IEventAggregator` in the v2 fixture's root container are read with `?twoApps`
- **THEN** they include `counter` with field `ea` and not `second-app`

#### Scenario: Declared only [unit]
- **WHEN** a component declares `inject = [UserService]` and the `UserService` singleton was never created
- **THEN** the answer lists that component with how "declared" and the singleton is still not created

#### Scenario: Aurelia 1 [unit]
- **WHEN** an Aurelia 1 component has `static inject = [EventAggregator]` and keeps it in `this.ea`
- **THEN** the answer lists it once, with how "field" and field `ea`
