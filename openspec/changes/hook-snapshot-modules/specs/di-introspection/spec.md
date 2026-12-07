## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Aurelia 1 private DI names stay in the v1 module
aurelia-dependency-injection (Aurelia 1) ships its `_resolvers` Map unmangled. Only `src/hook/v1.ts` SHALL read it; every other hook module SHALL reach Aurelia 1 resolvers through the helpers `v1.ts` exports and SHALL NOT name `_resolvers` or `_resolver`, in code or comments.

#### Scenario: Source guard [e2e]
- **WHEN** `e2e/tests/prehook.spec.ts` "sources use no au-started selectors and no private DI names" reads `src/hook`
- **THEN** only `src/hook/v1.ts` matches `_resolvers?`, and the test passes
