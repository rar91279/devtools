# reactivity-inspection Specification

## Purpose

Defines the page-side hook contract that reports, for one Aurelia 2 or Aurelia 1 component, the data flow of each bound or observed property (upstream hops, listeners, downstream hops) in a form that survives minified production builds.

## Requirements

### Requirement: Observer keys resolve without mangled names
The hook SHALL resolve an observer's object and key using only the observer's `o`/`k` fields and a reverse lookup of the observer in the object's `$observers`, and SHALL identify getters by the presence of `$get` and `obs` on the observer. It SHALL NOT match `constructor.name` of runtime classes or read mangled private fields, and of subscribers it SHALL read only the public count (`subs.count`, v1 `hasSubscribers()`). Observers whose key cannot be resolved SHALL be omitted.

#### Scenario: Mangled-shaped fakes [unit]
- **WHEN** the unit test passes a component whose bindings are `{ ast, target, mode }`, whose setter observers are `{ o, k, subs }`, and whose computed observer is `{ o, $get, obs }` reachable only through `vm.$observers` (no `k`)
- **THEN** the `value` chain lists "get doubled" under `reacts`

#### Scenario: Production build of the fixture [e2e]
- **WHEN** the Playwright suite calls `getDataFlow` for Main Counter on the development (`:4192`) and production (`:4174`) builds
- **THEN** both return the same `value` chain: from `app.counter` (twoWay), reacts "valueChanged()", "@watch logValue()", "get doubled", goes to `counter-badge.count` (toView)

### Requirement: Foreign objects are labelled by binding path
A chain for a key on an object other than the component's view-model SHALL be labelled with the member-access path from the reading binding's AST that ends in that key (for example `counter.count`). When no AST path is found the label SHALL be `<class name>.<key>`, or the key alone for a plain object. Foreign chains come after the component's own properties and have no "Comes from".

#### Scenario: Service property on the fixture [e2e]
- **WHEN** `getDataFlow` is called for the fixture `service-scope` on the production build
- **THEN** a chain labelled `counter.count` exists

### Requirement: Data flow snapshot
The hook SHALL expose `getDataFlow(componentId)` returning `{ chains: DataFlowChain[] }` (JSON-safe), `{ error }` for an unknown id or a throw, and `{ chains: [] }` for a component with nothing bound or observed. It replaces `getReactivity`.

#### Scenario: Unknown id [unit]
- **WHEN** `getDataFlow('aui-999')` is called
- **THEN** it returns an object with an `error` string and does not throw

### Requirement: Upstream and downstream hops
For a property bound from the parent, `from` SHALL start with the parent binding (component id and name, source property, source expression, mode) and continue while the source is an `AccessScope` of a bindable of that parent or passes through a repeat or `with` ("Template-controller hops"), at most 8 hops (`more` counts the rest). `to` SHALL list the component's own bindings that read the property: a child component (id, name, target property, mode, listeners) or an element (null id).

#### Scenario: Three levels [unit]
- **GIVEN** fakes `root.total` → `app.counter` (bindable) → `counter.value`
- **WHEN** `getDataFlow` is called for `counter`
- **THEN** `from` is `app.counter` then `root.total`

### Requirement: Listeners in the component
`reacts` SHALL contain, in this order, `<p>Changed` and `propertyChanged` when they are functions on the view model, each `@watch` whose expression or observed keys include the property, and each getter whose observed keys include the property.

#### Scenario: Callbacks [unit]
- **WHEN** the view model has `valueChanged()`, a watcher on `value` named `logValue` and `get doubled()` reading `value`
- **THEN** `reacts` labels are "valueChanged()", "@watch logValue()" and "get doubled"

### Requirement: Binding modes from the runtime enum
Mode names SHALL be derived from the runtime's `BindingMode` values: Aurelia 2 1 `oneTime`, 2 `toView`, 4 `fromView`, 6 `twoWay`; Aurelia 1 0 `oneTime`, 1 `toView`, 2 `twoWay`, 3 `fromView`.

#### Scenario: fromView [unit]
- **WHEN** an Aurelia 2 binding has `mode` 4
- **THEN** its mode name is `fromView`

