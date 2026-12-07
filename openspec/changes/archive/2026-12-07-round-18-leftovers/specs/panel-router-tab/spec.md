## MODIFIED Requirements

### Requirement: Aurelia 1 hooks section
For a snapshot with `version: 1` the detail SHALL show the Hooks section. A pipeline entry's owner SHALL read "<owner> (pipeline)". For a route with `hooks: null` the section SHALL say "Hooks are shown while this route is active." and Open in Sources SHALL be `aria-disabled` with the title "Open the route first: Aurelia 1 keeps only the active route's component". "Not supported in Aurelia 1" SHALL NOT appear.

#### Scenario: Inactive route [unit]
- **WHEN** the host returns a `version: 1` snapshot and an inactive route is selected
- **THEN** the Hooks region says "Hooks are shown while this route is active." and Open in Sources has that title

#### Scenario: Root route [unit]
- **WHEN** the host returns a `version: 1` snapshot whose root has no component and `/` is selected
- **THEN** Open in Sources is `aria-disabled` with the title "The root route has no component"

#### Scenario: Pipeline owner [unit]
- **WHEN** `/` is selected and its hooks hold `authorize` owned by `AuthorizeStep` with `source: 'pipeline'`
- **THEN** the row reads `authorize` with "AuthorizeStep (pipeline)"

#### Scenario: Fixture [e2e]
- **WHEN** on the v1 fixture the Router tab navigates to `/users/1` and selects `users/:id`, then `/`
- **THEN** Hooks lists `canActivate` and `activate` of `UserDetail` and Open in Sources is enabled; `/` shows `app`, lists `authorize` with "AuthorizeStep (pipeline)" and its Open in Sources is enabled; `reports` says "Hooks are shown while this route is active."

## ADDED Requirements

### Requirement: Aurelia 1 root route source
On Aurelia 1 the root `/` SHALL offer Open in Sources and Open in editor as on Aurelia 2 when it has a component (the app root, router-inspection "Aurelia 1 root route component"); without a component both SHALL be `aria-disabled` with the title "The root route has no component".

#### Scenario: Root route with the app component [unit]
- **WHEN** the host returns a `version: 1` snapshot whose root has component `app` and `/` is selected
- **THEN** Open in Sources is enabled with the label "Open app in Sources"
