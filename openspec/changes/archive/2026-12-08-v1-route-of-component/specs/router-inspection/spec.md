## ADDED Requirements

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
