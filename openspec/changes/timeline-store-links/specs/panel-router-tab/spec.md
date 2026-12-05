## ADDED Requirements

### Requirement: Show a navigation from another tab
The Router tab SHALL expose `showNavigation({ id?, path? })`: with an `id` that a History item has, it SHALL switch to History and mark that item (`aria-current="true"`) and focus it; else, with a `path` (query and hash removed) that a route matches, it SHALL switch to Routes and select that route; else it SHALL select the current route and announce "This navigation is no longer in the Router history. Showing the current route.".

#### Scenario: By navigation id [unit]
- **WHEN** History has an item with id 4 and `showNavigation({ id: 4, path: 'users' })` runs
- **THEN** History is shown with item 4 marked current and focused

#### Scenario: By path [unit]
- **WHEN** no History item has id 9 and `showNavigation({ id: 9, path: 'about?page=2#top' })` runs
- **THEN** the path `about` is tested and Routes is shown with the `about` route selected

#### Scenario: Neither [unit]
- **WHEN** nothing matches
- **THEN** the current route is selected and the sentence is announced
