## MODIFIED Requirements

### Requirement: Selection updates the inspector
Selecting a component (tree row in the panel, Elements `$0` or search result in either surface) SHALL show that component in the inspector. The panel SHALL show a breadcrumb of the selected component's ancestors only (the inspector header names the component itself), each a button that selects it; with no ancestor there SHALL be no breadcrumb.

#### Scenario: Tree selection in the panel
- **WHEN** the user presses Enter on a `user-card` tree row under `app` › `user-list` in the Components tab
- **THEN** the inspector header shows "user-card" and the breadcrumb reads "app › user-list ›" with no `user-card` crumb

#### Scenario: Empty selection
- **WHEN** detection is "detected" and no component is selected
- **THEN** the inspector area shows the empty notice "Select a component in the tree or pick one on the page."

#### Scenario: Root selection
- **WHEN** the user selects an app root
- **THEN** no breadcrumb is rendered

### Requirement: Header and Dependencies under the written name
The inspector header SHALL show a component with a `tag` as the tag with "as <registered name>" muted after it, and Aurelia 1 Definition Registered resources SHALL list a resource required under another name by that name, with the registered name in parentheses.

#### Scenario: Header [unit]
- **WHEN** the inspected component has `name` "user-card" and `tag` "person-card"
- **THEN** the header reads "person-card" with "as user-card" muted after it

#### Scenario: Dependencies by used name [unit]
- **WHEN** a view's registry holds `person-card` for a behaviour with `elementName` `user-card`
- **THEN** Registered resources list "person-card (user-card)", and an aliased attribute is still listed once by its canonical name

#### Scenario: Header and Dependencies [e2e]
- **WHEN** the user selects the required element and then its requiring view on the Aurelia 1 fixture
- **THEN** the header reads "person-card as user-card" and the view's Registered resources list `person-card (user-card)`
