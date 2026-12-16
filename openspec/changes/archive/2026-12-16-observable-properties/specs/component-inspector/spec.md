## ADDED Requirements

### Requirement: Observable fields are properties
An `@observable` of the view-model SHALL be listed under Properties under its public name, once, as an editable row with its value, after the own fields, on Aurelia 1 and Aurelia 2. An edit SHALL go through the setter, so the `<name>Changed` handler runs.

#### Scenario: Aurelia 1 observable [unit]
- **WHEN** the info of an Aurelia 1 component is read whose prototype has the `@observable` accessor `step` (getter with `dependencies: ['_step']`, setter) and a non-enumerable `_step` holding `1`
- **THEN** Properties has one `step` row with value `1` and no `_step` row

#### Scenario: Aurelia 1 observable after a binding observed it [unit]
- **WHEN** the same accessor's `get.dependencies` has been replaced by an object
- **THEN** Properties still has the `step` row

#### Scenario: Computed getter with a setter stays computed [unit]
- **WHEN** an Aurelia 1 prototype has a `@computedFrom('first')` getter and setter `fullName` and no `_fullName` property
- **THEN** Properties has no `fullName` row

#### Scenario: Aurelia 2 field form listed once [unit]
- **WHEN** an Aurelia 2 view-model has the field-form `@observable step = 1`
- **THEN** Properties has exactly one `step` row with value `1`

#### Scenario: Profile card on both fixtures [e2e]
- **WHEN** on the v1 fixture `/?profile` the user shows the profile card, selects `profile-card` in the panel and edits `step` under Properties to `5`
- **THEN** Properties showed `step` with `1` before the edit, then shows `5`, and the `stepChanges` row went up by one; the same passes on the v2 fixture

### Requirement: Observable detection runs no app code
The hook SHALL tell an `@observable` from property descriptors alone, running no getter but the row's own. Aurelia 1: a prototype accessor with getter, setter, truthy `get.dependencies` and a non-enumerable `_<name>` data property on the same prototype. Aurelia 2: a prototype accessor with a setter and `get.getObserver`, not a definition bindable.

#### Scenario: Detection reads no other getter [unit]
- **WHEN** the info of an Aurelia 1 component is read whose prototype has the `@observable` accessor `step` and a getter `expensive` without a setter
- **THEN** the `expensive` getter did not run

## MODIFIED Requirements

### Requirement: Computed never lists a bindable
The Computed section SHALL list the view-model's class accessors only. A bindable of the component (Aurelia 2 definition bindables, Aurelia 1 behavior properties or accessors defined by Aurelia 1's bindable descriptor) SHALL NOT appear as a Computed row, on the first read or on any later read of the section. An `@observable` (requirement "Observable fields are properties") SHALL NOT appear as a Computed row either; it is listed under Properties.

#### Scenario: Aurelia 1 user-card after a wait [e2e]
- **WHEN** a `user-card` is selected on the Aurelia 1 fixture, 3 s pass and the Computed section is opened
- **THEN** its rows are `initials`, `isAdmin`, `displayName` and `contact`, and none is `name`, `email` or `role`

#### Scenario: Bindable accessor on the prototype [unit]
- **WHEN** the Computed rows are read for an Aurelia 1 view-model whose prototype has the bindable accessor `email` (with `get.getObserver`) and the getter `initials`
- **THEN** the rows hold `initials` and not `email`

#### Scenario: Aurelia 2 class-level observable [unit]
- **WHEN** the Computed rows are read for an Aurelia 2 view-model whose class has `@observable('status')` (a prototype accessor with `get.getObserver`, no own key) and `status` is not a bindable
- **THEN** the rows do not hold `status`, and the component's Properties hold `status` with its value

#### Scenario: Aurelia 1 observable [unit]
- **WHEN** the Computed rows are read for an Aurelia 1 view-model whose prototype has the `@observable` accessor `step` and the getter `initials`
- **THEN** the rows hold `initials` and not `step`

### Requirement: Computed reads only getters Aurelia runs
When the Computed section loads, the hook SHALL run a getter only when Aurelia already runs it: an Aurelia 1 getter with `@computedFrom` dependencies or an accessor the framework already observes (Aurelia 2 `$observers`, Aurelia 1 `__observers__`). An `@observable` is not a Computed row, so this section never reads it.

#### Scenario: Observed accessor [unit]
- **WHEN** the framework observers of the view-model hold `displayName`
- **THEN** reading the Computed rows runs the `displayName` getter once
