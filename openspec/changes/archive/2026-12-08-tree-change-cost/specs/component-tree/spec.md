## ADDED Requirements

### Requirement: One walk per tree change
While streaming, a debounced mutation burst SHALL walk the app's controllers once: the tree observer SHALL collect ids, shadow roots and promise branches without building tree nodes, and the Timeline and Track updates patches SHALL look only at the controllers the burst added. A full walk SHALL stay on activation, on `au-started` and when a layer, Track updates or the profiler is turned on. The ids SHALL equal those of the full tree snapshot.

#### Scenario: One walk [unit]
- **GIVEN** a 200-controller tree with the Events layer and Track updates on
- **WHEN** one mutation burst adds a controller
- **THEN** the controllers are walked once and the patches visit only the added controller's bindings

#### Scenario: Same ids as the snapshot [unit]
- **WHEN** the ids-only walk and the full tree collection run on the same nested, shadow-root, promise-branch or late-composed tree
- **THEN** both give the same ids and branches
