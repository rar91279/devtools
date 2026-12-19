## MODIFIED Requirements

### Requirement: Route detail
Selecting a route SHALL show its details in read-only facts lists (see `devtools-panel` "Detail facts"): Route (path only when it differs from the header name; finalPath only when it differs from path; component; title only when it differs from the header name; each only when set), Params, Query params and Data, each section only when it has entries, values without quotes. With no manual selection, the deepest active route SHALL be selected automatically after each navigation.

#### Scenario: Params of the selected route
- **WHEN** the page is on `/users/2` and the user selects the `users/:id` treeitem
- **THEN** the region "Params" lists `id` with the value `2` without quotes, and the region "Route" contains `users/2` and `user-detail`

#### Scenario: No empty sections [unit]
- **WHEN** a route without params, query or data is selected
- **THEN** there is no "Params", "Query params" or "Data" region and no "No params" text

#### Scenario: Read-only values
- **WHEN** the route detail is shown
- **THEN** no value in it is editable

#### Scenario: Stale selection
- **WHEN** the user selected `users/:id` and the page then navigates to `/about`
- **THEN** the detail keeps the last values, shows "Route is no longer active" and a "Select current route" button that selects `about`

#### Scenario: No repeated route facts [unit]
- **WHEN** a route with path `about`, finalPath `about` and title equal to its header name `about` is selected
- **THEN** the Route facts have no path, no finalPath and no title row
