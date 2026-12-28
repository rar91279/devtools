## ADDED Requirements

### Requirement: Navigate goes at once
A route whose pattern and parents have no parameter and no wildcard SHALL have the button "Navigate" in the place of "Use in Navigate", with the title "Go to <path> in the page". It SHALL show the path in the field and go there like Go, with the same result line. The root row and a lazy route whose path is not known yet SHALL keep "Use in Navigate". A double-click and Alt+Enter SHALL still only fill the field. Aurelia 1 and Aurelia 2.

#### Scenario: No parameter [unit]
- **WHEN** `about` is selected and the user presses "Navigate"
- **THEN** `routerLoad` is called once with `/about`

#### Scenario: Parameter in a parent [unit]
- **WHEN** the child `posts` of `users/:id` is selected
- **THEN** the button reads "Use in Navigate"

#### Scenario: Path not known yet [unit]
- **WHEN** the root row or a "(lazy)" route is selected and the user activates the button
- **THEN** it reads "Use in Navigate" and `routerLoad` is not called

#### Scenario: In Chrome [e2e]
- **WHEN** `about` is selected and "Navigate" pressed, on both fixtures
- **THEN** the page is at `/about`

## MODIFIED Requirements

### Requirement: Use in Navigate
Where "Navigate goes at once" does not apply, the route detail toolbar SHALL offer "Use in Navigate" after "Select in Components", which puts the selected route's path into "Navigate to path" (the active route's resolved path, otherwise its pattern) and focuses it, without navigating. Shift+Enter in the route tree SHALL do nothing. Aurelia 1 and Aurelia 2.

#### Scenario: Use a route [unit]
- **WHEN** the active `users/:id` route (at `/users/2`) is selected and the user activates "Use in Navigate"
- **THEN** "Navigate to path" contains `/users/2` and has focus

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user double-clicks the `about` route on the Aurelia 1 fixture
- **THEN** "Navigate to path" contains `/about` and the page does not navigate

### Requirement: Single click only selects a route
A single click on a route row SHALL only select it. A double click SHALL keep its existing job of prefilling the Navigate input, also where the button reads "Navigate". Neither SHALL navigate the page or open Sources.

#### Scenario: Click does not navigate
- **WHEN** the user clicks the `about` treeitem once while the page is on `/users/1` (bridged panel e2e)
- **THEN** `about` is selected, the page URL is still `/users/1`, and no source-navigation call was made
