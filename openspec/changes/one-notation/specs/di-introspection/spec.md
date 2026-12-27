## MODIFIED Requirements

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
