# Spec Delta: panel-router-tab

## Purpose

The Router tab in the Aurelia DevTools panel. It shows the current route, the route tree, route details and navigation history for `@aurelia/router` apps, and it lets the user navigate the page from DevTools.

## ADDED Requirements

### Requirement: Current-route header
The Router tab SHALL show a header with the current route's path, url and title from the router snapshot. While the router is navigating, the header SHALL show a "navigating" text indicator.

#### Scenario: Header after navigation
- **WHEN** the page is on `/users/1` and the Router tab is shown
- **THEN** the header text contains `/users/1`

#### Scenario: Navigating indicator
- **WHEN** the snapshot has `isNavigating: true`
- **THEN** the header shows the text "navigating", and the dot next to it is `aria-hidden`

### Requirement: Route tree view
The Routes sub tab SHALL render the snapshot tree as an accessible tree (`role=tree`, name "Routes") using the shared tree component. Each row SHALL show the route path and component name. Active routes SHALL have a non-colour active marker, and the deepest active route SHALL have `aria-current="location"`.

#### Scenario: Active route marked
- **WHEN** the page navigates to `/users/1`
- **THEN** the tree has a treeitem with text `users/:id` and `aria-current="location"`, and no other treeitem has `aria-current`

#### Scenario: Inactive routes listed
- **WHEN** the page is on `/users/1`
- **THEN** treeitems for `about` and the home route are present without `aria-current`

#### Scenario: Keyboard navigation
- **WHEN** the tree has focus and the user presses Down, then End, then Home
- **THEN** focus moves along the treeitems, and exactly one treeitem has `tabindex="0"` at each step

### Requirement: Live update on navigation
The tab SHALL re-read the router snapshot when a navigation ends, is cancelled or fails, without a manual refresh. While the panel is hidden, it SHALL NOT poll.

#### Scenario: Page navigation updates the tab
- **WHEN** the Router tab is shown and the page navigates from `/users/1` to `/about` through an in-page link
- **THEN** within 1 s the treeitem `about` has `aria-current="location"` and the header contains `/about`

#### Scenario: Hidden panel does not poll
- **WHEN** the panel is hidden (unit test with a fake host)
- **THEN** no snapshot calls are made until it is shown again

### Requirement: Navigation history
The History sub tab SHALL list navigation events in arrival order. Each row SHALL show the time, navigation id, kind as text (`start`, `end`, `cancel` or `error`) and instructions. `end` rows SHALL show the duration since the matching `start`, and `error` rows SHALL show the error message. The sub-tab label SHALL show the row count.

#### Scenario: Start and end rows
- **WHEN** the page navigates to `/users/2`
- **THEN** the History list has a `start` row and an `end` row for `users/2` with the same id, and the end row shows a duration in ms

#### Scenario: Error row
- **WHEN** a navigation to `/users/fail` fails
- **THEN** the History list has an `error` row that shows the text "error" and the error message

#### Scenario: Empty history
- **WHEN** no navigation events have arrived
- **THEN** the History sub tab shows "No navigations yet. Navigate in the page or use the Navigate field."

### Requirement: Route detail
Selecting a route SHALL show its details in read-only sections Route (path, finalPath, component, title), Params, Query params and Data. Empty sections SHALL show "None". With no manual selection, the deepest active route SHALL be selected automatically after each navigation.

#### Scenario: Params of the selected route
- **WHEN** the page is on `/users/2` and the user selects the `users/:id` treeitem
- **THEN** the region "Params" contains `id` with value `"2"`, and the region "Route" contains `users/2` and `user-detail`

#### Scenario: Read-only values
- **WHEN** the route detail is shown
- **THEN** no value in it is editable

#### Scenario: Stale selection
- **WHEN** the user selected `users/:id` and the page then navigates to `/about`
- **THEN** the detail keeps the last values, shows "Route is no longer active" and a "Select current route" button that selects `about`

### Requirement: Select in Components
The detail toolbar SHALL have a "Select in Components" button. For an active route, it SHALL switch to the Components tab and select the route's component by its component id. For an inactive route, it SHALL be `aria-disabled="true"` with the reason in its title.

#### Scenario: Jump to the routed component
- **WHEN** the `users/:id` route is active and selected, and the user activates "Select in Components"
- **THEN** the Components tab has `aria-selected="true"` and the selected tree node is `user-detail`

#### Scenario: Inactive route
- **WHEN** an inactive route is selected
- **THEN** "Select in Components" has `aria-disabled="true"` and the title "Route is not active"

### Requirement: Navigate input
The tab SHALL have a text input labelled "Navigate to path" and a Go button. Enter or Go SHALL call the hook's `routerLoad` with the trimmed value, passed only as a JSON-serialised argument. An empty value SHALL disable Go.

#### Scenario: Navigate to /users/2
- **WHEN** the user fills "Navigate to path" with `/users/2` and presses Enter
- **THEN** the inspected page's URL matches `/users/2$` (`expect(page).toHaveURL`)

#### Scenario: Empty input
- **WHEN** the input is empty or whitespace
- **THEN** Go is disabled and Enter does nothing

#### Scenario: Input is not evaluated as code
- **WHEN** the user enters `'); alert(1); ('`
- **THEN** the host's eval string contains the value only as a `JSON.stringify` literal argument (unit test on the host)

### Requirement: Navigate result line
After a Navigate call, a navigation that is cancelled SHALL show the muted line "Navigation to <path> was cancelled" under the input. A failed navigation SHALL show "Navigation to <path> failed: <message>" with `role=alert`. The line SHALL clear on the next edit.

#### Scenario: Failed navigation via input
- **WHEN** the user navigates to `/users/fail` through the input
- **THEN** an alert line containing "Navigation to /users/fail failed" is shown under the input

#### Scenario: Line clears on edit
- **WHEN** a result line is shown and the user types in the input
- **THEN** the result line is removed

### Requirement: No-router empty state
When the snapshot status is `no-router`, the tab SHALL show the normal notice "No router registered", not an error. The header, Navigate bar, sub tabs and tree SHALL not be shown.

#### Scenario: Fixture without router
- **WHEN** the fixture is loaded with `?noRouter` and the Router tab is shown
- **THEN** the text "No router registered" is visible, there is no `role=tree` and no `role=alert`

### Requirement: Unsupported state
When the snapshot status is `unsupported` (Aurelia 1 or `router-direct`), the tab SHALL show the notice "Not supported in this version". The tab SHALL stay visible.

#### Scenario: Aurelia 1 page
- **WHEN** the host reports `status: 'unsupported'` (unit test with a fake host)
- **THEN** the text "Not supported in this version" is shown, and the Router tab is still in the tab list

### Requirement: Per-pane error with Retry
When a snapshot call returns `{ error }`, the tab SHALL show an error notice with `role=alert` and a Retry button in the affected pane, and keep the last good header. Retry SHALL request the snapshot again.

#### Scenario: Snapshot error and retry
- **WHEN** the host returns `{ error: 'boom' }` once and then a valid snapshot (unit test with a fake host)
- **THEN** an alert containing "boom" and a Retry button is shown, and activating Retry renders the tree

### Requirement: Narrow layout
At a tab width below 720 px, the panes SHALL stack vertically. Below 400 px, the tree's component column SHALL be hidden. At no width SHALL the tab scroll horizontally.

#### Scenario: 380 px wide panel
- **WHEN** the panel viewport is 380 px wide and the Router tab is shown
- **THEN** `scrollWidth <= clientWidth` holds for the tab root, and the component column of the tree rows is not visible
