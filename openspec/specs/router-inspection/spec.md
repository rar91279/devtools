# router-inspection Specification

## Purpose

Lets DevTools read the state of `@aurelia/router` on the inspected page, receive its navigation events and trigger navigations. All data crosses to the extension as JSON-safe values through the global hook object.

## Requirements

### Requirement: Router status detection
The hook SHALL report a router status for the inspected page: `ok` when an Aurelia 2 app has an `@aurelia/router` instance or an Aurelia 1 app has an `aurelia-router` AppRouter, `no-router` when no app has a router, and `unsupported` for `router-direct`. Detection SHALL use only lookups that work in production builds with mangled private members; the v1 AppRouter is found by shape (`routes` array, `navigate`, `currentInstruction`, `viewPorts`) among the instances of the v1 container chain.

#### Scenario: Fixture with @aurelia/router
- **WHEN** the production-built fixture is loaded, the full hook is injected and `getRouterSnapshot()` is called
- **THEN** the result has `status: 'ok'`

#### Scenario: Fixture without a router
- **WHEN** the fixture is loaded with the `?noRouter` flag and `getRouterSnapshot()` is called
- **THEN** the result has `status: 'no-router'`, `tree: null` and `current: null`, and it is not an `{ error }` object

#### Scenario: router-direct instance
- **WHEN** the app container resolves `IRouter` to an object without a `routeTree` member (unit test with a fake)
- **THEN** the result has `status: 'unsupported'`

#### Scenario: Aurelia 1 app without a router
- **WHEN** `getAppRecords()` returns only a `version: 1` record without a container
- **THEN** the result has `status: 'no-router'`

### Requirement: Aurelia 1 router
For an `aurelia-router` AppRouter the snapshot SHALL have `version: 1`. The tree root SHALL be `/` with the router's `title`, and its children the configured `routes` in order (one row per route string): `path` is the route, `component` the `moduleId` (null for a redirect), `data` the `settings`, `config` holds `nav`, `caseSensitive`, the activation strategy as `transitionPlan` (default `no-change`), the route `name` as `id` and `redirect` as `redirectTo`.

#### Scenario: v1 snapshot (unit)
- **WHEN** the v1 AppRouter has the fixture's five routes and is on `/users/1`
- **THEN** `users/:id` is active with `finalPath: 'users/1'` and `old-users` has `redirectTo: 'users/1'` and no component

### Requirement: Aurelia 1 active route
On Aurelia 1 the route whose config is `currentInstruction.config` SHALL be active, with `finalPath`, `params` and `queryParams` from the instruction; a child router on one of its viewport instructions SHALL be nested under it. `current.path` SHALL be the instruction's fragment and query. Hooks follow "Aurelia 1 route hooks" and sources "Aurelia 1 route sources". `routerLoad` SHALL call `router.navigate(path)`.

#### Scenario: v1 fixture (e2e)
- **WHEN** the Router tab opens on the Aurelia 1 fixture and Navigate goes to `/about`
- **THEN** the tree lists the configured routes with `old-users` marked `→ users/1`, and History shows `start` and `end` rows for `about`

### Requirement: Aurelia 1 router tap
The Aurelia 1 router tap SHALL turn `router:navigation:processing`, `success`, `canceled` and `error` into navigation events with the channels `au:router:navigation-start`, `-end`, `-cancel` and `-error`, an id per instruction, the fragment and query as `instructions`, and the error message; it SHALL be installed again on `aurelia-composed`.

#### Scenario: Canceled navigation
- **WHEN** an Aurelia 1 navigation is canceled by a `canActivate` returning false
- **THEN** a navigation event with channel `au:router:navigation-cancel` and the instruction's id is recorded

### Requirement: Aurelia 1 route hooks
The v1 root `/` SHALL list the app router's pipeline steps in pipeline order, one entry per step named after its slot (`authorize`, `preActivate`, `preRender`, `postRender`) with its class name as owner and `source: 'pipeline'`. The active route SHALL list the routed view-model's implemented `canActivate`, `activate`, `canDeactivate`, `deactivate` with `source: 'component'`. Other routes SHALL keep `hooks: null`; the hook SHALL NOT load a route module.

