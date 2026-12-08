## MODIFIED Requirements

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
