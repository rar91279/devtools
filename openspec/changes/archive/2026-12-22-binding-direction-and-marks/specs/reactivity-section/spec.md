## MODIFIED Requirements

### Requirement: Goes to group
"Goes to" SHALL list each binding in the component's template that reads the property, with the target component and property (or element and attribute) and its mode, and for child components "reacts: <names>" or "reacts: none". A `fromView` binding in the component's own template SHALL NOT be listed under Goes to (see "fromView hops come from the child"); one inside a template controller's view SHALL stay under Goes to with its controller.

#### Scenario: DOM target [unit]
- **WHEN** the template has `<span>${value}</span>`
- **THEN** Goes to lists "span · text" with "toView"

#### Scenario: fromView binding [unit]
- **WHEN** the template has `<counter-badge parity.from-view="parity">`
- **THEN** the `parity` chain has no Goes to hop for it, and Comes from lists "counter-badge · parity" with "fromView"

#### Scenario: fromView inside a view [unit]
- **WHEN** the `fromView` binding sits in an `if` view that reads `parity`
- **THEN** Goes to lists "if · parity" and, one step in, "counter-badge · parity" with "fromView", and Comes from is left out

## ADDED Requirements

### Requirement: fromView hops come from the child
A `fromView` binding in the component's own template SHALL be listed first under Comes from as "<child> · <property>" with `fromView`. A non-bindable row with such a hop SHALL show Comes from and its summary SHALL start "Comes from <child> · <property>".

#### Scenario: Summary [unit]
- **WHEN** the collapsed `parity` row has only the `counter-badge` `fromView` hop
- **THEN** its summary reads "Comes from counter-badge · parity; Reacts here: none; Goes to: none"

### Requirement: Written by the view title
A property whose only bindings are `fromView` hops of the component's own template, and that Aurelia does not observe, SHALL carry the dotted mark with the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice, in Reactivity and, once Reactivity has loaded, in its Properties or Bindables row. A property with any other binding keeps the Not observed advice.

#### Scenario: fromView-only property [unit]
- **WHEN** `parity` is bound only by `parity.from-view`
- **THEN** its Reactivity and Properties row title is "Written by the view (fromView); changing it in code updates nothing."

#### Scenario: Mixed bindings [unit]
- **WHEN** `mixed` is bound by a `fromView` binding and read by `<span>${mixed}</span>`, and is not observed
- **THEN** its title is the Not observed advice
