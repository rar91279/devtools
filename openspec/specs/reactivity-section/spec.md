# reactivity-section Specification

## Purpose

Defines the inspector's Reactivity section: per property of the selected component, where its value comes from, what reacts to it in the component and where it goes (data flow chains), with clickable hops, in both the Aurelia panel and the Elements sidebar.

## Requirements

### Requirement: Data flow list
The Reactivity section SHALL show one row per bindable, per own property read by a binding, watcher or getter of the component (bindings inside its rendered template-controller views included, up to the view cap), and per foreign path, in that order. Each row SHALL show the property name, "bindable", "property" or "getter" (see "Getter rows"), and the binding mode name when the parent binds it. It SHALL load only while expanded or its graph is open, and once for "Mark of unobserved state".

#### Scenario: Counter value [e2e]
- **WHEN** `counter` (Main Counter) is selected and Reactivity is expanded
- **THEN** the first row reads "value", "bindable", "twoWay" and its mode has the title "twoWay: parent ⇄ component"

#### Scenario: Property read only inside a view [unit]
- **GIVEN** a v2 controller whose only reader of `showSlow` is an `if` binding inside the view of another `if`
- **WHEN** its data flow is built
- **THEN** there is a "showSlow" row with "property" and its Goes to lists the inner `if` hop

#### Scenario: View walk stops at the cap [unit]
- **GIVEN** an `if` view holding a `repeat` of 250 views whose last view reads an own field
- **WHEN** the data flow is built
- **THEN** there is no error and the field read only past the 200-view cap has no row

#### Scenario: Local of a view is no row [unit]
- **GIVEN** a `repeat.for="user of users"` view whose bindings read `user.name`, and a `let` named like an own field inside another view
- **WHEN** the data flow is built
- **THEN** "users" has a row and neither `user` nor the `let` name has one

