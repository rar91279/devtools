# reactivity-inspection Specification

## Purpose

Defines the page-side hook contract that reports, for one Aurelia 2 component, which properties and getters its bindings, watchers and getters read, in a form that survives minified production builds.

## Requirements

### Requirement: Reactivity snapshot per component
The hook SHALL expose `getReactivity(componentId)` returning `{ nodes: ReactivityNode[] }`, with one node for every observed key that at least one reader of the component reads. A reader is a connectable binding or watcher in the component's own `bindings` list (an interpolation binding is read through its `partBindings`), or a view-model getter that has an observer. Each node SHALL carry `key`, `label`, `isGetter`, `reads` (getters only) and `usedBy`.

#### Scenario: Ordering
- **WHEN** a component has own keys `b`, `a` and a foreign node `x.y`
- **THEN** the nodes are ordered `a`, `b`, `x.y`, and each node's entries follow the order of the readers in the component

#### Scenario: Getter and property on the fixture user card
- **WHEN** `getReactivity` is called for the fixture `user-card`
- **THEN** the node `name` lists, under `usedBy`, an entry of kind `get` labelled `initials` and a binding entry labelled `name`, and the node `initials` has `isGetter: true` and lists an entry of kind `this` labelled `name` under `reads`

#### Scenario: Interpolation parts are read
- **WHEN** a component's attribute interpolation `class="x ${isAdmin ? 'a' : ''}"` is evaluated by the unit test fakes as a binding with `partBindings[0].obs.o` containing the observer for `isAdmin`
- **THEN** the node `isAdmin` lists that interpolation binding under `usedBy`

#### Scenario: Watcher is a reader
- **WHEN** a fake component's `bindings` list contains a connectable watcher whose `obs.o` holds the observer for `count`
- **THEN** the node `count` lists an entry of kind `watch` under `usedBy`

### Requirement: Entries identify their target
Each entry SHALL carry `kind` (one of `property`, `attribute`, `interpolation`, `listener`, `ref`, `let` for bindings, using the Template section's classification; `watch`; `get`; `this` for an own key read by a getter; `foreign` for a foreign key read by a getter), a `label`, and, for a binding that the Template section lists, the same `bindingId` the Template section assigns to that binding in a snapshot taken from the same component state. Getter entries SHALL carry the getter's key.

#### Scenario: Binding id matches the Template section
- **WHEN** both `getReactivity` and the template snapshot are read for the fixture `user-card`
- **THEN** the `bindingId` of the `usedBy` binding entry under `name` equals the `id` of the template binding whose expression is `name`

#### Scenario: Binding label is the unparsed expression
- **WHEN** a binding entry is produced
- **THEN** its `label` is the expression rendered from the binding's AST with the same renderer the Template section uses

### Requirement: Observer keys resolve without mangled names
The hook SHALL resolve an observer's object and key using only the observer's `o`/`k` fields and a reverse lookup of the observer in the object's `$observers`, and SHALL identify getters by the presence of `$get` and `obs` on the observer. It SHALL NOT match `constructor.name`, read mangled private fields, or read the subscriber records of observers. Observers whose key cannot be resolved SHALL be omitted.

#### Scenario: Mangled-shaped fakes
- **WHEN** the unit test passes a component whose bindings are `{ ast, obs: { o: Map } }`, whose setter observers are `{ o, k, subs }`, and whose computed observer is `{ o, $get, obs }` reachable only through `vm.$observers` (no `k`), with all class names minified
- **THEN** the result contains the getter node under its `$observers` key with its reads, and the property nodes with their used-by entries

#### Scenario: Production build of the fixture
- **WHEN** the Playwright suite runs against the shared production fixture (`build:prod`, `vite build --mode production` into `dist-prod`, served on `http://localhost:4174`) and calls `getReactivity` for `user-card`
- **THEN** the result equals the result expected from the development build for the `name`, `initials`, `role` and `isAdmin` nodes

### Requirement: Foreign objects are labelled by binding path
A node for a key on an object other than the component's view-model SHALL be labelled with the member-access path from the reading binding's AST that ends in that key (for example `counter.count`), SHALL carry `foreign: { path, classHint }` where `classHint` is the object's constructor name or `null` when it is `Object`, and SHALL NOT use the class name as its label. When no AST path is found the label SHALL be `<classHint>.<key>`, or the key alone when there is no class hint.

#### Scenario: Service property on the fixture
- **WHEN** `getReactivity` is called for the fixture `service-scope` on the production build
- **THEN** a node labelled `counter.count` exists with a `foreign` hint, and a node labelled `counter` exists for the view-model property

### Requirement: Reactivity call errors and unsupported components
`getReactivity` SHALL return `{ error: string }` when the id is unknown or reading throws, and SHALL return `{ nodes: [] }` for a component with no readers. It SHALL return `{ error: 'unsupported' }` for an Aurelia 1 component. The returned value SHALL be JSON-safe.

#### Scenario: Unknown id
- **WHEN** `getReactivity('aui-999')` is called with no such component
- **THEN** it returns an object with an `error` string and does not throw

#### Scenario: Component without bindings
- **WHEN** `getReactivity` is called for the fixture `static-badge`
- **THEN** it returns `{ nodes: [] }`
