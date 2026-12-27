# di-introspection Specification

## Purpose

Lets the page-side hook find DI registrations and service instances in Aurelia 2 containers in a way that still works when production builds mangle private member names.

## Requirements

### Requirement: Services are found by interface friendlyName
The hook SHALL resolve a service from a container by the `friendlyName` (or class `name`) of its registration key. It SHALL search the given container first and then each ancestor through the public `parent` property. It SHALL return undefined when no registered key matches. A string passed to `container.get` is not a valid key, and the hook SHALL NOT rely on it.

#### Scenario: Interface found in root container
- **WHEN** a container's registration map holds a key with `friendlyName === 'IEventAggregator'` whose resolver yields instance `ea`
- **THEN** looking up `'IEventAggregator'` on that container returns `ea`

#### Scenario: Interface found in an ancestor
- **WHEN** the key is registered only on the parent of the given child container
- **THEN** looking up `'IEventAggregator'` on the child returns the parent's instance

#### Scenario: Unknown name
- **WHEN** no container in the chain has a key with that name
- **THEN** the lookup returns undefined and does not throw

#### Scenario: Class key matched by name
- **WHEN** the registration key is a class named `Store`
- **THEN** looking up `'Store'` returns the instance

### Requirement: Registration map is located without private member names
The hook SHALL locate a container's registration map without reading `_resolvers` or `_resolver`. It SHALL pick the own `Map` property whose values are resolvers (`$isResolver`) and that contains the `IContainer` key, so a sibling map of disposable resolvers is never chosen. Cached singleton instances SHALL be read through the reserved resolver property `_state`.

#### Scenario: Mangled container
- **WHEN** a fake container stores its resolvers under a short property name such as `u`, and its first own `Map` property is a non-empty map of disposable resolvers without the `IContainer` key
- **THEN** the registration map that is found is the one under `u`, and listing registrations returns every key in it

#### Scenario: Cached singleton read from _state
- **WHEN** a resolver has `_state` holding an instance
- **THEN** reading the resolver's instance returns that object without calling `container.get`

#### Scenario: No private names in hook sources
- **WHEN** every file under `src/hook` except `src/hook/v1.ts` is searched for `_resolvers` and `_resolver`
- **THEN** there are no matches

### Requirement: Aurelia 1 private DI names stay in the v1 module
aurelia-dependency-injection (Aurelia 1) ships its `_resolvers` Map unmangled. Only `src/hook/v1.ts` SHALL read it; every other hook module SHALL reach Aurelia 1 resolvers through the helpers `v1.ts` exports and SHALL NOT name `_resolvers` or `_resolver`, in code or comments.

#### Scenario: Source guard [e2e]
- **WHEN** `e2e/tests/prehook.spec.ts` "sources use no au-started selectors and no private DI names" reads `src/hook`
- **THEN** only `src/hook/v1.ts` matches `_resolvers?`, and the test passes

### Requirement: DI lookup works on the production fixture build
On the production-built fixture, the hook SHALL resolve the app's `IEventAggregator` by name from the app root container, and the router event tap SHALL subscribe to that instance.

#### Scenario: Router tap receives router channel events
- **WHEN** the full hook is injected into the fixture, interaction recording is started, and the fixture's own `IEventAggregator` instance publishes `au:router:navigation-end`
- **THEN** the hook's interaction log contains an entry with `eventName === 'au:router:navigation-end'` within 1 second

#### Scenario: DI section data lists the event aggregator
- **WHEN** the full hook is injected into the fixture and the inspector data for the `<app>` component is requested
- **THEN** its dependency or available-services data includes an entry named `IEventAggregator`, and the registration count of the root container is greater than 0

### Requirement: DI data states why it is unavailable
The inspector DI data SHALL let the UI tell two cases apart: the lookup worked and the component injects nothing, and the lookup found no registration map because the build is not supported. Aurelia 1 components SHALL be read, not marked unavailable. When reading DI throws, the reply SHALL be an error object, not an empty result.

#### Scenario: Component without dependencies
- **WHEN** the registration map is found and the component declares no injections
- **THEN** the DI data has an empty dependency list and is marked as available

#### Scenario: Registration map not found
- **WHEN** no own `Map` with resolver values and the `IContainer` key exists on the container
- **THEN** the DI data is marked unavailable with reason `build`

#### Scenario: Aurelia 1 component
- **WHEN** the selected component is an Aurelia 1 controller
- **THEN** the DI data has `version: 1` and no `unavailableReason`

#### Scenario: Read throws
- **WHEN** reading DI data throws inside the page
- **THEN** the reply is `{ error: <message> }`

