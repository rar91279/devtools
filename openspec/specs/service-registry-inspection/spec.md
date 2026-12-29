# service-registry-inspection Specification

## Purpose

Lets the page-side hook describe Aurelia 2 DI containers and their registrations (lifetime, origin, instantiation, cached instance state) in a way that survives production name mangling and never resolves a service.

## Requirements

### Requirement: Container list
The hook SHALL expose `listContainers()` returning, per Aurelia 2 app, one root entry with id `root:<appIndex>` and one entry per custom-element component whose own container holds an `app` registration or a `framework` one made with a real resolver that is not an instance, with id equal to the component's `aui-N` id. Other component containers SHALL NOT be listed (Services hides resource rows); `findContainerId` for such a component returns its nearest listed ancestor with `own: false`.

#### Scenario: Root and component container
- **WHEN** an app's root container holds app registrations and one custom element registers a dependency on its own container
- **THEN** `listContainers()` returns `root:0` labelled "Root container" and an entry with that component's `aui-N` id labelled with its definition name

#### Scenario: Routed or composed component [unit]
- **WHEN** the router or `au-compose` shows a component of Aurelia 2 that is reachable only through the DOM, and its own container holds an app registration
- **THEN** that component has an entry

#### Scenario: Components with only framework registrations are not listed
- **WHEN** a component's own container holds only framework keys such as `IController` and `INode`
- **THEN** that component has no entry

#### Scenario: Framework-only feature container [unit]
- **WHEN** a component's own container holds only `Registration.singleton(IEventAggregator, EventAggregator)`
- **THEN** that component has an entry whose `ownNames.framework` lists `IEventAggregator` and whose `ownNames.app` is empty

#### Scenario: Aurelia 1 framework-only container [unit]
- **WHEN** an Aurelia 1 component's own child container registers only its own `EventAggregator` as a singleton
- **THEN** that component has an entry

#### Scenario: Framework instances stay out [unit]
- **WHEN** a component's own container holds only a framework instance registration, such as the router's `IRouteContext` or Aurelia 1's `aurelia-dom-boundary`
- **THEN** that component has no entry

#### Scenario: Feature container in Chrome [e2e]
- **WHEN** the Services tab is shown on the v2 and v1 fixtures and the Framework chip is on
- **THEN** `static-badge`, which registers only its own event aggregator, is in the Containers tree and lists `IEventAggregator` (`EventAggregator` on Aurelia 1)

#### Scenario: Components with only resource registrations are not listed
- **WHEN** a component's own container holds only resources from its `dependencies`
- **THEN** that component has no entry and `findContainerId` returns the nearest listed ancestor with `own: false`

#### Scenario: Second app
- **WHEN** two Aurelia 2 apps are running
- **THEN** the second root entry has id `root:1` and label "Root container (app 2)"

### Requirement: Container nesting and counts
Each container entry SHALL carry `componentId` (null for roots), `parentId` (the nearest listed ancestor by component ancestry, or the app root) and `ownNames` with the names of its own app and framework registrations, as `listRegistrations` names them; resource registrations are left out.

#### Scenario: Nested component containers
- **WHEN** listed component B is a descendant of listed component A, with an unlisted component between them
- **THEN** B's `parentId` is A's id and A's `parentId` is `root:0`

#### Scenario: Own counts
- **WHEN** a container holds two app, one resource and five framework registrations
- **THEN** its `ownNames` has the keys `app` and `framework` only, `app` holds the two app names and `framework` five names

### Requirement: Own registrations of a container
The hook SHALL expose `listRegistrations(containerId)` returning one row per own registration of that container (not inherited ones), each with `name`, `keyKind`, `lifetime`, `origin` and `instantiated`. An unknown id SHALL return `{ error }`.

#### Scenario: Rows of the root container
- **WHEN** the root container has `AuthService` registered as a singleton class, `ApiClient` as transient and `IAppConfig` as an instance
- **THEN** the rows include `{ name: 'AuthService', keyKind: 'class', lifetime: 'singleton' }`, `{ name: 'ApiClient', lifetime: 'transient' }` and `{ name: 'IAppConfig', keyKind: 'interface', lifetime: 'instance' }`

#### Scenario: Inherited registrations are excluded
- **WHEN** `listRegistrations` is called with a component container id
- **THEN** no row comes from the root container

#### Scenario: Unknown container
- **WHEN** `listRegistrations('aui-999')` is called and no such component exists
- **THEN** the result is `{ error: 'container-not-found' }` and nothing throws

