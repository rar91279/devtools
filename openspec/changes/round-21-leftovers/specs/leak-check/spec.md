## ADDED Requirements

### Requirement: Inspected values are bounded
The hook SHALL keep inspected values for the last 16 components read, with one id per owner and name, and when Check collects it SHALL delete the entries of the components the check saw removed and stop its live watch of them, using the check's own ids so that no removed component is read again before the garbage collection. The hook SHALL keep no other reference to the last component read. A deleted id SHALL expand and copy to nothing, without an error.

#### Scenario: Re-reads do not grow [unit]
- **WHEN** one component is read 1000 times
- **THEN** the number of inspected value entries is the same as after the first read

#### Scenario: Last 16 components [unit]
- **WHEN** 20 different components are read
- **THEN** only the entries of the last 16 are kept, and an expanded value of the last one still expands

#### Scenario: Inspected component removed [e2e]
- **WHEN** a component on a route of the v2 fixture is selected (so the inspector watches it live), a value of it is expanded, the route is left and Check runs
- **THEN** the component is not reported as still in memory

### Requirement: Instance ids are released
Where `FinalizationRegistry` exists, the hook SHALL delete a component's instance id from its registry after the controller is garbage collected.

#### Scenario: Collected controller [unit]
- **WHEN** the finalization callback runs for a controller's id
- **THEN** the instance registry no longer has that id

### Requirement: Track updates ring is weak
Where `WeakRef` exists, the Track updates ring SHALL hold bindings weakly, and recent updates SHALL skip bindings that were collected.

#### Scenario: Collected binding [unit]
- **WHEN** a ring entry's binding is collected
- **THEN** the component's recent updates leave it out and keep the live entries
