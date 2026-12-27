## ADDED Requirements

### Requirement: Mark of unobserved state
When Reactivity has no rows but the component has state Aurelia does not observe, the header of the collapsed section SHALL read "Reactivity (<n> not observed)", and the expanded one SHALL have no count. A component with observed state SHALL NOT get this mark. While collapsed the data flow SHALL be read for it once per selection, and only when the shown rows say that nothing is observed.

#### Scenario: Mark on the closed header [unit]
- **WHEN** `delivery-picker` is selected and Reactivity is collapsed
- **THEN** the header reads "Reactivity (1 not observed)"

#### Scenario: No mark on a healthy component [unit]
- **WHEN** `counter` with observed and two dotted names is selected
- **THEN** the header has no such mark, and no data flow is read

#### Scenario: Binding the rows do not show [unit]
- **WHEN** the only field of a component is not observed, but a one-time or `fromView` binding uses it
- **THEN** the header has no such mark

## MODIFIED Requirements

### Requirement: Unobserved state without rows
When Reactivity has no rows but the component has state Aurelia does not observe, the section SHALL list it, one line per name, at most five and the dotted name the user pressed, then "and <n> more" for the rest, and once below: "Reads inside a method called from the template are not tracked." The heading SHALL then follow "Mark of unobserved state". Services, functions, nodes, class instances and fields only the view writes SHALL be left out.

#### Scenario: Field read in a method [unit]
- **WHEN** `delivery-picker` on Aurelia 2 has only `method`, which its template reads through `label()`
- **THEN** the section reads "method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it." and the line about methods, and the heading shows no "0"

#### Scenario: Aurelia 1 [unit]
- **WHEN** the same component runs on Aurelia 1
- **THEN** the fix reads "Bind it directly or make it @observable (or use BindingEngine.propertyObserver)."

#### Scenario: Eight names [unit]
- **WHEN** a component has eight such fields
- **THEN** five lines are shown and then "and 3 more"

#### Scenario: Only code fields [unit]
- **WHEN** a component has only an injected service and a function
- **THEN** the section says "This component has no bound or observed properties."

### Requirement: Data flow list
The Reactivity section SHALL show one row per bindable, per own property read by a binding, watcher or getter of the component (bindings inside its rendered template-controller views included, up to the view cap), and per foreign path, in that order. Each row SHALL show the property name, "bindable", "property" or "getter" (see "Getter rows"), and the binding mode name when the parent binds it. It SHALL load only while expanded or its graph is open, and once for "Mark of unobserved state".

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
