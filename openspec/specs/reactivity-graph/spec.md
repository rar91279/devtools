# reactivity-graph Specification

## Purpose
The data flow of a component as a graph: the model and layout behind the graph view of the Reactivity section.

## Requirements
### Requirement: Graph model
The graph SHALL be built from the same `DataFlowSnapshot` as the Reactivity rows, with one box per source, bindable, property, getter, callback, watcher, page part and child component property, and one arrow per read, binding or call in the snapshot. A template controller SHALL NOT get an arrow to what it contains. Left-out hops SHALL be one box "and <n> more".

#### Scenario: Shared property [unit]
- **WHEN** two getters read `items`
- **THEN** `items` is one box with an arrow to each getter

#### Scenario: If with steps inside [unit]
- **WHEN** an `if` depends on `open` and contains a part that reads `name`
- **THEN** there is no arrow between the `if` and the part

#### Scenario: Left-out hops [unit]
- **WHEN** a chain says that 4 more hops exist
- **THEN** a box reads "and 4 more" and is not a link

### Requirement: Graph boxes match the rows
Boxes SHALL take their names, reasons and tooltip sentences from the rows' code, so a value read through a repeat is one source box with its path. A page part with a two-way binding on the property itself SHALL count both as a source and as a target of that property, as in the rows, and SHALL be drawn as one arrow. Values SHALL come from the caller, which hides them as the rows do.

#### Scenario: Two-way input [unit]
- **WHEN** an input writes `coupon` and the getter `total` reads `coupon`
- **THEN** the chain of `total` holds the input among what it comes from, with one arrow between the input and `coupon`

#### Scenario: Repeat item moves [unit]
- **WHEN** the item that supplies `email` moves from index 0 to 1
- **THEN** the box reads "app · users[1].email" and keeps its id

### Requirement: Graph layout
The layout SHALL place boxes in columns from source to effect. No two boxes SHALL overlap and no arrow SHALL run through a box. An arrow that closes a cycle SHALL run around the boxes, below them and back. The same model SHALL give the same layout.

#### Scenario: Fixture snapshots [unit]
- **WHEN** the snapshots of `app`, `counter` and `user-card` are laid out
- **THEN** no boxes overlap and no route crosses a foreign box

#### Scenario: Generated models [unit]
- **WHEN** models with 50, 150 and 300 boxes, among them cycles and unconnected boxes, are laid out
- **THEN** the same holds and every edge has a route
