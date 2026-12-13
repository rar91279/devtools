## MODIFIED Requirements

### Requirement: Computed setter rows show and edit their value
A Computed row whose accessor has a getter and a setter SHALL show its current value, read when the section loads, when Aurelia already runs that getter, and SHALL be editable in place for string, number, boolean, null and undefined values, on Aurelia 1 and 2. Object and array values SHALL NOT be editable. Getter-only rows SHALL show their name only and their getter SHALL NOT run. The row SHALL keep its source, watch and log actions.

#### Scenario: Setter row is a typed, editable row [unit]
- **WHEN** `extractComputedProperties` reads a view-model whose framework observers hold `displayName`, with `get displayName()` / `set displayName(v)` and `get initials()` without a setter
- **THEN** `displayName` has a row with type `string` and `canEdit` true, and `initials` has no row

#### Scenario: Unobserved getters do not run [unit]
- **WHEN** the Computed rows are read for a view-model with a counting getter-only `get report()` and a counting unobserved `get draft()` / `set draft(v)`
- **THEN** neither getter ran, `report` has no row and `draft` is a not-yet-read row

#### Scenario: Aurelia 1 computedFrom getter [unit]
- **WHEN** an Aurelia 1 view-model has `get fullName()` with `dependencies` and a setter
- **THEN** `fullName` has a row with its value

### Requirement: Computed never lists a bindable
The Computed section SHALL list the view-model's class accessors only. A bindable of the component (Aurelia 2 definition bindables, Aurelia 1 behavior properties or accessors defined by Aurelia 1's bindable descriptor) SHALL NOT appear as a Computed row, on the first read or on any later read of the section. On Aurelia 2 an accessor with `get.getObserver` that is not a definition bindable (a class-level `@observable`) SHALL appear as a Computed row.

#### Scenario: Aurelia 1 user-card after a wait [e2e]
- **WHEN** a `user-card` is selected on the Aurelia 1 fixture, 3 s pass and the Computed section is opened
- **THEN** its rows are `initials`, `isAdmin`, `displayName` and `contact`, and none is `name`, `email` or `role`

#### Scenario: Bindable accessor on the prototype [unit]
- **WHEN** the Computed rows are read for an Aurelia 1 view-model whose prototype has the bindable accessor `email` (with `get.getObserver`) and the getter `initials`
- **THEN** the rows hold `initials` and not `email`

#### Scenario: Aurelia 2 class-level observable [unit]
- **WHEN** the Computed rows are read for an Aurelia 2 view-model whose class has `@observable('status')` (a prototype accessor with `get.getObserver`, no own key) and `status` is not a bindable
- **THEN** the rows hold `status` with its value

## ADDED Requirements

### Requirement: Computed reads only getters Aurelia runs
When the Computed section loads, the hook SHALL run a getter only when Aurelia already runs it: an Aurelia 1 getter with `@computedFrom` dependencies, an accessor the framework already observes (Aurelia 2 `$observers`, Aurelia 1 `__observers__`), or an Aurelia 2 `@observable` accessor.

#### Scenario: Observed accessor [unit]
- **WHEN** the framework observers of the view-model hold `displayName`
- **THEN** reading the Computed rows runs the `displayName` getter once

### Requirement: Not-yet-read Computed rows
Any other getter-and-setter Computed row SHALL show `(…)` in its value column as a button named "Read <name>" with the title "Read <name> (runs its getter)", and SHALL run the getter only when that button is activated. The row SHALL then show and edit the value like an eagerly read row.

#### Scenario: Read on click [unit]
- **WHEN** the user activates "Read draft" on the not-yet-read `draft` row
- **THEN** the debug host is asked `readComputed(id, 'draft')` once, and the row shows the returned value and is editable

### Requirement: Debug values are freed when DevTools closes
When DevTools closes, the hook SHALL drop every debug-value root, so no view-model is held for DevTools, and SHALL run each step of its close handling even when an earlier step throws.

#### Scenario: Close frees roots [unit]
- **WHEN** two components were inspected and DevTools closes
- **THEN** looking up any of their debug ids finds nothing

#### Scenario: One step throws [unit]
- **WHEN** a close step (ending a property watch) throws
- **THEN** the debug-value roots are still dropped and the later steps still run

### Requirement: Stale instance ids skip the page scan
A lookup by an `aui-N` instance id that the registry no longer resolves SHALL answer "not found" without scanning the DOM.

#### Scenario: Stale id [unit]
- **WHEN** a section loader is asked for `aui-999`, which the registry does not hold
- **THEN** it returns no component and `querySelectorAll` is not called