### Requirement: Template-controller hops
When the root name of a source resolves (Aurelia's own lookup order) to a repeat item or a `with` context, `from` SHALL add a hop for that template controller's `items` or `value` binding, with the owner component, the binding as written and its mode, and continue from that binding's source. A name that resolves to nothing the hook can own SHALL end the chain; on Aurelia 1 the owner SHALL never be "?".

#### Scenario: Through a repeat [unit]
- **GIVEN** user-card in the second of four views of `repeat.for="user of users"` in app, bound `name.bind="user.name"`
- **WHEN** `getDataFlow` is called for user-card
- **THEN** `from` is `app.user.name` then `app.users` with binding `repeat.for="user of users"` and note `item 2 of 4`

#### Scenario: Nested repeats [unit]
- **GIVEN** `repeat.for="team of teams"` then `repeat.for="u of team.members"` and `name.bind="u.name"`
- **WHEN** `getDataFlow` is called for the child in team 2, member 1 of 3
- **THEN** `from` is `u.name`, `team.members` (`item 1 of 3`), `teams` (`item 2 of 2`)

#### Scenario: Shadowed name [unit]
- **GIVEN** `repeat.for="users of groups"` while app also has `users`
- **WHEN** the child binds `name.bind="users.name"`
- **THEN** the second hop is `app.groups`, not `app.users`

#### Scenario: Aurelia 1 owner [unit]
- **WHEN** a v1 child in a repeat item binds `name.bind="user.name"`
- **THEN** the first hop names app, not "?", and the second is `app.users`

### Requirement: Item notes on template-controller hops
A template-controller hop SHALL carry a `note` from the view position in `Repeat.views`, never from `$index` (except through `virtual-repeat`): `item <i> of <n>`, plus `, key <key>` for a Map or keyed repeat; `<name> of item <i> of <n>` for a destructured or contextual name (a contextual name ends the chain); `read through with: <path>` for `with`. A literal iterable SHALL give a hop without a component that ends the chain.

#### Scenario: Map and contextual [unit]
- **WHEN** the child reads `k` of `[k, v] of roles` (item 2 of 4, key "admin"), or `$index` of item 3 of 50 with `contextual: false`
- **THEN** the notes are `key of item 2 of 4` and `$index of item 3 of 50`

#### Scenario: With after a value change [unit]
- **WHEN** a `with.bind="selected"` value changes (new scope, stale `view.scope`) and the child reads `name`
- **THEN** the hop is `app.selected` with note `read through with: selected.name`

### Requirement: Data flow through virtual-repeat
`from` and `to` SHALL pass through a `virtual-repeat` as through a `repeat`, with the binding written as `virtual-repeat.for="<declaration>"` and the item's number from `$index` and `$length` (Aurelia 1: the length of its `items`), since its `views` hold only the rendered rows. `$previous` SHALL end an upstream chain like the other contextual values. Aurelia 1 and Aurelia 2.

#### Scenario: Upstream [unit]
- **GIVEN** `<user-card virtual-repeat.for="user of users" name.bind="user.name">` in app, its binding without `targetProperty`, the card at `$index` 41 of 1000
- **WHEN** `getDataFlow` runs for that card
- **THEN** `from` is `app.user.name` then `app.users` with `virtual-repeat.for="user of users"` and the note `item 42 of 1000`

#### Scenario: Downstream [unit]
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `virtual-repeat · user of users` and, at depth 1, `user-card.name`

#### Scenario: Previous item ends the chain [unit]
- **WHEN** a child binds `before.bind="$previous"` inside a repeat
- **THEN** the last hop has the note `$previous of item <i> of <n>`

### Requirement: Downstream through template-controller views
When a binding that reads the property targets a template controller (such as `repeat`, `with` or `if`), `to` SHALL add a hop for the controller (`controller: true`) and continue into its rendered views: a view binding SHALL count when its root name resolves to a frame a followed `repeat` or `with` added or to the owner's property. View hops SHALL carry their depth. Identical view hops SHALL be grouped (`in each of <n> items`); at most 200 views SHALL be read, then `and <n> more`.

#### Scenario: Repeat into a child [unit]
- **GIVEN** app renders `<user-card repeat.for="user of users" name.bind="user.name">` with 4 users
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `repeat · user of users` and, at depth 1, `user-card.name` with note `in each of 4 items`

#### Scenario: Cap [unit]
- **WHEN** a repeat renders 250 views
- **THEN** 200 views are read and the hops end with a hop carrying `more: 50`, shown as `and 50 more`

#### Scenario: Rendered branch only [unit]
- **WHEN** `if.bind="open"` renders its `else` view
- **THEN** only the `else` view's bindings are followed

#### Scenario: Controller that does not read the value [unit]
- **WHEN** a view holds `<div if.bind="open"><span>${user.name}</span></div>` and `getDataFlow` runs for `user`
- **THEN** `to` holds `if · open` and, at depth 1, the text hop `user.name`

### Requirement: Downstream views on Aurelia 1
On Aurelia 1, `to` SHALL follow `repeat` view slots and the single view of `with` and `if` the same way, including a template controller whose own bound property does not read the value (kept only with an inner hop), and the template controllers of the component's own view SHALL add their bound properties to the chains. A child listed inside a view SHALL NOT be listed again at the component's own level.

#### Scenario: Aurelia 1 repeat [unit]
- **WHEN** an Aurelia 1 `repeat.for="user of users"` renders a `user-card` with `name.bind="user.name"` in each of 4 views
- **THEN** `to` for app's `users` holds `repeat · user of users` and, at depth 1, `user-card.name` with note `in each of 4 items`, and a child in an `if` view is listed once, under the `if` hop

#### Scenario: Aurelia 1 unread if [unit]
- **WHEN** an Aurelia 1 `if.bind="open"` view holds `${user.name}` and `getDataFlow` runs for `user`
- **THEN** `to` holds `if · open` and, at depth 1, the text hop `user.name`

#### Scenario: Fixture unread if [e2e]
- **WHEN** Data flow is read on the fixture component with an unread `if` around an owner read, on the v2 and v1 fixtures
- **THEN** Goes to shows the `if` hop with the inner hop one step under it

### Requirement: Unread template controllers are entered
A template controller whose own binding does not read the property SHALL still be entered, after the bindings of the same view that do read it, and its hop SHALL be kept only when its views hold at least one hop. Its views SHALL count against the same 200-view cap.

#### Scenario: Unread controller without inner reads [unit]
- **WHEN** a `repeat` whose binding does not read `user` renders views that do not read it either
- **THEN** `to` holds no hop for that `repeat`

#### Scenario: Read controllers first under the cap [unit]
- **WHEN** an unread `repeat` with 300 views comes before a read `if` in the same view
- **THEN** the `if`'s views are read and its inner hops are listed

### Requirement: Aurelia 1 child controllers read once per build
On Aurelia 1 one Data flow build SHALL walk the component's view for child controllers at most once and use that list for the Goes to hops of every property, with the same hops in the same order as a walk per property.

#### Scenario: Many properties [unit]
- **WHEN** an Aurelia 1 component with 30 properties and 5000 elements in its view is built
- **THEN** its view was scanned with `querySelectorAll` once and every property's Goes to hops equal the hops of a scan per property

### Requirement: Getter chains
A getter of the component that a binding, watcher or another getter reads SHALL have a chain with `getter: true` and `reads`, the own properties it reads: on Aurelia 2 the view-model keys its existing getter observer observes, on Aurelia 1 the root names of its `@computedFrom` dependencies (an empty list when it has none). Building it SHALL NOT run a getter or create an observer. Getter chains SHALL come after the plain property chains and before foreign paths. Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 2 getter [unit]
- **GIVEN** a v2 view-model whose `get doubled()` is observed (an instance accessor with a getter observer reading `value`) and is read by a binding
- **WHEN** its data flow is built
- **THEN** the `doubled` chain has `getter: true` and `reads: ['value']`, and its `to` lists the binding

#### Scenario: Aurelia 1 getter [unit]
- **GIVEN** a v1 view-model whose get-only `initials` has `@computedFrom('name')` and is read by a binding
- **WHEN** its data flow is built
- **THEN** there is an `initials` chain with `getter: true` and `reads: ['name']`, and the getter did not run

### Requirement: Array index and element mark on hops
A repeat or `virtual-repeat` hop SHALL carry `index`, the zero-based position of the item, when the repeat's items are an Array and the name read is neither contextual nor destructured; for any other iterable it SHALL have none. A downstream hop to an element SHALL carry `mark`: `#<id>`, or else the first class; hops grouped over several views SHALL keep it only when it is the same for all. Both SHALL leave notes, grouping and hop order as they are. Aurelia 1 and Aurelia 2.

#### Scenario: Index only for an Array [unit]
- **WHEN** a child reads an item of an Array of 4, a keyed Array, a Map, a Set and a number
- **THEN** the first two hops have an `index` and the others have none

#### Scenario: Index of a recycled row [unit]
- **WHEN** a `virtual-repeat` row shows item 42 of 1000
- **THEN** its hop has `index` 41

#### Scenario: Mark [unit]
- **WHEN** bindings target the text of `<div class="user-avatar big">`, an `<input id="nick" class="field">` and a `<b>`
- **THEN** the marks are "user-avatar", "#nick" and none

### Requirement: Getters read only by getters
On Aurelia 1 a getter that is named in the `@computedFrom` of a listed getter SHALL be listed too, with its own reads, through every level. A cycle SHALL end the walk. Aurelia 2 lists them already.

#### Scenario: Three getters in a row [unit]
- **WHEN** the view reads `label`, `label` reads `total` and `total` reads `items` on Aurelia 1
- **THEN** `label`, `total` and `items` each have a row, and the chain of `items` reaches `label`

### Requirement: Default content of an Aurelia 1 slot
On Aurelia 1 the bindings and child components in the shown default content of a `<slot>` SHALL count as those of the component whose template holds the slot, in the Data flow and in the template snapshot, after the bindings of its own view. The default content of a slot that shows other content, or that Aurelia makes but does not show because the slot hands its content on, SHALL NOT count.

#### Scenario: Text in the default content [unit]
- **WHEN** a slot of `help-panel` shows its default content `${hint}`
- **THEN** Data flow lists the text under Goes to of `hint`, and the template snapshot has its row after the others

#### Scenario: Event in the default content [unit]
- **WHEN** the default content holds `click.trigger="close()"`
- **THEN** the snapshot has the event row, and the element in Elements names that binding

#### Scenario: Filled slot [unit]
- **WHEN** the page gives the slot its own content
- **THEN** nothing of the default content is listed

#### Scenario: Default shown in the slot of another component [unit]
- **WHEN** `<slot name="body" slot="body">` stands in another component and its default content is on the page
- **THEN** its bindings are listed

#### Scenario: Both sections in Chrome [e2e]
- **WHEN** a component with a bound default content is selected on the Aurelia 1 fixture
- **THEN** Template and Reactivity list the binding
