# Spec Delta: router-inspection

## Purpose

Lets DevTools read the state of `@aurelia/router` on the inspected page, receive its navigation events and trigger navigations. All data crosses to the extension as JSON-safe values through the global hook object.

## ADDED Requirements

### Requirement: Router status detection
The hook SHALL report a router status for the inspected page: `ok` when an Aurelia 2 app has an `@aurelia/router` instance, `no-router` when no app has a router, and `unsupported` for Aurelia 1 apps and for `router-direct`. Detection SHALL use only lookups that work in production builds with mangled private members.

#### Scenario: Fixture with @aurelia/router
- **WHEN** the production-built fixture is loaded, the full hook is injected and `getRouterSnapshot()` is called
- **THEN** the result has `status: 'ok'`

#### Scenario: Fixture without a router
- **WHEN** the fixture is loaded with the `?noRouter` flag and `getRouterSnapshot()` is called
- **THEN** the result has `status: 'no-router'`, `tree: null` and `current: null`, and it is not an `{ error }` object

#### Scenario: router-direct instance
- **WHEN** the app container resolves `IRouter` to an object without a `routeTree` member (unit test with a fake)
- **THEN** the result has `status: 'unsupported'`

#### Scenario: Aurelia 1 app
- **WHEN** `getAppRecords()` returns only `version: 1` records
- **THEN** the result has `status: 'unsupported'`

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
The tree SHALL also list routes that are configured for an active route context but not currently rendered. They SHALL have `active: false`, no `componentId`, empty `params` and `queryParams`, and their configured `title` and `data`. Lazy routes that are not resolved yet SHALL appear with `component: null`.

#### Scenario: Sibling routes listed
- **WHEN** the fixture is on `/users/1`
- **THEN** the root node's children include `about` and the home route with `active: false`, next to `users/:id` with `active: true`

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
When the status is `ok`, the hook SHALL subscribe to the router's `au:router:navigation-start`, `-end`, `-cancel` and `-error` channels. For each event it SHALL push a `navigation` hook event with the `channel`, navigation `id`, `instructions` as a path string and `trigger` (start events only); the arrival time is the hook event's own `t`. Error events SHALL also carry `error` as a message string.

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
- **THEN** a `navigation` event with channel `au:router:navigation-cancel` is pushed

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
- **THEN** `getTimeline()` contains exactly one `navigation`-layer row titled `navigation-start` and exactly one titled `navigation-end` for that navigation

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

### Requirement: Failures are returned, not thrown
`getRouterSnapshot()` and `routerLoad()` SHALL catch every exception and return `{ error: string }`. They SHALL never throw into the eval caller.

#### Scenario: Router internals throw
- **WHEN** reading the route tree throws (unit test with a fake router whose `routeTree` getter throws)
- **THEN** `getRouterSnapshot()` returns `{ error }` with the exception message
