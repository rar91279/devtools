## MODIFIED Requirements

### Requirement: Scope frame rows
Frame rows SHALL be the own keys of the binding context and the override context. A v2 repeat frame SHALL also list `$first`, `$last`, `$middle`, `$even` and `$odd`. `__items__`, `bindingContext` and `parentOverrideContext` SHALL never be rows.

#### Scenario: Repeat rows [unit]
- **WHEN** the v2 repeat frame of the snapshot above is read
- **THEN** its rows include `user`, `$index`, `$first` and `$length` and not `__items__`

#### Scenario: Aurelia 1 [unit]
- **WHEN** a v1 own-view context has `__parentOverrideContext` and its parent override context has an own `$index` and the item local `user`, inside the second of three views of `repeat.for="user of users"`
- **THEN** the first frame is a boundary `component` frame and the next is a `repeat` frame labelled `repeat.for="user of users" · item 2 of 3` whose rows include `user` and `$index`

## ADDED Requirements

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
