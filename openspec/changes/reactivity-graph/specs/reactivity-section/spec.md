## MODIFIED Requirements

### Requirement: Data flow list
The Reactivity section SHALL show one row per bindable, per own property read by a binding, watcher or getter of the component (bindings inside its rendered template-controller views included, up to the view cap), and per foreign path, in that order. Each row SHALL show the property name, "bindable", "property" or "getter" (see "Getter rows"), and the binding mode name when the parent binds it. The section SHALL load only while expanded or while the graph of it is open.

#### Scenario: Counter value [e2e]
- **WHEN** `counter` (Main Counter) is selected and Reactivity is expanded
- **THEN** the first row reads "value", "bindable", "twoWay" and its mode has the title "twoWay: parent ⇄ component"

#### Scenario: Property read only inside a view [unit]
- **GIVEN** a v2 controller whose only reader of `showSlow` is an `if` binding inside the view of another `if`
- **WHEN** its data flow is built
- **THEN** there is a "showSlow" row with "property" and its Goes to lists the inner `if` hop

#### Scenario: View walk stops at the cap [unit]
- **GIVEN** an `if` view holding a `repeat` of 250 views whose last view reads an own field
- **WHEN** the data flow is built
- **THEN** there is no error and the field read only past the 200-view cap has no row

#### Scenario: Local of a view is no row [unit]
- **GIVEN** a `repeat.for="user of users"` view whose bindings read `user.name`, and a `let` named like an own field inside another view
- **WHEN** the data flow is built
- **THEN** "users" has a row and neither `user` nor the `let` name has one

#### Scenario: Aurelia 1 first [e2e]
- **WHEN** the v1 fixture's `app` is selected with its stress section shown (`?stress`) and Reactivity is expanded, then the same on the v2 fixture with `showSlow`
- **THEN** the v1 list has a "stressOn" row (read only by the stress section's inner `if`) whose Goes to is `if · stress`, then `if · stressOn` one step in, and the v2 list has a "showSlow" row whose Goes to is `if · (!many)`, then `if · showSlow` one step in