#### Scenario: Pipeline steps [unit]
- **WHEN** the app router has an authorize step class `AuthorizeStep` and a postRender step instance of `ScrollStep`
- **THEN** `/` lists `authorize` (owner `AuthorizeStep`) then `postRender` (owner `ScrollStep`), both `source: 'pipeline'`

#### Scenario: Active route [unit]
- **WHEN** `users/:id` is active and its view-model implements `canActivate` and `activate`
- **THEN** its hooks are exactly those two, owner `UserDetail`, and every inactive route has `hooks: null`

### Requirement: Aurelia 1 route sources
`getRouteSource` SHALL serve Aurelia 1: with no target the active route's view-model class, and for the root `/` the app root's class from "Aurelia 1 root route component"; with a hook index the view-model method or the pipeline step's `run`. An inactive route SHALL answer "Component is not loaded yet" and a redirect "Redirect routes have no component".

#### Scenario: Class and hook [unit]
- **WHEN** `getRouteSource` is called for the active `users/:id` without a target, then with the index of `activate`
- **THEN** it returns `UserDetail`, then `UserDetail.prototype.activate`

#### Scenario: Step [unit]
- **WHEN** it is called for `/` with the index of the `authorize` step
- **THEN** it returns `AuthorizeStep.prototype.run`

#### Scenario: Root class [unit]
- **WHEN** it is called for `/` without a target and `router.container.viewModel` is an `App` instance
- **THEN** it returns `App`

### Requirement: Current route header data
When the status is `ok`, the snapshot SHALL include `current` with the current route `path`, `url` and `title`. These SHALL come from `ICurrentRoute` when the app has resolved it and it holds a path. Otherwise they SHALL be derived from the router's current transition and the page location.

#### Scenario: Current route after navigating
- **WHEN** the fixture navigates to `/users/1` and `getRouterSnapshot()` is called
- **THEN** `current.path` is `users/1` and `current.url` ends with `/users/1`

#### Scenario: ICurrentRoute never resolved
- **WHEN** the app has not resolved `ICurrentRoute` (unit test with a fake container)
- **THEN** `current.path` is taken from the current transition's final instructions, and `current.url` from `location`

### Requirement: Route tree snapshot
When the status is `ok`, the snapshot SHALL include `tree`: a `RouteNodeInfo` tree rooted at the router's root route node. Each node SHALL carry `id`, `path`, `finalPath`, `component` name, `params`, `queryParams` (string values), `data`, `title` and `active`. All values SHALL be JSON-safe.

#### Scenario: Parameterised active route
- **WHEN** the fixture is on `/users/2?tab=posts` and `getRouterSnapshot()` is called
- **THEN** the tree contains a node with `path: 'users/:id'`, `finalPath: 'users/2'`, `params: { id: '2' }`, `queryParams: { tab: 'posts' }`, `component: 'user-detail'` and `active: true`

#### Scenario: Snapshot is JSON-safe
- **WHEN** `JSON.stringify(getRouterSnapshot())` is evaluated on the fixture
- **THEN** it does not throw, and the parsed value deep-equals the snapshot

### Requirement: Configured but inactive routes
The tree SHALL also list routes that are configured for an active route context but not currently rendered. They SHALL have `active: false`, no `componentId`, empty `params` and `queryParams`, and their configured `title` and `data`. Lazy routes that are not resolved yet SHALL appear with `component: null` and their configured path. A route whose entry is still an unresolved promise and has no known path SHALL appear with the path `(lazy)`.

#### Scenario: Sibling routes listed
- **WHEN** the fixture is on `/users/1`
- **THEN** the root node's children include `about` and the home route with `active: false`, next to `users/:id` with `active: true`

