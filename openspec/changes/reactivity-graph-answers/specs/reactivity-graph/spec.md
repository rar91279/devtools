## ADDED Requirements

### Requirement: Two-way and from-view sources
A two-way binding between a source and a bindable SHALL count in both directions, so the source stands under "Comes from" and under "Goes to". A `fromView` binding SHALL be an arrow from the bindable to its source. This SHALL hold for every hop up the chain.

#### Scenario: Two-way bindable [unit]
- **WHEN** `counter` binds `value.two-way="counter"` and the graph of the child shows `value`
- **THEN** `app · counter` stands under "Comes from" and "Goes to" of `value`, with one arrow that has a head at both ends

#### Scenario: From view [unit]
- **WHEN** `selected.from-view="current"` is seen from inside the child
- **THEN** the arrow runs from `selected` to `app · current`

### Requirement: Getter values in the graph
The box of a getter SHALL show the value that the inspector already holds. The graph SHALL NOT run a getter. Without a current value the box SHALL show none: after a change of the component, also one that comes while the getters are being read, for a getter that is polled, and for one that reads an object, an array or a property nothing observes. A value that goes away SHALL NOT move a box.

#### Scenario: Known value [unit]
- **WHEN** the inspector holds 4 for the getter `doubled`
- **THEN** its box shows 4

#### Scenario: Unknown value [unit]
- **WHEN** the value of a getter is pending
- **THEN** its box has no value and the getter was not called

#### Scenario: Component changed [e2e]
- **WHEN** `doubled` shows a value and `value` changes on the page, on both fixtures
- **THEN** the box of `doubled` shows no value and no box moves

### Requirement: From the graph to the code
The details of a callback, watcher or getter SHALL offer Sources and Editor, in this order, with the calls the Reactivity rows use. A failure SHALL be said in the details. When Editor leads to Settings the graph SHALL close first.

#### Scenario: Callback [e2e]
- **WHEN** the user selects the box of `valueChanged` and activates Sources, on both fixtures
- **THEN** the Sources panel shows the method

### Requirement: Problems first in the graph
In the graph of a whole component the parts with a reason (not observed, dirty-checked, one time) SHALL be placed first, then larger parts. The order SHALL change only when the structure changes. The choice of a property SHALL say which properties have a reason.

#### Scenario: One part with a reason [unit]
- **WHEN** a component has nine parts and one of them holds a property that is not observed
- **THEN** that part is at the top left, and its option names the reason

### Requirement: Visible target of a page part
Two page parts of the same element SHALL show different visible names: the tag MAY be cut, the target word SHALL NOT.

#### Scenario: Text and title [unit]
- **WHEN** `<span class="counter-value">` has a bound `text` and a bound `title`
- **THEN** one box shows `text` and the other `title`