### Requirement: Aurelia 1 dependencies
For an Aurelia 1 component the DI data SHALL list the keys of the class's `inject` (an array, or the result of a static `inject()` called inside `try`), each with its providing container (first along `parent` whose `_resolvers` holds the key) and, for a singleton or instance registration, the existing instance's name and preview. A resolver key (`Lazy.of`, `All.of`, `Optional.of`, `Factory.of`, `NewInstance.of`) SHALL be named `<Kind>.of(<key name>)`. The v1 path SHALL NOT call `container.get`.

#### Scenario: Array inject [unit]
- **WHEN** a v1 class has `inject = [EventAggregator]` and the root container holds the EventAggregator instance
- **THEN** one dependency `EventAggregator` is listed with that instance's name and its root container

#### Scenario: Static inject function [unit]
- **WHEN** a v1 class has `static inject() { return [EventAggregator]; }`
- **THEN** `EventAggregator` is listed

#### Scenario: Resolver key [unit]
- **WHEN** a v1 class injects `NewInstance.of(ScopedCounter)`
- **THEN** the dependency is named `NewInstance.of(ScopedCounter)`

#### Scenario: Never creates [unit]
- **WHEN** a v1 class injects a transient registration and the DI data is read
- **THEN** no instance is shown and the container's `get` was not called

### Requirement: Aurelia 1 dependencies from decorators and metadata
For an Aurelia 1 component the DI data SHALL list the keys Aurelia passes to the constructor. The own `inject` of the class and of each base class SHALL be read as in "Aurelia 1 dependencies", which covers `@autoinject` and parameter decorators because they set `inject` at decoration. When no class in the chain has `inject`, the class's own `design:paramtypes` metadata SHALL be listed, read with `Reflect.getOwnMetadata` only when that is a function. The read SHALL NOT call `container.get`.

#### Scenario: Metadata only [unit]
- **WHEN** a v1 class has no `inject` on itself or a base class and `Reflect.getOwnMetadata('design:paramtypes', Type)` returns `[EventAggregator, SessionStore]`
- **THEN** `EventAggregator` and `SessionStore` are listed in that order

#### Scenario: Autoinject with a parameter decorator [unit]
- **WHEN** a v1 class has the own `inject` that `@autoinject` and `@lazy(ApiClient)` on its second parameter leave (`[EventAggregator, Lazy.of(ApiClient)]`) and different `design:paramtypes` metadata
- **THEN** `EventAggregator` and `Lazy.of(ApiClient)` are listed and the metadata is not read

#### Scenario: Inherited autoinject [unit]
- **WHEN** a v1 class without own `inject` extends an `@autoinject` class whose own `inject` is `[EventAggregator]`
- **THEN** `EventAggregator` is listed and the metadata is not read

#### Scenario: No metadata API [unit]
- **WHEN** a v1 class has no `inject` and `Reflect.getOwnMetadata` is not a function
- **THEN** no dependency is listed and the read does not fail