#### Scenario: Lazy route keeps its path
- **WHEN** the fixture is on `/users/1` and has never visited `/reports`
- **THEN** the root node's children include a node with `path: 'reports'`, `component: null` and `active: false`

### Requirement: Component id on active routes
Every active node whose component is rendered SHALL carry `componentId`, the `aui-N` id of that component instance from the shared instance registry. This is the same id the Components tab uses.

#### Scenario: Active route links to its component
- **WHEN** the fixture is on `/users/1` and the snapshot's `users/:id` node has `componentId` X
- **THEN** the component tree snapshot contains a node with `componentId` X and `name: 'user-detail'`

### Requirement: Navigation state flag
The snapshot SHALL include `isNavigating`, which mirrors the router's navigating state when the snapshot is taken.

#### Scenario: Idle router
- **WHEN** no navigation is in progress and `getRouterSnapshot()` is called
- **THEN** `isNavigating` is `false`

### Requirement: Navigation event stream
When the status is `ok`, the hook SHALL subscribe to the router's `au:router:navigation-start`, `-end`, `-cancel` and `-error` channels. For each event it SHALL push a `navigation` hook event with the `channel`, navigation `id`, `instructions` as a path string and `trigger` (start events only); the arrival time is the hook event's own `t`. Error events SHALL also carry `error` as a message string, and on Aurelia 2 cancel events the router's own `reason` as a string when it gives one.

#### Scenario: Successful navigation
- **WHEN** the page navigates from `/` to `/users/2`
- **THEN** a `navigation` event with channel `au:router:navigation-start` and then one with `au:router:navigation-end` are pushed, both with the same `id` and `instructions` containing `users/2`

#### Scenario: Failing navigation
- **WHEN** the page navigates to `/users/fail`, whose component throws while loading
- **THEN** a `navigation` event with channel `au:router:navigation-error` and a non-empty `error` string is pushed

#### Scenario: Unknown path
- **WHEN** the page navigates to an unknown path `/nope` (`@aurelia/router` rc.2 cancels unknown paths instead of failing them)
- **THEN** a `navigation` event with channel `au:router:navigation-cancel` and `instructions` `nope` is pushed

#### Scenario: Cancelled navigation
- **WHEN** a guard rejects a navigation (unit test with a fake event aggregator publishing `au:router:navigation-cancel`)
- **THEN** a `navigation` event with channel `au:router:navigation-cancel` and `reason` "guardsResult is false" is pushed

#### Scenario: Tap installed without a pre-hook
- **WHEN** there is no pre-hook and the app is found only by the `$aurelia` scan of `getAppRecords()` (unit test with a fake container and event aggregator)
- **THEN** the router tap is installed and router events are pushed as `navigation` events

#### Scenario: Subscribed once
- **WHEN** the hook install runs twice on the same page
- **THEN** each router event is pushed exactly once

### Requirement: Navigation events are independent of the Timeline
The router hook SHALL push `navigation` events whether or not Timeline recording is on, and SHALL NOT write Timeline rows. Timeline Navigation rows come only from the Timeline's own recorder.

#### Scenario: Pushed while Timeline recording is off
- **WHEN** Timeline recording is off, streaming is on and the page navigates
- **THEN** `navigation` hook events are pushed, and `getTimeline()` gains no rows from the router tap

#### Scenario: One Timeline row per router event
- **WHEN** Timeline recording is on with the Navigation layer enabled and the page navigates to `/about`
- **THEN** `getTimeline()` contains exactly one `navigation`-layer row titled "Navigating to /about" and exactly one titled "Navigated to /about" for that navigation

### Requirement: Programmatic navigation
The hook SHALL expose `routerLoad(path)`, which starts `router.load(path)` for a non-empty string path. It SHALL return `true` when the navigation was started, `false` when there is no supported router, and `{ error }` for invalid input. A rejected navigation SHALL NOT surface as an unhandled promise rejection in the page.

