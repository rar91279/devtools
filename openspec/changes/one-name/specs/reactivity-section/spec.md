## MODIFIED Requirements

### Requirement: Chain groups
An expanded row SHALL show the groups "Comes from", "Reacts here" and "Goes to" in this order; "Reacts here" and "Goes to" SHALL be left out when they have no entries, and a hop SHALL show no "reacts: none" note. Each group SHALL be a list, and a step that leads to other steps SHALL hold them in a nested list, one indent step further in.

#### Scenario: Three groups [e2e]
- **WHEN** the `value` row of `counter` is expanded
- **THEN** Comes from shows "app.counter", Reacts here shows "valueChanged()", "@watch logValue()" and "get doubled", and Goes to shows "counter-badge.count" with "toView" and "reacts: countChanged()"

#### Scenario: Nothing reacts [unit]
- **WHEN** a row whose property has no change handler, watcher or getter is expanded
- **THEN** there is no "Reacts here" group and no text "reacts: none"

#### Scenario: Nothing goes on [unit]
- **WHEN** a row whose property no binding of the template reads is expanded
- **THEN** there is no "Goes to" group

### Requirement: Comes from group
"Comes from" SHALL list the binding into the component and continue up through parents while the source is a bindable of the parent, or through the repeat or `with` that supplies the name, shown as "<owner>.<property>" with the binding as written and the item note (for a repeat over an array see "One line through a repeat"), at most 8 hops, then "and <n> more". A bindable without a parent binding SHALL read "not bound (default value or a plain attribute)".

#### Scenario: Not bound [unit]
- **WHEN** a bindable has no binding from the parent
- **THEN** Comes from reads "not bound (default value or a plain attribute)"

#### Scenario: Repeat hop [e2e]
- **WHEN** the second user-card's `name` row is expanded on the v2 fixture (default and production builds)
- **THEN** Comes from shows one line "app.users[1].name" (the fixture has two users), and activating it selects app with the `users` row focused

#### Scenario: Map and with chips [e2e]
- **WHEN** a role-chip in the teams repeat and the role-chip in the `with` are inspected
- **THEN** the first shows a `key "…"` note on "app.teams[1].roleCounts", the second "read through with"

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `getDataFlow` is called for the second user-card on the v1 fixture
- **THEN** its `name` chain is `app.user.name` then `app.users` with "item 2 of <n>", and no "?"

### Requirement: Goes to group
"Goes to" SHALL list each binding in the component's template that reads the property, with the target component and property (or element and attribute) and its mode, and for child components "reacts: <names>" or "reacts: none". A `fromView` binding in the component's own template SHALL NOT be listed under Goes to (see "fromView hops come from the child"); one inside a template controller's view SHALL stay under Goes to with its controller.

#### Scenario: DOM target [unit]
- **WHEN** the template has `<span>${value}</span>`
- **THEN** Goes to lists `<span> text` with "toView"

#### Scenario: fromView binding [unit]
- **WHEN** the template has `<counter-badge parity.from-view="parity">`
- **THEN** the `parity` chain has no Goes to hop for it, and Comes from lists "counter-badge.parity" with "fromView"

#### Scenario: fromView inside a view [unit]
- **WHEN** the `fromView` binding sits in an `if` view that reads `parity`
- **THEN** Goes to lists "if · parity" and, one step in, "counter-badge.parity" with "fromView", and Comes from is left out

### Requirement: fromView hops come from the child
A `fromView` binding in the component's own template SHALL be listed first under Comes from as "<child>.<property>" with `fromView`. A non-bindable row with such a hop SHALL show Comes from.

#### Scenario: Child writes [unit]
- **WHEN** the open `parity` row has only the `counter-badge` `fromView` hop
- **THEN** Comes from lists "counter-badge.parity"

### Requirement: Hops select components
A hop that starts with a template controller, or whose expression is no path (`true`, `5`, `users|sort`), SHALL keep " · ". Each "<component>.<property>" hop SHALL be a button that selects that component and expands and focuses that property's row in its Reactivity section, announcing "Showing <property> of <component>". Callback and getter names SHALL be buttons named "Open <name> in Sources", except a getter with its own row (see "Reacts here goes to the getter row").

#### Scenario: Up the chain [e2e]
- **WHEN** the user activates "app.counter" in `counter`'s `value` row
- **THEN** `app` is selected and its `counter` row is expanded and focused

### Requirement: Data flow on Aurelia 1
On Aurelia 1 the section SHALL show the chains with modes, Comes from, Goes to and `<name>Changed()`/`propertyChanged()`, getters only when `@computedFrom` names the property, and under the list "@watch and getter dependencies need Aurelia 2."

#### Scenario: v1 counter [e2e]
- **WHEN** the v1 fixture `counter` is selected and Reactivity is expanded
- **THEN** the `value` row shows "twoWay", Comes from "app.counter" and the note "@watch and getter dependencies need Aurelia 2."

