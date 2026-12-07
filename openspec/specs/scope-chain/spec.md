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
Frame rows SHALL be the own keys of the binding context and the override context. A v2 repeat frame SHALL also list `$first`, `$last`, `$middle`, `$even` and `$odd`. `__items__`, `bindingContext` and `parentOverrideContext` SHALL never be rows.

#### Scenario: Repeat rows [unit]
- **WHEN** the v2 repeat frame of the snapshot above is read
- **THEN** its rows include `user`, `$index`, `$first` and `$length` and not `__items__`

#### Scenario: Aurelia 1 [unit]
- **WHEN** a v1 own-view context has `__parentOverrideContext` and its parent override context has an own `$index` and the item local `user`
- **THEN** the first frame is a boundary `component` frame and the next is a `repeat` frame labelled `repeat item <$index + 1>` whose rows include `user` and `$index`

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
