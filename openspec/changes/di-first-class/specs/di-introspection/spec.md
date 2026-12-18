## ADDED Requirements

### Requirement: Aurelia 2 declared dependencies from the DI cache
For an Aurelia 2 component the declared dependency list SHALL be read from the class's DI cache (`Type[Symbol.metadata]['au:annotation:di:dependencies']`, written by Aurelia when it constructs the class), falling back to the class's static `inject`, without calling `getDependencies`. It SHALL therefore include keys from `@inject(...)`, `design:paramtypes` and a parent class's injects.

#### Scenario: Decorator inject [unit]
- **WHEN** a component class has no static `inject` and its metadata cache lists `IEventAggregator`
- **THEN** the dependencies list `IEventAggregator` with the container that answers it

#### Scenario: Static inject only [unit]
- **WHEN** a component class has static `inject = [RequestId]` and no metadata cache
- **THEN** the dependencies list `RequestId`, as before

#### Scenario: Fixture parity [e2e]
- **WHEN** `di-modes` and `service-scope` are read on the v2 fixture
- **THEN** their declared dependencies are the same as before this change

### Requirement: Held services by identity
For Aurelia 1 and Aurelia 2 the DI data SHALL list "held services": each own field of the view-model, except bindables and `$controller`, whose value (or every item of an array value) is an instance a container on the component's parent chain already holds (nearest container first). Each entry SHALL carry the field name, the holding keys (aliases included), the holding container's owner and the lifetime. The read SHALL NOT call `container.get` or a creating `resolve`.

#### Scenario: resolve() in a field initialiser [e2e]
- **WHEN** `counter` is read on the v2 fixture
- **THEN** its held services list field `ea` with key `IEventAggregator` from the root

#### Scenario: Two apps [e2e]
- **WHEN** `second-app` is read on the v2 fixture with `?twoApps`
- **THEN** its held services list `service` (SecondService) and `events` (IEventAggregator), both from its own app's root, and `second-note` has none

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `counter` is read on the v1 fixture
- **THEN** its held services list field `ea` with key `EventAggregator` from the root

#### Scenario: Transients are not held [unit]
- **WHEN** a field holds an object created from a transient registration
- **THEN** it is not listed and the transient's constructor is not called by the read

#### Scenario: Bindable holding a singleton [unit]
- **WHEN** a bindable property holds a root singleton
- **THEN** it is not listed

#### Scenario: Alias [unit]
- **WHEN** a field holds an instance registered under `IAppConfig` with `ISettings` an alias of it
- **THEN** the entry's keys are `IAppConfig` and `ISettings`

#### Scenario: No container.get [unit]
- **WHEN** held services are read for any component
- **THEN** a spy on `container.get` records no call

### Requirement: The root container is named Root
DI data SHALL name the root container "Root" on Aurelia 1 and Aurelia 2, also when an Aurelia 1 app root component uses the root container as its own.

#### Scenario: Aurelia 1 app root component [unit]
- **WHEN** an Aurelia 1 component whose container is the root container declares or holds a root registration
- **THEN** its dependency and its held service say they come from "Root"

### Requirement: Consumers of a registration
The hook SHALL answer, for one registration (container id and name), the components of that container's app that declare its key or hold its instance, each with its component id, name and how ("declared" or the field name), reading the tree once and creating nothing.

#### Scenario: Event aggregator consumers [e2e]
- **WHEN** consumers of `IEventAggregator` in the v2 fixture's root container are read
- **THEN** they include `counter` with field `ea` and do not include `second-app`
