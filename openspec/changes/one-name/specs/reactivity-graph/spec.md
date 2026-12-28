## MODIFIED Requirements

### Requirement: Graph boxes match the rows
Boxes SHALL take their names, reasons and tooltip sentences from the rows' code, so a value read through a repeat is one source box with its path. A page part with a two-way binding on the property itself SHALL count both as a source and as a target of that property, as in the rows, and SHALL be drawn as one arrow. Values SHALL come from the caller, which hides them as the rows do.

#### Scenario: Two-way input [unit]
- **WHEN** an input writes `coupon` and the getter `total` reads `coupon`
- **THEN** the chain of `total` holds the input among what it comes from, with one arrow between the input and `coupon`

#### Scenario: Repeat item moves [unit]
- **WHEN** the item that supplies `email` moves from index 0 to 1
- **THEN** the box reads "app.users[1].email" and keeps its id

### Requirement: Two-way and from-view sources
A two-way binding between a source and a bindable SHALL count in both directions, so the source stands under "Comes from" and under "Goes to". A `fromView` binding SHALL be an arrow from the bindable to its source. This SHALL hold for every hop up the chain.

#### Scenario: Two-way bindable [unit]
- **WHEN** `counter` binds `value.two-way="counter"` and the graph of the child shows `value`
- **THEN** `app.counter` stands under "Comes from" and "Goes to" of `value`, with one arrow that has a head at both ends

#### Scenario: From view [unit]
- **WHEN** `selected.from-view="current"` is seen from inside the child
- **THEN** the arrow runs from `selected` to `app.current`
