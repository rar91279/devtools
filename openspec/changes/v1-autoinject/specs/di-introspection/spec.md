## ADDED Requirements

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
