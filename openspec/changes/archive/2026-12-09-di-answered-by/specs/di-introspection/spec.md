## ADDED Requirements

### Requirement: Which container answers each dependency
For each injected dependency the hook SHALL report the nearest container with an own registration of the key (its owner and the registration's lifetime), every farther container that also registers it, or that none does, reading resolver maps only, on Aurelia 1 and Aurelia 2. A resolver key SHALL be described by what the resolver does.

#### Scenario: Own registration hides the root's [unit]
- **WHEN** a key is registered in the component's own container and in the root
- **THEN** `answeredBy` is the component's container and `shadowed` holds the root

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
