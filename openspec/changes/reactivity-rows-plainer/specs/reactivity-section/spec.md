## MODIFIED Requirements

### Requirement: Comes from group
"Comes from" SHALL list the binding into the component and continue up through parents while the source is a bindable of the parent, or through the repeat or `with` that supplies the name, shown as "<owner> · <property>" with the binding as written and the item note (for a repeat over an array see "One line through a repeat"), at most 8 hops, then "and <n> more". A bindable without a parent binding SHALL read "not bound (default value or a plain attribute)".

#### Scenario: Not bound [unit]
- **WHEN** a bindable has no binding from the parent
- **THEN** Comes from reads "not bound (default value or a plain attribute)"

#### Scenario: Repeat hop [e2e]
- **WHEN** the second user-card's `name` row is expanded on the v2 fixture (default and production builds)
- **THEN** Comes from shows one line "app · users[1].name" (the fixture has two users), and activating it selects app with the `users` row focused

#### Scenario: Map and with chips [e2e]
- **WHEN** a role-chip in the teams repeat and the role-chip in the `with` are inspected
- **THEN** the first shows a `key "…"` note on "app · teams[1].roleCounts", the second "read through with"

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `getDataFlow` is called for the second user-card on the v1 fixture
- **THEN** its `name` chain is `app · user.name` then `app · users` with "item 2 of <n>", and no "?"

### Requirement: Reacts here group
"Reacts here" SHALL list `<name>Changed()`, `propertyChanged()`, "@watch <method>()" and "get <name>" entries that react to the property. Below each getter it SHALL list, nested, what that getter leads to (see "Effects through getters"). When nothing reacts, the group SHALL be left out.

#### Scenario: Nothing reacts [unit]
- **WHEN** no callback, watcher or getter reads `note`
- **THEN** its row has no Reacts here group

#### Scenario: Getter with its page part [e2e]
- **WHEN** `counter`'s `value` row is expanded on the v2 and the v1 fixture
- **THEN** "get doubled" holds a nested list with `<span class="counter-value"> title`

### Requirement: Goes to group
"Goes to" SHALL list each binding in the component's template that reads the property, with the target component and property (or element and attribute) and its mode, and for child components "reacts: <names>" or "reacts: none". A `fromView` binding in the component's own template SHALL NOT be listed under Goes to (see "fromView hops come from the child"); one inside a template controller's view SHALL stay under Goes to with its controller.

#### Scenario: DOM target [unit]
- **WHEN** the template has `<span>${value}</span>`
- **THEN** Goes to lists `<span> text` with "toView"

#### Scenario: fromView binding [unit]
- **WHEN** the template has `<counter-badge parity.from-view="parity">`
- **THEN** the `parity` chain has no Goes to hop for it, and Comes from lists "counter-badge · parity" with "fromView"

#### Scenario: fromView inside a view [unit]
- **WHEN** the `fromView` binding sits in an `if` view that reads `parity`
- **THEN** Goes to lists "if · parity" and, one step in, "counter-badge · parity" with "fromView", and Comes from is left out

### Requirement: Binding mode words in chains
Binding modes SHALL read `oneTime`, `toView`, `fromView` or `twoWay`, with the titles "oneTime: set once from the parent", "toView: parent → component", "fromView: component → parent" and "twoWay: parent ⇄ component" ("element" instead of "component" for DOM targets).

#### Scenario: DOM target [unit]
- **WHEN** a Goes to line targets `<input> value` with `twoWay`
- **THEN** its title ends with "twoWay: parent ⇄ element"

### Requirement: Effects through getters
The steps below a getter SHALL follow the chain to its end: the callbacks and watchers that react to it, the page parts, template controllers and child component properties its value goes to, then the getters that read it, last because their own steps would part the others from the getter they belong to. A callback SHALL have no nested steps, and nothing SHALL say what it writes. A template controller step SHALL NOT claim that the controller itself reads the value.

#### Scenario: Chain of getters [unit]
- **GIVEN** `items` read by `get subtotal`, read by `get total`, which goes to `<span> text` and `pay-button · amount`
- **WHEN** the `items` row is expanded
- **THEN** "get total" is nested in "get subtotal", and both hops are nested in "get total"

#### Scenario: Two getters merge [unit]
- **WHEN** `get a` and `get b` both read `items` and `get c` reads both
- **THEN** `get c` has its steps under `get a`, and under `get b` it reads "shown above" and has none

### Requirement: Nested steps in a narrow pane
At a pane width of 280 px the nested steps SHALL wrap instead of scrolling sideways, the nesting SHALL stay in the list structure, and each of the 8 levels SHALL start further right than the level above.