#### Scenario: Aurelia 1 first [e2e]
- **WHEN** the v1 fixture's `app` is selected with its stress section shown (`?stress`) and Reactivity is expanded, then the same on the v2 fixture with `showSlow`
- **THEN** the v1 list has a "stressOn" row (read only by the stress section's inner `if`) whose Goes to is `if · stress`, then `if · stressOn` one step in, and the v2 list has a "showSlow" row whose Goes to is `if · (!many)`, then `if · showSlow` one step in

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

### Requirement: Binding mode words in chains
Binding modes SHALL read `oneTime`, `toView`, `fromView` or `twoWay`, with the titles "oneTime: set once from the parent", "toView: parent → component", "fromView: component → parent" and "twoWay: parent ⇄ component" ("element" instead of "component" for DOM targets).

#### Scenario: DOM target [unit]
- **WHEN** a Goes to line targets `<input> value` with `twoWay`
- **THEN** its title ends with "twoWay: parent ⇄ element"

### Requirement: Data flow states
Loading SHALL dim the previous rows with the busy bar; an error SHALL show a `state-notice` with Retry; a component with no rows and no unobserved state SHALL show "This component has no bound or observed properties."; a stale component SHALL keep its last rows. The header title SHALL be the one in "Reactivity section title".

#### Scenario: Empty [unit]
- **WHEN** `getDataFlow` returns no chains
- **THEN** the section shows "This component has no bound or observed properties."

### Requirement: Data flow refresh
While expanded and not stale, the section SHALL reload after a property change of the selected component, at most once per 150 ms: the first change schedules the reload 150 ms later and changes until then do not move it, so a continuous stream of changes still reloads every 150 ms.

#### Scenario: Debounced [unit]
- **WHEN** three property changes arrive within 100 ms
- **THEN** `getDataFlow` is called once, 150 ms after the first

#### Scenario: Continuous changes [unit]
- **WHEN** a property change arrives every 100 ms for 1 s
- **THEN** `getDataFlow` is called at least 5 times during that second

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

### Requirement: One Data flow load at a time
The section SHALL NOT start a Data flow load while one is running for the selected component; a request during a load SHALL run one more load after it ends, however many requests came in.

#### Scenario: Slow load [unit]
- **WHEN** `getDataFlow` takes 500 ms and three reload requests arrive during it
- **THEN** `getDataFlow` was called twice in total: the running load and one trailing load

### Requirement: Hop mode only when it differs
A hop SHALL leave out its mode label when it equals the expanded row's own mode; its title keeps the mode text.

#### Scenario: Same mode [unit]
- **WHEN** a toView row has a toView hop
- **THEN** the hop shows no mode label

### Requirement: Not observed and dirty-checked chain rows
A Reactivity row whose property is not observed or is dirty-checked SHALL show the same dotted mark and title on its name as the Properties row (component-inspector "Not observed and dirty-checked marks"), decided the same way without creating an observer. Aurelia 1 and Aurelia 2.

#### Scenario: Chain whose observer lost its subscribers [unit]
- **GIVEN** a v2 component with a `note` chain (read by a `@watch('note')` string) whose `$observers.note` has no subscriber
- **WHEN** its data flow is built
- **THEN** the `note` chain has `observe: 'none'`, `$observers` is unchanged, and the rendered row name has the not-observed title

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

### Requirement: Reacts here goes to the getter row
In "Reacts here", "get <name>" SHALL go to the getter's row when the section has one, with the title "Show the <name> row", and SHALL open the getter in Sources otherwise.

#### Scenario: Getter without a row [unit]
- **WHEN** Reacts here lists "get report" and the section has no `report` row
- **THEN** activating it opens `report` in Sources as before

### Requirement: Written by the view title
A property whose only bindings are `fromView` hops of the component's own template, and that Aurelia does not observe, SHALL have no dotted underline and the title "Written by the view (fromView); changing it in code updates nothing." instead of the Not observed advice, in Reactivity and in its Properties or Bindables row once Reactivity has loaded. A property with any other binding keeps the Not observed advice.

#### Scenario: fromView-only property [unit]
- **WHEN** `parity` is bound only by `parity.from-view`
- **THEN** its Reactivity and Properties row title is "Written by the view (fromView); changing it in code updates nothing." and its name has no underline

#### Scenario: Mixed bindings [unit]
- **WHEN** `mixed` is bound by a `fromView` binding and read by `<span>${mixed}</span>`, and is not observed
- **THEN** its title is the Not observed advice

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

### Requirement: Limits of nested steps
A step already shown with its nested steps in the same group SHALL end with "shown above" and have no nested steps, so a cycle ends. Nesting SHALL stop at 8 levels and one nested list SHALL hold at most 20 steps, getters kept first; what is left out SHALL read "and <n> more". A group's own list, which is all the property itself does, SHALL NOT be cut.

#### Scenario: Cycle [unit]
- **WHEN** `get a` reads `b` and `get b` reads `a`
- **THEN** the row renders, and the second `get a` reads "shown above"

#### Scenario: Deep chain [unit]
- **WHEN** ten getters read one another in a chain
- **THEN** eight levels are shown and the last ends with "and 1 more"

#### Scenario: Long branch [unit]
- **WHEN** a getter goes to 30 page parts
- **THEN** 20 are listed, then "and 10 more"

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

### Requirement: Closed rows stay short
A closed row SHALL show only the property name, its kind and its binding mode, without a summary of sources, reactions and targets.

#### Scenario: Closed bindable [unit]
- **WHEN** the row of the two-way bindable `value` is closed
- **THEN** its line reads "value bindable twoWay"

### Requirement: Steps survive a refresh
A Data flow refresh that brings the same steps SHALL keep their elements, so keyboard focus stays on a step's link.

#### Scenario: Focus during refresh [unit]
- **WHEN** "get doubled" has focus and the section reloads with the same chains
- **THEN** the focused control still has the title "Show the doubled row"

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
- **WHEN** a property goes to two `<span> text` parts with different expressions
- **THEN** their titles differ and each names its expression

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
An element of the component's own template SHALL be named by its tag with its id, or else its first class, and then what is set on it: `<div class="user-avatar"> text`, `<span> title`. A name over 24 characters SHALL be shortened with "…". The line's title SHALL say in a sentence what happens there, for example "The text of this element shows the value.", after the whole tag when it was shortened. A child component property SHALL stay "<component>.<property>".

#### Scenario: Text of an element [e2e]
- **WHEN** `user-card`'s `email` row is expanded on each fixture
- **THEN** Goes to shows `<p class="user-email"> text` with a title that holds "The text of this element shows the value."

### Requirement: Reactivity section title
The Reactivity section header SHALL have the title "Where each value comes from and what it updates, as of the last change".

#### Scenario: Title [unit]
- **WHEN** the section is shown
- **THEN** its header button has that title

### Requirement: Unobserved state without rows
When Reactivity has no rows but the component has state Aurelia does not observe, the section SHALL list it, one line per name, at most five and the dotted name the user pressed, then "and <n> more" for the rest, and once below: "Reads inside a method called from the template are not observed." The heading SHALL then follow "Mark of unobserved state". Services, functions, nodes, class instances and fields only the view writes SHALL be left out.

#### Scenario: Field read in a method [unit]
- **WHEN** `delivery-picker` on Aurelia 2 has only `method`, which its template reads through `label()`
- **THEN** the section reads "method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it." and the line about methods, and the heading shows no "0"

#### Scenario: Aurelia 1 [unit]
- **WHEN** the same component runs on Aurelia 1
- **THEN** the fix reads "Bind it directly or make it @observable (or use BindingEngine.propertyObserver)."

#### Scenario: Eight names [unit]
- **WHEN** a component has eight such fields
- **THEN** five lines are shown and then "and 3 more"

#### Scenario: Only code fields [unit]
- **WHEN** a component has only an injected service and a function
- **THEN** the section says "This component has no bound or observed properties."

### Requirement: Not observed line under the rows
When the open Reactivity section has rows and the component has fields Aurelia does not observe, one line below the rows SHALL read "Not observed: <names>", separated by commas. Each name SHALL be a button that shows and focuses its sentence, or its row when that gives the reason. Services, functions, nodes, class instances and fields only the view writes SHALL be left out; without such fields there SHALL be no line. The closed title SHALL get no number. Aurelia 1 and Aurelia 2.

#### Scenario: Normal component [unit]
- **WHEN** `app` has rows and the fields `note`, `stressOn` and `profileCardOn` are not observed
- **THEN** the line reads "Not observed: note, stressOn, profileCardOn" and pressing `note` shows its sentence

#### Scenario: Nothing to say [unit]
- **WHEN** every field is observed
- **THEN** there is no line

#### Scenario: Row with the reason [unit]
- **WHEN** `note` is not observed, has a row, and its name in the line is pressed
- **THEN** that row opens and takes the focus, and no second sentence appears

#### Scenario: In Chrome [e2e]
- **WHEN** `counter` is selected and Reactivity opened, on both fixtures
- **THEN** the line names `note`

### Requirement: Mark of unobserved state
When Reactivity has no rows but the component has state Aurelia does not observe, the header of the collapsed section SHALL read "Reactivity (<n> not observed)", and the expanded one SHALL have no count. A component with observed state SHALL NOT get this mark. While collapsed the data flow SHALL be read for it once per selection, and only when the shown rows say that nothing is observed.

#### Scenario: Mark on the closed header [unit]
- **WHEN** `delivery-picker` is selected and Reactivity is collapsed
- **THEN** the header reads "Reactivity (1 not observed)"

#### Scenario: No mark on a healthy component [unit]
- **WHEN** `counter` with observed and two dotted names is selected
- **THEN** the header has no such mark, and no data flow is read

#### Scenario: Binding the rows do not show [unit]
- **WHEN** the only field of a component is not observed, but a one-time or `fromView` binding uses it
- **THEN** the header has no such mark
