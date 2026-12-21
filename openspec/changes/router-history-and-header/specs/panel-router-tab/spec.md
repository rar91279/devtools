## ADDED Requirements

### Requirement: Older History item shows its route
Selecting a History item SHALL select the active route whose final path equals the item's instructions; when none is active, it SHALL select the route that the item's path matches now (a dry-run match, no navigation); with no match it SHALL announce "No route matches this navigation now." and keep the detail. An answer that arrives after another item was selected SHALL be ignored.

#### Scenario: Older navigation [unit]
- **WHEN** History holds `about` and then `users/2`, and the user selects the `about` item
- **THEN** the `about` route is selected and its detail shows

#### Scenario: Nothing matches [unit]
- **WHEN** the selected item's path matches no route now
- **THEN** "No route matches this navigation now." is announced and the selection stays

### Requirement: Current route in the Navigate row
The Router tab SHALL show the current path as the first control of the Navigate row, a button that selects the current route; its title SHALL hold the URL (when it adds a query or fragment) and the route title without quotes. There SHALL be no separate path header row.

#### Scenario: One row [unit]
- **WHEN** the current route is `users/2` with the title `User 2`
- **THEN** the Navigate row starts with a button "/users/2" whose title contains "Title User 2", and no element has the class `router-header`