#### Scenario: Elements pane [e2e]
- **WHEN** `counter`'s `value` row is expanded in the Elements pane at 280 px
- **THEN** the section has no horizontal scroll and the span's title is inside the list item of "get doubled"

#### Scenario: Deep level at 280 px [e2e]
- **WHEN** a chain with at least five levels is expanded at 280 px
- **THEN** the fifth level starts to the right of the fourth, without horizontal scroll

### Requirement: Own template parts under Comes from
"Comes from" SHALL also list, after the parent hops, each `twoWay` binding of the component's own template that writes the property itself, on an element or child component and inside rendered template-controller views too. A binding on a member of the property (`user.name` in the `user` row) SHALL NOT be listed. `fromView` hops keep their place (see "fromView hops come from the child"). The collapsed summary SHALL NOT count these parts as a source.

#### Scenario: Own input writes the property [unit]
- **WHEN** the component's template has `<input value.two-way="name">` and the `name` row is expanded
- **THEN** Comes from lists `<input> value`, and Goes to lists it too

#### Scenario: Two fixtures [e2e]
- **WHEN** `flow-chain` (`?flow`) is selected on each fixture and its `name` row is expanded
- **THEN** Comes from lists the one-time parent hop, then `<input class="flow-chain-name"> value` with "twoWay"

### Requirement: Values and expressions on steps
A "reads <name>" step SHALL show the current value when the inspector already holds it, without a page call and under the same Hide values rule as the property rows. Page parts with the same label in one list SHALL name their binding expression in the title.

#### Scenario: Known value [unit]
- **WHEN** `doubled` reads `value` and the property list holds `value` 3
- **THEN** the step "reads value" shows 3 and no additional host call is made

#### Scenario: Two equal parts [unit]
- **WHEN** a property goes to two `<span> text` parts with different expressions
- **THEN** their titles differ and each names its expression

## ADDED Requirements

### Requirement: One line through a repeat
A source read through a repeat over an array SHALL be one line with the path from the owner to the item and the zero-based index, "<owner> · <list>[<index>]<rest>", without an item note. Nested repeats SHALL join into one path. The `repeat.for` text and "item <n> of <count>" SHALL be in the line's title and in the link's accessible name, outermost repeat first. The link SHALL select the owner and focus the row of the list. Nested steps and the closed summary SHALL show the same line.

#### Scenario: Optional path [unit]
- **WHEN** the repeat is `repeat.for="user of state?.users"`
- **THEN** the line reads "app · state?.users[0].email"

#### Scenario: Item property [e2e]
- **WHEN** the first `user-card`'s `email` row is expanded on each fixture
- **THEN** Comes from has one line, "app · users[0].email" with `email.bind="user.email"`, whose title and accessible name hold `repeat.for="user of users", item 1 of 2`

#### Scenario: Nested repeats and a bare item [unit]
- **WHEN** `user.email` is read in `user of group.users` inside `group of groups`, and `user` in `user of users`
- **THEN** the lines read "app · groups[1].users[0].email" and "app · users[0]"

### Requirement: Repeats that give no path stay apart
The binding and the repeat SHALL stay two lines when the joined text is no path: the iterable is not a plain property path (a call, value converter, binding behavior, literal or `$parent`), its value is not an Array (Map, Set, number), or the name read is a contextual value, a destructured name or not the repeat's own local. A `with` SHALL stay a line of its own. Aurelia 1, Aurelia 2 and `virtual-repeat` (index from `$index`).

#### Scenario: No path [unit]
- **WHEN** the iterable is a Map, a Set, a number, a call or `users | sort`, or the binding reads `$index` or a destructured name
- **THEN** the binding and the repeat are two lines as before, the repeat with its item note

### Requirement: Element names leave out what is not the element's own
The classes `au` and `au-target` SHALL NOT name an element, and a line that stands for the same binding in several views SHALL name only an id or class they share.

#### Scenario: Repeated elements with different classes [unit]
- **WHEN** a repeat renders `<li>` elements with different first classes for one binding
- **THEN** the line reads `<li> text` with "in each of 4 items"

### Requirement: Page parts in plain words
An element of the component's own template SHALL be named by its tag with its id, or else its first class, and then what is set on it: `<div class="user-avatar"> text`, `<span> title`. A name over 24 characters SHALL be shortened with "…". The line's title SHALL say in a sentence what happens there, for example "The text of this element shows the value.", after the whole tag when it was shortened. A child component property SHALL stay "<component> · <property>".

#### Scenario: Text of an element [e2e]
- **WHEN** `user-card`'s `email` row is expanded on each fixture
- **THEN** Goes to shows `<p class="user-email"> text` with a title that holds "The text of this element shows the value."