### Requirement: Minified registration names
A registration row named after a class whose name has two characters or fewer SHALL carry `minified: true`, unless the class has a static `$au` definition name, which SHALL be used as the name instead. An alias to such a class SHALL read `<name> (minified)` in `aliasOf`.

#### Scenario: Duplicate names
- **WHEN** two keys in one container have the same display name
- **THEN** the second row's name gets the suffix `#2`

### Requirement: Registration names and key kinds
A row's name SHALL be the key's `friendlyName` when present, else its class `name`, else the string key, else a Symbol key's description. `keyKind` SHALL be `interface`, `class`, `string` or `other` in that order of checks.

#### Scenario: Interface key
- **WHEN** the key is a DI interface whose `friendlyName` is `IAppConfig`
- **THEN** the row's name is `IAppConfig` and `keyKind` is `interface`

#### Scenario: String key
- **WHEN** the key is the string `au:resource:custom-element:counter`
- **THEN** the name is that string and `keyKind` is `string`

### Requirement: Names of nameless keys
A key with none of these names (a plain object, an anonymous class, a Symbol without description) SHALL be named after what its resolver holds: `instance of <constructor name>` for an instance, `callback <function name>` for a named callback; otherwise `String(key)` (`Anonymous` for a class).

#### Scenario: Symbol and nameless keys
- **WHEN** a key is `Symbol('BuildInfo')`, another is a plain object registered with an instance of `Clock`, and a third is a plain object registered with the callback `createClock`
- **THEN** the rows are named `BuildInfo`, `instance of Clock` and `callback createClock`

### Requirement: Lifetime is read without mangled names
The hook SHALL read a resolver's lifetime from `_strategy` when present, else from its single own integer property in the range 0 to 5, mapping 0..5 to `instance`, `singleton`, `transient`, `callback`, `array`, `alias`. A resolver is read only when it has the reserved own `_state` field, which only Aurelia's `Resolver` has; `_state` is never a strategy candidate.

#### Scenario: Mangled resolver
- **WHEN** a fake resolver of class `Resolver` stores its strategy under a short name such as `$` with value 2 and has no `_strategy`
- **THEN** its row's lifetime is `transient`

#### Scenario: Alias and array details
- **WHEN** one resolver has strategy alias pointing to key `IAuth` and another has strategy array with three resolvers
- **THEN** the alias row has `aliasOf: 'IAuth'` and the array row has `count: 3`

### Requirement: Lifetime of other resolvers
The kernel's `InstanceProvider` (recognised by its unmangled `prepare` method, `friendlyName` getter and `$isResolver`) SHALL get the lifetime `instance`, with `instantiated` true when it holds an instance; its state is read through its `resolve()`. Other resolvers, or resolvers with no readable strategy, SHALL get `unknown`.

#### Scenario: Other resolver class
- **WHEN** a registration's resolver is an `InstanceProvider` holding an instance
- **THEN** its lifetime is `instance` and `instantiated` is true

#### Scenario: newInstanceForScope
- **WHEN** a component resolves `newInstanceForScope(IScopedLogger)`
- **THEN** its container lists `IScopedLogger` with lifetime `instance`, origin `app` and readable state

### Requirement: Singleton instantiation state
A singleton row SHALL report `instantiated: false` while its strategy is singleton. A resolver with strategy instance that also holds a cached factory (an own property whose value has a `construct` function) SHALL be reported as lifetime `singleton` with `instantiated: true`. Other lifetimes SHALL report `instantiated: null`, except `instance`, which reports `true`.

#### Scenario: Before and after first resolve
- **WHEN** `AuthService` is registered as a singleton and has not been resolved
- **THEN** its row has `lifetime: 'singleton'` and `instantiated: false`
- **AND** after the page resolves it once, its row has `lifetime: 'singleton'` and `instantiated: true`

#### Scenario: Registered instance stays an instance
- **WHEN** a resolver has strategy instance and no cached factory
- **THEN** its row has `lifetime: 'instance'` and `instantiated: true`

### Requirement: Registration origin
Each row's `origin` SHALL be `resource` for string keys starting `au:resource:` and for aliases to such keys, `framework` for other string keys starting `au:`, for registrations whose resolver is not a `Resolver` (such as the framework's own `InstanceProvider`s; one whose `friendlyName` equals `String(key)` was made by `newInstanceForScope` and is classified by name like a `Resolver`) and for names in the checked-in Aurelia framework name list, and `app` otherwise.

