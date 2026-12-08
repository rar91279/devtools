## ADDED Requirements

### Requirement: Route section from the router on Aurelia 1
When a view-model has no `routeConfig`, the Route section SHALL take the route path and params from the router snapshot node whose `componentId` is the inspected component, on Aurelia 1 as on Aurelia 2. A `routeConfig` set by the app SHALL still be read first.

#### Scenario: Without routeConfig [unit]
- **WHEN** a v1 routed controller without `routeConfig` is the component of the active `users/:id` node at `/users/1`
- **THEN** `extractRouteInfo` returns `currentRoute: '/users/1'` and the param `id` = `1`

#### Scenario: With routeConfig [unit]
- **WHEN** the view-model has `routeConfig.route` `users/:id`
- **THEN** `currentRoute` is `users/:id` as before

#### Scenario: Fixture [e2e]
- **WHEN** the user selects `user-detail` on `/users/1` of the Aurelia 1 fixture
- **THEN** the Route section shows `/users/1` and `id 1`
