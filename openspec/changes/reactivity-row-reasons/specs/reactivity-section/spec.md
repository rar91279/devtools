## MODIFIED Requirements

### Requirement: Reasons on the way
Inside an expanded row, a property or getter step that is not observed or is dirty-checked SHALL carry the dotted mark and say why in words, with the full advice in its title; the expanded row's own reason SHALL show once, above the groups and outside "Comes from". A closed row SHALL show no reason text.

#### Scenario: Dirty-checked read [unit]
- **WHEN** a getter reads another getter that Aurelia dirty-checks and its row is expanded
- **THEN** the step for that getter shows a text that starts "Dirty-checked:" and its title holds the advice

#### Scenario: Closed row [unit]
- **WHEN** the same rows are collapsed
- **THEN** no text starts with "Dirty-checked:" or "Not observed:"

#### Scenario: Own reason above the groups [unit]
- **WHEN** the row of a property that is not observed is expanded
- **THEN** its reason stands before the "Comes from" label and not inside that group

### Requirement: Nested steps in a narrow pane
At a pane width of 280 px the nested steps SHALL wrap instead of scrolling sideways, the nesting SHALL stay in the list structure, and each of the 8 levels SHALL start further right than the level above.

#### Scenario: Elements pane [e2e]
- **WHEN** `counter`'s `value` row is expanded in the Elements pane at 280 px
- **THEN** the section has no horizontal scroll and "span · title" is inside the list item of "get doubled"

#### Scenario: Deep level at 280 px [e2e]
- **WHEN** a chain with at least five levels is expanded at 280 px
- **THEN** the fifth level starts to the right of the fourth, without horizontal scroll

## ADDED Requirements

### Requirement: Own template parts under Comes from
"Comes from" SHALL also list, after the parent hops, each `twoWay` binding of the component's own template that writes the property itself, on an element or child component and inside rendered template-controller views too. A binding on a member of the property (`user.name` in the `user` row) SHALL NOT be listed. `fromView` hops keep their place (see "fromView hops come from the child"). The collapsed summary SHALL NOT count these parts as a source.

#### Scenario: Own input writes the property [unit]
- **WHEN** the component's template has `<input value.two-way="name">` and the `name` row is expanded
- **THEN** Comes from lists "input · value", and Goes to lists it too

#### Scenario: Two fixtures [e2e]
- **WHEN** `flow-chain` (`?flow`) is selected on each fixture and its `name` row is expanded
- **THEN** Comes from lists the one-time parent hop, then "input · value" with "twoWay"

### Requirement: One time bindings say so
A `oneTime` binding in an expanded row SHALL carry the line "One time: later changes in the parent do not arrive.", also on a nested step. For the row's own binding the line SHALL stand once, above the groups, and not again on that hop.

#### Scenario: One time [unit]
- **WHEN** a bindable is bound with `one-time` and its row is expanded
- **THEN** it shows "One time: later changes in the parent do not arrive."

### Requirement: Values and expressions on steps
A "reads <name>" step SHALL show the current value when the inspector already holds it, without a page call and under the same Hide values rule as the property rows. Page parts with the same label in one list SHALL name their binding expression in the title.

#### Scenario: Known value [unit]
- **WHEN** `doubled` reads `value` and the property list holds `value` 3
- **THEN** the step "reads value" shows 3 and no additional host call is made

#### Scenario: Two equal parts [unit]
- **WHEN** a property goes to two `span · text` parts with different expressions
- **THEN** their titles differ and each names its expression