#### Scenario: Origins of fixture keys
- **WHEN** a container holds `IEventAggregator`, `au:resource:custom-element:counter` and `AuthService`
- **THEN** their origins are `framework`, `resource` and `app`

#### Scenario: Framework list covers Aurelia interfaces and classes
- **WHEN** the generated framework name list is loaded
- **THEN** it contains `IEventAggregator`, `IRouter`, `IContainer` and `EventAggregator`, and does not contain `AuthService`

### Requirement: Origin of minified framework classes
An `app` row whose key or `_state` equals the `_state` (or the class of the instance in it) of a `framework` or `resource` row, or of an item resolver of such an `array` row, in the same container SHALL take that row's origin (minified framework classes such as attribute patterns).

#### Scenario: Minified framework classes
- **WHEN** `ITemplateCompiler` aliases a class whose minified name is `gf`, and `au:resource:binding-behavior:debounce` aliases a class `Kf`
- **THEN** `gf` has origin `framework` and `Kf` has origin `resource`

### Requirement: Origin of anonymous interfaces
A key made by `DI.createInterface()` without a name (`friendlyName` "(anonymous)") SHALL be named after the class its resolver builds or holds and SHALL be `framework` unless that class has a readable name outside the framework name list.

#### Scenario: Anonymous framework interface
- **WHEN** a container holds a key from `DI.createInterface()` without a name whose resolver builds the framework class `Ab`
- **THEN** the row is named `Ab` and its origin is `framework`

### Requirement: Inspection never resolves services
Listing containers, listing registrations and reading service state SHALL NOT call `container.get`, `resolve` or any factory, and SHALL read cached instances only through the resolver's reserved `_state`.

#### Scenario: Not-instantiated singleton stays unresolved
- **WHEN** `listRegistrations` and `getServiceState` are called for an unresolved singleton whose constructor counts its calls
- **THEN** the constructor count stays 0 and its row stays `instantiated: false`

### Requirement: Service state read and edit
`getServiceState(containerId, name)` SHALL return the cached instance's properties in the same shape the component inspector receives, for instantiated singletons and instances; otherwise `{ error: 'not-instantiated' }`. `setServiceProperty(containerId, name, property, value)` SHALL assign through the property's observer when one exists, else directly.

#### Scenario: State of an instantiated singleton
- **WHEN** `AuthService` was resolved and has `loggedIn: true`
- **THEN** `getServiceState('root:0', 'AuthService')` returns a property list containing `loggedIn` with value `true`

#### Scenario: Edit a service property
- **WHEN** `setServiceProperty('root:0', 'AuthService', 'loggedIn', false)` is called
- **THEN** it returns `{ ok: true }` and the page instance's `loggedIn` is `false`

#### Scenario: State of a not-instantiated singleton
- **WHEN** `getServiceState` is called for an unresolved singleton
- **THEN** the result is `{ error: 'not-instantiated' }`

### Requirement: Container of a component
`findContainerId(componentId)` SHALL return the id of the nearest listed container at or above that component, and whether it is the component's own.

#### Scenario: Component with own registrations
- **WHEN** it is called with the id of a listed component
- **THEN** it returns `{ containerId: <that id>, own: true }`

#### Scenario: Component without own registrations
- **WHEN** it is called with the id of an unlisted child of a listed component
- **THEN** it returns `{ containerId: <parent's id>, own: false }`

### Requirement: Inspector services share the registration helper
The inspector's available-services data SHALL be built from the same per-container description `listRegistrations` uses, walking the component's container and its ancestors, excluding `resource` rows, marking ancestor rows `isFromAncestor`, and adding `lifetime`, `origin` and `instantiated`.

#### Scenario: One resolver walk
- **WHEN** a unit test spies on the per-container description and requests inspector DI data for a component two containers deep
- **THEN** the description is called once per container in the chain and no other code reads a registration map

#### Scenario: Works on the production fixture
- **WHEN** the full hook is injected into the production-built fixture and DI data for `<app>` is requested
- **THEN** the available services include `AuthService` with `origin: 'app'` and `IEventAggregator` with `origin: 'framework'`

#### Scenario: Minified names in the inspector
- **WHEN** a component's available services include a class key whose name has two characters or fewer and no `$au` definition name
- **THEN** that service carries `minified: true`, by the same rule as `listRegistrations`, and the inspector row shows " (minified)" after the name in the muted style, with the name title "Class names are minified in production builds" and ", minified" after the name in its accessible name; a resource class with a definition name is not marked

