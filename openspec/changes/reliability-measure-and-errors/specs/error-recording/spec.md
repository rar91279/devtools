## ADDED Requirements

### Requirement: Navigation errors name the route
An error recorded from a router navigation error SHALL carry `route`, the path the router was navigating to, on Aurelia 1 and Aurelia 2, including a failed lazy module import during that navigation. The Timeline error detail SHALL read "Raised in navigation to <route>" and the Overview error row SHALL name the route where it names the source; without a route both SHALL read as before.

#### Scenario: Failed lazy import [unit]
- **GIVEN** the v2 router publishes a navigation error for `/users/1` whose error is "Failed to fetch dynamically imported module: …"
- **WHEN** the error is recorded
- **THEN** the entry has source `navigation` and `route` "/users/1", and the Timeline detail reads "Raised in navigation to /users/1"

#### Scenario: Aurelia 1 navigation error [unit]
- **GIVEN** the v1 router publishes `router:navigation:error` with an instruction whose fragment is `users/1`
- **WHEN** the error is recorded
- **THEN** the entry has `route` "/users/1"
