## ADDED Requirements

### Requirement: Components only switch
The panel's Components toolbar SHALL show a checkbox "Components only" (title "Hide template controllers, custom attributes and framework elements"). It SHALL be checked when all three tree Hide settings are on. Checking it SHALL turn all three on and unchecking it SHALL turn all three off, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

#### Scenario: Check [unit]
- **WHEN** the user checks "Components only"
- **THEN** `au-devtools.tree.hide` is `{"templateControllers":true,"attributes":true,"framework":true}`

#### Scenario: Partly hidden [unit]
- **WHEN** only "Hide custom attributes" is on
- **THEN** "Components only" is unchecked

#### Scenario: In Chrome [e2e]
- **WHEN** the user checks "Components only" on the Aurelia 2 fixture
- **THEN** no `if`, `repeat` or `au-viewport` row is left

### Requirement: Expand all and Collapse all
The Components toolbar SHALL show the buttons "Expand all" (title "Expand every row of the tree") and "Collapse all" (title "Collapse every row below the app roots"). They SHALL change only which rows are expanded, without a call to the page, and announce "All rows expanded" or "All rows collapsed". When Collapse all hides the selected row, the selection SHALL move to its app root row.

#### Scenario: Expand all [unit]
- **WHEN** the user presses "Expand all"
- **THEN** every row with children has `aria-expanded="true"`, no host method was called and "All rows expanded" is announced

#### Scenario: Collapse all with a deep selection [unit]
- **WHEN** a `user-card` is selected and the user presses "Collapse all"
- **THEN** only app root rows are expanded and the app root row is selected

### Requirement: Show a hidden selection
The note "The selected component is hidden by a tree setting." SHALL have a button "Show it" (aria-label "Show the selected component in the tree"). Pressing it SHALL turn off only the Hide setting that hides the selected row and focus that row.

#### Scenario: Hidden repeat [unit]
- **GIVEN** `repeat` is selected and template controllers, custom attributes and framework elements are hidden
- **WHEN** the user presses "Show it"
- **THEN** `templateControllers` is false, the two other flags are still true and row `repeat` is focused