### Requirement: Aurelia 1 and errors
For Aurelia 1 apps the hook SHALL read the container's public `_resolvers` Map of `StrategyResolver { strategy, state }` (0 instance, 1 singleton, 2 transient, 3 callback, 4 array, 5 alias), with the same rows as Aurelia 2. A strategy-0 resolver whose state is an instance of its class key SHALL show as an instantiated singleton, because v1 turns a resolved singleton into strategy 0. Every services method SHALL catch page errors and return `{ error: <message> }` instead of throwing.

#### Scenario: Aurelia 1 without a container
- **WHEN** the only app record has version 1 and no container
- **THEN** `listContainers()` returns an empty array

#### Scenario: Throwing container
- **WHEN** reading a container's registration map throws
- **THEN** `listRegistrations` returns `{ error }` with the message

### Requirement: Aurelia 1 registration origin
On Aurelia 1, origin SHALL be framework for the keys aurelia-framework and its plugins register, resource for names ending in `BindingBehavior` or `ValueConverter`, and app otherwise, matching a row named `instance of <name>` or `callback <name>` by `<name>`; templating's per-element provider resolvers are framework.

#### Scenario: Aurelia 1 registrations (unit)
- **WHEN** a v1 root container holds registerSingleton, registerTransient, registerInstance, registerHandler, registerAlias and two registrations under one key
- **THEN** the rows show singleton, transient, instance, callback, alias with `aliasOf` and array with `count: 2`

### Requirement: Aurelia 1 container lookup
On Aurelia 1, `findContainerId(componentId)` SHALL go from the component up through its ancestors in the v1 component tree walk and answer the first container the tree lists (`own: true` when it is the component's own), else `root:<app index>` with `own: false`; a component the walk does not reach SHALL answer `root:0` with `own: false`. It SHALL return `{ error }` instead of throwing.

#### Scenario: Own container [unit]
- **WHEN** `findContainerId` is called for a v1 `service-scope` whose container holds an app registration
- **THEN** it answers `service-scope`'s instance id with `own: true`

#### Scenario: Nearest listed [unit]
- **WHEN** `findContainerId` is called for a v1 `counter` with no app registrations and no listed ancestor
- **THEN** it answers `root:0` with `own: false`

#### Scenario: Routed own container [unit]
- **WHEN** `findContainerId` is called for the routed `report-page` of "Routed component with registrations"
- **THEN** it answers `report-page`'s instance id with `own: true`

#### Scenario: Containerless inside a listed parent [unit]
- **WHEN** `findContainerId` is called for a containerless v1 component (comment anchor, no `el.au.controller`) inside a listed `service-scope`
- **THEN** it answers `service-scope`'s instance id with `own: false`

### Requirement: Aurelia 1 container tree
On Aurelia 1 the tree SHALL list the root container and the own containers of the custom elements the v1 component tree walk reaches from the app root (including routed and containerless components, which have no `el.au.controller` host) that hold app registrations or a framework one made with a real resolver that is not an instance, each nested under its nearest listed ancestor in that walk, else under the root. A v1 record without a container SHALL list nothing.

#### Scenario: Routed component with registrations [unit]
- **WHEN** a v1 app root's `router-view` view slot holds a routed `report-page` controller with no host element whose own container holds an app registration
- **THEN** `listContainers()` lists `report-page` with the root container as parent

#### Scenario: Routed component on the real fixture [e2e]
- **WHEN** on the v1 fixture the user opens a routed page whose component registers its own service (`NewInstance.of`), selects that component in Components and activates "Show in Services"
- **THEN** the Services tree lists the component's container under Root container and its tree item has `aria-selected="true"`

### Requirement: Named lookups never create services
The hook's lookup of a service by name (used by Messaging, the message log, the Timeline, the Router, the Store and the component extras) SHALL return only an instance that already exists and SHALL NOT construct a registered service that nothing has resolved.

#### Scenario: Registered, not resolved [unit]
- **WHEN** a singleton `IEventAggregator` is registered but not yet resolved and a lookup by name runs
- **THEN** the lookup returns nothing and the service's constructor did not run

#### Scenario: Already resolved [unit]
- **WHEN** the same singleton was resolved by the app
- **THEN** the lookup returns that instance
