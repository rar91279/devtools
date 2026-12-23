# scope-chain Specification

## Purpose

Defines how the hook reads Aurelia scopes: the binding scope, the name lookup that agrees with Aurelia 1 and 2, and the scope chain snapshot the inspector shows.

## Requirements

### Requirement: Scope chain snapshot
The hook SHALL expose `getScopeChain(target)` with `target` `{ componentId }` or `{ nodeId }`, returning `{ frames }` nearest first, or `{ error }` for an unknown target or a throw, without throwing. Each frame SHALL have `kind` (`component`, `repeat`, `with` or `context`), `label`, `componentId` for a component frame, `boundary`, `beyondBoundary`, read-only `rows` and `hidden` (row names a nearer frame also has).

#### Scenario: Component in a repeat (Aurelia 2) [unit]
- **GIVEN** real `Scope` objects: app (boundary) → repeat item `{ user }` with a repeat override context → user-card (boundary), and a fake repeat controller with three views whose second view's scope is the item scope
- **WHEN** `getScopeChain({ componentId })` is called for user-card
- **THEN** the frame kinds are `component`, `repeat`, `component`; the repeat label is `repeat.for="user of users" · item 2 of 3`; the app frame has `boundary: true` and `beyondBoundary: false` (bindings on the user-card element reach it), and a frame past app has `beyondBoundary: true`

#### Scenario: Hidden name [unit]
- **WHEN** app's view-model also has `user`
- **THEN** the app frame's `hidden` contains `user`

#### Scenario: Unknown target [unit]
- **WHEN** `getScopeChain({ componentId: 'aui-999' })` is called
- **THEN** it returns an object with an `error` string

### Requirement: Scope frame rows
Frame rows SHALL be the own keys of the binding context and the override context. A v2 repeat frame SHALL also list `$first`, `$last`, `$middle`, `$even` and `$odd`, and `$previous` only when it has a value: not for the first item, with `contextual: false` or on an Aurelia without it. `__items__`, `bindingContext` and `parentOverrideContext` SHALL never be rows.

#### Scenario: Repeat rows [unit]
- **WHEN** the v2 repeat frame of the snapshot above is read
- **THEN** its rows include `user`, `$index`, `$first` and `$length` and not `__items__`

#### Scenario: Previous item [unit]
- **WHEN** a v2 repeat's override context has `$previous` with `__items__` set, and then no `__items__`, or `$index` 0
- **THEN** the frame has a `$previous` row with the previous item, and then none

#### Scenario: Aurelia 1 [unit]
- **WHEN** a v1 own-view context has `__parentOverrideContext` and its parent override context has an own `$index` and the item local `user`, inside the second of three views of `repeat.for="user of users"`
- **THEN** the first frame is a boundary `component` frame and the next is a `repeat` frame labelled `repeat.for="user of users" · item 2 of 3` whose rows include `user` and `$index`

### Requirement: Virtual-repeat frames
A scope inside a `virtual-repeat` view SHALL be a frame of kind `repeat` labelled `virtual-repeat.for="<declaration>" · item <$index + 1> of <$length>` (Aurelia 1 has no `$length`: the length of its `items`), and SHALL supply the Repeat context like a `repeat`. Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 2 row in the middle of the list [unit]
- **GIVEN** a `virtual-repeat.for="item of items"` with three rendered views at `$index` 40 to 42 of 1000 and no `forOf` on its view-model
- **WHEN** the scope chain of a component in the second view is read
- **THEN** the frame reads `virtual-repeat.for="item of items" · item 42 of 1000` and Repeat context has `item` and `$index` 41

#### Scenario: Recycled row [unit]
- **WHEN** scrolling gives that same view another item and `$index` 50 and the chain is read again
- **THEN** it reads `item 51 of 1000` with the new item

