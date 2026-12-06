## ADDED Requirements

### Requirement: Navigation rows name the target
The hook SHALL title router navigation rows with the rooted path as in "Navigating to /users/1" and SHALL set `componentId` and `componentName` of the deepest routed component on the "Navigated to" row, with `detail.components` listing all routed component names from the root. Aurelia 1 keeps its `pushState`, `replaceState` and `popstate` rows for now.

#### Scenario: Navigation end [unit]
- **WHEN** the router publishes `au:router:navigation-end` for `users/1` with `user-detail` routed under `app`
- **THEN** the row title is "Navigated to /users/1", `componentName` is `user-detail` and `detail.components` is "app > user-detail"

### Requirement: Timeline snapshot carries the document
`getTimeline` SHALL return `timeOrigin`, the page's `performance.timeOrigin`.

#### Scenario: Snapshot [unit]
- **WHEN** `getTimeline(0)` is called
- **THEN** the result has `timeOrigin` equal to `performance.timeOrigin`
