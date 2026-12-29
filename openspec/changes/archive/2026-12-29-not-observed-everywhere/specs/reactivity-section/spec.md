## ADDED Requirements

### Requirement: Not observed line under the rows
When the open Reactivity section has rows and the component has fields Aurelia does not observe, one line below the rows SHALL read "Not observed: <names>", separated by commas. Each name SHALL be a button that shows and focuses its sentence, or its row when that gives the reason. Services, functions, nodes, class instances and fields only the view writes SHALL be left out; without such fields there SHALL be no line. The closed title SHALL get no number. Aurelia 1 and Aurelia 2.

#### Scenario: Normal component [unit]
- **WHEN** `app` has rows and the fields `note`, `stressOn` and `profileCardOn` are not observed
- **THEN** the line reads "Not observed: note, stressOn, profileCardOn" and pressing `note` shows its sentence

#### Scenario: Nothing to say [unit]
- **WHEN** every field is observed
- **THEN** there is no line

#### Scenario: Row with the reason [unit]
- **WHEN** `note` is not observed, has a row, and its name in the line is pressed
- **THEN** that row opens and takes the focus, and no second sentence appears

#### Scenario: In Chrome [e2e]
- **WHEN** `counter` is selected and Reactivity opened, on both fixtures
- **THEN** the line names `note`

## MODIFIED Requirements

### Requirement: Written by the view title
A property whose only bindings are `fromView` hops of the component's own template, and that Aurelia does not observe, SHALL have no dotted underline and the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice, in Reactivity and in its Properties or Bindables row once Reactivity has loaded. A property with any other binding keeps the Not observed advice.

#### Scenario: fromView-only property [unit]
- **WHEN** `parity` is bound only by `parity.from-view`
- **THEN** its Reactivity and Properties row title is "Written by the view (fromView); changing it in code updates nothing." and its name has no underline

#### Scenario: Mixed bindings [unit]
- **WHEN** `mixed` is bound by a `fromView` binding and read by `<span>${mixed}</span>`, and is not observed
- **THEN** its title is the Not observed advice
