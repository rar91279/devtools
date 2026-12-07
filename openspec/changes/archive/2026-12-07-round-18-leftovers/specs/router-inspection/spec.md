## MODIFIED Requirements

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

## ADDED Requirements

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
