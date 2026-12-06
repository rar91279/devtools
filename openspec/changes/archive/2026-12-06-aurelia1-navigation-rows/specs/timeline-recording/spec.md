## ADDED Requirements

### Requirement: Aurelia 1 history rows only without a router navigation
On an Aurelia 1 page the hook SHALL record a row for each `history.pushState`, `history.replaceState` and `popstate` that changes `location.href`, except one a v1 router navigation causes: a change in the task before `router:navigation:processing`, or from `processing` until the task after `router:navigation:complete`.

#### Scenario: Router link [unit]
- **WHEN** the v1 router navigates to `users/1` and `history.pushState` is called in the task before `processing` and during the navigation
- **THEN** no `pushState` row is recorded

#### Scenario: Back [unit]
- **WHEN** the v1 router has handled Back and the hook sees the `popstate` in the same task
- **THEN** no `popstate` row is recorded

#### Scenario: App pushState [unit]
- **WHEN** app code calls `history.pushState({}, '', '/next')` with no navigation running
- **THEN** a row with title `pushState` is recorded in the next task

## MODIFIED Requirements

### Requirement: Navigation rows name the target
The hook SHALL title router navigation rows of Aurelia 1 and 2 with the rooted path as in "Navigating to /users/1" and SHALL set `componentId` and `componentName` of the deepest routed component on the "Navigated to" row, with `detail.components` listing all routed component names from the root.

#### Scenario: Navigation end [unit]
- **WHEN** the router publishes `au:router:navigation-end` for `users/1` with `user-detail` routed under `app`
- **THEN** the row title is "Navigated to /users/1", `componentName` is `user-detail` and `detail.components` is "app > user-detail"

#### Scenario: Aurelia 1 navigation end [unit]
- **WHEN** the v1 router publishes `router:navigation:success` for `users/1` with `user-detail` routed under `app`
- **THEN** the row title is "Navigated to /users/1", `componentName` is `user-detail` and `detail.components` is "app > user-detail"

### Requirement: Navigation layer rows
While the `navigation` layer is recorded, v2 SHALL add a row for each `au:router:*` publish and v1 SHALL add a row for each `router:navigation:processing`, `success`, `canceled` and `error` publish. The `title` SHALL name the rooted path as in "Requirement: Navigation rows name the target", and the `detail` SHALL hold `path`, `instructions`, `trigger`, `id` and `error`. v1 history rows follow "Aurelia 1 history rows only without a router navigation".

#### Scenario: v2 navigation error
- **WHEN** `au:router:navigation-error` is published with an error
- **THEN** the row has `title: 'Navigation to <path> failed: <error>'` and `detail.error` holds the error message

#### Scenario: v1 history change
- **GIVEN** a v1 page with the `navigation` layer recorded and no router navigation running
- **WHEN** `history.pushState({}, '', '/next')` is called
- **THEN** a navigation row with `title: 'pushState'` and `detail` `{ from, to }` is added

#### Scenario: v1 navigation cancelled
- **WHEN** the v1 router publishes `router:navigation:canceled` for `users/9`
- **THEN** the row title is "Navigation to /users/9 cancelled"
