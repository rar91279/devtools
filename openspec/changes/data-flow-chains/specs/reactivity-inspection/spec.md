## ADDED Requirements

### Requirement: Data flow snapshot
The hook SHALL expose `getDataFlow(componentId)` returning `{ chains: DataFlowChain[] }` (JSON-safe), `{ error }` for an unknown id or a throw, and `{ chains: [] }` for a component with nothing bound or observed. It replaces `getReactivity`.

#### Scenario: Unknown id [unit]
- **WHEN** `getDataFlow('aui-999')` is called
- **THEN** it returns an object with an `error` string and does not throw

### Requirement: Upstream and downstream hops
For a property bound from the parent, `from` SHALL start with the parent binding (component id and name, source property, source expression, mode) and continue while the source is an `AccessScope` of a bindable of that parent, at most 8 hops (`more` counts the rest). `to` SHALL list the component's own bindings that read the property: a child component with its id, name, target property, mode and listener labels, or an element (null id) with its name and target.

#### Scenario: Three levels [unit]
- **GIVEN** fakes `root.total` → `app.counter` (bindable) → `counter.value`
- **WHEN** `getDataFlow` is called for `counter`
- **THEN** `from` is `app · counter` then `root · total`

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

## MODIFIED Requirements

### Requirement: Observer keys resolve without mangled names
The hook SHALL resolve an observer's object and key using only the observer's `o`/`k` fields and a reverse lookup of the observer in the object's `$observers`, and SHALL identify getters by the presence of `$get` and `obs` on the observer. It SHALL NOT match `constructor.name` of runtime classes, read mangled private fields, or read the subscriber records of observers. Observers whose key cannot be resolved SHALL be omitted.

#### Scenario: Mangled-shaped fakes [unit]
- **WHEN** the unit test passes a component whose bindings are `{ ast, target, mode }`, whose setter observers are `{ o, k, subs }`, and whose computed observer is `{ o, $get, obs }` reachable only through `vm.$observers` (no `k`)
- **THEN** the `value` chain lists "get doubled" under `reacts`

#### Scenario: Production build of the fixture [e2e]
- **WHEN** the Playwright suite calls `getDataFlow` for Main Counter on the development (`:4173`) and production (`:4174`) builds
- **THEN** both return the same `value` chain: from `app · counter` (twoWay), reacts "valueChanged()", "@watch logValue()", "get doubled", goes to `counter-badge · count` (toView)

### Requirement: Foreign objects are labelled by binding path
A chain for a key on an object other than the component's view-model SHALL be labelled with the member-access path from the reading binding's AST that ends in that key (for example `counter.count`). When no AST path is found the label SHALL be `<class name>.<key>`, or the key alone for a plain object. Foreign chains come after the component's own properties and have no "Comes from".

#### Scenario: Service property on the fixture [e2e]
- **WHEN** `getDataFlow` is called for the fixture `service-scope` on the production build
- **THEN** a chain labelled `counter.count` exists

## REMOVED Requirements

### Requirement: Reactivity snapshot per component
**Reason**: Replaced by "Data flow snapshot".
**Migration**: None (the inspector is the only reader).

### Requirement: Entries identify their target
**Reason**: Replaced by the hop fields of "Upstream and downstream hops".
**Migration**: None.

### Requirement: Reactivity call errors and unsupported components
**Reason**: Replaced by "Data flow snapshot"; Aurelia 1 is now supported.
**Migration**: None.
