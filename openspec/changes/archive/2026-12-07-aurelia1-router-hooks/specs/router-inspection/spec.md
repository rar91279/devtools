## MODIFIED Requirements

### Requirement: Aurelia 1 router
For an `aurelia-router` AppRouter the snapshot SHALL have `version: 1`. The tree root SHALL be `/` with the router's `title`, and its children the configured `routes` in order (one row per route string): `path` is the route, `component` the `moduleId` (null for a redirect), `data` the `settings`, `config` holds `nav`, `caseSensitive`, the activation strategy as `transitionPlan` (default `no-change`), the route `name` as `id` and `redirect` as `redirectTo`. The route whose config is `currentInstruction.config` SHALL be active, with `finalPath`, `params` and `queryParams` from the instruction; a child router on one of its viewport instructions SHALL be nested under it. `current.path` SHALL be the instruction's fragment and query. Hooks follow "Aurelia 1 route hooks" and sources "Aurelia 1 route sources". `routerLoad` SHALL call `router.navigate(path)`. The router tap SHALL turn `router:navigation:processing`, `success`, `canceled` and `error` into navigation events with the channels `au:router:navigation-start`, `-end`, `-cancel` and `-error`, an id per instruction, the fragment and query as `instructions`, and the error message; it SHALL be installed again on `aurelia-composed`.

#### Scenario: v1 snapshot (unit)
- **WHEN** the v1 AppRouter has the fixture's five routes and is on `/users/1`
- **THEN** `users/:id` is active with `finalPath: 'users/1'` and `old-users` has `redirectTo: 'users/1'` and no component

#### Scenario: v1 fixture (e2e)
- **WHEN** the Router tab opens on the Aurelia 1 fixture and Navigate goes to `/about`
- **THEN** the tree lists the configured routes with `old-users` marked `→ users/1`, and History shows `start` and `end` rows for `about`

## ADDED Requirements

### Requirement: Aurelia 1 route hooks
The v1 root `/` SHALL list the app router's pipeline steps in pipeline order, one entry per step named after its slot (`authorize`, `preActivate`, `preRender`, `postRender`) with its class name as owner and `source: 'pipeline'`. The active route SHALL list the routed view-model's implemented `canActivate`, `activate`, `canDeactivate`, `deactivate` with `source: 'component'`. Other routes SHALL keep `hooks: null`; the hook SHALL NOT load a route module.

#### Scenario: Pipeline steps [unit]
- **WHEN** the app router has an authorize step class `AuthorizeStep` and a postRender step instance of `ScrollStep`
- **THEN** `/` lists `authorize` (owner `AuthorizeStep`) then `postRender` (owner `ScrollStep`), both `source: 'pipeline'`

#### Scenario: Active route [unit]
- **WHEN** `users/:id` is active and its view-model implements `canActivate` and `activate`
- **THEN** its hooks are exactly those two, owner `UserDetail`, and every inactive route has `hooks: null`

### Requirement: Aurelia 1 route sources
`getRouteSource` SHALL serve Aurelia 1: with no target the active route's view-model class, with a hook index the view-model method or the pipeline step's `run`. An inactive route SHALL answer "Component is not loaded yet" and a redirect "Redirect routes have no component".

#### Scenario: Class and hook [unit]
- **WHEN** `getRouteSource` is called for the active `users/:id` without a target, then with the index of `activate`
- **THEN** it returns `UserDetail`, then `UserDetail.prototype.activate`

#### Scenario: Step [unit]
- **WHEN** it is called for `/` with the index of the `authorize` step
- **THEN** it returns `AuthorizeStep.prototype.run`
