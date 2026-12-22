## MODIFIED Requirements

### Requirement: Goes to group
"Goes to" SHALL list each binding in the component's template that reads the property, with the target component and property (or element and attribute) and its mode, and for child components "reacts: <names>" or "reacts: none". A `fromView` binding SHALL NOT be listed under Goes to; it is listed under Comes from.

#### Scenario: DOM target [unit]
- **WHEN** the template has `<span>${value}</span>`
- **THEN** Goes to lists "span · text" with "toView"

#### Scenario: fromView binding [unit]
- **WHEN** the template has `<counter-badge parity.from-view="parity">`
- **THEN** the `parity` chain has no Goes to hop for it, and Comes from lists "counter-badge · parity" with "fromView"

## ADDED Requirements

### Requirement: Written by the view title
A property whose only bindings are `fromView` SHALL carry the dotted mark with the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice, in Reactivity and in its Properties or Bindables row.

#### Scenario: fromView-only property [unit]
- **WHEN** `parity` is bound only by `parity.from-view`
- **THEN** its row title is "Written by the view (fromView); changing it in code updates nothing."
