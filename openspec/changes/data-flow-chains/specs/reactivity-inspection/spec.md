## ADDED Requirements

### Requirement: Data flow snapshot
The hook SHALL expose `getDataFlow(componentId)` returning `{ chains: DataFlowChain[] }` (JSON-safe), `{ error }` for an unknown id or a throw, and `{ chains: [] }` for a component with nothing bound or observed. It replaces `getReactivity`.

#### Scenario: Unknown id [unit]
- **WHEN** `getDataFlow('aui-999')` is called
- **THEN** it returns an object with an `error` string and does not throw

### Requirement: Upstream and downstream hops
For a property bound from the parent, `from` SHALL start with the parent binding (`componentId`, `componentName`, `property` the parent's source property, `expression` the source as written, `mode`) and continue while the source is an `AccessScope` of a bindable of that parent, at most 8 hops (`cut: true` beyond). `to` SHALL list the component's own bindings whose expression reads the property, with the child custom element's id, name, target property, mode and its listener count.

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
Mode names SHALL be derived from the runtime's `BindingMode` values: Aurelia 2 1 `oneTime`, 2 `toView`, 4 `fromView`, 6 `twoWay`; Aurelia 1 0 `oneTime`, 1 `toView`, 2 `fromView`, 3 `twoWay`.

#### Scenario: fromView [unit]
- **WHEN** an Aurelia 2 binding has `mode` 4
- **THEN** its mode name is `fromView`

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
