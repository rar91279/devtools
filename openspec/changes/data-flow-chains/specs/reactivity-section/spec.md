## ADDED Requirements

### Requirement: Data flow list
The Reactivity section SHALL show one row per bindable, per own property read by a binding, watcher or getter of the component, and per foreign path, in that order. Each row SHALL show the property name, "bindable" or "property", and the binding mode name when the parent binds it. The section SHALL load only while expanded.

#### Scenario: Counter value [e2e]
- **WHEN** `counter` (Main Counter) is selected and Reactivity is expanded
- **THEN** the first row reads "value", "bindable", "twoWay" and its mode has the title "twoWay: parent ⇄ component"

### Requirement: Chain groups
An expanded row SHALL show the groups "Comes from", "Reacts here" and "Goes to" in this order.

#### Scenario: Three groups [e2e]
- **WHEN** the `value` row of `counter` is expanded
- **THEN** Comes from shows "app · counter", Reacts here shows "valueChanged()", "@watch logValue()" and "get doubled", and Goes to shows "counter-badge · count" with "toView" and "reacts: countChanged()"

### Requirement: Comes from group
"Comes from" SHALL list the binding into the component and continue up through parents while the source is a bindable of the parent, at most 8 hops, then "and <n> more". A bindable without a parent binding SHALL read "not bound (default value or a plain attribute)".

#### Scenario: Not bound [unit]
- **WHEN** a bindable has no binding from the parent
- **THEN** Comes from reads "not bound (default value or a plain attribute)"

### Requirement: Reacts here group
"Reacts here" SHALL list `<name>Changed()`, `propertyChanged()`, "@watch <method>()" and "get <name>" entries that react to the property, or "none".

#### Scenario: Nothing reacts [unit]
- **WHEN** no callback, watcher or getter reads `note`
- **THEN** its Reacts here reads "none"

### Requirement: Goes to group
"Goes to" SHALL list each binding in the component's template that reads the property, with the target component and property (or element and attribute) and its mode, and for child components "reacts: <names>" or "reacts: none".

#### Scenario: DOM target [unit]
- **WHEN** the template has `<span>${value}</span>`
- **THEN** Goes to lists "span · text" with "toView"

### Requirement: Hops select components
Each "<component> · <property>" hop SHALL be a button that selects that component and expands and focuses that property's row in its Reactivity section, announcing "Showing <property> of <component>". Callback and getter names SHALL be buttons named "Open <name> in Sources".

#### Scenario: Up the chain [e2e]
- **WHEN** the user activates "app · counter" in `counter`'s `value` row
- **THEN** `app` is selected and its `counter` row is expanded and focused

### Requirement: Binding mode words in chains
Binding modes SHALL read `oneTime`, `toView`, `fromView` or `twoWay`, with the titles "oneTime: set once from the parent", "toView: parent → component", "fromView: component → parent" and "twoWay: parent ⇄ component" ("element" instead of "component" for DOM targets).

#### Scenario: DOM target [unit]
- **WHEN** a Goes to line targets `input · value` with `twoWay`
- **THEN** its mode title is "twoWay: parent ⇄ element"

### Requirement: Data flow states
Loading SHALL dim the previous rows with the busy bar; an error SHALL show a `state-notice` with Retry; a component with no rows SHALL show "This component has no bound or observed properties."; a stale component SHALL keep its last rows. The header title SHALL be "As of the last change".

#### Scenario: Empty [unit]
- **WHEN** `getDataFlow` returns no chains
- **THEN** the section shows "This component has no bound or observed properties."

### Requirement: Data flow refresh
While expanded and not stale, the section SHALL reload after a property change of the selected component, at most once per 150 ms burst.

#### Scenario: Debounced [unit]
- **WHEN** three property changes arrive within 100 ms
- **THEN** `getDataFlow` is called once, 150 ms after the last

### Requirement: Data flow on Aurelia 1
On Aurelia 1 the section SHALL show the chains with modes, Comes from, Goes to and `<name>Changed()`/`propertyChanged()`, getters only when `@computedFrom` names the property, and under the list "@watch and getter dependencies need Aurelia 2."

#### Scenario: v1 counter [e2e]
- **WHEN** the v1 fixture `counter` is selected and Reactivity is expanded
- **THEN** the `value` row shows "twoWay", Comes from "app · counter" and the note "@watch and getter dependencies need Aurelia 2."

## REMOVED Requirements

### Requirement: Reactivity section placement and title
**Reason**: Replaced by "Data flow list" and "Data flow states" (same place in Internals, new data and title).
**Migration**: None.

### Requirement: Three-level reactivity tree
**Reason**: Replaced by "Data flow list" and "Chain groups".
**Migration**: None.

### Requirement: Reactivity row badges
**Reason**: Count badges are gone (§18.3 item 4).
**Migration**: None.

### Requirement: Reactivity section states
**Reason**: Replaced by "Data flow states" and "Data flow on Aurelia 1".
**Migration**: None.

### Requirement: Single click selects, open navigates
**Reason**: Replaced by "Hops select components" (visible buttons, no double-click meaning).
**Migration**: None.

### Requirement: Jump to a binding missing from the Template snapshot
**Reason**: Chains do not jump into the Template section.
**Migration**: None.

### Requirement: Reactivity refreshes on property changes
**Reason**: Replaced by "Data flow refresh".
**Migration**: None.

### Requirement: Reactivity section fits the narrow sidebar
**Reason**: Badges are gone; narrow layout in the design (D8).
**Migration**: None.

### Requirement: List and graph views
**Reason**: The Graph view is removed (user decision default, roadmap round 12 ASK USER).
**Migration**: A stored `au-devtools.reactivity.view` value is ignored.

### Requirement: Graph layout
**Reason**: The Graph view is removed.
**Migration**: None.

### Requirement: Graph highlight and open
**Reason**: The Graph view is removed.
**Migration**: None.

### Requirement: Graph keyboard
**Reason**: The Graph view is removed.
**Migration**: None.

### Requirement: Graph size cap
**Reason**: The Graph view is removed.
**Migration**: None.