#### Scenario: Navigate to a parameterised route
- **WHEN** `routerLoad('/users/2')` is called on the fixture
- **THEN** it returns `true` and the page URL becomes `/users/2`

#### Scenario: Unknown route
- **WHEN** `routerLoad('/nope')` is called
- **THEN** a `navigation-cancel` event is pushed and the page has no unhandled rejection

#### Scenario: Failing route
- **WHEN** `routerLoad('/users/fail')` is called
- **THEN** a `navigation-error` event with the component's error message is pushed and the page has no unhandled rejection

#### Scenario: Invalid argument
- **WHEN** `routerLoad('')` or `routerLoad(42)` is called
- **THEN** it returns an `{ error }` object and no navigation starts

### Requirement: Route test
The hook SHALL expose `testRoute(path)`, which strips the query and hash, parses the query, and asks the router's recognizer which route the rest matches, without calling `load`, `navigate` or any hook. On Aurelia 2 it SHALL use the root route context's `routeConfigContext.recognize` (or the context's own `recognize`) and treat the router's `/*$$residue` catch route as no match; on Aurelia 1 it SHALL use the app router's `_recognizer`, then its `_childRecognizer`.

#### Scenario: Fake recognizers (unit)
- **WHEN** `testRoute('/users/2?tab=info')` is called with a v2 or a v1 fake router
- **THEN** it returns `{ route: 'users/:id', params: { id: '2' }, query: { tab: 'info' } }`, and `load`/`navigate` are not called; `old-users` returns `redirectTo: 'users/1'`; an unknown path returns `route: null`

### Requirement: Route test results
`testRoute` SHALL return `{ route, params, query }` with `redirectTo` for a redirect route, `{ route: null, params: {}, query }` with `fallback` when the router has one, `{ error: 'No router found' }` without a router and `{ error }` for an empty path.

#### Scenario: No router
- **WHEN** the page has no router
- **THEN** `testRoute('/users')` returns `{ error: 'No router found' }`

### Requirement: Failures are returned, not thrown
`getRouterSnapshot()` and `routerLoad()` SHALL catch every exception and return `{ error: string }`. They SHALL never throw into the eval caller.

#### Scenario: Router internals throw
- **WHEN** reading the route tree throws (unit test with a fake router whose `routeTree` getter throws)
- **THEN** `getRouterSnapshot()` returns `{ error }` with the exception message

### Requirement: Route config in the snapshot
Every `RouteNodeInfo` SHALL carry `config` with the effective `viewport` (`"default"` when not set), `transitionPlan` (a string, or `"ƒ"` for a function), `caseSensitive` and `nav`. It SHALL carry `id` only when it differs from the path, and `redirectTo` and `fallback` only when they are set. A function `fallback` SHALL be reported as `"ƒ <name>"`. All values SHALL be JSON-safe and SHALL be read through public `RouteConfig` members only.

#### Scenario: Config of an active route
- **WHEN** the fixture is on `/users/2` and `getRouterSnapshot()` is called
- **THEN** the `users/:id` node has `config.viewport` equal to `"default"`, a string `config.transitionPlan`, `config.caseSensitive: false` and `config.nav: true`, and has no `redirectTo` key

#### Scenario: Redirect route
- **WHEN** the fixture's redirect route `old-users` is configured with `redirectTo: 'users/1'`
- **THEN** its node has `config.redirectTo: 'users/1'`, `component: null`, `lazy: false` and `hooks: []`

#### Scenario: Function fallback and transition plan (unit test)
- **WHEN** a fake route config has a named function `fallback` and a function `transitionPlan`
- **THEN** the node has `config.fallback` starting with `"ƒ "` and `config.transitionPlan` equal to `"ƒ"`, and `JSON.stringify` of the snapshot round-trips

### Requirement: Route's own transition plan
`config.transitionPlan` SHALL be the route's own plan, and `"replace"` when the route sets none, even when the router options set an app-wide plan.

#### Scenario: App-wide plan (unit test)
- **WHEN** the router options set `transitionPlan: 'invoke-lifecycles'` and a route sets none
- **THEN** that route's node has `config.transitionPlan` equal to `"replace"`

### Requirement: Lazy flag
Every `RouteNodeInfo` SHALL carry `lazy: true` when its configured component is a factory function that is not a custom element type, or a promise. Otherwise it SHALL carry `lazy: false`. The flag SHALL describe the configuration and SHALL stay `true` after the route has loaded.

#### Scenario: Lazy before and after loading
- **WHEN** the fixture snapshot is read before and after navigating to `/reports`
- **THEN** the `reports` node has `lazy: true` both times, `component: null` before and `component: 'report-page'` after

#### Scenario: Eager route
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the `about` and `users/:id` nodes have `lazy: false`

### Requirement: Router hooks in the snapshot
Every `RouteNodeInfo` SHALL carry `hooks`: the router hooks that run for the route, from the component prototype and from `@lifecycleHooks` classes, ordered `canLoad`, `loading`, `loaded`, `canUnload`, `unloading`, component before lifecycle. Each entry SHALL carry `name`, `owner` and `source` (`component` or `lifecycle`). `hooks` SHALL be `null` for a lazy route that has not loaded and `[]` for a redirect route.

#### Scenario: Component and lifecycle hooks
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the `users/:id` node's `hooks` contains `{ name: 'canLoad', owner: 'user-detail', source: 'component' }` and an entry with `source: 'lifecycle'` whose owner is the fixture's lifecycle-hooks class

#### Scenario: Inactive eager route
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the inactive `about` node has `hooks` as an array, not `null`

#### Scenario: Lazy route not loaded
- **WHEN** the fixture snapshot is read before `/reports` was visited
- **THEN** the `reports` node has `hooks: null`, and the lazy factory was not called (unit test with a spy factory)

### Requirement: Per-node read errors
If reading the config or the hooks of one route throws, the snapshot SHALL still be returned. That node SHALL carry `configError` or `hooksError` with the message, and the matching field SHALL fall back to its empty value (`config` with only the always-present keys at their defaults, `hooks: []`).

#### Scenario: Hooks getter throws
- **WHEN** a fake component prototype has a `canLoad` getter that throws (unit test)
- **THEN** `getRouterSnapshot()` returns `status: 'ok'`, and that node has `hooksError` with the message and `hooks: []`

### Requirement: Route source lookup
The hook SHALL expose `getRouteSource(routeId, target?)`. Without `target` it SHALL return the route's component class. With a number it SHALL return the function of the hook at that index in the node's `hooks`. With `'fallback'` it SHALL return the fallback function. It SHALL return `{ error }` for an unknown route id, an out-of-range index, a redirect route or a lazy route that has not loaded. It SHALL never call a lazy factory.

#### Scenario: Component class
- **WHEN** `getRouteSource(<id of users/:id>)` is called on the fixture
- **THEN** it returns the `UserDetail` class (the same value as the component definition's `Type`)

#### Scenario: Hook function
- **WHEN** `getRouteSource(<id of users/:id>, i)` is called with `i` the index of `canLoad` in that node's `hooks`
- **THEN** it returns `UserDetail.prototype.canLoad`

#### Scenario: Lazy route not loaded
- **WHEN** `getRouteSource(<id of reports>)` is called before `/reports` was visited (unit test with a spy factory)
- **THEN** it returns `{ error: 'Component is not loaded yet' }` and the factory was not called

#### Scenario: Unknown route
- **WHEN** `getRouteSource('/nope')` is called
- **THEN** it returns `{ error }` and does not throw

### Requirement: Aurelia 1 root route component
In the v1 snapshot the root `/` SHALL have as `component` the name the component tree gives the v1 app root controller whose `viewModel` is `router.container.viewModel`, else that view-model's class name, and its source `Type` SHALL be that view-model's constructor (never `Object`). Without `router.container.viewModel` the root SHALL keep `component: null` and `Type: null`.

#### Scenario: App root [unit]
- **WHEN** a v1 snapshot is built for an AppRouter whose `container.viewModel` is the view-model of the app root controller named `app`
- **THEN** the root `/` has `component` `app`

#### Scenario: Not the app root [unit]
- **WHEN** `router.container.viewModel` is an `Shell` instance that no app root controller holds
- **THEN** the root `/` has `component` `Shell`

#### Scenario: No view-model [unit]
- **WHEN** the AppRouter has no `container.viewModel`
- **THEN** the root `/` has `component: null` and `getRouteSource('/')` without a target answers as before

### Requirement: Aurelia 1 active route under a child URL
On Aurelia 1, a route SHALL also be active when `currentInstruction.config` is its `/*childRoute` clone (`hasChildRouter` and `route` equal to the route's path plus `/*childRoute`), never by navModel; its child router SHALL be nested under it, and the wildcard param SHALL NOT be listed in its params.

#### Scenario: Clone config [unit]
- **WHEN** `currentInstruction.config` is `{ route: 'users/:id/*childRoute', hasChildRouter: true }` and the routes hold the original `users/:id`
- **THEN** `users/:id` is active with its child rows and its params exclude `childRoute`

#### Scenario: Shared navModel [unit]
- **WHEN** routes `''` and `home` come from one array config and the instruction is on `home`
- **THEN** only `home` is active

#### Scenario: v1 fixture child route [e2e]
- **WHEN** the Router tab navigates the v1 fixture to `/reports/q1`
- **THEN** `reports` is active with an active nested `:quarter` row whose params are `quarter = q1`

### Requirement: Child routes in the route test
`testRoute` SHALL return `child` with the open child's answer for the rest of the path, level by level, from recognizers only (Aurelia 1: the active child router; Aurelia 2: the open route node's child config context), and `rest` when no child could check it. It SHALL NOT navigate, load, or create a router or context.

#### Scenario: Nested match [unit]
- **WHEN** `testRoute('reports/q1')` runs with `reports` active and a viewport child router whose recognizer matches `:quarter`
- **THEN** it returns `{ route: 'reports', params: {}, query: {}, child: { route: ':quarter', params: { quarter: 'q1' }, query: {} } }` and no `navigate` is called

#### Scenario: Aurelia 2 nested match [unit]
- **WHEN** `testRoute('reports/q2')` runs on an Aurelia 2 router whose open node `reports` has a child config context recognising `:quarter`
- **THEN** it returns `child { route: ':quarter', params: { quarter: 'q2' } }` and no `load` is called

#### Scenario: Rest [unit]
- **WHEN** `reports` is not active, or is active without child routes, on either version
- **THEN** the result has `rest: 'q1'` and no `child`

#### Scenario: Child redirect and error [unit]
- **WHEN** the Aurelia 2 child context recognises a redirect, or its `recognize` throws
- **THEN** the child level has `redirectTo`, or the error, and the call does not throw

### Requirement: Aurelia 2 route paths without the residue suffix
The Aurelia 2 Router snapshot SHALL name an active route by its configured path without the `/*$$residue` suffix the router adds to routes with child routes, in `id`, `path` and `finalPath`.

#### Scenario: Parent of a child route [unit]
- **WHEN** the active route node's path is `users/:id/*$$residue`
- **THEN** the snapshot node has `id: '//users/:id'`, `path: 'users/:id'` and stays the only active `users/:id` row

### Requirement: Aurelia 1 component id on active routes
On Aurelia 1, every active route node whose viewport instruction has a controller SHALL carry `componentId`, the `aui-N` id of that controller from the shared instance registry, on the app router and on child routers. Inactive nodes SHALL carry none.

#### Scenario: Active route [unit]
- **WHEN** a v1 snapshot is built while `users/:id` is active and its viewport instruction's controller has id `aui-7`
- **THEN** the `users/:id` node has `componentId: 'aui-7'` and every inactive node has no `componentId`

#### Scenario: Child router [unit]
- **WHEN** the active route's component configured a child router whose active route has a controller
- **THEN** that child node carries its controller's `componentId`

#### Scenario: Show in Router on Aurelia 1 [e2e]
- **WHEN** the user opens `/users/1` on the Aurelia 1 fixture, selects `user-detail` and presses Show in Router
- **THEN** the Router tab selects the `users/:id` node and does not announce "This component has no route of its own."

#### Scenario: Select in Components on Aurelia 1 [e2e]
- **WHEN** the user selects the active `users/:id` route on the Aurelia 1 fixture and presses Select in Components
- **THEN** the Components tab selects `user-detail`

### Requirement: Aurelia 1 route that keeps its page
When the Aurelia 1 router keeps the page between two routes, the active route SHALL have the id of the component whose view-model the viewport instruction names, and the navigation's Timeline row SHALL name that component.

#### Scenario: Kept page [unit]
- **WHEN** the viewport instruction has the strategy `no-change`, a view-model and no controller
- **THEN** the active route has the id of the rendered component with that view-model

#### Scenario: Kept page in a layout [e2e]
- **WHEN** the Aurelia 1 fixture goes from `/framed` to `/framed-again`, which show the same page
- **THEN** the active route is `framed-again` with the same component id as before

### Requirement: Guard of an Aurelia 1 navigation
On Aurelia 1 the event of a cancelled or redirected navigation SHALL carry `guard`, "<hook or slot> of <class>", when exactly one can have done it: the `authorize` step reached last, or the only `canActivate` or `canDeactivate` asked. After several redirects it SHALL be the guard that led to the page shown or that stopped the last navigation. Else, also for a later step or a redirect route, it SHALL have none. No route module SHALL be loaded for it.

#### Scenario: canActivate redirects [unit]
- **WHEN** an `authorize` step passed and only `InvoiceList` has a `canActivate`, which returns a redirect
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Step says no [unit]
- **WHEN** the second of two `authorize` steps cancels
- **THEN** the event names the second step

#### Scenario: canDeactivate says no [unit]
- **WHEN** `Home`, the only page that leaves with a `canDeactivate`, returns false from it
- **THEN** the event has `guard: "canDeactivate of Home"`

#### Scenario: Two guards [unit]
- **WHEN** a parent page and its child both come with a `canActivate` and one returns false
- **THEN** the event has no `guard`

#### Scenario: Page that stays [unit]
- **WHEN** a parent route with a `canActivate` does not change
- **THEN** it does not count

#### Scenario: Redirect route [unit]
- **WHEN** a route with `redirect` leads elsewhere
- **THEN** the event has no `guard`

#### Scenario: Two redirects [unit]
- **WHEN** the guard of `/bills` redirects to `/invoices` and `canActivate` of `InvoiceList` redirects to `/orders` or returns false
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Guard navigates itself [unit]
- **WHEN** the only `canActivate` calls `router.navigate` and returns false
- **THEN** the cancelled navigation names it

#### Scenario: Two pages leave [unit]
- **WHEN** a parent page and its child both leave with a `canDeactivate` and one returns false
- **THEN** the event has no `guard`

#### Scenario: Leaving pages that count [unit]
- **WHEN** a child page leaves and its parent stays, or a page stays and its hooks run again
- **THEN** only the page whose `canDeactivate` the router asks counts

#### Scenario: Redirect route before a guard [unit]
- **WHEN** a redirect route leads to `/invoices`, whose guard redirects to `/orders`
- **THEN** the event names that guard

#### Scenario: Redirect route after a guard [unit]
- **WHEN** a guard redirects to a redirect route, which leads to `/orders`
- **THEN** the event has no `guard`

#### Scenario: Later step after a redirect [unit]
- **WHEN** a guard redirects and a `preActivate` or `postRender` step stops the second navigation
- **THEN** the event has no `guard`