### Requirement: Goes to into views
Goes to SHALL show a template-controller hop as plain text ("repeat · user of users") and the hops inside its views one 12px indent step under it, one more step per nested controller, with the grouping note ("in each of 4 items") after the mode, and "and <n> more" for views past the cap. The collapsed summary SHALL count only the leaf hops in "Goes to: <n>".

#### Scenario: Fixture users [e2e]
- **WHEN** app is selected on the v2 or v1 fixture and its `users` row is opened
- **THEN** Goes to shows `user-card.name` with "in each of 2 items" (the fixture renders 2 users) one step in under the repeat hop

#### Scenario: Budget [e2e]
- **WHEN** every fixture component's data flow is read with `stressItems` on
- **THEN** each read takes less than 50 ms

### Requirement: Getter rows
A getter chain's row SHALL read "getter" where other rows read "property". Its "Comes from" SHALL list one "reads <name>" step per property it reads, paths into other objects included, each a button that expands and focuses that property's row in the same section and announces "Showing <name>". Below each it SHALL list, nested, where that value comes from. A getter that reads nothing SHALL show no "reads" step. Aurelia 1 and Aurelia 2.

#### Scenario: Walk from a property to its getter and back [e2e]
- **WHEN** `counter` is selected on each fixture, Reactivity is expanded, and the user activates "get doubled" under the `value` row, then "reads value" under the `doubled` row
- **THEN** the `doubled` row reads "getter" and is expanded and focused, then the `value` row is expanded and focused

#### Scenario: Down to the source [e2e]
- **WHEN** the `doubled` row is expanded
- **THEN** "reads value" holds a nested list with "app.counter" and `value.two-way="counter"`

#### Scenario: Read of another object [unit]
- **WHEN** a getter reads `counter.count` of an injected service
- **THEN** its Comes from lists "reads counter.count"

### Requirement: Effects through getters
The steps below a getter SHALL follow the chain to its end: the callbacks and watchers that react to it, the page parts, template controllers and child component properties its value goes to, then the getters that read it, last because their own steps would part the others from the getter they belong to. A callback SHALL have no nested steps, and nothing SHALL say what it writes. A template controller step SHALL NOT claim that the controller itself reads the value.

#### Scenario: Chain of getters [unit]
- **GIVEN** `items` read by `get subtotal`, read by `get total`, which goes to `<span> text` and `pay-button.amount`
- **WHEN** the `items` row is expanded
- **THEN** "get total" is nested in "get subtotal", and both hops are nested in "get total"

#### Scenario: Two getters merge [unit]
- **WHEN** `get a` and `get b` both read `items` and `get c` reads both
- **THEN** `get c` has its steps under `get a`, and under `get b` it reads "shown above" and has none

### Requirement: Sources of a getter
Below a "reads <name>" step the nested steps SHALL lead down to the source properties: the property's hops from the parent, or for a getter what it reads in turn.

#### Scenario: Getter over a getter [unit]
- **WHEN** `total` reads `subtotal`, which reads the bindable `items` bound from `app.cart`
- **THEN** the `total` row nests "reads items" in "reads subtotal" and "app.cart" in "reads items"

### Requirement: One line through a repeat
A source read through a repeat over an array SHALL be one line with the path from the owner to the item and the zero-based index, "<owner>.<list>[<index>]<rest>", without an item note. Nested repeats SHALL join into one path. The `repeat.for` text and "item <n> of <count>" SHALL be in the line's title and in the link's accessible name, outermost repeat first. The link SHALL select the owner and focus the row of the list. Nested steps and the closed summary SHALL show the same line.

#### Scenario: Optional path [unit]
- **WHEN** the repeat is `repeat.for="user of state?.users"`
- **THEN** the line reads "app.state?.users[0].email"

#### Scenario: Item property [e2e]
- **WHEN** the first `user-card`'s `email` row is expanded on each fixture
- **THEN** Comes from has one line, "app.users[0].email" with `email.bind="user.email"`, whose title and accessible name hold `repeat.for="user of users", item 1 of 2`

#### Scenario: Nested repeats and a bare item [unit]
- **WHEN** `user.email` is read in `user of group.users` inside `group of groups`, and `user` in `user of users`
- **THEN** the lines read "app.groups[1].users[0].email" and "app.users[0]"

### Requirement: Page parts in plain words
An element of the component's own template SHALL be named by its tag with its id, or else its first class, and then what is set on it: `<div class="user-avatar"> text`, `<span> title`. A name over 24 characters SHALL be shortened with "…". The line's title SHALL say in a sentence what happens there, for example "The text of this element shows the value.", after the whole tag when it was shortened. A child component property SHALL stay "<component>.<property>".

#### Scenario: Text of an element [e2e]
- **WHEN** `user-card`'s `email` row is expanded on each fixture
- **THEN** Goes to shows `<p class="user-email"> text` with a title that holds "The text of this element shows the value."