#### Scenario: Autoinject on the fixture [e2e]
- **WHEN** on the v1 fixture `/?profile` the user shows the profile card (`@autoinject` with `@lazy(ApiClient)` on its second parameter, built in tsc's output shape) and selects `profile-card` in the panel
- **THEN** Dependency injection lists `EventAggregator`, answered by the root container with its instance, and `Lazy.of(ApiClient)`, and Show in Services on `EventAggregator` selects its root registration

### Requirement: Aurelia 1 container hierarchy
For an Aurelia 1 component the container hierarchy SHALL follow the DOM: the component's container, then each ancestor element's controller container that differs, then the app's root container, each owner named by its element name.

#### Scenario: Nested [unit]
- **WHEN** a v1 component sits inside an element whose controller has its own container
- **THEN** the hierarchy lists the component's container, that element's container with its name, then the root

### Requirement: Aurelia 1 resolver key registration name
An Aurelia 1 dependency whose key is a resolver key (`Lazy.of`, `All.of`, `Optional.of`, `Factory.of`, `NewInstance.of`) SHALL carry `registrationName`, the inner key name the Services tab lists. The inspector's Show in Services SHALL select `registrationName` when it is set and `name` otherwise, without parsing the label.

#### Scenario: Resolver key [unit]
- **WHEN** a v1 class injects `NewInstance.of(ScopedCounter)` and the user activates its Show in Services
- **THEN** the dependency is named `NewInstance.of(ScopedCounter)` with `registrationName` `ScopedCounter`, and `ScopedCounter` is selected

#### Scenario: Plain key [unit]
- **WHEN** the user activates Show in Services on a dependency `EventAggregator` without `registrationName`
- **THEN** `EventAggregator` is selected

### Requirement: Dependencies are read without creating instances
For an Aurelia 2 component the DI data SHALL show a dependency's instance only when the providing container already holds it (an instance registration, a created singleton, an instance provider, or an alias to one of these), and SHALL NOT call `container.get` or a resolver's `resolve`, so reading never constructs a transient, runs a callback registration or creates an instance for a resolver key.

#### Scenario: Transient read three times [unit]
- **WHEN** a component injects a transient class and its DI data is read three times
- **THEN** the class constructor is never called and the dependency has no instance

#### Scenario: Created singleton [unit]
- **WHEN** a component injects a singleton the app already created
- **THEN** the dependency shows that instance's name and preview

#### Scenario: Singleton not created yet [unit]
- **WHEN** a component's injected singleton has not been created
- **THEN** the dependency has no instance and the singleton is still not created after the read

#### Scenario: Alias and instance provider [unit]
- **WHEN** one key is an alias of a created singleton and another is a `newInstanceForScope` provider holding an instance
- **THEN** both show the instance they point to

#### Scenario: Resolver key [unit]
- **WHEN** a component injects `lazy(IFoo)`
- **THEN** the dependency has no instance and `IFoo` is not created

#### Scenario: No container.get [unit]
- **WHEN** `extractEnhancedDISnapshot` reads any Aurelia 2 component
- **THEN** a spy on `container.get` records no call

#### Scenario: Transient on the real fixture [e2e]
- **WHEN** on the v2 fixture the user selects `di-modes` in the panel's Components tab, opens its Dependency injection section and refreshes it three times
- **THEN** the fixture's `RequestId` construction count is the same as before the selection and the `RequestId` dependency shows no instance

### Requirement: Which container answers each dependency
For each injected dependency the hook SHALL report the answering container (owner and lifetime), every other container on the chain that registers the key, or that none does, reading resolver maps only, on Aurelia 1 and Aurelia 2. The nearest own registration answers, unless it is a singleton not created yet and a farther one holds an instance; then the farther one answers. A resolver key SHALL be described by what the resolver does.

#### Scenario: Own registration hides the root's [unit]
- **WHEN** a key is registered in the component's own container and in the root, and the own registration is created or not a singleton
- **THEN** `answeredBy` is the component's container and `shadowed` holds the root

#### Scenario: Own singleton never created [unit]
- **WHEN** a key is registered in the component's own container as a singleton not created yet, and in the root with a created instance
- **THEN** `answeredBy` is the root and `shadowed` holds the component's container

#### Scenario: Late own registration on the v2 fixture [e2e]
- **WHEN** the user opens Dependency injection for `service-scope` on the v2 fixture
- **THEN** the ScopedCounter row reads "singleton · Root container" and "in 2 containers", and its title says "also registered in service-scope (not used)"

#### Scenario: Root singleton [unit]
- **WHEN** a key is registered only in the root as a singleton
- **THEN** `answeredBy` is the root with lifetime `singleton`

#### Scenario: Not registered class [unit]
- **WHEN** a class key is registered in no container
- **THEN** the dependency carries the not-registered text for a class

#### Scenario: Aurelia 1 resolver key [unit]
- **WHEN** a v1 component injects `NewInstance.of(ScopedCounter)`
- **THEN** `resolverText` reads "a new instance for this component"

#### Scenario: Nothing is created [unit]
- **WHEN** the snapshot is read
- **THEN** no container's `get` is called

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
DI data SHALL name the root container "Root container" on Aurelia 1 and Aurelia 2, also when an Aurelia 1 app root component uses the root container as its own.

#### Scenario: Aurelia 1 app root component [unit]
- **WHEN** an Aurelia 1 component whose container is the root container declares or holds a root registration
- **THEN** its dependency and its held service say they come from "Root container"

### Requirement: Owners of a cached component's containers
On Aurelia 2 the hook SHALL take container owners only from the inspected controller's parent chain and SHALL give the root container an owner only when the top of that chain is the app root. No container SHALL be named after an element it registers locally. Aurelia leaves a cached (deactivated) controller without a parent, so the containers above it show no owner.

#### Scenario: Cached child of an if [unit]
- **WHEN** the DI data is read for a cached component whose controller has no parent, below a container that registers `team-chip` locally
- **THEN** the hierarchy names the component's own container after it, names no owner for the two containers above it, and the root reads "Root container" with no owner id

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
