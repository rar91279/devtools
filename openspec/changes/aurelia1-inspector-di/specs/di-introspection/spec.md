## MODIFIED Requirements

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

## ADDED Requirements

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

### Requirement: Aurelia 1 container hierarchy
For an Aurelia 1 component the container hierarchy SHALL follow the DOM: the component's container, then each ancestor element's controller container that differs, then the app's root container, each owner named by its element name.

#### Scenario: Nested [unit]
- **WHEN** a v1 component sits inside an element whose controller has its own container
- **THEN** the hierarchy lists the component's container, that element's container with its name, then the root
