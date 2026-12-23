## MODIFIED Requirements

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

## ADDED Requirements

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
