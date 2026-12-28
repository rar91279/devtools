## ADDED Requirements

### Requirement: Not observed line under the rows
When the open Reactivity section has rows and the component has fields Aurelia does not observe, one line below the rows SHALL read "Not observed: <names>", separated by commas. Each name SHALL be a button that shows and focuses the sentence for it. Services, functions, nodes, class instances and fields only the view writes SHALL be left out; without such fields there SHALL be no line. The closed title SHALL get no number. Aurelia 1 and Aurelia 2.

#### Scenario: Normal component [unit]
- **WHEN** `app` has rows and the fields `note`, `stressOn` and `profileCardOn` are not observed
- **THEN** the line reads "Not observed: note, stressOn, profileCardOn" and pressing `note` shows its sentence

#### Scenario: Nothing to say [unit]
- **WHEN** every field is observed
- **THEN** there is no line

#### Scenario: In Chrome [e2e]
- **WHEN** `counter` is selected and Reactivity opened, on both fixtures
- **THEN** the line names `note`

## MODIFIED Requirements

### Requirement: Written by the view title
A property whose only bindings are `fromView` hops of the component's own template, and that Aurelia does not observe, SHALL have no dotted underline and the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice, in Reactivity and in its Properties or Bindables row once that is known. A property with any other binding keeps the Not observed advice.

#### Scenario: fromView-only property [unit]
- **WHEN** `parity` is bound only by `parity.from-view`
- **THEN** its Reactivity and Properties row title is "Written by the view (fromView); changing it in code updates nothing." and its name has no underline

#### Scenario: Mixed bindings [unit]
- **WHEN** `mixed` is bound by a `fromView` binding and read by `<span>${mixed}</span>`, and is not observed
- **THEN** its title is the Not observed advice

### Requirement: Mark of unobserved state
When Reactivity has no rows but the component has state Aurelia does not observe, the header of the collapsed section SHALL read "Reactivity (<n> not observed)", and the expanded one SHALL have no count. A component with observed state SHALL NOT get this mark. While collapsed the data flow SHALL be read for it once per selection, and only when a shown row is marked as not observed.

#### Scenario: Mark on the closed header [unit]
- **WHEN** `delivery-picker` is selected and Reactivity is collapsed
- **THEN** the header reads "Reactivity (1 not observed)"

#### Scenario: No mark on a healthy component [unit]
- **WHEN** `counter` with observed and two dotted names is selected
- **THEN** the header has no such mark and no number

#### Scenario: Binding the rows do not show [unit]
- **WHEN** the only field of a component is not observed, but a one-time or `fromView` binding uses it
- **THEN** the header has no such mark
