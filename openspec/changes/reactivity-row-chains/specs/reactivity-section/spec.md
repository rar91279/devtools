## MODIFIED Requirements

### Requirement: Chain groups
An expanded row SHALL show the groups "Comes from", "Reacts here" and "Goes to" in this order; "Reacts here" and "Goes to" SHALL be left out when they have no entries, and a hop SHALL show no "reacts: none" note. Each group SHALL be a list, and a step that leads to other steps SHALL hold them in a nested list, one indent step further in.

#### Scenario: Three groups [e2e]
- **WHEN** the `value` row of `counter` is expanded
- **THEN** Comes from shows "app · counter", Reacts here shows "valueChanged()", "@watch logValue()" and "get doubled", and Goes to shows "counter-badge · count" with "toView" and "reacts: countChanged()"

#### Scenario: Nothing reacts [unit]
- **WHEN** a row whose property has no change handler, watcher or getter is expanded
- **THEN** there is no "Reacts here" group and no text "reacts: none"

#### Scenario: Nothing goes on [unit]
- **WHEN** a row whose property no binding of the template reads is expanded
- **THEN** there is no "Goes to" group

### Requirement: Reacts here group
"Reacts here" SHALL list `<name>Changed()`, `propertyChanged()`, "@watch <method>()" and "get <name>" entries that react to the property. Below each getter it SHALL list, nested, what that getter leads to (see "Effects through getters"). When nothing reacts, the group SHALL be left out.

#### Scenario: Nothing reacts [unit]
- **WHEN** no callback, watcher or getter reads `note`
- **THEN** its row has no Reacts here group

#### Scenario: Getter with its page part [e2e]
- **WHEN** `counter`'s `value` row is expanded on the v2 and the v1 fixture
- **THEN** "get doubled" holds a nested list with "span · title"

### Requirement: Getter rows
A getter chain's row SHALL read "getter" where other rows read "property". Its "Comes from" SHALL list one "reads <name>" step per property it reads, paths into other objects included, each a button that expands and focuses that property's row in the same section and announces "Showing <name>". Below each it SHALL list, nested, where that value comes from. A getter that reads nothing SHALL show no "reads" step. Aurelia 1 and Aurelia 2.

#### Scenario: Walk from a property to its getter and back [e2e]
- **WHEN** `counter` is selected on each fixture, Reactivity is expanded, and the user activates "get doubled" under the `value` row, then "reads value" under the `doubled` row
- **THEN** the `doubled` row reads "getter" and is expanded and focused, then the `value` row is expanded and focused

#### Scenario: Down to the source [e2e]
- **WHEN** the `doubled` row is expanded
- **THEN** "reads value" holds a nested list with "app · counter" and `value.two-way="counter"`

#### Scenario: Read of another object [unit]
- **WHEN** a getter reads `counter.count` of an injected service
- **THEN** its Comes from lists "reads counter.count"

## ADDED Requirements

### Requirement: Effects through getters
The steps below a getter SHALL follow the chain to its end: the callbacks and watchers that react to it, the page parts, template controllers and child component properties its value goes to, then the getters that read it, last because their own steps would part the others from the getter they belong to. A callback SHALL have no nested steps, and nothing SHALL say what it writes. A template controller step SHALL NOT claim that the controller itself reads the value.

#### Scenario: Chain of getters [unit]
- **GIVEN** `items` read by `get subtotal`, read by `get total`, which goes to `span · text` and `pay-button · amount`
- **WHEN** the `items` row is expanded
- **THEN** "get total" is nested in "get subtotal", and both hops are nested in "get total"

#### Scenario: Two getters merge [unit]
- **WHEN** `get a` and `get b` both read `items` and `get c` reads both
- **THEN** `get c` has its steps under `get a`, and under `get b` it reads "shown above" and has none

### Requirement: Sources of a getter
Below a "reads <name>" step the nested steps SHALL lead down to the source properties: the property's hops from the parent, or for a getter what it reads in turn.

#### Scenario: Getter over a getter [unit]
- **WHEN** `total` reads `subtotal`, which reads the bindable `items` bound from `app · cart`
- **THEN** the `total` row nests "reads items" in "reads subtotal" and "app · cart" in "reads items"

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
Inside an expanded row, a property or getter step that is not observed or is dirty-checked SHALL carry the dotted mark and say why in words, with the full advice in its title; the expanded row's own reason SHALL show once under Comes from. A closed row SHALL show no reason text.

#### Scenario: Dirty-checked read [unit]
- **WHEN** a getter reads another getter that Aurelia dirty-checks and its row is expanded
- **THEN** the step for that getter shows a text that starts "Dirty-checked:" and its title holds the advice

#### Scenario: Closed row [unit]
- **WHEN** the same rows are collapsed
- **THEN** no text starts with "Dirty-checked:" or "Not observed:"

### Requirement: Summary counts indirect effects
The collapsed summary SHALL add ", <n> more through getters" after "Goes to: <n>" when getters lead to page parts, child component properties or callbacks that the property does not reach directly, and SHALL leave it out otherwise.

#### Scenario: Through a getter [unit]
- **WHEN** `items` goes to one child and, through `get subtotal`, to two page parts
- **THEN** its summary ends "Goes to: 1, 2 more through getters"

#### Scenario: Nothing more [unit]
- **WHEN** no getter reads the property
- **THEN** the summary ends "Goes to: <n>"

### Requirement: Steps survive a refresh
A Data flow refresh that brings the same steps SHALL keep their elements, so keyboard focus stays on a step's link.

#### Scenario: Focus during refresh [unit]
- **WHEN** "get doubled" has focus and the section reloads with the same chains
- **THEN** the focused control still has the title "Show the doubled row"

### Requirement: Nested steps in a narrow pane
At a pane width of 280 px the nested steps SHALL wrap instead of scrolling sideways, and the nesting SHALL stay in the list structure.

#### Scenario: Elements pane [e2e]
- **WHEN** `counter`'s `value` row is expanded in the Elements pane at 280 px
- **THEN** the section has no horizontal scroll and "span · title" is inside the list item of "get doubled"
