# reactivity-graph Specification

## Purpose
The data flow of a component as a graph: its model, its layout and the view that draws it over the whole Aurelia panel.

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

### Requirement: Boxes and arrows
Each box SHALL show its kind, its name, its current value when known, and its reason when it is not observed, dirty-checked or one time. Kinds SHALL differ in shape and colour, in light, dark and forced colours. An arrow SHALL name a binding mode that differs from the default as the rows do. A value hidden by the Hide values pattern SHALL be hidden in the box, the details and the accessible name.

#### Scenario: Hidden value [unit]
- **WHEN** the component has `password` and the default pattern is on
- **THEN** its box, details and accessible name hold no part of the value

#### Scenario: Hidden key inside an object [unit]
- **WHEN** the preview of `login`, an object or a Map, shows the key `token`
- **THEN** its whole value reads "[hidden]"

#### Scenario: Very long value [unit]
- **WHEN** a property holds a string of 500,000 characters
- **THEN** its box, details and accessible name hold at most its first 300 characters and "…"

#### Scenario: Reason [unit]
- **WHEN** a getter is dirty-checked
- **THEN** its box says so in words

### Requirement: Highlight and details
Hover and focus on a box SHALL highlight everything it comes from and everything it leads to and dim the rest. A details column SHALL show the box with "Comes from", "Goes to" and "Leads to", and "Show row", which closes the view and focuses the row. A choice in the header SHALL switch between the whole component and the chain of one property.

#### Scenario: Highlight [unit]
- **WHEN** a getter box gets focus
- **THEN** its direct and indirect sources and effects are highlighted and other boxes are not

#### Scenario: Show row [e2e]
- **WHEN** the user activates "Show row" for `doubled`
- **THEN** the view closes and the `doubled` row has focus

### Requirement: Zoom, pan and keyboard
The view SHALL offer zoom in, zoom out and Fit, pan by dragging and scrolling, and zoom with Ctrl and the wheel. One box SHALL be the tab stop; arrow keys SHALL move between boxes and bring the focused box into view. Each box SHALL have an accessible name with kind, name, value and reason. Movement SHALL not be animated under `prefers-reduced-motion`.

#### Scenario: Arrow keys [e2e]
- **WHEN** a box has focus and the user presses Right
- **THEN** a box in the next column has focus and is in view

#### Scenario: Every box by keyboard [unit]
- **WHEN** the user moves with the arrow keys from the first box
- **THEN** every box can be reached, and one box at a time is the tab stop