#### Scenario: Aurelia 1 [unit]
- **WHEN** a component sits in a v1 `virtual-repeat.for="item of items"` view
- **THEN** its frame names `virtual-repeat.for="item of items"` with the item's number, not "repeat item"

### Requirement: Name lookup follows Aurelia
`whereIs(scope, name, ancestor)` SHALL return the same context Aurelia uses: on Aurelia 2 as `Scope.getContext` (override context before binding context, stopping at a boundary, `ancestor` walking `parent`), on Aurelia 1 as `getContextFor`. Binding values in the Template section SHALL be read through it.

#### Scenario: Agrees with Scope.getContext [unit]
- **WHEN** a name is in the override context and the binding context of one frame, only past a boundary, or read with ancestor 1
- **THEN** `whereIs` names the same object `Scope.getContext` returns for each case

### Requirement: Binding scope without mangled names
Every read of a binding's scope in the hook SHALL go through `scopeOf(binding)`: `binding._scope ?? binding.s` on Aurelia 2 and `binding.source` on Aurelia 1.

#### Scenario: Mangled field [unit]
- **WHEN** `scopeOf` gets `{ s: scope }`, `{ _scope: scope }` or a v1 `{ source: scope }`
- **THEN** it returns `scope` each time

### Requirement: Aurelia 1 template-controller frames
On Aurelia 1 a repeat frame SHALL be labelled `repeat.for="<declaration> of <expression>" · item <n> of <count>` and a `with` frame `with.bind="<expression>"` with kind `with`, found through the template controllers' comment anchors. A repeat frame whose repeat is not found SHALL keep the label `repeat item <$index + 1>`.

#### Scenario: Key and value [unit]
- **WHEN** the frame is the first view of a v1 `repeat.for="[id, user] of usersById"`
- **THEN** the label is `repeat.for="[id, user] of usersById" · item 1 of <count>`

#### Scenario: With [unit]
- **WHEN** a v1 component sits inside `with.bind="address"`
- **THEN** a frame of kind `with` is labelled `with.bind="address"`

#### Scenario: No anchor [unit]
- **WHEN** the repeat's comment anchor cannot be found
- **THEN** the frame is labelled `repeat item <$index + 1>`

#### Scenario: Fixture [e2e]
- **WHEN** the user selects a component inside the Aurelia 1 fixture's repeat and opens Scope chain
- **THEN** the repeat frame shows its `repeat.for` text and item number

### Requirement: Aurelia 1 node chain starts at the item
On Aurelia 1, `getScopeChain({ nodeId })` for a node inside a repeat or `with` view and not itself a component SHALL start at the innermost such view's frame; a node in no such view SHALL start at the owning component as before.

#### Scenario: Plain node in an item [unit]
- **WHEN** the node is a `<span>` in the second view of a v1 repeat inside `app`
- **THEN** the first frame is that view's repeat frame and a later frame is `app`'s component frame

#### Scenario: Elements selection [e2e]
- **WHEN** the user selects a plain element inside a repeat item of the Aurelia 1 fixture in the Elements panel
- **THEN** the Elements pane's Scope chain shows that item's repeat frame first

#### Scenario: Elements selection inside a component [unit]
- **WHEN** a plain element inside a component is selected in Elements (the pane shows the component with the "binding context" note)
- **THEN** the inspector asks for `getScopeChain({ nodeId })` with the selection's dom path, and the hook resolves the path even though it starts `html > html:nth-of-type(1)`

### Requirement: Aurelia 1 with item from an Elements selection
On Aurelia 1, selecting an element inside a `with` view in the Elements panel SHALL show the `with` item's properties in the Elements pane, and Scope chain for that node SHALL start at the `with` frame.

#### Scenario: Element inside a with on the v1 fixture [e2e]
- **WHEN** the user selects `div.first-user` (`with.bind="users[0]"`) in the Elements panel on the Aurelia 1 fixture
- **THEN** the pane shows `name` with the first user's name and the first Scope chain frame reads `with.bind="users[0]"`
