## ADDED Requirements

### Requirement: Computed never lists a bindable
The Computed section SHALL list the view-model's class getters only. A bindable of the component (Aurelia 2 definition bindables, Aurelia 1 behavior properties or accessors defined by Aurelia 1's bindable descriptor) SHALL NOT appear as a Computed row, on the first read or on any later read of the section.

#### Scenario: Aurelia 1 user-card after a wait [e2e]
- **WHEN** a `user-card` is selected on the Aurelia 1 fixture, 3 s pass and the Computed section is opened
- **THEN** its rows are `initials`, `isAdmin`, `displayName` and `contact`, and none is `name`, `email` or `role`

#### Scenario: Bindable accessor on the prototype [unit]
- **WHEN** the Computed rows are read for a view-model whose prototype has the bindable accessor `email` (with `get.getObserver`) and the getter `initials`
- **THEN** the rows hold `initials` and not `email`
