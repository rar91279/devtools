## MODIFIED Requirements

### Requirement: Unsupported state
When the snapshot status is `unsupported` (`router-direct`), the tab SHALL show the notice "Not supported in this version". The tab SHALL stay visible. An Aurelia 1 app without a router SHALL say "This app does not use aurelia-router. Configure it with configureRouter to inspect routes."

#### Scenario: router-direct page
- **WHEN** the host reports `status: 'unsupported'` (unit test with a fake host)
- **THEN** the text "Not supported in this version" is shown, and the Router tab is still in the tab list

#### Scenario: Aurelia 1 snapshot (unit)
- **WHEN** the host returns a snapshot with `version: 1` and the active route is selected
- **THEN** the Hooks region is shown and Open in Sources is enabled

## ADDED Requirements

### Requirement: Aurelia 1 hooks section
For a snapshot with `version: 1` the detail SHALL show the Hooks section. A pipeline entry's owner SHALL read "<owner> (pipeline)". For a route with `hooks: null` the section SHALL say "Hooks are shown while this route is active." and Open in Sources SHALL be `aria-disabled` with the title "Open the route first: Aurelia 1 keeps only the active route's component". On the root `/`, which has no component, the title SHALL be "The root route has no component". "Not supported in Aurelia 1" SHALL NOT appear.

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
- **WHEN** on the v1 fixture the Router tab navigates to `/users/1` and selects `users/:id`
- **THEN** Hooks lists `canActivate` and `activate` of `UserDetail`, Open in Sources is enabled, `/` lists `authorize` with "AuthorizeStep (pipeline)", and `reports` says "Hooks are shown while this route is active."
