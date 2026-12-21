## ADDED Requirements

### Requirement: Older History item shows its route
Selecting a History item SHALL select the active route whose final path equals the item's instructions; when none is active, it SHALL select the route that the item's path matches now (a dry-run match, no navigation); with no match it SHALL announce "No route matches this navigation now." and keep the detail. An answer that arrives after another item was selected SHALL be ignored.

#### Scenario: Older navigation [unit]
- **WHEN** History holds `about` and then `users/2`, and the user selects the `about` item
- **THEN** the `about` route is selected and its detail shows

#### Scenario: Nothing matches [unit]
- **WHEN** the selected item's path matches no route now
- **THEN** "No route matches this navigation now." is announced and the selection stays

#### Scenario: Late answer [unit]
- **WHEN** the match for one item arrives after another item was selected
- **THEN** the later item's route stays selected

## MODIFIED Requirements

### Requirement: Current-route header
The Router tab SHALL show the current path as the first control of the Navigate row, a button that selects the current route; its title SHALL read "Select the current route", then "URL <url>" when the url adds a query or fragment, then "Title <title>" without quotes, each on its own line. There SHALL be no separate path header row. While the router is navigating, the "navigating" text indicator SHALL follow the path button.

#### Scenario: Header after navigation
- **WHEN** the page is on `/users/1` and the Router tab is shown
- **THEN** the Navigate row text contains `/users/1`

#### Scenario: One row [unit]
- **WHEN** the current route is `users/2` with the title `User 2` and the url `/users/2?tab=posts`
- **THEN** the Navigate row starts with a button "/users/2" whose title reads "Select the current route", "URL /users/2?tab=posts" and "Title User 2", and no element has the class `router-header`

#### Scenario: Navigating indicator
- **WHEN** the snapshot has `isNavigating: true`
- **THEN** the Navigate row shows the text "navigating", and the dot next to it is `aria-hidden`

### Requirement: Plain route values
Route detail values SHALL not show internal component ids (" (aui-N)"); the current path button's title SHALL label "URL" and "Title"; on Aurelia 1 the root's right column SHALL be empty instead of "(not loaded)".

#### Scenario: Component value [unit]
- **WHEN** the detail shows a route whose component is `home-page` with id `aui-32`
- **THEN** the value reads `home-page`
